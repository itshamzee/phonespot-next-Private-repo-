// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  staff: null as null | Record<string, unknown>,
  client: null as unknown,
}));

vi.mock("@/lib/auth/require-staff", () => ({ requireStaff: vi.fn(async () => state.staff) }));
vi.mock("@/lib/supabase/client", () => ({ createServerClient: () => state.client }));

import { createFakeDb } from "@/test/fake-supabase";
import { resetLocationCache } from "@/lib/auth/store-scope-server";
import { internMayAccess } from "@/lib/auth/intern-access";
import { GET as SUMMARY } from "../route";
import { GET as LIST } from "../list/route";
import { GET as EXPORT } from "../export/route";
import { PATCH as COST } from "../cost/route";

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const L = { gaagade: uuid(101), slagelse: uuid(102), esbjerg: uuid(103), kontor: uuid(104), vejle: uuid(105), web: uuid(106) };
const COVER = uuid(1);
const GLAS = uuid(2);

const EMPLOYEE = { id: "e", role: "employee", name: "Emil", location_id: L.slagelse, location_slug: "slagelse" };
const MANAGER = { id: "m", role: "manager", name: "Maja", location_id: L.slagelse, location_slug: "slagelse" };
const OWNER = { id: "o", role: "owner", name: "Ejer", location_id: null, location_slug: null };

let tables: Record<string, Record<string, unknown>[]>;

const product = (id: string, title: string, cost: number | null) => ({
  id,
  title,
  ean: null,
  barcode: null,
  category: "accessory",
  subcategory: "cover",
  repair_only: false,
  is_active: true,
  status: "published",
  always_in_stock: false,
  cost_price: cost,
  selling_price: 9900,
  sale_price: null,
  attributes: {},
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
    sku_products: [product(COVER, "Cover", 1000), product(GLAS, "Glas", null)],
    sku_stock: [
      { product_id: COVER, location_id: L.slagelse, quantity: 3 },
      { product_id: COVER, location_id: L.esbjerg, quantity: 2 },
      { product_id: GLAS, location_id: L.esbjerg, quantity: 4 },
    ],
    stock_counts: [],
    devices: [
      { id: "d1", location_id: L.slagelse, purchase_price: 100000, source: null, status: "listed" },
      { id: "d2", location_id: L.slagelse, purchase_price: 100000, source: "foxway", status: "listed" },
    ],
    staff: [],
  };
  state.client = createFakeDb(tables).client;
  state.staff = OWNER;
});

const get = (qs = "") => new Request(`http://x/api?${qs}`);
const patch = (body: unknown) =>
  new Request("http://x/api", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const calls = () => [
  SUMMARY(get()),
  LIST(get("kind=missing-cost")),
  EXPORT(get()),
  COST(patch({ productId: COVER, costPriceOere: 500 })),
];
const cover = () => tables.sku_products[0];

describe("adgang", () => {
  it("401 uden login", async () => {
    state.staff = null;
    for (const res of await Promise.all(calls())) expect(res.status).toBe(401);
  });

  it("403 for medarbejdere på alle ruter, og intet skrives", async () => {
    state.staff = EMPLOYEE;
    for (const res of await Promise.all(calls())) expect(res.status).toBe(403);
    expect(cover().cost_price).toBe(1000);
  });

  it("praktikanter har ikke ruterne på deres liste", () => {
    for (const p of ["", "/list", "/export", "/cost"]) {
      expect(internMayAccess(`/api/admin/stock/valuation${p}`, "GET")).toBe(false);
      expect(internMayAccess(`/api/admin/stock/valuation${p}`, "PATCH")).toBe(false);
    }
  });

  it("403 for en manager uden butik", async () => {
    state.staff = { ...MANAGER, location_slug: null };
    for (const res of await Promise.all(calls())) expect(res.status).toBe(403);
  });
});

describe("butiksafgrænsning", () => {
  it("ejeren ser alle fire lagre; Foxway-enheder tæller ikke", async () => {
    const body = await (await SUMMARY(get())).json();
    expect(body.locations.map((l: { slug: string }) => l.slug)).toEqual(["vejle-kontor", "vejle-gaagade", "esbjerg", "slagelse"]);
    expect(body.total).toMatchObject({ units: 9, costValueOere: 5000, missingCost: { products: 1, units: 4 } });
    expect(body.locations[3].devices.count).toBe(1);
  });

  it("manageren får kun egen butik, uanset hvad der bedes om", async () => {
    state.staff = MANAGER;
    const body = await (await SUMMARY(get("store=alle"))).json();
    expect(body.locations.map((l: { slug: string }) => l.slug)).toEqual(["slagelse"]);
    expect(body.other).toEqual([]);
    expect(body.total.units).toBe(3);

    const list = await (await LIST(get("kind=not-counted&locationSlug=esbjerg"))).json();
    expect(list.rows.map((r: { slug: string }) => r.slug)).toEqual(["slagelse"]);

    const res = await EXPORT(get("locationSlug=esbjerg"));
    expect(res.headers.get("content-disposition")).toMatch(/filename="lagervaerdi-slagelse-\d{4}-\d{2}-\d{2}\.csv"/);
    const csv = await res.text();
    expect(csv).toContain("Slagelse");
    expect(csv).not.toContain("Esbjerg");
  });

  it("ejeren kan filtrere på butik, og ukendte værdier afvises", async () => {
    const list = await (await LIST(get("kind=missing-cost&locationSlug=esbjerg"))).json();
    expect(list).toMatchObject({ kind: "missing-cost", total: 1, page: 1, perPage: 50 });
    expect((await LIST(get("kind=missing-cost&locationSlug=nope"))).status).toBe(400);
    expect((await LIST(get("kind=alt"))).status).toBe(400);
    const res = await EXPORT(get());
    expect(res.headers.get("content-type")).toContain("text/csv");
    expect(res.headers.get("content-disposition")).toContain("lagervaerdi-alle-butikker-");
  });

  it("henter over 1000 rækker i sider", async () => {
    tables.sku_products = Array.from({ length: 1200 }, (_, i) => product(uuid(1000 + i), `Vare ${i}`, 100));
    tables.sku_stock = tables.sku_products.map((p) => ({ product_id: p.id, location_id: L.slagelse, quantity: 1 }));
    const body = await (await SUMMARY(get())).json();
    expect(body.total).toMatchObject({ units: 1200, products: 1200, costValueOere: 120000 });
  });
});

describe("kostpris", () => {
  it("afviser ugyldige værdier uden at skrive", async () => {
    for (const body of [
      { productId: COVER, costPriceOere: -1 },
      { productId: COVER, costPriceOere: 12.5 },
      { productId: COVER, costPriceOere: 100_000_001 },
      { productId: COVER, costPriceOere: "100" },
      { productId: "x", costPriceOere: 100 },
      {},
    ]) {
      expect((await COST(patch(body))).status).toBe(400);
    }
    expect(cover().cost_price).toBe(1000);
  });

  it("gemmer som manuel kostpris", async () => {
    const res = await COST(patch({ productId: COVER, costPriceOere: 2450 }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ productId: COVER, costPriceOere: 2450 });
    expect(cover()).toMatchObject({ cost_price: 2450, cost_source: "manual", cost_ref: null });
    expect(cover().cost_updated_at).toEqual(expect.any(String));
  });

  it("manageren kan kun rette varer i egen butik", async () => {
    state.staff = MANAGER;
    expect((await COST(patch({ productId: GLAS, costPriceOere: 100 }))).status).toBe(404);
    expect(tables.sku_products[1].cost_price).toBeNull();
    expect((await COST(patch({ productId: COVER, costPriceOere: 100 }))).status).toBe(200);
  });

  it("404 for en ukendt vare", async () => {
    expect((await COST(patch({ productId: uuid(999), costPriceOere: 100 }))).status).toBe(404);
  });
});
