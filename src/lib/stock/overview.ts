import { createServerClient } from "@/lib/supabase/client";
import { type ScopeSlug, type ScopedStaff } from "@/lib/auth/store-scope";
import { COUNT_STORE_SLUGS, STOCK_VIEW_SLUGS, canSeeCost, isFillerQty, searchTokens, stockColumn, type ItemType, type OverviewResult, type OverviewRow } from "./rules";

export * from "./rules";

type Db = ReturnType<typeof createServerClient>;

export const OVERVIEW_PER_PAGE = 25;
/** Er en model valgt, vises alle dens dele på én side, så de kan deles op i grupper. */
export const OVERVIEW_PER_PAGE_MODEL = 100;

type Raw = Record<string, unknown>;

const num = (v: unknown): number | null => (typeof v === "number" ? v : v === null || v === undefined ? null : Number(v));

export function mapOverviewRow(r: Raw): OverviewRow {
  const qty = {} as Record<ScopeSlug, number>;
  const min = {} as Record<ScopeSlug, number | null>;
  for (const slug of STOCK_VIEW_SLUGS) {
    // Et fyldtal (9999) er ikke et antal, nogen har talt.
    const n = num(r[stockColumn("qty", slug)]) ?? 0;
    qty[slug] = isFillerQty(n) ? 0 : n;
    min[slug] = num(r[stockColumn("min", slug)]);
  }
  return {
    rowKey: String(r.row_key),
    kind: r.kind === "device" ? "device" : "sku",
    skuProductId: (r.sku_product_id as string | null) ?? null,
    templateId: (r.template_id as string | null) ?? null,
    storage: (r.storage as string | null) ?? null,
    grade: (r.grade as string | null) ?? null,
    name: String(r.name ?? ""),
    itemType: (r.item_type as ItemType) ?? "tilbehoer",
    vatScheme: r.vat_scheme === "brugtmoms" ? "brugtmoms" : "regular",
    costPrice: num(r.cost_price),
    price: num(r.price),
    priceMax: num(r.price_max),
    // Gælder kun webshoppens tilbehør; butikkernes antal vises altid, som de er talt.
    alwaysInStock: r.always_in_stock === true && r.item_type !== "reservedel",
    qty,
    min,
    inTransit: num(r.in_transit) ?? 0,
    ean: (r.ean as string | null) ?? null,
    barcode: (r.barcode as string | null) ?? null,
    image: (r.image as string | null) ?? null,
    category: (r.filter_category as string | null) ?? null,
  };
}

const BASE_COLUMNS = [
  "row_key, kind, sku_product_id, template_id, storage, grade, name, item_type, vat_scheme",
  "price, price_max, always_in_stock, in_transit, ean, barcode, image, filter_category",
  ...STOCK_VIEW_SLUGS.flatMap((s) => [stockColumn("qty", s), stockColumn("min", s)]),
].join(", ");

/**
 * Side af varelisten (server-side søgning, filter og sideinddeling mod viewet
 * stock_overview). Kostpris udelades helt fra svaret for medarbejdere uden manager-rolle.
 */
export async function queryOverview(
  staff: Pick<ScopedStaff, "role">,
  opts: {
    q?: string | null;
    onlyStore?: ScopeSlug | null;
    page?: number;
    perPage?: number;
    /** Varetype, mærke, model og deltype (kolonnerne filter_* i viewet). */
    type?: ItemType | null;
    brand?: string | null;
    model?: string | null;
    category?: string | null;
    /** Kun varer, der er på lager i mindst én butik. */
    inStock?: boolean;
  },
  db: Db = createServerClient(),
): Promise<OverviewResult> {
  const cost = canSeeCost(staff);
  const perPage = Math.min(100, Math.max(1, opts.perPage ?? OVERVIEW_PER_PAGE));
  const page = Math.max(1, Math.floor(opts.page ?? 1));

  let query = db
    .from("stock_overview")
    .select(cost ? `${BASE_COLUMNS}, cost_price` : BASE_COLUMNS, { count: "exact" })
    .order("name", { ascending: true })
    .order("row_key", { ascending: true })
    .range((page - 1) * perPage, page * perPage - 1);

  for (const token of searchTokens(opts.q)) query = query.ilike("search_text", `%${token}%`);
  if (opts.type) query = query.eq("item_type", opts.type);
  if (opts.brand) query = query.eq("filter_brand", opts.brand);
  if (opts.model) query = query.eq("filter_model", opts.model);
  if (opts.category) query = query.eq("filter_category", opts.category);
  if (opts.inStock) query = query.or(COUNT_STORE_SLUGS.map((s) => `${stockColumn("qty", s)}.gt.0`).join(","));
  if (opts.onlyStore) query = query.or(`${stockColumn("qty", opts.onlyStore)}.gt.0,${stockColumn("min", opts.onlyStore)}.gt.0`);

  const { data, error, count } = await query;
  if (error) throw new Error(`stock overview failed: ${error.message}`);
  return {
    rows: ((data ?? []) as unknown as Raw[]).map(mapOverviewRow),
    total: count ?? 0,
    page,
    perPage,
    canSeeCost: cost,
  };
}

