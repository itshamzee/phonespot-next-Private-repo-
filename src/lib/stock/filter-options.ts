import { createServerClient } from "@/lib/supabase/client";
import { brandFromModelName } from "./count-parts";

/**
 * Valgmulighederne til varelistens filtre for reservedele: mærker med deres modeller
 * og de deltyper, der findes. Mærket udledes som i viewet stock_overview (filter_brand).
 */

type Db = ReturnType<typeof createServerClient>;

export type PartFilterOptions = {
  brands: { name: string; models: string[] }[];
  /** Deltypens navn i databasen (filter_category). */
  categories: string[];
};

const PAGE = 1000;
const TTL_MS = 5 * 60_000;
let cached: { at: number; value: PartFilterOptions } | null = null;

export async function partFilterOptions(db: Db = createServerClient(), now: number = Date.now()): Promise<PartFilterOptions> {
  if (cached && now - cached.at < TTL_MS) return cached.value;

  const parts: { device_model: string | null; device_brand: string | null; brand: string | null; part_category_id: string | null }[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await db
      .from("sku_products")
      .select("device_model, device_brand, brand, part_category_id")
      .eq("repair_only", true)
      .order("id", { ascending: true })
      .range(offset, offset + PAGE - 1);
    if (error) throw new Error(`part filter lookup failed: ${error.message}`);
    parts.push(...((data ?? []) as typeof parts));
    if ((data ?? []).length < PAGE) break;
  }
  const [models, brands, categories] = await Promise.all([
    db.from("repair_models").select("name, sort_order, brand_id").limit(PAGE),
    db.from("repair_brands").select("id, name, sort_order").limit(PAGE),
    db.from("spare_part_categories").select("id, name").limit(PAGE),
  ]);
  for (const r of [models, brands, categories]) if (r.error) throw new Error(`part filter lookup failed: ${r.error.message}`);

  const brandById = new Map((brands.data ?? []).map((b) => [b.id as string, b as { name: string; sort_order: number | null }]));
  const modelInfo = new Map<string, { brand: string; sort: number }>();
  for (const m of models.data ?? []) {
    const b = brandById.get(m.brand_id as string);
    if (b) modelInfo.set(String(m.name).toLowerCase(), { brand: b.name, sort: (m.sort_order as number | null) ?? 9999 });
  }
  const categoryName = new Map((categories.data ?? []).map((c) => [c.id as string, c.name as string]));

  const byBrand = new Map<string, Set<string>>();
  const categoryCount = new Map<string, number>();
  for (const p of parts) {
    const model = p.device_model?.trim();
    if (model) {
      const brand = modelInfo.get(model.toLowerCase())?.brand ?? brandFromModelName(model, p.device_brand || p.brand);
      if (!byBrand.has(brand)) byBrand.set(brand, new Set());
      byBrand.get(brand)!.add(model);
    }
    const category = p.part_category_id ? categoryName.get(p.part_category_id) : null;
    if (category) categoryCount.set(category, (categoryCount.get(category) ?? 0) + 1);
  }

  const collator = new Intl.Collator("da", { numeric: true });
  const brandSort = new Map([...brandById.values()].map((b) => [b.name, b.sort_order ?? 9999]));
  const modelSort = (m: string) => modelInfo.get(m.toLowerCase())?.sort ?? 9999;
  const value: PartFilterOptions = {
    brands: [...byBrand.entries()]
      .sort(([a], [b]) => (brandSort.get(a) ?? 9999) - (brandSort.get(b) ?? 9999) || collator.compare(a, b))
      .map(([name, set]) => ({ name, models: [...set].sort((a, b) => modelSort(a) - modelSort(b) || collator.compare(a, b)) })),
    categories: [...categoryCount.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name),
  };
  cached = { at: now, value };
  return value;
}
