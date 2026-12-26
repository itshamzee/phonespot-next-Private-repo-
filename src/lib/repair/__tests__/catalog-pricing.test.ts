import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { priceFromCatalog } from "../catalog-pricing";

type Row = { id: string; name: string; price_dkk: number; active: boolean; repair_models: { name: string; repair_brands: { device_type: string } } };

function supabaseWith(rows: Row[]): SupabaseClient {
  return {
    from: () => ({
      select: () => ({
        in: async (_col: string, ids: string[]) => ({
          data: rows.filter((r) => ids.includes(r.id)),
          error: null,
        }),
      }),
    }),
  } as unknown as SupabaseClient;
}

const device = (model: string, ids: string[]) => ({
  device_type: "Lenovo",
  device_model: model,
  service_type: "",
  selected_services: ids.map((id) => ({ id, name: "", price_dkk: 0 })),
  includes_tempered_glass: false,
});


describe("priceFromCatalog med computertjek uden listepris", () => {
  const rows: Row[] = [
    { id: "kb", name: "Tastatur", price_dkk: 0, active: true, repair_models: { name: "Lenovo ThinkPad", repair_brands: { device_type: "laptop" } } },
    { id: "sc", name: "Skærmskift", price_dkk: 0, active: true, repair_models: { name: "Lenovo ThinkPad", repair_brands: { device_type: "laptop" } } },
    { id: "ip", name: "Skærmskift", price_dkk: 1899, active: true, repair_models: { name: "iPhone 15", repair_brands: { device_type: "smartphone" } } },
    { id: "ip0", name: "Bagglas", price_dkk: 0, active: true, repair_models: { name: "iPhone 15", repair_brands: { device_type: "smartphone" } } },
  ];

  it("accepterer en reparation uden pris og sætter den til 0 kr.", async () => {
    const result = await priceFromCatalog(supabaseWith(rows), [device("Lenovo ThinkPad", ["kb"])] as never, { allowQuoteOnly: true });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.devices[0].selected_services).toEqual([{ id: "kb", name: "Tastatur", price_dkk: 0 }]);
    expect(result.serviceCount).toBe(0);
  });

  it("tæller ikke tjek uden pris med i mængderabatten", async () => {
    const result = await priceFromCatalog(
      supabaseWith(rows),
      [device("Lenovo ThinkPad", ["kb", "sc"]), device("iPhone 15", ["ip"])] as never,
      { allowQuoteOnly: true },
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    // Én reparation med pris: ingen rabat for "3 reparationer".
    expect(result.serviceCount).toBe(1);
  });

  it("afviser en reparation, der hører til en anden model", async () => {
    const result = await priceFromCatalog(supabaseWith(rows), [device("Lenovo IdeaPad", ["kb"])] as never, { allowQuoteOnly: true });
    expect(result.ok).toBe(false);
  });

  it("afviser reparation uden pris i betalingsruten (uden flaget)", async () => {
    const result = await priceFromCatalog(supabaseWith(rows), [device("Lenovo ThinkPad", ["kb"])] as never);
    expect(result.ok).toBe(false);
  });

  it("afviser reparation uden pris på andet end computere", async () => {
    const result = await priceFromCatalog(supabaseWith(rows), [device("iPhone 15", ["ip0"])] as never, {
      allowQuoteOnly: true,
    });
    expect(result.ok).toBe(false);
  });
});
