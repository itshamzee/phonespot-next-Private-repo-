import { describe, expect, it } from "vitest";
import fixture from "./fixtures/ntmobiel.json";
import { canLookUpAtNt, danishColor, ntCostOere, ntDanishCopy, ntSellingPriceOere, parseNtProduct, pickNtMatch, splitNtTitle } from "../ntmobiel";
import { parseEmcSearch } from "../emc";

describe("NT Mobiel", () => {
  it("finder kun varen med præcis den scannede stregkode", () => {
    expect(pickNtMatch(fixture.search, "8719273493861")?.code).toBe("NT-47-386");
    expect(pickNtMatch(fixture.search, "8719273493862")).toBeNull();
    expect(pickNtMatch({ collection: { products: false } }, "8719273493861")).toBeNull();
  });

  it("slår ikke varenumre og interne 200-koder op", () => {
    expect(canLookUpAtNt("8719273493861")).toBe(true);
    expect(canLookUpAtNt("RIX02646")).toBe(false);
    expect(canLookUpAtNt("2009043191674")).toBe(false);
  });

  it("deler titlen i modeller og varebeskrivelse", () => {
    expect(splitNtTitle("TUNIQ iPhone 18 Pro Max/iPhone 17 Pro Max Back Cover Case Skintouch TPU and PC with MagSafe - Grey", "TUNIQ", "Grey")).toEqual({
      models: ["iPhone 18 Pro Max", "iPhone 17 Pro Max"],
      rest: "Back Cover Case Skintouch TPU and PC with MagSafe",
    });
    expect(splitNtTitle("TUNIQ iPhone 17e/16e Tempered Glass", "TUNIQ", null).models).toEqual(["iPhone 17e", "iPhone 16e"]);
  });

  it("oversætter farver", () => {
    expect(danishColor("Light Blue")).toBe("lyseblå");
    expect(danishColor("Dark Purple")).toBe("mørkelilla");
    expect(danishColor("Burgundy")).toBe("bordeaux");
  });

  it("læser varen: billeder, pris, modeller og dansk titel", () => {
    const p = parseNtProduct(fixture.product)!;
    expect(p.ean).toBe("8719273493861");
    expect(p.articleNumber).toBe("NT-47-386");
    expect(p.brand).toBe("Tuniq");
    expect(p.imageUrls).toHaveLength(4);
    expect(p.imageUrls[0]).toBe("https://cdn.webshopapp.com/shops/276718/files/505488314/1200x1200x2/image.jpg");
    expect(ntCostOere(p.priceEur)).toBe(1485);
    expect(p.guess.subcategory).toBe("cover");
    expect(ntSellingPriceOere(p)).toBe(19900);
    const copy = ntDanishCopy(p);
    expect(copy.title).toMatch(/^Tuniq pungcover til .*Galaxy A18.*, pink$/);
  });

  it("giver covers til kendte modeller en ren dansk titel", () => {
    const titles = fixture.listing.map((x) => ntDanishCopy(parseNtProduct(x)!).title);
    for (const t of titles) expect(t).toMatch(/^Tuniq .*cover.* til iPhone 17 Pro Max og 18 Pro Max, /);
    expect(titles.some((t) => t.includes("med MagSafe"))).toBe(true);
    expect(titles.join(" ")).not.toMatch(/Back|Case|TPU| and /);
  });
});

describe("EMC-søgning", () => {
  it("finder produktlinks i søgesvaret", () => {
    const body = JSON.stringify({ html: '<a href="https://euromobilecompany.com/en/accessories/screen-protectors/rixus-matte-tempered-glass-for-apple-iphone-13-13-pro-27516">x</a><a href="https://euromobilecompany.com/en/accessories">y</a>' });
    expect(parseEmcSearch(body)).toEqual(["https://euromobilecompany.com/en/accessories/screen-protectors/rixus-matte-tempered-glass-for-apple-iphone-13-13-pro-27516"]);
    expect(parseEmcSearch('{"html":""}')).toEqual([]);
  });
});
