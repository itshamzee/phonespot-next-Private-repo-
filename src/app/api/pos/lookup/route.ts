import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/client";
import { assertLocationAccess } from "@/lib/pos/pos-context";
import { UNAUTHORIZED, posErrorResponse, requirePosStaff } from "@/lib/pos/route-helpers";
import { isLagersalg } from "@/lib/lagersalg/is-lagersalg";
import { codeVariants } from "@/lib/stock/count";
import { isFillerQty, searchTokens } from "@/lib/stock/rules";

const SKU_LIMIT = 20;

/**
 * GET /api/pos/lookup?q=<barcode|imei|search>&location_id=<id>
 * Look up a device by barcode/IMEI or search SKU products.
 * Returns matching devices (at this location, status=listed) and SKU products.
 * Devices carry imei, serial_number, blocked and has_purchase_document.
 * Staff only.
 */
export async function GET(request: NextRequest) {
  try {
    const pos = await requirePosStaff(request);
    if (!pos) return UNAUTHORIZED();
    const supabase = createServerClient();

    const { searchParams } = new URL(request.url);
    // Strip characters that would change the meaning of the PostgREST .or() filter below.
    const query = searchParams.get("q")?.replace(/[,()*%\\]/g, " ").trim();
    const locationId = searchParams.get("location_id");

    // Stock in the other stores may be looked up (no location_id), but a named location must be the actor's own.
    if (locationId) await assertLocationAccess(pos.actor, locationId);

    if (!query || query.length < 2) {
      return NextResponse.json({ devices: [], skuProducts: [] });
    }

    // Search devices by barcode or IMEI (exact match) at this location. The purchase
    // document is embedded (same round trip) so the Kasse can warn when it is missing.
    const deviceQuery = supabase
      .from("devices")
      .select(`
        id, barcode, imei, serial_number, grade, storage, color, selling_price, vat_scheme, blocked_at,
        product_templates ( display_name, brand, model ),
        purchase_documents ( id )
      `)
      .eq("status", "listed")
      .or(`barcode.eq.${query},imei.eq.${query}`);

    if (locationId) {
      deviceQuery.eq("location_id", locationId);
    }

    const { data: devices } = await deviceQuery.limit(10);

    // A scanned code (EAN, supplier barcode or product number) wins over the name search, so a
    // scan never drowns in products that merely mention the digits.
    const skuQuery = () =>
      supabase
        .from("sku_products")
        .select("id, title, ean, barcode, product_number, selling_price, sale_price, category, images, subcategory, attributes")
        .eq("is_active", true)
        .eq("repair_only", false); // reservedele til reparationer vises ikke i kassens søgning
    const codes = /\s/.test(query) ? [] : codeVariants(query);
    const byCode = codes.length
      ? await skuQuery()
          .or(["ean", "barcode", "product_number"].flatMap((c) => codes.map((v) => `${c}.eq.${v}`)).join(","))
          .limit(SKU_LIMIT)
      : null;
    let skuProducts = byCode?.data ?? [];
    if (skuProducts.length === 0) {
      // Every word must be in the name, in any order: "cover iphone 17" finds "Rixus ... cover til iPhone 17".
      let byName = skuQuery();
      for (const word of searchTokens(query)) byName = byName.ilike("title", `%${word}%`);
      skuProducts = (await byName.order("title").limit(SKU_LIMIT)).data ?? [];
    }

    // How many the store has, so the right product is easy to pick. Never blocks the search.
    const stock = new Map<string, number>();
    if (locationId && skuProducts.length > 0) {
      const { data: rows } = await supabase
        .from("sku_stock")
        .select("product_id, quantity")
        .eq("location_id", locationId)
        .in("product_id", skuProducts.map((p) => p.id));
      for (const r of (rows ?? []) as Array<{ product_id: string; quantity: number }>) {
        if (!isFillerQty(r.quantity)) stock.set(r.product_id, r.quantity);
      }
    }
    // What the store has comes first (the sort is stable, so names stay in order).
    skuProducts = [...skuProducts].sort((a, b) => Number((stock.get(b.id) ?? 0) > 0) - Number((stock.get(a.id) ?? 0) > 0));

    return NextResponse.json({
      // blocked_at and the document rows are internal: the Kasse gets two flags.
      devices: ((devices ?? []) as Array<Record<string, unknown>>).map(
        ({ blocked_at, purchase_documents, ...d }) => ({
          ...d,
          blocked: blocked_at != null,
          has_purchase_document: Array.isArray(purchase_documents) ? purchase_documents.length > 0 : purchase_documents != null,
        }),
      ),
      // attributes is internal: only the derived lagersalg flag (3 for 2) goes to the Kasse.
      skuProducts: skuProducts.map(({ attributes, ...p }) => ({
        ...p,
        in_store: stock.get(p.id) ?? null,
        lagersalg: isLagersalg({ subcategory: p.subcategory, attributes: attributes as Record<string, string> | null }),
      })),
    });
  } catch (err) {
    return posErrorResponse(err, "Fejl ved søgning");
  }
}
