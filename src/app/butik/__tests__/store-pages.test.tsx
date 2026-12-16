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
  describe("Esbjerg before opening", () => {
    it("announces the opening, shows the address and never links to booking for a store that is not open", async () => {
      const { container } = render(await StoreDetailPage({ params: Promise.resolve({ slug: "esbjerg" }) }));
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("PhoneSpot Esbjerg");
      expect(screen.getByText("Åbner i uge 52")).toBeInTheDocument();
      const hrefs = screen.getAllByRole("link").map((link) => link.getAttribute("href") ?? "");
      expect(hrefs.filter((href) => href.startsWith("/reparation/booking"))).toEqual([]);
      expect(hrefs).toContain("/reparation/indsend");
      const business = Array.from(container.querySelectorAll('script[type="application/ld+json"]')).map((s) => JSON.parse(s.textContent!)).find((s) => s["@type"] === "ElectronicsRepair");
      expect(business.address).toMatchObject({ streetAddress: "Gl. Vardevej 230", postalCode: "6715" });
      // Ukendt lejer på samme adresse; må aldrig nævnes.
      expect(container.textContent).not.toMatch(/onefone/i);
      expect(business.openingHoursSpecification).toBeUndefined();
    });
    it("has its own canonical and says when it opens", async () => {
      const metadata = await generateMetadata({ params: Promise.resolve({ slug: "esbjerg" }) });
      expect(metadata.alternates?.canonical).toBe("https://phonespot.dk/butik/esbjerg");
      expect(metadata.title).toEqual({ absolute: expect.stringContaining("Esbjerg Storcenter") });
      expect(metadata.description).toContain("uge 52");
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
