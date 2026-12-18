import { z } from "zod";
import { createServerClient } from "@/lib/supabase/client";
import type { StaffIdentity } from "@/lib/auth/require-staff";
import { SCOPE_SLUGS, isOwner, locationIdForSlug, type LocationIndex, type ScopeSlug } from "@/lib/auth/store-scope";
import { loadLocationIndex } from "@/lib/auth/store-scope-server";
import { TransferError } from "@/lib/transfers/errors";

/**
 * Flyt reservedele mellem to lagre uden anmod/send/modtag-forløbet: ejeren
 * markerer, hvad der fysisk ligger i en anden butik (fx skærmlageret i Vejle
 * Gågade). Atomisk i stock_move_parts; reserverede dele flyttes ikke.
 */

type Db = ReturnType<typeof createServerClient>;

const slug = z.enum(SCOPE_SLUGS as unknown as [ScopeSlug, ...ScopeSlug[]]);

export const movePartsSchema = z.object({
  fromSlug: slug,
  toSlug: slug,
  lines: z
    .array(z.object({ productId: z.string().uuid(), qty: z.number().int().min(1).max(100_000) }))
    .min(1)
    .max(1000),
});
export type MovePartsInput = z.infer<typeof movePartsSchema>;

export type MovablePart = {
  id: string;
  title: string;
  categoryId: string | null;
  /** Kan flyttes: på lager minus reserveret til åbne sager. */
  available: number;
  reserved: number;
  /** Allerede på lager hos modtageren. */
  atDestination: number;
};

export type PartCategory = { id: string; slug: string; name: string; products: number; units: number };

/** Butikker, der findes i locations, i fast rækkefølge. Webshoppen har intet reservedelslager. */
export function partStores(index: LocationIndex): ScopeSlug[] {
  return SCOPE_SLUGS.filter((s) => s !== "webshop" && locationIdForSlug(index, s));
}

export function canMoveParts(staff: Pick<StaffIdentity, "role">): boolean {
  return isOwner(staff);
}

const byTitle = new Intl.Collator("da", { numeric: true, sensitivity: "base" });

type StockRow = {
  product_id: string;
  quantity: number;
  reserved_qty: number | null;
  sku_products: { title: string | null; part_category_id: string | null } | null;
};

/** Reservedele med frit lager i fra-butikken, plus kategorierne de fordeler sig på. */
export async function loadMovableParts(
  fromSlug: ScopeSlug,
  toSlug: ScopeSlug,
  db: Db = createServerClient(),
): Promise<{ parts: MovablePart[]; categories: PartCategory[] }> {
  const index = await loadLocationIndex();
  const fromId = locationIdForSlug(index, fromSlug);
  const toId = locationIdForSlug(index, toSlug);
  if (!fromId || !toId) throw new TransferError("location_not_found", "Butikken findes ikke", 404);

  const [source, cats] = await Promise.all([
    db
      .from("sku_stock")
      .select("product_id, quantity, reserved_qty, sku_products!inner(title, part_category_id)")
      .eq("location_id", fromId)
      .gt("quantity", 0)
      .not("sku_products.part_category_id", "is", null)
      .limit(5000),
    db.from("spare_part_categories").select("id, slug, name"),
  ]);
  if (source.error) throw new Error(`sku_stock lookup failed: ${source.error.message}`);
  if (cats.error) throw new Error(`spare_part_categories lookup failed: ${cats.error.message}`);

  const rows = (source.data ?? []) as unknown as StockRow[];
  const ids = rows.map((r) => r.product_id);
  const dest = new Map<string, number>();
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await db
      .from("sku_stock")
      .select("product_id, quantity")
      .eq("location_id", toId)
      .in("product_id", ids.slice(i, i + 200));
    if (error) throw new Error(`sku_stock lookup failed: ${error.message}`);
    for (const d of data ?? []) dest.set(d.product_id as string, d.quantity as number);
  }

  const parts: MovablePart[] = rows
    .map((r) => {
      const reserved = Math.max(0, r.reserved_qty ?? 0);
      return {
        id: r.product_id,
        title: r.sku_products?.title?.trim() || "Uden navn",
        categoryId: r.sku_products?.part_category_id ?? null,
        available: Math.max(0, r.quantity - reserved),
        reserved,
        atDestination: dest.get(r.product_id) ?? 0,
      };
    })
    .sort((a, b) => byTitle.compare(a.title, b.title));

  const categories: PartCategory[] = (cats.data ?? [])
    .map((c) => {
      const mine = parts.filter((p) => p.categoryId === c.id);
      return { id: c.id as string, slug: c.slug as string, name: c.name as string, products: mine.length, units: mine.reduce((a, p) => a + p.available, 0) };
    })
    .filter((c) => c.products > 0)
    .sort((a, b) => b.units - a.units);

  return { parts, categories };
}

const RPC_ERRORS: Record<string, string> = {
  same_location: "Vælg to forskellige butikker.",
  location_not_found: "Butikken findes ikke.",
  invalid_lines: "Vælg mindst én del at flytte.",
  invalid_stock_delta: "Antallet skal være mindst 1.",
  insufficient_stock: "Der er ikke nok på lager af en af delene. Hent siden igen, og prøv en gang til.",
};

export async function moveParts(
  staff: StaffIdentity,
  input: MovePartsInput,
  db: Db = createServerClient(),
): Promise<{ products: number; units: number }> {
  if (!canMoveParts(staff)) throw new TransferError("forbidden_role", "Kun ejeren kan flytte lager mellem butikker.", 403);
  if (input.fromSlug === input.toSlug) throw new TransferError("same_location", RPC_ERRORS.same_location, 400);
  const index = await loadLocationIndex();
  const fromId = locationIdForSlug(index, input.fromSlug);
  const toId = locationIdForSlug(index, input.toSlug);
  if (!fromId || !toId) throw new TransferError("location_not_found", RPC_ERRORS.location_not_found, 404);

  const { data, error } = await db.rpc("stock_move_parts", {
    p_from_location_id: fromId,
    p_to_location_id: toId,
    p_lines: input.lines,
    p_staff_id: staff.id,
  });
  if (error) {
    const code = /pos:([a-z_]+)/.exec(error.message ?? "")?.[1];
    if (code && RPC_ERRORS[code]) throw new TransferError(code, RPC_ERRORS[code], 409);
    throw new Error(`stock_move_parts failed: ${error.message}`);
  }
  const out = (data ?? {}) as { products?: number; units?: number };
  return { products: out.products ?? 0, units: out.units ?? 0 };
}
