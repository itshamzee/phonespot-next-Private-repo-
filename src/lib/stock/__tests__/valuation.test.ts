// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  buildSummary,
  listDifferences,
  listDrafts,
  listMissingCost,
  listNotCounted,
  paginate,
  toValuationCsv,
  type ValuationSnapshot,
  type ValueCount,
  type ValueProduct,
} from "../valuation-core";
import { COUNT_STORE_SLUGS } from "../rules";

const product = (id: string, over: Partial<ValueProduct> = {}): ValueProduct => ({
  id,
  title: id,
  ean: null,
  barcode: null,
  category: "accessory",
  subcategory: "cover",
  repair_only: false,
  is_active: true,
  status: "published",
  always_in_stock: false,
  cost_price: 1000,
  selling_price: 9900,
  sale_price: null,
  attributes: null,
  ...over,
});

const count = (id: string, productId: string, over: Partial<ValueCount> = {}): ValueCount => ({
  id,
  productId,
  slug: "slagelse",
  staffId: "s1",
  previousQty: 0,
  countedQty: 0,
  delta: 0,
  createdAt: "2026-12-22T13:00:00Z",
  undoneAt: null,
  ...over,
});

const snapshot = (): ValuationSnapshot => ({
  products: [
    product("cover", { title: "Cover", ean: "8721049806737", sale_price: 7900 }),
    product("glas", { title: "Glas", cost_price: null }),
    product("nul", { title: "Nulpris", cost_price: 0 }),
    product("skaerm", { title: "Skærm", category: "spare-part", subcategory: "spare-part", repair_only: true, is_active: false, status: "draft", cost_price: 20000 }),
    product("fyld", { title: "Fyldtal", always_in_stock: true }),
    product("gammel", { title: "Arkiveret", is_active: false }),
    product("ny", { title: "Ny kladde", cost_price: null, selling_price: 0, is_active: false, status: "draft", attributes: { created_from: "optaelling", needs_review: true } }),
  ],
  stock: [
    { productId: "cover", slug: "slagelse", quantity: 3 },
    { productId: "cover", slug: "esbjerg", quantity: 2 },
    { productId: "glas", slug: "slagelse", quantity: 5 },
    { productId: "nul", slug: "esbjerg", quantity: 1 },
    { productId: "skaerm", slug: "slagelse", quantity: 1 },
    { productId: "fyld", slug: "slagelse", quantity: 9999 },
    { productId: "gammel", slug: "slagelse", quantity: 4 },
    { productId: "ny", slug: "slagelse", quantity: 2 },
    { productId: "cover", slug: "vejle", quantity: 50 },
  ],
  counts: [
    count("c1", "cover", { previousQty: 5, countedQty: 3, delta: -2 }),
    count("c2", "glas", { delta: 7, countedQty: 7, undoneAt: "2026-12-22T14:00:00Z", createdAt: "2026-12-23T09:00:00Z", staffId: "s2" }),
    count("c3", "ny", { delta: 2, countedQty: 2, createdAt: "2026-12-22T15:00:00Z", staffId: "s2" }),
    count("c4", "fyld", { previousQty: 9999, countedQty: 3, delta: -9996 }),
    count("c5", "skaerm", { slug: "esbjerg", previousQty: 1, countedQty: 0, delta: -1 }),
  ],
  devices: [
    { slug: "slagelse", purchaseOere: 150000 },
    { slug: "slagelse", purchaseOere: null },
  ],
  staffNames: new Map([
    ["s1", "Emil"],
    ["s2", "Maja"],
  ]),
});

const summary = () => buildSummary(snapshot(), { isOwner: true, slugs: COUNT_STORE_SLUGS, otherSlugs: ["vejle", "webshop"] });
const slagelse = () => summary().locations.find((l) => l.slug === "slagelse")!;

describe("sammendrag", () => {
  it("deler antal i tilbehør og reservedele og holder fyldtal og arkiverede ude", () => {
    const s = slagelse();
    expect(s.accessories).toEqual({ units: 10, products: 3 });
    expect(s.parts).toEqual({ units: 1, products: 1 });
    expect(s).toMatchObject({ units: 11, products: 4 });
    expect(s.excluded).toEqual({ alwaysInStockRows: 1, alwaysInStockUnits: 9999, archivedRows: 1, archivedUnits: 4 });
  });

  it("tæller en optalt vare med, selv om den kan bestilles hjem (Esbjerg 28/12)", () => {
    const s = snapshot();
    const p = s.products.find((x) => x.title === "Fyldtal")!;
    p.cost_price = 1500;
    s.stock.find((x) => x.productId === p.id)!.quantity = 6;
    const l = buildSummary(s, { isOwner: true, slugs: COUNT_STORE_SLUGS, otherSlugs: ["vejle", "webshop"] }).locations.find((x) => x.slug === "slagelse")!;
    expect(l.accessories).toEqual({ units: 16, products: 4 });
    expect(l.excluded.alwaysInStockUnits).toBe(0);
    expect(l.costValueOere).toBe(3 * 1000 + 1 * 20000 + 6 * 1500);
  });

  it("regner kun værdi med varer der har kostpris, og tæller resten som manglende", () => {
    const s = slagelse();
    expect(s.costValueOere).toBe(3 * 1000 + 1 * 20000);
    expect(s.missingCost).toEqual({ units: 7, products: 2 });
    // salgspris: tilbudsprisen når den er lavere; kladden står til 0
    expect(s.accessorySaleValueOere).toBe(3 * 7900 + 5 * 9900);
  });

  it("ser bort fra fortrudte optællinger og fyldtalsvarer i forskel og seneste tælling", () => {
    expect(slagelse().count).toEqual({
      countedProducts: 3, // cover, ny, fyld
      neverCounted: 2, // glas (fortrudt) og skærm (talt i Esbjerg, ikke her)
      lastCountAt: "2026-12-22T15:00:00Z",
      lastCountBy: "Maja",
      netUnits: 0, // -2 cover, +2 kladde
      netCostOere: -2000,
      netUnitsWithoutCost: 2,
    });
  });

  it("holder gammel Vejle ude af totalen og viser kun andre lagre med indhold", () => {
    const s = summary();
    expect(s.locations.map((l) => l.slug)).toEqual([...COUNT_STORE_SLUGS]);
    expect(s.other.map((l) => l.slug)).toEqual(["vejle"]);
    expect(s.other[0].count).toBeNull();
    expect(s.total.units).toBe(11 + 3);
    expect(s.total.costValueOere).toBe(23000 + 2000);
    // samme vare i to butikker tæller én gang
    expect(s.total.accessories.products).toBe(4);
  });

  it("opgør enheder for sig", () => {
    expect(slagelse().devices).toEqual({ count: 2, purchaseValueOere: 150000, missingPurchasePrice: 1 });
  });
});

describe("reservedele på altid på lager", () => {
  it("tæller med i værdien, fordi de er talt fysisk; tilbehør med fyldtal gør ikke", () => {
    const snap: ValuationSnapshot = {
      products: [
        product("del", { title: "Batteri", category: "spare-part", subcategory: "spare-part", repair_only: true, always_in_stock: true, cost_price: 8200 }),
        product("fyld", { title: "Fyldtal", always_in_stock: true, cost_price: 1000 }),
      ],
      stock: [
        { productId: "del", slug: "slagelse", quantity: 3 },
        { productId: "fyld", slug: "slagelse", quantity: 9999 },
      ],
      counts: [],
      devices: [],
      staffNames: new Map(),
    };
    const s = buildSummary(snap, { isOwner: false, slugs: ["slagelse"] });
    expect(s.total.costValueOere).toBe(3 * 8200);
    expect(s.total.valueByType).toEqual({ accessory: 0, part: 3 * 8200 });
    expect(s.total.parts.units).toBe(3);
    expect(s.total.excluded.alwaysInStockUnits).toBe(9999);
  });
});

describe("lister", () => {
  const all = { slugs: COUNT_STORE_SLUGS };

  it("mangler kostpris: én række pr. vare, størst antal først", () => {
    expect(listMissingCost(snapshot(), all).map((r) => [r.productId, r.quantity])).toEqual([
      ["glas", 5],
      ["ny", 2],
      ["nul", 1],
    ]);
    expect(listMissingCost(snapshot(), { ...all, q: "gla" }).map((r) => r.productId)).toEqual(["glas"]);
    expect(listMissingCost(snapshot(), { ...all, type: "part" })).toEqual([]);
  });

  it("ikke talt: pr. butik; en fortrudt optælling tæller ikke", () => {
    expect(listNotCounted(snapshot(), all).map((r) => `${r.productId}@${r.slug}`)).toEqual([
      "cover@esbjerg",
      "nul@esbjerg",
      "glas@slagelse",
      "skaerm@slagelse",
    ]);
  });

  it("nye varer: kladder med det talte antal", () => {
    expect(listDrafts(snapshot(), all)).toMatchObject([
      { productId: "ny", sellingPriceOere: null, locations: [{ slug: "slagelse", quantity: 2, countedQty: 2 }] },
    ]);
    expect(listDrafts(snapshot(), { slugs: ["esbjerg"] })).toEqual([]);
  });

  it("forskelle: størst først, uden fortrudte og fyldtal", () => {
    expect(listDifferences(snapshot(), all).map((r) => [r.countId, r.delta, r.valueOere])).toEqual([
      ["c1", -2, -2000],
      ["c3", 2, null],
      ["c5", -1, -20000],
    ]);
  });

  it("sider klemmes inden for det der findes", () => {
    expect(paginate([1, 2, 3], 9, 2)).toEqual({ rows: [3], total: 3, page: 2, perPage: 2 });
    expect(paginate([], 0, 2)).toEqual({ rows: [], total: 0, page: 1, perPage: 2 });
  });
});

describe("CSV", () => {
  it("har BOM, semikolon, CRLF, danske overskrifter og decimalkomma", () => {
    const csv = toValuationCsv(snapshot(), ["slagelse"]);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    const lines = csv.slice(1).split("\r\n");
    expect(lines[0]).toBe("Vare;Type;Stregkode;Butik;Antal;Kostpris;Lagerværdi;Salgspris;Sidst talt;Talt af");
    expect(lines).toHaveLength(5);
    expect(lines[1]).toBe('Cover;Tilbehør;="8721049806737";Slagelse;3;10,00;30,00;79,00;22-12-2026 14:00;Emil');
    expect(lines[2]).toBe("Glas;Tilbehør;;Slagelse;5;;;99,00;;");
    expect(csv).not.toContain("Fyldtal");
    expect(csv).not.toContain("9999");
  });

  it("citerer semikolon og anførselstegn og neutraliserer formler", () => {
    const s = snapshot();
    s.products = [product("cover", { title: '=1+1; "x"' })];
    const line = toValuationCsv(s, ["slagelse"]).split("\r\n")[1];
    expect(line.startsWith('"\'=1+1; ""x""";Tilbehør;')).toBe(true);
  });
});
