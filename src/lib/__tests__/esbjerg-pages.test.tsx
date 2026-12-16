import { describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";

vi.mock("@/lib/supabase/repairs", () => ({}));
vi.mock("next/navigation", () => ({ usePathname: () => "/", useRouter: () => ({}), useSearchParams: () => new URLSearchParams() }));

import { LocalRepairPage } from "@/components/repair/local-repair-page";
import { LocalServicePage } from "@/components/repair/local-service-page";
import { LOCAL_BUY_PAGES, inStoreCount, localBuyFaqs } from "@/lib/local-buy-pages";
import { LOCAL_REPAIR_TOWNS } from "@/lib/local-repair-towns";
import { LOCAL_SERVICE_KEYS, getLocalServicePage } from "@/lib/local-service-pages";
import { opensWhen, storeBySlug, storeTown, storeTowns } from "@/lib/store-config";

const esbjerg = storeBySlug("esbjerg");
const towns = ["esbjerg", "varde", "ribe", "bramming"].map((key) => LOCAL_REPAIR_TOWNS[key]);
const services = LOCAL_SERVICE_KEYS.map((key) => getLocalServicePage("esbjerg", key)!);
const buy = LOCAL_BUY_PAGES.filter((page) => page.store === "esbjerg");

describe("Esbjerg-siderne før åbning", () => {
  it("har titler og beskrivelser, der kan stå i Google", () => {
    const meta = [
      ...towns.map((t) => [t.metaTitle, t.metaDescription]),
      ...services.map((p) => [p.metaTitle, p.metaDescription]),
      ...buy.map((p) => [p.title, p.description]),
    ];
    expect(new Set(meta.map(([title]) => title)).size).toBe(meta.length);
    for (const [title, description] of meta) {
      expect(title.length, title).toBeLessThanOrEqual(60);
      expect(description.length, description).toBeLessThanOrEqual(160);
    }
  });

  it.each(towns)("$name: siger hvornår der åbnes, og tilbyder hverken booking eller åbningstider til Google", (town) => {
    const html = render(<LocalRepairPage town={town} prices={[]} />).container.innerHTML;
    cleanup();
    expect(html).toContain("åbner i uge 52");
    expect(html).not.toContain("/reparation/booking");
    expect(html).not.toContain("openingHoursSpecification");
    expect(html).not.toMatch(/parkering|VestsjællandsCentret|OneFone/);
  });

  it.each(services)("$path: samme regler", (page) => {
    const html = render(<LocalServicePage page={page} rows={[]} />).container.innerHTML;
    cleanup();
    expect(html).toContain("åbner i uge 52");
    expect(html).not.toContain("/reparation/booking");
    expect(html).not.toContain("openingHoursSpecification");
  });

  it("Vejle beholder booking og åbningstider", () => {
    const html = render(<LocalRepairPage town={LOCAL_REPAIR_TOWNS.kolding} prices={[]} />).container.innerHTML;
    cleanup();
    expect(html).toContain("/reparation/booking?store=vejle");
    expect(html).toContain("openingHoursSpecification");
  });

  it("købssiderne lover ikke, at enheder kan ses i butikken endnu", () => {
    for (const page of buy) expect(localBuyFaqs(page)[0].answer).toContain("Indtil da");
  });

  it("bruger Esbjerg som bynavn og lagersted, selvom postadressen er Esbjerg N", () => {
    expect(storeTown(esbjerg)).toBe("Esbjerg");
    expect(inStoreCount({ locations: [{ name: "Esbjerg", type: "store", count: 2 }] }, esbjerg)).toBe(2);
    expect(opensWhen(esbjerg)).toBe("i uge 52");
    expect(storeTowns()).toBe("Vejle og Slagelse");
    expect(storeTowns("eller")).toBe("Vejle eller Slagelse");
  });
});
