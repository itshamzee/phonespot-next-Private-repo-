import { createServerClient } from "@/lib/supabase/client";
import type { StaffIdentity } from "@/lib/auth/require-staff";
import { SCOPE_SLUGS, isOwner, normalizeScopeSlug, staffStoreSlug, type ScopeSlug } from "@/lib/auth/store-scope";
import { loadLocationIndex } from "@/lib/auth/store-scope-server";
import { TransferError } from "@/lib/transfers/errors";
import { COUNT_STORE_SLUGS, canSeeCost } from "./rules";
import {
  buildSummary,
  listDifferences,
  listDrafts,
  listMissingCost,
  listNotCounted,
  paginate,
  toValuationCsv,
  type ListKind,
  type ListPage,
  type ValuationSnapshot,
  type ValuationSummary,
  type ValueCount,
  type ValueProduct,
  type ValueType,
} from "./valuation-core";

/**
 * Lagerværdi (server). Kostpriser og lagerværdi er kun for ejer og manager, og en
 * manager ser altid kun sin egen butik; det håndhæves her, så siden og alle ruter
 * deler samme regel. Beregningerne ligger i valuation-core.ts.
 */

type Db = ReturnType<typeof createServerClient>;
type Viewer = Pick<StaffIdentity, "role" | "location_slug">;

/** Webshop og den gamle Vejle-profil vises for ejeren, men tæller ikke med i totalen. */
const OTHER_SLUGS: readonly ScopeSlug[] = SCOPE_SLUGS.filter((s) => !(COUNT_STORE_SLUGS as readonly ScopeSlug[]).includes(s));

export type ValuationScope = {
  isOwner: boolean;
  /** Butikken der er afgrænset til; null = ejerens samlede overblik (de fire optalte lagre). */
  locationSlug: ScopeSlug | null;
  slugs: readonly ScopeSlug[];
};

/** Hvilke butikker må medarbejderen se? Managerens ønske om en anden butik ignoreres. */
export function resolveValuationScope(staff: Viewer, requested?: string | null): ValuationScope {
  if (!canSeeCost(staff)) {
    throw new TransferError("forbidden_role", "Kun managere og ejere kan se lagerværdien.", 403);
  }
  if (isOwner(staff)) {
    const raw = requested?.trim();
    if (!raw || raw === "alle") return { isOwner: true, locationSlug: null, slugs: COUNT_STORE_SLUGS };
    const slug = normalizeScopeSlug(raw);
    if (!slug) throw new TransferError("location_not_found", "Butikken findes ikke", 400);
    return { isOwner: true, locationSlug: slug, slugs: [slug] };
  }
  const own = staffStoreSlug(staff);
  if (!own) throw new TransferError("forbidden_location", "Din bruger er ikke tilknyttet en butik", 403);
  return { isOwner: false, locationSlug: own, slugs: [own] };
}

/* ------------------------------ opslag ------------------------------ */

// PostgREST giver højst 1000 rækker pr. kald.
const PAGE = 1000;

/**
 * `expectedPages` henter de første sider samtidig i stedet for efter hinanden. Er den
 * sidste af dem fuld, fortsættes der side for side, så intet mistes, hvis tabellen vokser.
 */
async function readAll<T>(
  what: string,
  page: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>,
  expectedPages = 1,
): Promise<T[]> {
  const out: T[] = [];
  let start = 0;
  if (expectedPages > 1) {
    const first = await Promise.all(Array.from({ length: expectedPages }, (_, i) => page(i * PAGE, (i + 1) * PAGE - 1)));
    for (const { data, error } of first) {
      if (error) throw new Error(`${what} lookup failed: ${error.message}`);
      out.push(...((data ?? []) as T[]));
    }
    const last = (first[first.length - 1].data ?? []) as T[];
    if (last.length < PAGE) return out;
    start = expectedPages * PAGE;
  }
  for (let from = start; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw new Error(`${what} lookup failed: ${error.message}`);
    const rows = (data ?? []) as T[];
    out.push(...rows);
    if (rows.length < PAGE) return out;
  }
}

const PRODUCT_COLUMNS =
  "id, title, ean, barcode, category, subcategory, repair_only, is_active, status, always_in_stock, cost_price, selling_price, sale_price, attributes";

type StockDbRow = { product_id: string; location_id: string; quantity: number };
type CountDbRow = {
  id: string;
  product_id: string;
  location_id: string;
  staff_id: string;
  previous_qty: number;
  counted_qty: number;
  delta: number;
  created_at: string;
  undone_at: string | null;
};
type DeviceDbRow = { id: string; location_id: string; purchase_price: number | null; source: string | null };

/** Varekartoteket er på ca. 3.400 rækker; fem sider samtidig dækker det med luft. */
const PRODUCT_PAGES = 5;

async function loadSnapshot(
  slugs: readonly ScopeSlug[],
  db: Db,
  need: { devices?: boolean; staffNames?: boolean } = {},
): Promise<ValuationSnapshot> {
  const wantDevices = need.devices !== false;
  const wantNames = need.staffNames !== false;
  const index = await loadLocationIndex();
  const ids = slugs.map((s) => index.idBySlug[s]).filter((id): id is string => !!id);
  const slugOf = (id: string) => index.slugById[id];

  const [products, stock, counts, devices] = await Promise.all([
    readAll<ValueProduct>("sku_products", (from, to) =>
      db.from("sku_products").select(PRODUCT_COLUMNS).order("id", { ascending: true }).range(from, to),
      PRODUCT_PAGES,
    ),
    readAll<StockDbRow>("sku_stock", (from, to) =>
      db
        .from("sku_stock")
        .select("product_id, location_id, quantity")
        .in("location_id", ids)
        // Rækker med 0 tæller hverken i værdi eller lister.
        .gt("quantity", 0)
        .order("product_id", { ascending: true })
        .order("location_id", { ascending: true })
        .range(from, to),
    ),
    readAll<CountDbRow>("stock_counts", (from, to) =>
      db
        .from("stock_counts")
        .select("id, product_id, location_id, staff_id, previous_qty, counted_qty, delta, created_at, undone_at")
        .in("location_id", ids)
        .is("undone_at", null)
        .order("id", { ascending: true })
        .range(from, to),
    ),
    wantDevices
      ? readAll<DeviceDbRow>("devices", (from, to) =>
          db
            .from("devices")
            .select("id, location_id, purchase_price, source")
            .eq("status", "listed")
            .in("location_id", ids)
            .order("id", { ascending: true })
            .range(from, to),
        )
      : Promise.resolve([] as DeviceDbRow[]),
  ]);

  const staffIds = wantNames ? [...new Set(counts.map((c) => c.staff_id))] : [];
  const staffNames = new Map<string, string | null>();
  if (staffIds.length > 0) {
    const { data, error } = await db.from("staff").select("id, name").in("id", staffIds);
    if (error) throw new Error(`staff lookup failed: ${error.message}`);
    for (const s of data ?? []) staffNames.set(s.id as string, (s.name as string | null) ?? null);
  }

  return {
    products,
    stock: stock.map((s) => ({ productId: s.product_id, slug: slugOf(s.location_id), quantity: s.quantity })),
    counts: counts.map(
      (c): ValueCount => ({
        id: c.id,
        productId: c.product_id,
        slug: slugOf(c.location_id),
        staffId: c.staff_id,
        previousQty: c.previous_qty,
        countedQty: c.counted_qty,
        delta: c.delta,
        createdAt: c.created_at,
        undoneAt: c.undone_at,
      }),
    ),
    // Foxway-enheder ligger ikke fysisk i butikken (samme udeladelse som i stock_overview).
    devices: devices
      .filter((d) => d.source !== "foxway")
      .map((d) => ({ slug: slugOf(d.location_id), purchaseOere: d.purchase_price })),
    staffNames,
  };
}

/* ------------------------------ læsninger ------------------------------ */

export async function loadValuation(staff: Viewer, db: Db = createServerClient()): Promise<ValuationSummary> {
  const scope = resolveValuationScope(staff);
  const otherSlugs = scope.isOwner ? OTHER_SLUGS : [];
  const snapshot = await loadSnapshot([...scope.slugs, ...otherSlugs], db);
  return buildSummary(snapshot, { isOwner: scope.isOwner, slugs: scope.slugs, otherSlugs });
}

/**
 * Sidens første visning: tallene og første side af "mangler indkøbspris" bygget af
 * samme opslag, så browseren ikke skal hente det hele én gang til.
 */
export async function loadValuationPage(
  staff: Viewer,
  requestedStore: string | null,
  db: Db = createServerClient(),
): Promise<{ summary: ValuationSummary; store: string; initialList: ListPage }> {
  const scope = resolveValuationScope(staff);
  const otherSlugs = scope.isOwner ? OTHER_SLUGS : [];
  const all = [...scope.slugs, ...otherSlugs];
  const snapshot = await loadSnapshot(all, db);
  const summary = buildSummary(snapshot, { isOwner: scope.isOwner, slugs: scope.slugs, otherSlugs });
  const picked = scope.isOwner ? normalizeScopeSlug(requestedStore ?? "") : null;
  const store = picked && all.includes(picked) ? picked : "alle";
  const slugs = scope.isOwner ? (store === "alle" ? scope.slugs : [store as ScopeSlug]) : scope.slugs;
  const initialList: ListPage = { kind: "missing-cost", ...paginate(listMissingCost(snapshot, { slugs }), 1) };
  return { summary, store, initialList };
}

export async function loadValuationList(
  staff: Viewer,
  input: { kind: ListKind; locationSlug?: string | null; type?: ValueType | null; q?: string | null; page?: number },
  db: Db = createServerClient(),
): Promise<ListPage> {
  const scope = resolveValuationScope(staff, input.locationSlug);
  // Listerne bruger ikke enheder, og kun forskelle viser, hvem der talte.
  const snapshot = await loadSnapshot(scope.slugs, db, { devices: false, staffNames: input.kind === "differences" });
  const filter = { slugs: scope.slugs, type: input.type, q: input.q };
  const rows =
    input.kind === "missing-cost"
      ? listMissingCost(snapshot, filter)
      : input.kind === "not-counted"
        ? listNotCounted(snapshot, filter)
        : input.kind === "drafts"
          ? listDrafts(snapshot, { ...filter, includeUntouched: scope.locationSlug === null })
          : listDifferences(snapshot, filter);
  return { kind: input.kind, ...paginate<(typeof rows)[number]>(rows, input.page ?? 1) };
}

export async function exportValuationCsv(
  staff: Viewer,
  requested: string | null,
  db: Db = createServerClient(),
): Promise<{ csv: string; locationSlug: ScopeSlug | null }> {
  const scope = resolveValuationScope(staff, requested);
  const snapshot = await loadSnapshot(scope.slugs, db);
  return { csv: toValuationCsv(snapshot, scope.slugs), locationSlug: scope.locationSlug };
}

/* ------------------------------ kostpris ------------------------------ */

export type CostUpdate = { productId: string; costPriceOere: number };

/**
 * Sæt varens kostpris i hånden, samme felter som ved varemodtagelse (cost_source
 * 'manual', så Foneday-synkroniseringen ikke overskriver den). Kostprisen er fælles
 * for alle butikker; en manager kan kun rette varer, der har lager eller er talt i
 * egen butik.
 */
export async function setCostPrice(staff: Viewer, input: CostUpdate, db: Db = createServerClient()): Promise<CostUpdate> {
  const scope = resolveValuationScope(staff);
  const notFound = () => new TransferError("sku_not_found", "Varen findes ikke", 404);

  if (!scope.isOwner) {
    const here = (await loadLocationIndex()).idBySlug[scope.slugs[0]];
    if (!here) throw notFound();
    const [stock, counts] = await Promise.all(
      (["sku_stock", "stock_counts"] as const).map((table) =>
        db.from(table).select("product_id").eq("product_id", input.productId).eq("location_id", here).limit(1),
      ),
    );
    if (stock.error || counts.error) throw new Error(`cost scope lookup failed: ${(stock.error ?? counts.error)?.message}`);
    if (!stock.data?.length && !counts.data?.length) throw notFound();
  }

  const now = new Date().toISOString();
  const { data, error } = await db
    .from("sku_products")
    .update({ cost_price: input.costPriceOere, cost_source: "manual", cost_ref: null, cost_updated_at: now, updated_at: now })
    .eq("id", input.productId)
    .select("id")
    .maybeSingle();
  if (error) throw new Error(`cost update failed: ${error.message}`);
  if (!data) throw notFound();
  return input;
}
