import { SCOPE_LABELS, isOwner, normalizeScopeSlug, type ScopeSlug, type ScopedStaff, type StoreScope } from "@/lib/auth/store-scope";

/**
 * Butikker der har kolonner (qty_<slug>, min_<slug>) i viewet stock_overview
 * (20261223100000_stock_counts.sql), i visningsrækkefølge.
 */
export const STOCK_VIEW_SLUGS: readonly ScopeSlug[] = [
  "vejle-kontor",
  "vejle-gaagade",
  "esbjerg",
  "slagelse",
  "vejle",
  "webshop",
];

/** De fysiske lagre der tælles op. "vejle" (gammel butiksprofil) og webshoppen tælles ikke. */
export const COUNT_STORE_SLUGS = ["vejle-kontor", "vejle-gaagade", "esbjerg", "slagelse"] as const satisfies readonly ScopeSlug[];
export type CountStoreSlug = (typeof COUNT_STORE_SLUGS)[number];

export function isCountStore(v: unknown): v is CountStoreSlug {
  return (COUNT_STORE_SLUGS as readonly unknown[]).includes(v);
}

/** Butiksnavne i lagersammenhæng: som topbjælken, men den gamle Vejle-profil er markeret. */
export const STOCK_LABELS: Record<ScopeSlug, string> = { ...SCOPE_LABELS, vejle: "Vejle (gammel)" };

/** Kolonnenavnet i viewet: qty_vejle_gaagade, min_vejle_kontor osv. */
export function stockColumn(prefix: "qty" | "min", slug: ScopeSlug): string {
  return `${prefix}_${slug.replaceAll("-", "_")}`;
}

/**
 * Fyldtal: gamle "altid på lager"-varer står med 9999 (minus solgte), så de aldrig løb tør.
 * Alt derunder er et rigtigt antal, også når varen kan bestilles hjem (always_in_stock).
 * Databasen bruger samme grænse i sku_is_counted (20261228100000).
 */
export const FILLER_QTY = 9000;

export function isFillerQty(quantity: number): boolean {
  return quantity >= FILLER_QTY;
}

export type ItemType = "serievare" | "reservedel" | "tilbehoer";

export type OverviewRow = {
  rowKey: string;
  kind: "sku" | "device";
  skuProductId: string | null;
  templateId: string | null;
  storage: string | null;
  grade: string | null;
  name: string;
  itemType: ItemType;
  vatScheme: "brugtmoms" | "regular";
  /** øre; null når medarbejderen ikke må se kostpriser (fjernes på serveren). */
  costPrice: number | null;
  price: number | null;
  priceMax: number | null;
  /** Kan bestilles hjem og sælges på webshoppen uden lager. Siger intet om, hvad butikkerne har. */
  alwaysInStock: boolean;
  qty: Record<ScopeSlug, number>;
  min: Record<ScopeSlug, number | null>;
  inTransit: number;
  /** Kun tilbehør/reservedele; altid null for enhedsgrupper. */
  ean: string | null;
  barcode: string | null;
  image: string | null;
  /** Deltypens navn i databasen (kun reservedele), fx "Skærm" eller "Bagcover". */
  category: string | null;
};

export type OverviewResult = { rows: OverviewRow[]; total: number; page: number; perPage: number; canSeeCost: boolean };

/** Kostpriser er kun for ejer og manager. */
export function canSeeCost(staff: Pick<ScopedStaff, "role">): boolean {
  return staff.role === "owner" || staff.role === "manager";
}

/** Kan medarbejderen modtage varer (varemodtagelse)? */
export function canReceiveGoods(staff: Pick<ScopedStaff, "role">): boolean {
  return staff.role === "owner" || staff.role === "manager";
}

/**
 * "Min butik" til Kun-<butik>-vælgeren og Anmod-knappen: medarbejderens egen butik;
 * for ejeren den butik der er valgt i topbjælken (null på 'alle').
 */
export function myStoreSlug(staff: ScopedStaff, scope: StoreScope): ScopeSlug | null {
  if (isOwner(staff)) return scope !== "alle" && scope !== "ingen" ? scope : null;
  return normalizeScopeSlug(staff.location_slug);
}

/** Gør en brugerindtastning ufarlig i et PostgREST-filter (ingen komma, parenteser, jokertegn). */
export function searchTokens(raw: string | null | undefined): string[] {
  return (raw ?? "")
    .toLowerCase()
    .replace(/[,()%*\\:"']/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 6);
}

/** Er antallet under butikkens minimumsniveau? (tilbehør/reservedele med min. sat) */
export function isLow(row: Pick<OverviewRow, "qty" | "min">, slug: ScopeSlug): boolean {
  const min = row.min[slug];
  if (min === null || min <= 0) return false;
  return row.qty[slug] < min;
}

/** Hvor kan "Anmod" tilbyde varer fra? Butikker (ikke min egen) med lager. */
export function requestSources(row: Pick<OverviewRow, "qty">, mine: ScopeSlug): ScopeSlug[] {
  // Den gamle Vejle-profil er afløst af Kontor og Gågade og kan ikke sende varer.
  return STOCK_VIEW_SLUGS.filter((s) => s !== mine && s !== "vejle" && row.qty[s] > 0);
}

/** Vis Anmod-knappen når en anden butik har lager — også selv om min butik har noget i forvejen. */
export function canRequestRow(row: Pick<OverviewRow, "qty">, mine: ScopeSlug | null): boolean {
  if (!mine) return false;
  return requestSources(row, mine).length > 0;
}
