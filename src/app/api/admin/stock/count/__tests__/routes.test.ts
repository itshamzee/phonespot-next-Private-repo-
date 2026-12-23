// @vitest-environment node
import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";

const state = vi.hoisted(() => ({
  staff: null as null | Record<string, unknown>,
  client: null as unknown,
  rpc: null as unknown as Mock,
}));

vi.mock("@/lib/auth/require-staff", () => ({ requireStaff: vi.fn(async () => state.staff) }));
vi.mock("@/lib/supabase/client", () => ({ createServerClient: () => state.client }));

import { createFakeDb } from "@/test/fake-supabase";
import { resetLocationCache } from "@/lib/auth/store-scope-server";
import { internMayAccess } from "@/lib/auth/intern-access";
import { GET as LOOKUP } from "../lookup/route";
import { POST as SET } from "../set/route";
import { POST as UNDO } from "../[id]/undo/route";
import { POST as BARCODE } from "../barcode/route";
import { GET as PROGRESS } from "../progress/route";

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const L = { gaagade: uuid(101), slagelse: uuid(102), esbjerg: uuid(103), kontor: uuid(104), vejle: uuid(105), web: uuid(106) };
const COVER = uuid(1);
const PART = uuid(2);
const ARCHIVED = uuid(3);
const COUNT = uuid(50);

const EMPLOYEE = { id: "e", role: "employee", name: "Emil", location_id: L.gaagade, location_slug: "vejle-gaagade" };
const MANAGER = { id: "m", role: "manager", name: "Maja", location_id: L.slagelse, location_slug: "slagelse" };
const OWNER = { id: "o", role: "owner", name: "Ejer", location_id: null, location_slug: null };

let tables: Record<string, Record<string, unknown>[]>;

const product = (id: string, over: Record<string, unknown>) => ({
  id,
  title: "x",
  ean: null,
  barcode: null,
  product_number: null,
  images: [],
  category: "accessory",
  subcategory: "cover",
  repair_only: false,
  is_active: true,
  status: "published",
  cost_price: 1000,
  ...over,
});

beforeEach(() => {
  resetLocationCache();
  tables = {
    locations: [
      { id: L.gaagade, name: "Vejle Gågade", type: "store", slug: "vejle-gaagade" },
      { id: L.slagelse, name: "Slagelse", type: "store", slug: "slagelse" },
      { id: L.esbjerg, name: "Esbjerg", type: "store", slug: "esbjerg" },
      { id: L.kontor, name: "Vejle Kontor", type: "store", slug: "vejle-kontor" },
      { id: L.vejle, name: "Vejle", type: "store", slug: "vejle" },
      { id: L.web, name: "Online", type: "online", slug: "webshop" },
    ],
    sku_products: [
      product(COVER, { title: "Cover iPhone 17", ean: "8721049806737", barcode: "ACC3967", images: ["img.webp"] }),
      product(PART, { title: "Skærm iPhone 17", category: "spare-part", subcategory: "spare-part", repair_only: true, is_active: false, status: "draft" }),
      product(ARCHIVED, { title: "Gammelt cover iPhone 17", barcode: "OLD1", is_active: false, status: "draft" }),
    ],
    sku_stock: [
      { product_id: COVER, location_id: L.gaagade, quantity: 4, reserved_qty: 1 },
      { product_id: COVER, location_id: L.esbjerg, quantity: 7, reserved_qty: 0 },
    ],
    stock_counts: [
      { id: COUNT, product_id: COVER, location_id: L.gaagade, staff_id: "e", previous_qty: 2, counted_qty: 4, delta: 2, note: null, created_at: new Date().toISOString(), undone_at: null },
      { id: uuid(51), product_id: PART, location_id: L.gaagade, staff_id: "e", previous_qty: 0, counted_qty: 0, delta: 0, note: null, created_at: "2026-01-01T10:00:00Z", undone_at: null },
      { id: uuid(52), product_id: PART, location_id: L.slagelse, staff_id: "m", previous_qty: 0, counted_qty: 1, delta: 1, note: null, created_at: new Date().toISOString(), undone_at: null },
    ],
    staff: [{ id: "e", name: "Emil" }, { id: "m", name: "Maja" }],
  };
  state.rpc = vi.fn(async () => ({ data: { count_id: COUNT, previous_qty: 4, counted_qty: 0, delta: -4 }, error: null }));
  state.client = { ...createFakeDb(tables).client, rpc: (...a: unknown[]) => state.rpc(...a) };
  state.staff = EMPLOYEE;
});

const get = (qs: string) => new Request(`http://x/api?${qs}`);
const post = (body?: unknown) =>
  new Request("http://x/api", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body ?? {}) });
const params = (id: string) => ({ params: Promise.resolve({ id }) });
const lookup = async (qs: string) => (await LOOKUP(get(qs))).json();

describe("adgang", () => {
  it("401 uden login på alle ruter", async () => {
    state.staff = null;
    expect((await LOOKUP(get("code=x"))).status).toBe(401);
    expect((await SET(post({ productId: COVER, counted: 1 }))).status).toBe(401);
    expect((await UNDO(post(), params(COUNT))).status).toBe(401);
    expect((await BARCODE(post({ productId: PART, code: "12345678" }))).status).toBe(401);
    expect((await PROGRESS(get(""))).status).toBe(401);
    expect(state.rpc).not.toHaveBeenCalled();
  });

  it("praktikanter har ikke optællingsruterne på deres liste", () => {
    for (const p of ["lookup", "set", "barcode", "progress", `${COUNT}/undo`]) {
      expect(internMayAccess(`/api/admin/stock/count/${p}`, "GET")).toBe(false);
      expect(internMayAccess(`/api/admin/stock/count/${p}`, "POST")).toBe(false);
    }
  });

  it("en medarbejder tæller altid i egen butik, uanset hvad klienten sender", async () => {
    const res = await SET(post({ productId: COVER, counted: 0, locationSlug: "esbjerg", note: " tom hylde " }));
    expect(res.status).toBe(201);
    expect(state.rpc).toHaveBeenCalledWith("stock_count_set", {
      p_product_id: COVER,
      p_location_id: L.gaagade,
      p_counted: 0,
      p_staff_id: "e",
      p_note: "tom hylde",
    });
    expect(await res.json()).toEqual({
      countId: COUNT,
      previousQty: 4,
      countedQty: 0,
      delta: -4,
      location: { slug: "vejle-gaagade", label: "Vejle Gågade" },
    });
  });

  it("ejeren skal vælge en butik med lager", async () => {
    state.staff = OWNER;
    for (const locationSlug of [undefined, "webshop", "vejle", "nope"]) {
      expect((await SET(post({ productId: COVER, counted: 1, locationSlug }))).status).toBe(400);
    }
    expect((await LOOKUP(get("code=ACC3967"))).status).toBe(400);
    expect((await PROGRESS(get(""))).status).toBe(400);
    expect(state.rpc).not.toHaveBeenCalled();
    expect((await SET(post({ productId: COVER, counted: 1, locationSlug: "esbjerg" }))).status).toBe(201);
    expect(state.rpc.mock.calls[0][1]).toMatchObject({ p_location_id: L.esbjerg, p_staff_id: "o" });
  });

  it("medarbejder uden butik med lager får 403", async () => {
    state.staff = { ...EMPLOYEE, location_slug: null };
    expect((await SET(post({ productId: COVER, counted: 1, locationSlug: "esbjerg" }))).status).toBe(403);
  });
});

describe("opslag", () => {
  it("finder på ean, stregkode og varenummer, uanset store/små bogstaver", async () => {
    for (const code of ["8721049806737", "acc3967"]) {
      const body = await lookup(`code=${code}`);
      expect(body.candidates.map((c: { id: string }) => c.id)).toEqual([COVER]);
    }
  });

  it("viser antal her, i de andre butikker og seneste optælling, men ingen kostpris til medarbejdere", async () => {
    const body = await lookup("code=ACC3967");
    expect(body.canSeeCost).toBe(false);
    expect(body.candidates[0]).toMatchObject({
      itemType: "accessory",
      image: "img.webp",
      quantity: 4,
      reserved: 1,
      costPrice: null,
      lastCount: { countedQty: 4, previousQty: 2, staffName: "Emil" },
    });
    expect(body.candidates[0].others).toEqual([
      { slug: "vejle-kontor", label: "Vejle Kontor", quantity: 0 },
      { slug: "esbjerg", label: "Esbjerg", quantity: 7 },
      { slug: "slagelse", label: "Slagelse", quantity: 0 },
    ]);
  });

  it("managere får kostprisen", async () => {
    state.staff = MANAGER;
    const body = await lookup("code=ACC3967");
    expect(body.candidates[0].costPrice).toBe(1000);
  });

  it("navnesøgning har inaktive reservedele med, men ikke arkiveret tilbehør", async () => {
    const body = await lookup("q=iphone 17");
    expect(body.candidates.map((c: { id: string }) => c.id).sort()).toEqual([COVER, PART]);
    expect((await lookup("code=OLD1")).candidates).toEqual([]);
  });

  it("kræver præcis én af code og q", async () => {
    expect((await LOOKUP(get(""))).status).toBe(400);
    expect((await LOOKUP(get("code=a&q=bb"))).status).toBe(400);
  });
});

describe("skrivefejl fra databasen", () => {
  const fail = (message: string) => {
    state.rpc = vi.fn(async () => ({ data: null, error: { message } }));
  };

  it("oversætter reserveret lager til dansk 409", async () => {
    fail("pos:stock_below_reserved:2");
    const res = await SET(post({ productId: COVER, counted: 1 }));
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({
      code: "stock_below_reserved",
      error: "2 stk. er reserveret til reparationssager. Antallet kan ikke være lavere.",
    });
  });

  it("fortryd: allerede fortrudt, forældet og anden butik", async () => {
    for (const [message, status] of [
      ["pos:count_already_undone", 409],
      ["pos:count_superseded", 409],
      ["transfer:forbidden_location", 403],
    ] as const) {
      fail(message);
      expect((await UNDO(post(), params(COUNT))).status).toBe(status);
    }
    expect((await UNDO(post(), params("abc"))).status).toBe(404);
  });

  it("ukendte fejl lækker ikke SQL", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    fail('relation "stock_counts" does not exist');
    const res = await SET(post({ productId: COVER, counted: 1 }));
    expect(res.status).toBe(500);
    expect((await res.json()).error).toBe("Optællingen kunne ikke gemmes");
    vi.restoreAllMocks();
  });

  it("afviser ugyldige tal", async () => {
    for (const counted of [-1, 1.5, "3", undefined]) {
      expect((await SET(post({ productId: COVER, counted }))).status).toBe(400);
    }
    expect(state.rpc).not.toHaveBeenCalled();
  });
});

describe("tilknyt stregkode", () => {
  const ean = (id: string) => tables.sku_products.find((p) => p.id === id)!.ean;

  it("gemmer koden på en vare uden EAN", async () => {
    const res = await BARCODE(post({ productId: PART, code: " 5701234567890 " }));
    expect(await res.json()).toEqual({ productId: PART, ean: "5701234567890" });
    expect(ean(PART)).toBe("5701234567890");
  });

  it("overskriver ikke en eksisterende EAN", async () => {
    const res = await BARCODE(post({ productId: COVER, code: "5701234567890" }));
    expect((await res.json()).code).toBe("has_ean");
    expect(ean(COVER)).toBe("8721049806737");
  });

  it("afviser en kode en anden vare bruger, også en arkiveret", async () => {
    for (const code of ["8721049806737", "ACC3967", "old1"]) {
      const res = await BARCODE(post({ productId: PART, code }));
      expect(res.status).toBe(409);
      expect((await res.json()).code).toBe("code_in_use");
    }
    expect(ean(PART)).toBeNull();
  });
});

describe("fremdrift", () => {
  it("tæller forskellige varer i dag og i alt for egen butik", async () => {
    const body = await (await PROGRESS(get("locationSlug=slagelse"))).json();
    expect(body).toMatchObject({ location: { slug: "vejle-gaagade" }, countedToday: 1, countedTotal: 2 });
    expect(body.recent).toHaveLength(2);
    expect(body.recent[0]).toMatchObject({ countId: COUNT, title: "Cover iPhone 17", staffName: "Emil", undoneAt: null });
  });
});
