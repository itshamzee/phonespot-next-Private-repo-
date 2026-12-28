import { describe, expect, it } from "vitest";
import { bundleForLines, canChangePrice, mergeSkuLine, toSaleItems, withPrice, type CartLine } from "../kasse-logic";
import { toRpcItems } from "../create-sale";
import { saleItemSchema } from "../schemas";

const ID = "00000000-0000-4000-8000-000000000001";
const cover = mergeSkuLine([], { id: ID, title: "Cover", priceOere: 20000, lagersalg: true }, "a")[0];

describe("pris ændret i kassen", () => {
  it("husker varens egen pris og sender den nye, både op og ned", () => {
    for (const oere of [15000, 25000]) {
      const line = withPrice(cover, oere);
      expect(line).toMatchObject({ price: oere, listPrice: 20000 });
      const [item] = toSaleItems([line], []);
      expect(item).toMatchObject({ type: "sku_product", unitPriceOere: oere });
      expect(toRpcItems([saleItemSchema.parse(item)])[0]).toMatchObject({ unit_price_oere: oere });
    }
  });

  it("er ikke ændret, når prisen sættes tilbage", () => {
    const back = withPrice(withPrice(cover, 15000), 20000);
    expect(toSaleItems([back], [])[0]).not.toHaveProperty("unitPriceOere");
  });

  it("holder prisen, når varen scannes igen", () => {
    const again = mergeSkuLine([withPrice(cover, 15000)], { id: ID, title: "Cover", priceOere: 20000, lagersalg: true }, "b");
    expect(again).toHaveLength(1);
    expect(again[0]).toMatchObject({ quantity: 2, price: 15000, listPrice: 20000 });
  });

  it("giver ikke 3 for 2 oveni", () => {
    const three = { ...cover, quantity: 3 } as CartLine;
    expect(JSON.stringify(bundleForLines([three]))).toContain("20000");
    expect(JSON.stringify(bundleForLines([withPrice(three, 15000)]))).not.toContain("15000");
  });

  it("afviser nul og varer, der hører til en sag", () => {
    expect(withPrice(cover, 0)).toBe(cover);
    expect(saleItemSchema.safeParse({ type: "sku_product", skuProductId: ID, quantity: 1, unitPriceOere: 0 }).success).toBe(false);
    const onCase = { ...cover, repairTicketItemId: ID } as CartLine;
    expect(canChangePrice(onCase)).toBe(false);
    expect(withPrice(onCase, 100)).toBe(onCase);
  });
});
