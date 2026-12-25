import { NextResponse } from "next/server";
import { requireStaffScope, unauthorizedResponse } from "@/lib/auth/store-scope-server";
import { OVERVIEW_PER_PAGE, OVERVIEW_PER_PAGE_MODEL, myStoreSlug, queryOverview, type ItemType } from "@/lib/stock/overview";
import { partFilterOptions } from "@/lib/stock/filter-options";

const ITEM_TYPES: readonly string[] = ["reservedel", "tilbehoer", "serievare"];

/**
 * GET /api/admin/stock/overview?q=&kun=1&side=1
 * Varelisten med lager pr. butik. ALLE medarbejdere ser alle butikkers lager (så de kan
 * anmode om varer); kostpris medsendes kun for ejer og manager.
 * kun=1 afgrænser til varer der findes i den aktuelle medarbejders butik.
 */
export async function GET(request: Request) {
  const ctx = await requireStaffScope(request);
  if (!ctx) return unauthorizedResponse();
  const url = new URL(request.url);
  const mine = myStoreSlug(ctx.staff, ctx.scope);
  try {
    // type, maerke, model, del og lager er de samme navne som i sidens adresse.
    const rawType = url.searchParams.get("type") ?? "";
    const type = ITEM_TYPES.includes(rawType) ? (rawType as ItemType) : null;
    const parts = type === "reservedel";
    const [result, options] = await Promise.all([
      queryOverview(ctx.staff, {
        q: url.searchParams.get("q"),
        onlyStore: url.searchParams.get("kun") === "1" ? mine : null,
        page: Number(url.searchParams.get("side") ?? "1") || 1,
        perPage: parts && url.searchParams.get("model") ? OVERVIEW_PER_PAGE_MODEL : OVERVIEW_PER_PAGE,
        type,
        brand: parts ? url.searchParams.get("maerke") || null : null,
        model: parts ? url.searchParams.get("model") || null : null,
        category: parts ? url.searchParams.get("del") || null : null,
        inStock: url.searchParams.get("lager") === "1",
      }),
      parts ? partFilterOptions().catch(() => null) : Promise.resolve(null),
    ]);
    return NextResponse.json({ ...result, options, myStore: mine }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("[stock] overview", err);
    return NextResponse.json({ error: "Varelisten kunne ikke hentes" }, { status: 500 });
  }
}
