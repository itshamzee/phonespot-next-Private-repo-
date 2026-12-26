import { describe, expect, it } from "vitest";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PC_BRANDS, PC_DESKTOP_SERVICES, PC_SERVICES, pcModelsFor } from "../pc-catalog";
import { getPcHubContent, getPcModelPage, pcHubMeta } from "../pc-hub-content";
import { isQuoteBookable, priceOrQuoteLabel, withModelNumber } from "../quote-only";

const MIGRATION = join(
  process.cwd(),
  "supabase/migrations/20261227100000_repair_pc_brands.sql",
);

const q = (v: string) => `'${v.replace(/'/g, "''")}'`;

/** Migrationen genereres fra kataloget, så tekst og rækker aldrig skilles. */
function buildMigration(): string {
  const out: string[] = [
    "-- Pc-mærker i reparationskataloget: Lenovo, HP, Dell, Asus, Acer, MSI,",
    "-- Microsoft Surface, andre bærbare og stationær pc.",
    "-- GENERERET fra src/lib/repairs/pc-catalog.ts (se pc-catalog.test.ts).",
    "-- Ingen listepriser (price_dkk = 0): kunden booker et tjek og får en fast pris.",
    "-- Kan køres flere gange: eksisterende rækker røres ikke.",
    "",
    "insert into repair_brands (slug, name, device_type, sort_order, active) values",
    PC_BRANDS.map((b) => `  (${q(b.slug)}, ${q(b.name)}, 'laptop', ${b.sortOrder}, true)`).join(",\n"),
    "on conflict (slug) do nothing;",
    "",
    "-- Pc-mærkerne skal stå før husholdningsapparaterne i mærkelisterne.",
    "update repair_brands set sort_order = sort_order + 30 where device_type = 'appliance' and sort_order < 30;",
    "",
    "insert into repair_models (brand_id, slug, name, sort_order, active)",
    "select b.id, v.slug, v.name, v.sort_order, true",
    "from (values",
    PC_BRANDS.flatMap((b) =>
      pcModelsFor(b).map((m, i) => `  (${q(b.slug)}, ${q(m.slug)}, ${q(m.name)}, ${i + 1})`),
    ).join(",\n"),
    ") as v(brand_slug, slug, name, sort_order)",
    "join repair_brands b on b.slug = v.brand_slug",
    "on conflict (brand_id, slug) do nothing;",
    "",
    ...[
      { services: PC_SERVICES, where: "<>" },
      { services: PC_DESKTOP_SERVICES, where: "=" },
    ].flatMap(({ services, where }) => [
      "insert into repair_services (model_id, slug, name, price_dkk, sort_order, active, service_category, description, info_note, part_mode)",
      "select m.id, v.slug, v.name, 0, v.sort_order, true, v.category, v.description, v.note, 'manual'",
      "from (values",
      services
        .map(
          (s, i) => `  (${q(s.slug)}, ${q(s.name)}, ${i + 1}, ${q(s.category)}, ${q(s.description)}, ${q(s.note)})`,
        )
        .join(",\n"),
      ") as v(slug, name, sort_order, category, description, note)",
      "cross join repair_models m",
      "join repair_brands b on b.id = m.brand_id",
      `where b.slug in (${PC_BRANDS.map((b) => q(b.slug)).join(", ")}) and b.slug ${where} 'stationaer-pc'`,
      "on conflict (model_id, slug) do nothing;",
      "",
    ]),
    "",
  ];
  return out.join("\n");
}

describe("pc-kataloget", () => {
  it("migrationen svarer til kataloget", () => {
    const expected = buildMigration();
    if (process.env.WRITE_PC_MIGRATION) writeFileSync(MIGRATION, expected, "utf8");
    expect(readFileSync(MIGRATION, "utf8").replace(/\r\n/g, "\n")).toBe(expected);
  });

  it("har unikke slugs og tekst til alle serier", () => {
    const brandSlugs = PC_BRANDS.map((b) => b.slug);
    expect(new Set(brandSlugs).size).toBe(brandSlugs.length);
    for (const brand of PC_BRANDS) {
      const slugs = pcModelsFor(brand).map((m) => m.slug);
      expect(new Set(slugs).size).toBe(slugs.length);
      for (const series of brand.series) {
        expect(series.about.length).toBeGreaterThan(0);
        expect(getPcModelPage(brand.slug, series.slug)?.h1).toContain(series.name);
      }
    }
  });

  it("holder titler inden for 60 tegn og beskrivelser inden for 160", () => {
    for (const brand of PC_BRANDS) {
      const meta = pcHubMeta(brand.slug)!;
      expect(meta.title.length, meta.title).toBeLessThanOrEqual(60);
      expect(meta.description.length, meta.description).toBeLessThanOrEqual(160);
      for (const series of brand.series) {
        const page = getPcModelPage(brand.slug, series.slug)!;
        expect(page.title.length, page.title).toBeLessThanOrEqual(60);
        expect(page.description.length, page.description).toBeLessThanOrEqual(160);
      }
    }
  });

  it("lover hverken priser, livstidsgaranti eller autorisation", () => {
    const text = JSON.stringify([
      PC_BRANDS,
      PC_SERVICES,
      PC_DESKTOP_SERVICES,
      PC_BRANDS.map((b) => [
        getPcHubContent(b.slug)?.answer(null),
        getPcHubContent(b.slug)?.faqs,
        pcModelsFor(b).map((m) => getPcModelPage(b.slug, m.slug)),
      ]),
    ]).toLocaleLowerCase("da-DK");
    expect(text).not.toMatch(/livstid/);
    expect(text).not.toMatch(/36 m/);
    expect(text).not.toMatch(/autoriseret|certificeret|officiel/);
    expect(text).not.toMatch(/\d\s?kr\./);
    expect(text).not.toMatch(/panserglas/);
  });
});

describe("booking uden listepris", () => {
  it("kan kun bookes på computere", () => {
    expect(isQuoteBookable(0, "laptop")).toBe(true);
    expect(isQuoteBookable(0, "smartphone")).toBe(false);
    expect(isQuoteBookable(0, undefined)).toBe(false);
    expect(isQuoteBookable(899, "laptop")).toBe(false);
  });

  it("viser beløb eller tjek-teksten", () => {
    expect(priceOrQuoteLabel(1899)).toBe("1.899 kr.");
    expect(priceOrQuoteLabel(0)).toBe("Fast pris efter tjek");
  });

  it("lægger modelnummeret forrest i beskrivelsen", () => {
    expect(withModelNumber("Skærmen flimrer", " T14 Gen 2 ")).toBe("Modelnummer: T14 Gen 2\nSkærmen flimrer");
    expect(withModelNumber("", "T14")).toBe("Modelnummer: T14");
    expect(withModelNumber(" Død ", "")).toBe("Død");
  });
});
