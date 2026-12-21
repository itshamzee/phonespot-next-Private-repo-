import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import StoreDetailPage, { generateMetadata } from "../[slug]/page";

vi.mock("@/lib/supabase/repairs", () => ({
  getRepairPriceSummaries: async () => [
    { brandSlug: "iphone", modelSlug: "iphone-15", modelName: "iPhone 15", screenFrom: 999, screenOriginal: null, battery: 599 },
  ],
}));

afterEach(cleanup);

describe("store journeys", () => {
  it.each(["vejle", "slagelse"])("keeps every booking action in %s preselected", async (slug) => {
    render(await StoreDetailPage({ params: Promise.resolve({ slug }) }));
    const bookings = screen.getAllByRole("link").filter((link) => link.getAttribute("href")?.startsWith("/reparation/booking"));
    expect(bookings.length).toBeGreaterThan(0);
    for (const link of bookings) expect(link).toHaveAttribute("href", `/reparation/booking?store=${slug}`);
  });
  it("uses config-derived weekday and separate weekend opening hours in Vejle structured data", async () => {
    const { container } = render(await StoreDetailPage({ params: Promise.resolve({ slug: "vejle" }) }));
    const business = Array.from(container.querySelectorAll('script[type="application/ld+json"]')).map((s) => JSON.parse(s.textContent!)).find((s) => s["@type"] === "ElectronicsRepair");
    expect(business.openingHoursSpecification).toHaveLength(3);
    expect(business.openingHoursSpecification[0]).toMatchObject({ opens: "10:00", closes: "17:30" });
    expect(business.openingHoursSpecification[2]).toMatchObject({ dayOfWeek: ["Sunday"], closes: "15:00" });
  });
  it.each(["vejle", "slagelse"])("has an independent canonical for %s", async (slug) => {
    const metadata = await generateMetadata({ params: Promise.resolve({ slug }) });
    expect(metadata.alternates?.canonical).toBe(`https://phonespot.dk/butik/${slug}`);
  });
  describe("Esbjerg (åbnet mandag 21. december 2026)", () => {
    const show = async () => render(await StoreDetailPage({ params: Promise.resolve({ slug: "esbjerg" }) }));
    const hrefs = () => screen.getAllByRole("link").map((link) => link.getAttribute("href") ?? "");
    const business = (container: HTMLElement) =>
      Array.from(container.querySelectorAll('script[type="application/ld+json"]')).map((s) => JSON.parse(s.textContent!)).find((s) => s["@type"] === "ElectronicsRepair");
    afterEach(() => vi.useRealTimers());
    it("kan ikke bookes og oplyser ingen åbningstider i schema dagen før åbning", async () => {
      vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-20T12:00:00Z") });
      const { container } = await show();
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("PhoneSpot Esbjerg");
      expect(screen.getByText("Åbner mandag den 21. december")).toBeInTheDocument();
      expect(hrefs().some((href) => href.startsWith("/reparation/booking"))).toBe(false);
      expect(business(container).openingHoursSpecification).toBeUndefined();
    });
    it("kan bookes fra åbningsdagen, viser adressen og giver Google åbningstiderne", async () => {
      vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-21T09:00:00Z") });
      const { container } = await show();
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("PhoneSpot Esbjerg");
      expect(screen.queryByText(/Åbner mandag/)).toBeNull();
      expect(hrefs()).toContain("/reparation/booking?store=esbjerg");
      expect(hrefs().filter((href) => href.startsWith("/reparation/booking")).every((href) => href === "/reparation/booking?store=esbjerg")).toBe(true);
      const shop = business(container);
      expect(shop.address).toMatchObject({ streetAddress: "Gl. Vardevej 230", postalCode: "6715" });
      expect(shop.openingHoursSpecification).toBeDefined();
      // Ukendt lejer på samme adresse; må aldrig nævnes.
      expect(container.textContent).not.toMatch(/onefone/i);
    });
    it("har sin egen canonical og siger kun, hvornår den åbner, før den har åbnet", async () => {
      const meta = () => generateMetadata({ params: Promise.resolve({ slug: "esbjerg" }) });
      vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-20T12:00:00Z") });
      const before = await meta();
      expect(before.alternates?.canonical).toBe("https://phonespot.dk/butik/esbjerg");
      expect(before.title).toEqual({ absolute: expect.stringContaining("Esbjerg Storcenter") });
      expect(before.description).toContain("Åbner mandag den 21. december");
      vi.setSystemTime(new Date("2026-12-21T09:00:00Z"));
      const after = await meta();
      expect(after.alternates?.canonical).toBe("https://phonespot.dk/butik/esbjerg");
      expect(after.description).not.toMatch(/Åbner|uge 52/);
    });
  });
  describe("Vejle Gågade", () => {
    const show = async () => render(await StoreDetailPage({ params: Promise.resolve({ slug: "vejle-gaagade" }) }));
    const hrefs = () => screen.getAllByRole("link").map((link) => link.getAttribute("href") ?? "");
    afterEach(() => vi.useRealTimers());
    it("kan ikke bookes og oplyser ingen åbningstider i schema før åbningsdagen", async () => {
      vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-17T12:00:00Z") });
      const { container } = await show();
      expect(screen.getByText("Åbner fredag den 18. december")).toBeInTheDocument();
      expect(hrefs().some((href) => href.startsWith("/reparation/booking"))).toBe(false);
      expect(container.innerHTML).not.toContain("openingHoursSpecification");
    });
    it("kan bookes fra åbningsdagen, viser tilbuddet og linker til Vejles ydelsessider", async () => {
      vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-18T09:00:00Z") });
      const { container } = await show();
      expect(hrefs()).toContain("/reparation/booking?store=vejle-gaagade");
      expect(hrefs()).toContain("/reparation-vejle");
      expect(hrefs()).toContain("/saelg-din-enhed/vejle");
      expect(hrefs().some((href) => /reparation-vejle-gaagade|saelg-din-enhed\/vejle-gaagade/.test(href))).toBe(false);
      expect(screen.getByText(/15 % på reparation/)).toBeInTheDocument();
      expect(container.innerHTML).toContain("openingHoursSpecification");
    });
    it("fjerner tilbuddet efter 1. januar", async () => {
      vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-02T09:00:00Z") });
      await show();
      expect(screen.queryByText(/15 % på reparation/)).toBeNull();
    });
  });
});
