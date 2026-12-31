import { createServerClient } from "@/lib/supabase/client";
import type { StaffIdentity } from "@/lib/auth/require-staff";
import { isOwner, locationIdForSlug, normalizeScopeSlug, staffStoreSlug } from "@/lib/auth/store-scope";
import { loadLocationIndex } from "@/lib/auth/store-scope-server";
import { copenhagenDateString, copenhagenDayBounds } from "@/lib/pos/copenhagen";
import { TransferError } from "@/lib/transfers/errors";
import type { DraftKind } from "./count-schemas";
import { COUNT_STORE_SLUGS, STOCK_LABELS, canSeeCost, isCountStore, searchTokens, type CountStoreSlug } from "./rules";

/**
 * Optælling pr. butik (server). Antallet sættes atomisk i stock_count_set; her
 * ligger opslaget (stregkode/søgning), butiksafgrænsningen og oversættelsen af
 * databasefejl. Typerne er svarformatet fra /api/admin/stock/count/* — klienten
 * må kun importere dem med `import type`.
 */

type Db = ReturnType<typeof createServerClient>;

export const LOOKUP_LIMIT = 25;
export const RECENT_LIMIT = 20;

export type CountLocation = { slug: CountStoreSlug; label: string };

export type LastCount = {
  countedQty: number;
  previousQty: number;
  /** ISO-tidspunkt. */
  createdAt: string;
  staffName: string | null;
};

export type CountCandidate = {
  id: string;
  title: string;
  itemType: "accessory" | "part";
  ean: string | null;
  barcode: string | null;
  productNumber: string | null;
  image: string | null;
  /** Antal i den butik der tælles i. */
  quantity: number;
  /** Heraf reserveret til reparationssager; der kan ikke tælles lavere end det. */
  reserved: number;
  /** De øvrige butikslagre. */
  others: { slug: CountStoreSlug; label: string; quantity: number }[];
  /** Seneste ikke-fortrudte optælling i butikken. */
  lastCount: LastCount | null;
  /** øre; altid null uden ret til kostpriser. */
  costPrice: number | null;
};

export type LookupResult = {
  location: CountLocation;
  canSeeCost: boolean;
  candidates: CountCandidate[];
  /** Der var flere end LOOKUP_LIMIT træf; bed om en skarpere søgning. */
  truncated: boolean;
};

export type CountChange = { countId: string; previousQty: number; countedQty: number; delta: number };
export type SetCountResult = CountChange & { location: CountLocation };

export type AttachBarcodeResult = { productId: string; ean: string };

export type RecentCount = {
  countId: string;
  productId: string;
  title: string;
  previousQty: number;
  countedQty: number;
  delta: number;
  note: string | null;
  staffName: string | null;
  createdAt: string;
  undoneAt: string | null;
};

export type CountProgress = {
  location: CountLocation;
  /** Forskellige varer talt i dag (dansk tid), uden fortrudte. */
  countedToday: number;
  /** Forskellige varer talt i butikken i alt, uden fortrudte. */
  countedTotal: number;
  recent: RecentCount[];
};

const location = (slug: CountStoreSlug): CountLocation => ({ slug, label: STOCK_LABELS[slug] });

/**
 * Hvilken butik tælles der i? Ejeren skal angive den. Alle andre tæller ALTID i
 * egen butik; det klienten sender, ignoreres.
 */
export function resolveCountLocation(
  staff: Pick<StaffIdentity, "role" | "location_slug">,
  requested?: string | null,
): CountStoreSlug {
  if (isOwner(staff)) {
    const slug = normalizeScopeSlug(requested);
    if (!slug) throw new TransferError("location_required", "Vælg en butik", 400);
    if (!isCountStore(slug)) throw new TransferError("not_countable", "Butikken har intet lager, der tælles op", 400);
    return slug;
  }
  const own = staffStoreSlug(staff);
  if (!own || !isCountStore(own)) {
    throw new TransferError("forbidden_location", "Din bruger er ikke tilknyttet en butik med lager", 403);
  }
  return own;
}

async function locationId(slug: CountStoreSlug): Promise<string> {
  const id = locationIdForSlug(await loadLocationIndex(), slug);
  if (!id) throw new TransferError("location_not_found", "Butikken findes ikke", 404);
  return id;
}

/* ------------------------------ fejl ------------------------------ */

const RPC_ERRORS: Record<string, { status: number; message: (detail?: string) => string }> = {
  location_not_found: { status: 404, message: () => "Butikken findes ikke" },
  online_location: { status: 400, message: () => "Webshoppen har intet lager, der tælles op" },
  invalid_count: { status: 400, message: () => "Antallet skal være et helt tal fra 0 til 100.000" },
  sku_not_found: { status: 404, message: () => "Varen findes ikke" },
  stock_below_reserved: {
    status: 409,
    message: (d) => `${d ?? "Nogle"} stk. er reserveret til reparationssager. Antallet kan ikke være lavere.`,
  },
  stock_would_go_negative: {
    status: 409,
    message: () => "Kan ikke fortrydes: varerne er solgt eller flyttet siden. Tæl varen op igen.",
  },
  count_not_found: { status: 404, message: () => "Optællingen findes ikke" },
  count_already_undone: { status: 409, message: () => "Optællingen er allerede fortrudt" },
  count_superseded: {
    status: 409,
    message: () => "Varen er talt op igen siden. Fortryd den nyeste først, eller tæl den op på ny.",
  },
  staff_not_found: { status: 403, message: () => "Medarbejderen er ikke aktiv" },
  forbidden_location: { status: 403, message: () => "Du kan kun tælle op i din egen butik" },
  forbidden_role: { status: 403, message: () => "Din bruger må ikke tælle lager op" },
};

/** pos:<kode>[:<detalje>] / transfer:<kode> -> dansk fejl. Ukendte bliver 500 uden at lække SQL. */
export function countError(fallback: string, error: { message?: string } | null | undefined): TransferError {
  const m = /(?:pos|transfer):([a-z_]+)(?::([^\n]*))?/.exec(error?.message ?? "");
  const entry = m ? RPC_ERRORS[m[1]] : undefined;
  if (m && entry) return new TransferError(m[1], entry.message(m[2]?.trim() || undefined), entry.status);
  console.error("[stock-count]", fallback, error);
  return new TransferError("internal", fallback, 500);
}

type RpcChange = { count_id: string; previous_qty: number; counted_qty: number; delta: number };

const toChange = (d: RpcChange): CountChange => ({
  countId: d.count_id,
  previousQty: d.previous_qty,
  countedQty: d.counted_qty,
  delta: d.delta,
});

/* ------------------------------ opslag ------------------------------ */

type ProductRow = {
  id: string;
  title: string | null;
  ean: string | null;
  barcode: string | null;
  product_number: string | null;
  images: string[] | null;
  category: string | null;
  subcategory: string | null;
  repair_only: boolean | null;
  is_active: boolean | null;
  status: string | null;
  attributes?: { needs_review?: boolean } | null;
  cost_price?: number | null;
};

const PRODUCT_COLUMNS =
  "id, title, ean, barcode, product_number, images, category, subcategory, repair_only, is_active, status, attributes";

const CODE_COLUMNS = ["ean", "barcode", "product_number"] as const;

/** Scannere og indtastninger: store/små bogstaver og UPC-A kontra EAN-13 med foranstillet 0. */
export function codeVariants(raw: string): string[] {
  const code = raw.trim();
  if (!code || /["\\]/.test(code)) return [];
  const out = new Set([code, code.toUpperCase(), code.toLowerCase()]);
  if (/^\d{12}$/.test(code)) out.add(`0${code}`);
  if (/^0\d{12}$/.test(code)) out.add(code.slice(1));
  return [...out];
}

function isPart(p: ProductRow): boolean {
  return p.repair_only === true || p.subcategory === "spare-part" || p.category === "spare-part";
}

/**
 * Reservedele er inaktive med vilje og tælles med; inaktivt tilbehør er arkiveret.
 * Undtagelsen er kladder oprettet under optælling (needs_review): de er inaktive, så de
 * hverken kan sælges i kassen eller på webshoppen, før ejeren har sat pris på dem.
 */
function isCountable(p: ProductRow): boolean {
  return isPart(p) || p.attributes?.needs_review === true || (p.is_active !== false && p.status !== "archived");
}

export async function findByCode(db: Db, columns: string, code: string): Promise<ProductRow[]> {
  const variants = codeVariants(code);
  if (variants.length === 0) return [];
  const results = await Promise.all(
    CODE_COLUMNS.map((column) => db.from("sku_products").select(columns).in(column, variants).limit(LOOKUP_LIMIT + 1)),
  );
  const found = new Map<string, ProductRow>();
  for (const { data, error } of results) {
    if (error) throw new Error(`product lookup failed: ${error.message}`);
    for (const p of (data ?? []) as unknown as ProductRow[]) found.set(p.id, p);
  }
  return [...found.values()];
}

async function findByTitle(db: Db, columns: string, raw: string): Promise<ProductRow[]> {
  const tokens = searchTokens(raw);
  if (tokens.length === 0) return [];
  let query = db
    .from("sku_products")
    .select(columns)
    .or("is_active.eq.true,repair_only.eq.true,category.eq.spare-part,subcategory.eq.spare-part,attributes->>needs_review.eq.true")
    .order("title", { ascending: true })
    .limit(LOOKUP_LIMIT + 1);
  for (const t of tokens) query = query.ilike("title", `%${t}%`);
  const { data, error } = await query;
  if (error) throw new Error(`product search failed: ${error.message}`);
  return (data ?? []) as unknown as ProductRow[];
}

async function staffNames(db: Db, ids: string[]): Promise<Map<string, string | null>> {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return new Map();
  const { data, error } = await db.from("staff").select("id, name").in("id", unique);
  if (error) throw new Error(`staff lookup failed: ${error.message}`);
  return new Map((data ?? []).map((s) => [s.id as string, (s.name as string | null) ?? null]));
}

type CountRow = {
  id: string;
  product_id: string;
  staff_id: string;
  previous_qty: number;
  counted_qty: number;
  delta: number;
  note: string | null;
  created_at: string;
  undone_at: string | null;
};

const COUNT_COLUMNS = "id, product_id, staff_id, previous_qty, counted_qty, delta, note, created_at, undone_at";

/**
 * Find varen der skal tælles: `code` matcher ean/stregkode/varenummer præcist,
 * `query` søger i titlen. Flere træf er muligt (dubletkoder findes).
 */
export async function lookupForCount(
  staff: Pick<StaffIdentity, "role">,
  input: { code?: string | null; query?: string | null; locationSlug: CountStoreSlug },
  db: Db = createServerClient(),
): Promise<LookupResult> {
  const cost = canSeeCost(staff);
  const columns = cost ? `${PRODUCT_COLUMNS}, cost_price` : PRODUCT_COLUMNS;
  const here = await locationId(input.locationSlug);

  const matches = (
    input.code ? await findByCode(db, columns, input.code) : await findByTitle(db, columns, input.query ?? "")
  ).filter(isCountable);
  const truncated = matches.length > LOOKUP_LIMIT;
  const products = matches.slice(0, LOOKUP_LIMIT);
  const result = { location: location(input.locationSlug), canSeeCost: cost, truncated };
  if (products.length === 0) return { ...result, candidates: [] };

  const ids = products.map((p) => p.id);
  const [stockRes, countRes, index] = await Promise.all([
    db.from("sku_stock").select("product_id, location_id, quantity, reserved_qty").in("product_id", ids),
    db
      .from("stock_counts")
      .select(COUNT_COLUMNS)
      .eq("location_id", here)
      .in("product_id", ids)
      .is("undone_at", null)
      .order("created_at", { ascending: false })
      .limit(500),
    loadLocationIndex(),
  ]);
  if (stockRes.error) throw new Error(`sku_stock lookup failed: ${stockRes.error.message}`);
  if (countRes.error) throw new Error(`stock_counts lookup failed: ${countRes.error.message}`);

  const stock = (stockRes.data ?? []) as { product_id: string; location_id: string; quantity: number; reserved_qty: number | null }[];
  const last = new Map<string, CountRow>();
  for (const c of (countRes.data ?? []) as unknown as CountRow[]) {
    if (!last.has(c.product_id)) last.set(c.product_id, c);
  }
  const names = await staffNames(db, [...last.values()].map((c) => c.staff_id));

  const candidates = products.map((p): CountCandidate => {
    const at = (id: string | undefined) => stock.find((s) => s.product_id === p.id && s.location_id === id);
    const mine = at(here);
    const count = last.get(p.id);
    return {
      id: p.id,
      title: p.title?.trim() || "Uden navn",
      itemType: isPart(p) ? "part" : "accessory",
      ean: p.ean || null,
      barcode: p.barcode || null,
      productNumber: p.product_number || null,
      image: p.images?.[0] ?? null,
      quantity: mine?.quantity ?? 0,
      reserved: mine?.reserved_qty ?? 0,
      others: COUNT_STORE_SLUGS.filter((s) => s !== input.locationSlug).map((s) => ({
        slug: s,
        label: STOCK_LABELS[s],
        quantity: at(index.idBySlug[s])?.quantity ?? 0,
      })),
      lastCount: count
        ? {
            countedQty: count.counted_qty,
            previousQty: count.previous_qty,
            createdAt: count.created_at,
            staffName: names.get(count.staff_id) ?? null,
          }
        : null,
      costPrice: cost ? (p.cost_price ?? null) : null,
    };
  });
  return { ...result, candidates };
}

/* ------------------------------ skrivninger ------------------------------ */

export async function setCount(
  staff: Pick<StaffIdentity, "id">,
  input: { productId: string; locationSlug: CountStoreSlug; counted: number; note?: string | null },
  db: Db = createServerClient(),
): Promise<SetCountResult> {
  const id = await locationId(input.locationSlug);
  const { data, error } = await db.rpc("stock_count_set", {
    p_product_id: input.productId,
    p_location_id: id,
    p_counted: input.counted,
    p_staff_id: staff.id,
    p_note: input.note ?? null,
  });
  if (error || !data) throw countError("Optællingen kunne ikke gemmes", error);
  return { ...toChange(data as RpcChange), location: location(input.locationSlug) };
}

/** Butikstjekket ligger i stock_count_undo (optællingens butik mod medarbejderens). */
export async function undoCount(
  staff: Pick<StaffIdentity, "id">,
  countId: string,
  db: Db = createServerClient(),
): Promise<CountChange> {
  const { data, error } = await db.rpc("stock_count_undo", { p_count_id: countId, p_staff_id: staff.id });
  if (error || !data) throw countError("Optællingen kunne ikke fortrydes", error);
  return toChange(data as RpcChange);
}

/** Gem en scannet kode som varens EAN — kun hvis varen ingen har, og ingen anden vare bruger koden. */
export async function attachBarcode(
  productId: string,
  rawCode: string,
  db: Db = createServerClient(),
): Promise<AttachBarcodeResult> {
  const code = rawCode.trim();
  const { data: product, error } = await db.from("sku_products").select("id, ean").eq("id", productId).maybeSingle();
  if (error) throw new Error(`product lookup failed: ${error.message}`);
  if (!product) throw new TransferError("sku_not_found", "Varen findes ikke", 404);
  const current = (product.ean as string | null) ?? null;
  if (current === code) return { productId, ean: code };
  const hasEan = () => new TransferError("has_ean", "Varen har allerede en EAN-kode", 409);
  if (current?.trim()) throw hasEan();

  const other = (await findByCode(db, "id, title", code)).find((p) => p.id !== productId);
  if (other) {
    throw new TransferError("code_in_use", `Koden bruges allerede af: ${other.title ?? "en anden vare"}`, 409);
  }

  // Betinget opdatering, så en samtidig skrivning ikke overskrives.
  const update = db.from("sku_products").update({ ean: code }).eq("id", productId);
  const { data: written, error: writeError } = await (current === null ? update.is("ean", null) : update.eq("ean", current))
    .select("id")
    .maybeSingle();
  if (writeError) throw new Error(`barcode update failed: ${writeError.message}`);
  if (!written) throw hasEan();
  return { productId, ean: code };
}

/* ------------------------------ fremdrift ------------------------------ */

const PAGE = 1000;

export async function countProgress(
  locationSlug: CountStoreSlug,
  db: Db = createServerClient(),
  now: Date = new Date(),
): Promise<CountProgress> {
  const here = await locationId(locationSlug);
  const day = copenhagenDayBounds(copenhagenDateString(now));
  const from = Date.parse(day.startIso);
  const to = Date.parse(day.endIso);

  const total = new Set<string>();
  const today = new Set<string>();
  // Supabase giver højst 1000 rækker pr. kald.
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await db
      .from("stock_counts")
      .select("id, product_id, created_at")
      .eq("location_id", here)
      .is("undone_at", null)
      .order("id", { ascending: true })
      .range(offset, offset + PAGE - 1);
    if (error) throw new Error(`stock_counts lookup failed: ${error.message}`);
    const rows = (data ?? []) as { product_id: string; created_at: string }[];
    for (const r of rows) {
      total.add(r.product_id);
      const at = Date.parse(r.created_at);
      if (at >= from && at < to) today.add(r.product_id);
    }
    if (rows.length < PAGE) break;
  }

  const { data, error } = await db
    .from("stock_counts")
    .select(COUNT_COLUMNS)
    .eq("location_id", here)
    .order("created_at", { ascending: false })
    .limit(RECENT_LIMIT);
  if (error) throw new Error(`stock_counts lookup failed: ${error.message}`);
  const rows = (data ?? []) as unknown as CountRow[];

  const titles = new Map<string, string>();
  if (rows.length > 0) {
    const products = await db
      .from("sku_products")
      .select("id, title")
      .in("id", [...new Set(rows.map((r) => r.product_id))]);
    if (products.error) throw new Error(`product lookup failed: ${products.error.message}`);
    for (const p of products.data ?? []) titles.set(p.id as string, (p.title as string | null) ?? "");
  }
  const names = await staffNames(db, rows.map((r) => r.staff_id));

  return {
    location: location(locationSlug),
    countedToday: today.size,
    countedTotal: total.size,
    recent: rows.map((r) => ({
      countId: r.id,
      productId: r.product_id,
      title: titles.get(r.product_id) || "Uden navn",
      previousQty: r.previous_qty,
      countedQty: r.counted_qty,
      delta: r.delta,
      note: r.note,
      staffName: names.get(r.staff_id) ?? null,
      createdAt: r.created_at,
      undoneAt: r.undone_at,
    })),
  };
}

/* ------------------------------ ny vare under optælling ------------------------------ */

export type CreateDraftResult = SetCountResult & { productId: string; title: string };

const DRAFT_SUBCATEGORY: Record<Exclude<DraftKind, "skaerm" | "batteri">, string> = {
  cover: "cover",
  glas: "screen_protector",
  oplader: "charger",
  kabel: "cable",
  andet: "other",
};

/**
 * Opret en vare, der ikke fandtes, og tæl den op i samme hug. Varen bliver en INAKTIV KLADDE:
 * ikke udgivet på webshoppen, ikke i kassen, ingen pris, ikke lagersalg. Skærme og batterier oprettes som
 * reservedele til reparation (samme form som de øvrige dele). Mærket attributes.needs_review,
 * så ejeren kan finde dem og sætte pris og kostpris bagefter.
 */
export async function createDraftForCount(
  staff: Pick<StaffIdentity, "id">,
  input: { kind: DraftKind; title: string; code?: string | null; counted: number; locationSlug: CountStoreSlug },
  db: Db = createServerClient(),
): Promise<CreateDraftResult> {
  const code = input.code?.trim() || null;
  if (code) {
    const taken = (await findByCode(db, "id, title", code))[0];
    if (taken) throw new TransferError("code_in_use", `Koden bruges allerede af: ${taken.title ?? "en anden vare"}`, 409);
  }
  const part = input.kind === "skaerm" || input.kind === "batteri";
  const isGtin = code !== null && /^\d{8,14}$/.test(code);
  const row = {
    title: input.title.trim(),
    ean: isGtin ? code : null,
    barcode: code !== null && !isGtin ? code : null,
    selling_price: 0,
    status: "draft",
    always_in_stock: false,
    category: part ? "spare-part" : "accessory",
    subcategory: part ? "spare-part" : DRAFT_SUBCATEGORY[input.kind as keyof typeof DRAFT_SUBCATEGORY],
    repair_only: part,
    // Inaktiv, til ejeren har sat pris: en kladde til 0 kr. må ikke kunne sælges nogen steder.
    is_active: false,
    attributes: { created_from: "optaelling", needs_review: true, kind: input.kind },
  };
  const { data, error } = await db.from("sku_products").insert(row).select("id, title").single();
  if (error || !data) {
    console.error("[stock-count] draft create failed", error);
    throw new TransferError("internal", "Varen kunne ikke oprettes", 500);
  }
  try {
    const change = await setCount(staff, { productId: data.id as string, locationSlug: input.locationSlug, counted: input.counted }, db);
    return { ...change, productId: data.id as string, title: data.title as string };
  } catch (err) {
    // Uden optælling er kladden bare støj: fjern den igen, så et nyt forsøg ikke giver dubletter.
    await db.from("sku_products").delete().eq("id", data.id);
    throw err;
  }
}
