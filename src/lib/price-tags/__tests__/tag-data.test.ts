import { describe, expect, it } from "vitest";
import {
  buildSpecs,
  chunkSheets,
  cleanProcessor,
  deviceToTag,
  emptyTag,
  formatCapacity,
  formatTagPrice,
  gradeTagLabel,
  oereToKr,
  parseKrInput,
  type TagDeviceInput,
  type TagTemplateInput,
} from "../tag-data";

const laptop: TagDeviceInput = {
  id: "dev-1",
  grade: "P",
  storage: "512GB",
  color: "Sølv",
  battery_health: 97,
  selling_price: 999900,
};

const elitebook: TagTemplateInput = {
  display_name: "HP EliteBook 8 G1i",
  brand: "HP",
  category: "laptop",
  specifications: { OS: "Windows 11 Pro", RAM: "24 GB", SSD: "512 GB", Farve: "Sølv", "Skærm": '14"', Processor: "Intel Core Ultra 5" },
  new_price: 1584600,
};

describe("formatTagPrice / oereToKr", () => {
  it("viser hele kroner med dansk tusindtalsseparator", () => {
    expect(formatTagPrice(9999)).toBe("9.999,-");
    expect(formatTagPrice(15846)).toBe("15.846,-");
    expect(formatTagPrice(799)).toBe("799,-");
    expect(formatTagPrice(1234567)).toBe("1.234.567,-");
    expect(formatTagPrice(null)).toBe("");
  });

  it("omregner øre til kroner og afviser tomme priser", () => {
    expect(oereToKr(999900)).toBe(9999);
    expect(oereToKr(212950)).toBe(2130);
    expect(oereToKr(null)).toBeNull();
    expect(oereToKr(0)).toBeNull();
  });

  it("læser det, man skriver i prisfeltet", () => {
    expect(parseKrInput("9.999,-")).toBe(9999);
    expect(parseKrInput("9999")).toBe(9999);
    expect(parseKrInput("9 999 kr")).toBe(9999);
    expect(parseKrInput("1.999,50")).toBe(1999);
    expect(parseKrInput("")).toBeNull();
  });
});

describe("deviceToTag", () => {
  it("bygger et computerskilt af enhed + skabelon", () => {
    const tag = deviceToTag(laptop, elitebook, "k1");
    expect(tag).toEqual({
      key: "k1",
      deviceId: "dev-1",
      label: "Refurbished · Stand P",
      model: "HP EliteBook 8 G1i",
      specs: [
        { label: "Processor", value: "Intel Core Ultra 5" },
        { label: "RAM", value: "24 GB" },
        { label: "SSD", value: "512 GB" },
        { label: "Skærm", value: '14"' },
      ],
      priceKr: 9999,
      newPriceKr: 15846,
      footer: "36 mdr. garanti · 30 dages returret",
      battery: 97,
      portrait: false,
    });
  });

  it("udelader nypris, når skabelonen ikke har en (udleder den aldrig)", () => {
    const tag = deviceToTag(laptop, { ...elitebook, new_price: null }, "k");
    expect(tag.newPriceKr).toBeNull();
  });

  it("udelader manglende felter i stedet for at gætte", () => {
    const thinkpad: TagTemplateInput = {
      display_name: "Lenovo Thinkpad T490s",
      category: "laptop",
      specifications: { "Skærm": '14"', Processor: "Intel Core i5-8365U", RAM: "" },
      new_price: null,
    };
    const tag = deviceToTag({ ...laptop, battery_health: null, storage: "256GB" }, thinkpad, "k");
    expect(tag.specs.map((s) => s.label)).toEqual(["Processor", "SSD", "Skærm"]);
    expect(tag.battery).toBeNull();
  });

  it("forstår leverandørens små nøgler og rydder processornavnet", () => {
    const tpl: TagTemplateInput = {
      display_name: "HP EliteBook 840 G8",
      category: "laptop",
      specifications: {
        processor: "QuadCore Intel(R) Core(TM) i5-1145G7",
        ram: "16GB",
        storage: "256GB SSD M.2",
        screen_size: '14"',
        display_type: "",
      },
      new_price: null,
    };
    const specs = buildSpecs({ ...laptop, storage: null }, tpl);
    expect(specs).toEqual([
      { label: "Processor", value: "Intel Core i5-1145G7" },
      { label: "RAM", value: "16 GB" },
      { label: "SSD", value: "256 GB" },
      { label: "Skærm", value: '14"' },
    ]);
  });

  it("telefoner får lager, farve og batteri i rækken, ikke i bunden", () => {
    const tag = deviceToTag(
      { id: "p", grade: "A", storage: "128GB", color: "Midnat", battery_health: 91, selling_price: 349900 },
      { display_name: "iPhone 13", category: "iphone", specifications: {}, new_price: null },
      "k",
    );
    expect(tag.specs).toEqual([
      { label: "Lager", value: "128 GB" },
      { label: "Farve", value: "Midnat" },
      { label: "Batteri", value: "91 %" },
    ]);
    expect(tag.battery).toBeNull();
    expect(tag.priceKr).toBe(3499);
  });

  it("fabriksnye enheder kaldes aldrig refurbished", () => {
    expect(gradeTagLabel("N")).toBe("Fabriksny");
    expect(gradeTagLabel("A", "Fabriksny, forseglet")).toBe("Fabriksny");
    expect(gradeTagLabel("B")).toBe("Refurbished · Stand B");
  });
});

describe("hjælpere", () => {
  it("formatCapacity og cleanProcessor", () => {
    expect(formatCapacity("1TB SSD NVMe M.2")).toBe("1 TB");
    expect(formatCapacity("512GB")).toBe("512 GB");
    expect(formatCapacity("")).toBeNull();
    expect(cleanProcessor("Intel Core i7-1270P")).toBe("Intel Core i7-1270P");
  });

  it("deler i ark à fire", () => {
    expect(chunkSheets([1, 2, 3, 4, 5]).map((s) => s.length)).toEqual([4, 1]);
  });

  it("tomt skilt har ingen pris og ingen nypris", () => {
    const t = emptyTag("e");
    expect(t.priceKr).toBeNull();
    expect(t.newPriceKr).toBeNull();
    expect(t.deviceId).toBeNull();
  });
});

describe("højformat", () => {
  it("telefoner og ure får højformat, computere og tablets liggende", async () => {
    const { isPortraitCategory } = await import("../tag-data");
    expect(isPortraitCategory("iphone")).toBe(true);
    expect(isPortraitCategory("smartphone")).toBe(true);
    expect(isPortraitCategory("smartwatch")).toBe(true);
    expect(isPortraitCategory("laptop")).toBe(false);
    expect(isPortraitCategory("ipad")).toBe(false);
  });

  it("deler liggende og højformat i hver sine ark à 4", async () => {
    const { tagSheets } = await import("../tag-data");
    const items = [
      { id: 1, portrait: false },
      { id: 2, portrait: true },
      { id: 3 },
      { id: 4, portrait: true },
      { id: 5, portrait: false },
      { id: 6, portrait: false },
      { id: 7, portrait: false },
    ];
    const sheets = tagSheets(items);
    expect(sheets.map((s) => [s.portrait, s.tags.map((t) => t.id)])).toEqual([
      [false, [1, 3, 5, 6]],
      [false, [7]],
      [true, [2, 4]],
    ]);
  });
});
