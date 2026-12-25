import { createServerClient } from "@/lib/supabase/client";
import { locationIdForSlug } from "@/lib/auth/store-scope";
import { loadLocationIndex } from "@/lib/auth/store-scope-server";
import { TransferError } from "@/lib/transfers/errors";
import { COUNT_STORE_SLUGS, STOCK_LABELS, type CountStoreSlug } from "./rules";

/**
 * Reservedele til optælling pr. model (server). Hele listen hentes på én gang
 * (ca. 1.600 dele), så filtrene på mærke, model og type er øjeblikkelige på telefonen.
 */

type Db = ReturnType<typeof createServerClient>;

export type CountPart = {
  id: string;
  title: string;
  brand: string;
  model: string;
  category: string;
  tier: string | null;
  /** Delens farve (skærme i sort/hvid, bagglas), med farvekode til prikken. */
  color: { name: string; hex: string } | null;
  /** Registreret antal i butikken. */
  qty: number;
  /** Antal i de andre butikker; kun dem, der har delen. */
  elsewhere: Partial<Record<CountStoreSlug, number>>;
  /** Er delen talt op i butikken (og ikke fortrudt)? */
  counted: boolean;
};

export type CountPartsResult = {
  location: { slug: CountStoreSlug; label: string };
  /** De andre butikker med lager, i fast rækkefølge. */
  others: { slug: CountStoreSlug; label: string }[];
  /** Mærker i fast rækkefølge, hver med sine modeller i visningsrækkefølge. */
  brands: { name: string; models: string[] }[];
  /** Typer, mest brugte først. */
  categories: string[];
  parts: CountPart[];
};

const PAGE = 1000;
const OTHER = "Andet";

/** Supabase giver højst 1000 rækker pr. kald. */
async function all<T>(what: string, page: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await page(offset, offset + PAGE - 1);
    if (error) throw new Error(`${what} lookup failed: ${error.message}`);
    const rows = (data ?? []) as T[];
    out.push(...rows);
    if (rows.length < PAGE) return out;
  }
}

function categoryLabel(name: string | null | undefined): string {
  if (!name) return OTHER;
  return CATEGORY_LABELS[name] ?? name;
}

/** Mærke for dele uden koblet reparationsmodel, ud fra modelnavnet. */
export function brandFromModelName(model: string, deviceBrand: string | null): string {
  for (const prefix of ["iPhone", "iPad", "MacBook", "Apple Watch"]) {
    if (model.startsWith(prefix)) return prefix;
  }
  if (model.startsWith("Galaxy")) return "Samsung";
  return deviceBrand?.trim() || OTHER;
}

/** Farvekoder til prikken ved dele, der findes i flere farver. */
const COLOR_HEX: Record<string, string> = {
  Sort: "#1D1D1F",
  Hvid: "#FFFFFF",
  "Space Grey": "#535150",
  "Space Black": "#2E2C2B",
  Grafit: "#54524F",
  Midnat: "#232A31",
  Stjerneskær: "#F6F2EA",
  Skyhvid: "#F4F5F7",
  Sølv: "#E3E4E5",
  Guld: "#EBD3B5",
  "Lyst guld": "#F1E4CC",
  Rød: "#BF0013",
  Koral: "#FF6E5A",
  Pink: "#F9D1D6",
  Gul: "#F9E479",
  Grøn: "#B5D9B9",
  Midnatsgrøn: "#4E5851",
  "Alpine Grøn": "#576856",
  Salviegrøn: "#A9B89E",
  Blågrøn: "#B0D4D2",
  Blå: "#A7C1D9",
  "Pacific Blå": "#2D4E5C",
  "Sierra Blå": "#A7C1D9",
  Tågeblå: "#A9BEDB",
  Himmelblå: "#DCE8F4",
  Dybblå: "#32374A",
  Ultramarin: "#9AADF6",
  Lilla: "#D1CDDA",
  Dyblilla: "#594F63",
  Lavendel: "#DCD3EA",
  "Kosmisk orange": "#F77E2D",
  "Naturlig Titanium": "#BAB4A9",
  "Blå Titanium": "#3F4856",
  "Hvid Titanium": "#F2F1EB",
  "Sort Titanium": "#3C3C3D",
  "Ørken Titanium": "#BFA48F",
};

/** Typerne, som de hedder i butikken. */
export const CATEGORY_LABELS: Record<string, string> = {
  Højttaler: "Bundhøjttaler",
  "Hovedtelefon/Mikrofon": "Ørehøjttaler",
  Opladningsstik: "Ladestik",
  Bagcover: "Bagglas og bagcover",
};

/** Kvaliteterne, som de hedder i butikken. */
const TIER_LABELS: [string, string][] = [
  ["Standard In-Cell", "In-Cell (Kopi)"],
  ["Premium Soft OLED", "Soft OLED (Premium)"],
  ["Service Pack", "Original (Service Pack)"],
];

/** Fjerner modelnavnet fra titlen og bruger butikkens navne: "iPhone 13 Skærm — Standard In-Cell" bliver "Skærm — In-Cell (Kopi)". */
export function partLabel(title: string, model: string): string {
  let rest = title.toLowerCase().startsWith(model.toLowerCase()) ? title.slice(model.length).replace(/^[\s:—–-]+/, "") : title;
  for (const [from, to] of TIER_LABELS) rest = rest.replace(from, to);
  return rest || title;
}

/** Kvaliteter fra en gammel import, som ikke bruges i nogen reparation. Vises kun, hvis der står noget på dem. */
const UNUSED_TIERS = new Set(["Original (Pulled)", "Refurbished"]);

/** Dubletter fra samme import har titlen "Model: Del (Kopi)". */
export function isLeftoverPart(title: string, tier: string | null): boolean {
  return (tier !== null && UNUSED_TIERS.has(tier)) || /: .+\(Kopi\)$/.test(title);
}

type ProductRow = {
  id: string;
  title: string | null;
  device_brand: string | null;
  device_model: string | null;
  part_category_id: string | null;
  quality_tier_id: string | null;
  attributes: { color?: unknown } | null;
};

export async function partsForCount(locationSlug: CountStoreSlug, db: Db = createServerClient()): Promise<CountPartsResult> {
  const index = await loadLocationIndex();
  const here = locationIdForSlug(index, locationSlug);
  if (!here) throw new TransferError("location_not_found", "Butikken findes ikke", 404);
  const slugById = new Map<string, CountStoreSlug>();
  for (const slug of COUNT_STORE_SLUGS) {
    const id = locationIdForSlug(index, slug);
    if (id) slugById.set(id, slug);
  }

  const [products, stock, counts, models, brands, categories, tiers] = await Promise.all([
    all<ProductRow>("parts", (from, to) =>
      db
        .from("sku_products")
        .select("id, title, device_brand, device_model, part_category_id, quality_tier_id, attributes")
        .eq("repair_only", true)
        .order("id", { ascending: true })
        .range(from, to),
    ),
    all<{ product_id: string; location_id: string; quantity: number }>("sku_stock", (from, to) =>
      db
        .from("sku_stock")
        .select("product_id, location_id, quantity")
        .in("location_id", [...slugById.keys()])
        .gt("quantity", 0)
        .order("product_id", { ascending: true })
        .order("location_id", { ascending: true })
        .range(from, to),
    ),
    all<{ product_id: string }>("stock_counts", (from, to) =>
      db
        .from("stock_counts")
        .select("id, product_id")
        .eq("location_id", here)
        .is("undone_at", null)
        .order("id", { ascending: true })
        .range(from, to),
    ),
    all<{ name: string; sort_order: number | null; brand_id: string }>("repair_models", (from, to) =>
      db.from("repair_models").select("name, sort_order, brand_id").order("id", { ascending: true }).range(from, to),
    ),
    all<{ id: string; name: string; sort_order: number | null }>("repair_brands", (from, to) =>
      db.from("repair_brands").select("id, name, sort_order").order("id", { ascending: true }).range(from, to),
    ),
    all<{ id: string; name: string }>("spare_part_categories", (from, to) =>
      db.from("spare_part_categories").select("id, name").order("id", { ascending: true }).range(from, to),
    ),
    all<{ id: string; name: string }>("spare_part_quality_tiers", (from, to) =>
      db.from("spare_part_quality_tiers").select("id, name").order("id", { ascending: true }).range(from, to),
    ),
  ]);

  const qty = new Map<string, number>();
  const elsewhere = new Map<string, Partial<Record<CountStoreSlug, number>>>();
  for (const s of stock) {
    if (s.location_id === here) {
      qty.set(s.product_id, s.quantity);
      continue;
    }
    const slug = slugById.get(s.location_id);
    if (!slug) continue;
    const row = elsewhere.get(s.product_id) ?? {};
    row[slug] = s.quantity;
    elsewhere.set(s.product_id, row);
  }
  const counted = new Set(counts.map((c) => c.product_id));
  const brandById = new Map(brands.map((b) => [b.id, b]));
  const modelInfo = new Map<string, { name: string; brand: string; sort: number }>();
  for (const m of models) {
    const brand = brandById.get(m.brand_id);
    if (brand) modelInfo.set(m.name.toLowerCase(), { name: m.name, brand: brand.name, sort: m.sort_order ?? 9999 });
  }
  const categoryName = new Map(categories.map((c) => [c.id, c.name]));
  const tierName = new Map(tiers.map((t) => [t.id, t.name]));

  const spelling = new Map<string, string>();
  const allParts: CountPart[] = products.map((p) => {
    const raw = p.device_model?.trim() || OTHER;
    const info = modelInfo.get(raw.toLowerCase());
    // "iPhone 15 pro max" og "iPhone 15 Pro Max" er samme model.
    const model = info?.name ?? spelling.get(raw.toLowerCase()) ?? raw;
    spelling.set(raw.toLowerCase(), model);
    const colorName = typeof p.attributes?.color === "string" ? p.attributes.color : null;
    return {
      id: p.id,
      title: p.title?.trim() || "Uden navn",
      brand: info?.brand ?? brandFromModelName(model, p.device_brand),
      model,
      category: categoryLabel(p.part_category_id && categoryName.get(p.part_category_id)),
      tier: (p.quality_tier_id && tierName.get(p.quality_tier_id)) || null,
      color: colorName ? { name: colorName, hex: COLOR_HEX[colorName] ?? "#C9CEC9" } : null,
      qty: qty.get(p.id) ?? 0,
      elsewhere: elsewhere.get(p.id) ?? {},
      counted: counted.has(p.id),
    };
  });

  const parts = allParts.filter(
    (p) => p.qty > 0 || p.counted || Object.keys(p.elsewhere).length > 0 || !isLeftoverPart(p.title, p.tier),
  );

  const collator = new Intl.Collator("da", { numeric: true });
  const brandSort = new Map(brands.map((b) => [b.name, b.sort_order ?? 9999]));
  const partsPerBrand = new Map<string, number>();
  const modelsPerBrand = new Map<string, Set<string>>();
  const partsPerCategory = new Map<string, number>();
  for (const p of parts) {
    partsPerBrand.set(p.brand, (partsPerBrand.get(p.brand) ?? 0) + 1);
    if (!modelsPerBrand.has(p.brand)) modelsPerBrand.set(p.brand, new Set());
    modelsPerBrand.get(p.brand)!.add(p.model);
    partsPerCategory.set(p.category, (partsPerCategory.get(p.category) ?? 0) + 1);
  }
  const modelSort = (name: string) => modelInfo.get(name.toLowerCase())?.sort ?? 9999;

  parts.sort(
    (a, b) =>
      collator.compare(a.brand, b.brand) ||
      modelSort(a.model) - modelSort(b.model) ||
      collator.compare(a.model, b.model) ||
      (partsPerCategory.get(b.category) ?? 0) - (partsPerCategory.get(a.category) ?? 0) ||
      collator.compare(a.title, b.title),
  );

  return {
    location: { slug: locationSlug, label: STOCK_LABELS[locationSlug] },
    others: COUNT_STORE_SLUGS.filter((s) => s !== locationSlug).map((slug) => ({ slug, label: STOCK_LABELS[slug] })),
    brands: [...modelsPerBrand.entries()]
      .sort(
        ([a], [b]) =>
          (brandSort.get(a) ?? 9999) - (brandSort.get(b) ?? 9999) || (partsPerBrand.get(b) ?? 0) - (partsPerBrand.get(a) ?? 0),
      )
      .map(([name, set]) => ({
        name,
        models: [...set].sort((a, b) => modelSort(a) - modelSort(b) || collator.compare(a, b)),
      })),
    categories: [...partsPerCategory.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name),
    parts,
  };
}
