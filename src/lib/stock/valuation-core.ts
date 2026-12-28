/**
 * Lagerværdi pr. butik: rene beregninger uden I/O. Alle beløb er i øre.
 * Opslagene ligger i valuation.ts; klienten må kun importere typerne herfra
 * med `import type`.
 *
 * Regler:
 *  - Fyldtal (9999 på gamle "altid på lager"-varer) tæller hverken i antal, værdi,
 *    "ikke talt" eller forskelle. Er varen talt op, er antallet rigtigt og tæller med.
 *  - Arkiveret tilbehør kan ikke tælles op og holdes ude af antal og værdi, men
 *    rapporteres også. Reservedele er inaktive med vilje og tæller altid med; det
 *    samme gør kladder fra optællingen, der venter på gennemgang (needs_review).
 *  - Kostpris null eller 0 er "mangler": varen tæller i antal, men ikke i værdi.
 *  - Fortrudte optællinger findes ikke.
 *  - Alle værdier regnes med varens nuværende kostpris.
 */

import type { ScopeSlug } from "@/lib/auth/store-scope";
import { STOCK_LABELS, isCountStore, isFillerQty, searchTokens } from "./rules";

export type ValueType = "accessory" | "part";
export const VALUE_TYPE_LABELS: Record<ValueType, string> = { accessory: "Tilbehør", part: "Reservedel" };

export const LIST_KINDS = ["missing-cost", "not-counted", "drafts", "differences"] as const;
export type ListKind = (typeof LIST_KINDS)[number];

export const LIST_PER_PAGE = 50;

/* ------------------------------ rådata ------------------------------ */

export type ValueProduct = {
  id: string;
  title: string | null;
  ean: string | null;
  barcode: string | null;
  category: string | null;
  subcategory: string | null;
  repair_only: boolean | null;
  is_active: boolean | null;
  status: string | null;
  always_in_stock: boolean | null;
  cost_price: number | null;
  selling_price: number | null;
  sale_price: number | null;
  attributes: Record<string, unknown> | null;
};

export type ValueStock = { productId: string; slug: ScopeSlug; quantity: number };

export type ValueCount = {
  id: string;
  productId: string;
  slug: ScopeSlug;
  staffId: string;
  previousQty: number;
  countedQty: number;
  delta: number;
  createdAt: string;
  undoneAt: string | null;
};

export type ValueDevice = { slug: ScopeSlug; purchaseOere: number | null };

export type ValuationSnapshot = {
  products: ValueProduct[];
  stock: ValueStock[];
  counts: ValueCount[];
  devices: ValueDevice[];
  staffNames: Map<string, string | null>;
};

/* ------------------------------ svartyper ------------------------------ */

export type Quantity = { units: number; products: number };

export type CountStatus = {
  /** Forskellige varer talt i butikken (i totalen: vare/butik-par). */
  countedProducts: number;
  /** Varer med lager i butikken, der aldrig er talt der. */
  neverCounted: number;
  lastCountAt: string | null;
  lastCountBy: string | null;
  /** Summen af forskelle fra optællingerne, stk. */
  netUnits: number;
  /** Samme til kostpris, kun for varer med kostpris. */
  netCostOere: number;
  /** Stk. af forskellen (absolut), der ikke kan værdisættes. */
  netUnitsWithoutCost: number;
};

export type ValuationFigures = {
  accessories: Quantity;
  parts: Quantity;
  units: number;
  products: number;
  costValueOere: number;
  /** Lagerværdien delt på varetype (samme sum som costValueOere). */
  valueByType: { accessory: number; part: number };
  missingCost: Quantity;
  accessorySaleValueOere: number;
  /** null for lagre der ikke tælles op (webshop, gammel Vejle). */
  count: CountStatus | null;
  excluded: { alwaysInStockRows: number; alwaysInStockUnits: number; archivedRows: number; archivedUnits: number };
  devices: { count: number; purchaseValueOere: number; missingPurchasePrice: number };
};

export type LocationValuation = ValuationFigures & { slug: ScopeSlug; label: string };

export type ValuationSummary = {
  isOwner: boolean;
  /** De optalte lagre (ejer: alle fire; manager: egen butik). */
  locations: LocationValuation[];
  /** Webshop og gammel Vejle, når der står noget på dem. Ikke med i totalen. */
  other: LocationValuation[];
  total: ValuationFigures;
};

export type ListProduct = {
  productId: string;
  title: string;
  type: ValueType;
  code: string | null;
};

export type LocationQuantity = { slug: ScopeSlug; label: string; quantity: number };

export type MissingCostRow = ListProduct & { quantity: number; locations: LocationQuantity[] };

export type NotCountedRow = ListProduct & { slug: ScopeSlug; label: string; quantity: number };

export type DraftRow = ListProduct & {
  costPriceOere: number | null;
  sellingPriceOere: number | null;
  locations: (LocationQuantity & { countedQty: number | null })[];
};

export type DifferenceRow = ListProduct & {
  countId: string;
  slug: ScopeSlug;
  label: string;
  previousQty: number;
  countedQty: number;
  delta: number;
  valueOere: number | null;
  createdAt: string;
  staffName: string | null;
};

export type ListRows = {
  "missing-cost": MissingCostRow;
  "not-counted": NotCountedRow;
  drafts: DraftRow;
  differences: DifferenceRow;
};

export type ListPage<K extends ListKind = ListKind> = {
  kind: K;
  rows: ListRows[K][];
  total: number;
  page: number;
  perPage: number;
};

export type ListFilter = { slugs: readonly ScopeSlug[]; type?: ValueType | null; q?: string | null };

/* ------------------------------ regler pr. vare ------------------------------ */

export function valueType(p: Pick<ValueProduct, "repair_only" | "category" | "subcategory">): ValueType {
  return p.repair_only === true || p.subcategory === "spare-part" || p.category === "spare-part" ? "part" : "accessory";
}

/** "Altid på lager" siger kun, at varen kan bestilles hjem; det er selve tallet, der afslører et fyldtal. */
export function isFiller(p: Pick<ValueProduct, "always_in_stock">, quantity: number): boolean {
  return p.always_in_stock === true && isFillerQty(quantity);
}

export function exclusionOf(p: ValueProduct, quantity: number): "always_in_stock" | "archived" | null {
  if (isFiller(p, quantity)) return "always_in_stock";
  if (valueType(p) === "accessory" && !needsReview(p) && (p.is_active === false || p.status === "archived")) return "archived";
  return null;
}

export function needsReview(p: Pick<ValueProduct, "attributes">): boolean {
  const flag = p.attributes?.needs_review;
  return flag === true || flag === "true";
}

export function costOf(p: Pick<ValueProduct, "cost_price">): number | null {
  return p.cost_price !== null && p.cost_price > 0 ? p.cost_price : null;
}

export function sellingOf(p: Pick<ValueProduct, "selling_price" | "sale_price">): number {
  const full = p.selling_price ?? 0;
  return p.sale_price !== null && p.sale_price < full ? p.sale_price : full;
}

const listProduct = (p: ValueProduct): ListProduct => ({
  productId: p.id,
  title: p.title?.trim() || "Uden navn",
  type: valueType(p),
  code: p.ean || p.barcode || null,
});

const pair = (productId: string, slug: string) => `${productId}|${slug}`;

const byId = (products: ValueProduct[]) => new Map(products.map((p) => [p.id, p]));

/** Nyeste ikke-fortrudte optælling pr. vare og butik. */
function latestCounts(counts: ValueCount[]): Map<string, ValueCount> {
  const out = new Map<string, ValueCount>();
  for (const c of counts) {
    if (c.undoneAt) continue;
    const key = pair(c.productId, c.slug);
    const current = out.get(key);
    if (!current || Date.parse(c.createdAt) > Date.parse(current.createdAt)) out.set(key, c);
  }
  return out;
}

/** Lagerrækker med antal, der tæller med (ikke fyldtal og ikke arkiveret). */
function valuedStock(snapshot: ValuationSnapshot, slugs: readonly ScopeSlug[]) {
  const products = byId(snapshot.products);
  const out: { product: ValueProduct; slug: ScopeSlug; quantity: number }[] = [];
  for (const s of snapshot.stock) {
    const product = products.get(s.productId);
    if (!product || s.quantity <= 0 || !slugs.includes(s.slug) || exclusionOf(product, s.quantity)) continue;
    out.push({ product, slug: s.slug, quantity: s.quantity });
  }
  return out;
}

/* ------------------------------ sammendrag ------------------------------ */

function figures(snapshot: ValuationSnapshot, slugs: readonly ScopeSlug[]): ValuationFigures {
  const products = byId(snapshot.products);
  const latest = latestCounts(snapshot.counts);
  const sets = { accessory: new Set<string>(), part: new Set<string>(), missing: new Set<string>() };
  const units = { accessory: 0, part: 0, missing: 0 };
  let costValueOere = 0;
  const valueByType = { accessory: 0, part: 0 };
  let accessorySaleValueOere = 0;
  let neverCounted = 0;

  for (const { product, slug, quantity } of valuedStock(snapshot, slugs)) {
    const type = valueType(product);
    sets[type].add(product.id);
    units[type] += quantity;
    const cost = costOf(product);
    if (cost === null) {
      sets.missing.add(product.id);
      units.missing += quantity;
    } else {
      costValueOere += quantity * cost;
      valueByType[type] += quantity * cost;
    }
    if (type === "accessory") accessorySaleValueOere += quantity * sellingOf(product);
    if (isCountStore(slug) && !latest.has(pair(product.id, slug))) neverCounted += 1;
  }

  const excluded = { alwaysInStockRows: 0, alwaysInStockUnits: 0, archivedRows: 0, archivedUnits: 0 };
  for (const s of snapshot.stock) {
    const product = products.get(s.productId);
    if (!product || s.quantity <= 0 || !slugs.includes(s.slug)) continue;
    const reason = exclusionOf(product, s.quantity);
    if (reason === "always_in_stock") {
      excluded.alwaysInStockRows += 1;
      excluded.alwaysInStockUnits += s.quantity;
    } else if (reason === "archived") {
      excluded.archivedRows += 1;
      excluded.archivedUnits += s.quantity;
    }
  }

  let count: CountStatus | null = null;
  const countSlugs = slugs.filter(isCountStore);
  if (countSlugs.length > 0) {
    const inScope = snapshot.counts.filter((c) => !c.undoneAt && (countSlugs as readonly ScopeSlug[]).includes(c.slug));
    let netUnits = 0;
    let netCostOere = 0;
    let netUnitsWithoutCost = 0;
    let last: ValueCount | null = null;
    for (const c of inScope) {
      if (!last || Date.parse(c.createdAt) > Date.parse(last.createdAt)) last = c;
      const product = products.get(c.productId);
      // Forskellen på en fyldtalsvare (9999 -> 3) siger intet om svind.
      if (!product || isFiller(product, c.previousQty)) continue;
      netUnits += c.delta;
      const cost = costOf(product);
      if (cost === null) netUnitsWithoutCost += Math.abs(c.delta);
      else netCostOere += c.delta * cost;
    }
    count = {
      countedProducts: new Set(inScope.map((c) => pair(c.productId, c.slug))).size,
      neverCounted,
      lastCountAt: last?.createdAt ?? null,
      lastCountBy: last ? (snapshot.staffNames.get(last.staffId) ?? null) : null,
      netUnits,
      netCostOere,
      netUnitsWithoutCost,
    };
  }

  const devices = snapshot.devices.filter((d) => slugs.includes(d.slug));
  return {
    accessories: { units: units.accessory, products: sets.accessory.size },
    parts: { units: units.part, products: sets.part.size },
    units: units.accessory + units.part,
    products: sets.accessory.size + sets.part.size,
    costValueOere,
    valueByType,
    missingCost: { units: units.missing, products: sets.missing.size },
    accessorySaleValueOere,
    count,
    excluded,
    devices: {
      count: devices.length,
      purchaseValueOere: devices.reduce((sum, d) => sum + (d.purchaseOere ?? 0), 0),
      missingPurchasePrice: devices.filter((d) => !d.purchaseOere).length,
    },
  };
}

const hasContent = (f: ValuationFigures) =>
  f.units > 0 || f.devices.count > 0 || f.excluded.alwaysInStockRows > 0 || f.excluded.archivedRows > 0;

export function buildSummary(
  snapshot: ValuationSnapshot,
  input: { isOwner: boolean; slugs: readonly ScopeSlug[]; otherSlugs?: readonly ScopeSlug[] },
): ValuationSummary {
  const at = (slug: ScopeSlug): LocationValuation => ({ slug, label: STOCK_LABELS[slug], ...figures(snapshot, [slug]) });
  return {
    isOwner: input.isOwner,
    locations: input.slugs.map(at),
    other: (input.otherSlugs ?? []).map(at).filter(hasContent),
    total: figures(snapshot, input.slugs),
  };
}

/* ------------------------------ lister ------------------------------ */

function matches(product: ValueProduct, filter: ListFilter): boolean {
  if (filter.type && valueType(product) !== filter.type) return false;
  const tokens = searchTokens(filter.q);
  if (tokens.length === 0) return true;
  const text = [product.title, product.ean, product.barcode].filter(Boolean).join(" ").toLowerCase();
  return tokens.every((t) => text.includes(t));
}

const byTitle = (a: ListProduct, b: ListProduct) => a.title.localeCompare(b.title, "da") || a.productId.localeCompare(b.productId);

const order = (filter: ListFilter, slug: ScopeSlug) => filter.slugs.indexOf(slug);

export function listMissingCost(snapshot: ValuationSnapshot, filter: ListFilter): MissingCostRow[] {
  const rows = new Map<string, MissingCostRow>();
  for (const { product, slug, quantity } of valuedStock(snapshot, filter.slugs)) {
    if (costOf(product) !== null || !matches(product, filter)) continue;
    const row = rows.get(product.id) ?? { ...listProduct(product), quantity: 0, locations: [] };
    row.quantity += quantity;
    row.locations.push({ slug, label: STOCK_LABELS[slug], quantity });
    rows.set(product.id, row);
  }
  for (const row of rows.values()) row.locations.sort((a, b) => order(filter, a.slug) - order(filter, b.slug));
  return [...rows.values()].sort((a, b) => b.quantity - a.quantity || byTitle(a, b));
}

export function listNotCounted(snapshot: ValuationSnapshot, filter: ListFilter): NotCountedRow[] {
  const latest = latestCounts(snapshot.counts);
  return valuedStock(snapshot, filter.slugs)
    .filter(({ product, slug }) => isCountStore(slug) && !latest.has(pair(product.id, slug)) && matches(product, filter))
    .map(({ product, slug, quantity }) => ({ ...listProduct(product), slug, label: STOCK_LABELS[slug], quantity }))
    .sort((a, b) => order(filter, a.slug) - order(filter, b.slug) || byTitle(a, b));
}

/**
 * Kladder oprettet under optællingen. `includeUntouched` (ejeren uden butiksfilter)
 * tager også kladder med, som hverken har optælling eller lager i de viste butikker.
 */
export function listDrafts(snapshot: ValuationSnapshot, filter: ListFilter & { includeUntouched?: boolean }): DraftRow[] {
  const latest = latestCounts(snapshot.counts);
  const stock = new Map(snapshot.stock.map((s) => [pair(s.productId, s.slug), s.quantity]));
  const out: DraftRow[] = [];
  for (const product of snapshot.products) {
    if (!needsReview(product) || !matches(product, filter)) continue;
    const locations = filter.slugs.flatMap((slug) => {
      const count = latest.get(pair(product.id, slug));
      const quantity = stock.get(pair(product.id, slug)) ?? 0;
      if (!count && quantity <= 0) return [];
      return [{ slug, label: STOCK_LABELS[slug], quantity, countedQty: count?.countedQty ?? null }];
    });
    if (locations.length === 0 && !filter.includeUntouched) continue;
    out.push({
      ...listProduct(product),
      costPriceOere: costOf(product),
      sellingPriceOere: sellingOf(product) > 0 ? sellingOf(product) : null,
      locations,
    });
  }
  return out.sort(byTitle);
}

/** Optællinger med forskel, størst antal først (ved lige antal: størst værdi). */
export function listDifferences(snapshot: ValuationSnapshot, filter: ListFilter): DifferenceRow[] {
  const products = byId(snapshot.products);
  const out: DifferenceRow[] = [];
  for (const c of snapshot.counts) {
    if (c.undoneAt || c.delta === 0 || !filter.slugs.includes(c.slug)) continue;
    const product = products.get(c.productId);
    if (!product || isFiller(product, c.previousQty) || !matches(product, filter)) continue;
    const cost = costOf(product);
    out.push({
      ...listProduct(product),
      countId: c.id,
      slug: c.slug,
      label: STOCK_LABELS[c.slug],
      previousQty: c.previousQty,
      countedQty: c.countedQty,
      delta: c.delta,
      valueOere: cost === null ? null : c.delta * cost,
      createdAt: c.createdAt,
      staffName: snapshot.staffNames.get(c.staffId) ?? null,
    });
  }
  return out.sort(
    (a, b) =>
      Math.abs(b.delta) - Math.abs(a.delta) ||
      Math.abs(b.valueOere ?? 0) - Math.abs(a.valueOere ?? 0) ||
      Date.parse(b.createdAt) - Date.parse(a.createdAt),
  );
}

export function paginate<T>(rows: T[], page: number, perPage = LIST_PER_PAGE): { rows: T[]; total: number; page: number; perPage: number } {
  const pages = Math.max(1, Math.ceil(rows.length / perPage));
  const current = Math.min(pages, Math.max(1, Math.floor(page) || 1));
  return { rows: rows.slice((current - 1) * perPage, current * perPage), total: rows.length, page: current, perPage };
}

/* ------------------------------ CSV ------------------------------ */

const CSV_HEADER = ["Vare", "Type", "Stregkode", "Butik", "Antal", "Kostpris", "Lagerværdi", "Salgspris", "Sidst talt", "Talt af"];

/** Øre til "1234,50" uden tusindtalsseparator, så Excel læser det som tal. */
function csvAmount(oere: number | null): string {
  return oere === null ? "" : (oere / 100).toFixed(2).replace(".", ",");
}

function csvWhen(iso: string): string {
  return new Intl.DateTimeFormat("da-DK", {
    timeZone: "Europe/Copenhagen",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
    .format(new Date(iso))
    .replace(/\./g, (m, i) => (i < 6 ? "-" : ":"))
    .replace(",", "");
}

/** Tekstfelt: ingen formler fra varenavne, og anførselstegn hvor semikolon m.m. kræver det. */
function csvText(v: string): string {
  const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[;"\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** Lange talkoder ville Excel vise som 8,72E+12; ="..." holder dem som tekst. */
function csvCode(code: string | null): string {
  if (!code) return "";
  return /^\d{12,}$/.test(code) ? `="${code}"` : csvText(code);
}

/** Én række pr. vare og butik med lager; samme varer som indgår i tallene på siden. */
export function toValuationCsv(snapshot: ValuationSnapshot, slugs: readonly ScopeSlug[]): string {
  const latest = latestCounts(snapshot.counts);
  const rows = valuedStock(snapshot, slugs)
    .sort(
      (a, b) =>
        slugs.indexOf(a.slug) - slugs.indexOf(b.slug) || byTitle(listProduct(a.product), listProduct(b.product)),
    )
    .map(({ product, slug, quantity }) => {
      const item = listProduct(product);
      const cost = costOf(product);
      const count = latest.get(pair(product.id, slug));
      const selling = sellingOf(product);
      return [
        csvText(item.title),
        VALUE_TYPE_LABELS[item.type],
        csvCode(item.code),
        csvText(STOCK_LABELS[slug]),
        String(quantity),
        csvAmount(cost),
        csvAmount(cost === null ? null : cost * quantity),
        csvAmount(selling > 0 ? selling : null),
        count ? csvWhen(count.createdAt) : "",
        count ? csvText(snapshot.staffNames.get(count.staffId) ?? "") : "",
      ];
    });
  return "\uFEFF" + [CSV_HEADER, ...rows].map((r) => r.join(";")).join("\r\n");
}
