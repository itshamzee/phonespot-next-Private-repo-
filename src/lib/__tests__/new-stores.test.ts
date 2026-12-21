import { afterEach, describe, expect, it, vi } from "vitest";
import { getStaffRecipients } from "@/lib/email/staff-routing";
import { storeIdFor } from "@/lib/mail-agent/config";
import { pickupStoreSlug } from "@/lib/admin/overview/sale-rules";
import { getShippingPrice } from "@/lib/shipping";
import { getOpenStatus } from "@/lib/store-hours";
import {
  STORES,
  UPCOMING_STORES,
  isStoreOpened,
  openedStoreIds,
  openingHoursJsonLd,
  openingHoursRows,
  openingHoursShort,
  openingOfferActive,
  storeForPickupMethod,
} from "@/lib/store-config";
import { normalizeStoreId, storeLabel } from "@/lib/stores";

const gaagade = STORES["vejle-gaagade"];

describe("Vejle Gågade", () => {
  it("er en anden butik end Vejle", () => {
    expect(normalizeStoreId("Vejle Gågade")).toBe("vejle-gaagade");
    expect(normalizeStoreId(" vejle-gaagade ")).toBe("vejle-gaagade");
    expect(normalizeStoreId("Vejle")).toBe("vejle");
    expect(storeLabel("vejle-gaagade")).toBe("Vejle Gågade");
    expect(storeLabel("vejle")).toBe("Vejle");
  });

  it("har adressen og tiderne fra Google-profilen", () => {
    expect(gaagade).toMatchObject({ street: "Torvegade 1C", zip: "7100", city: "Vejle" });
    expect(openingHoursRows(gaagade.hours)).toEqual([
      { label: "Mandag–torsdag", value: "10:00 – 17:30" },
      { label: "Fredag", value: "10:00 – 18:00" },
      { label: "Lørdag", value: "10:00 – 15:00" },
      { label: "Søndag", value: "Lukket" },
    ]);
    expect(openingHoursRows(STORES.vejle.hours)[0]).toEqual({ label: "Mandag–fredag", value: "10:00 – 17:30" });
  });

  it("udelader søndag i schema og giver fredag sin egen tid", () => {
    const spec = openingHoursJsonLd(gaagade.hours);
    expect(spec.flatMap((s) => s.dayOfWeek)).not.toContain("Sunday");
    expect(spec.find((s) => s.dayOfWeek.includes("Friday"))).toMatchObject({ dayOfWeek: ["Friday"], closes: "18:00" });
    expect(spec[0].dayOfWeek).toEqual(["Monday", "Tuesday", "Wednesday", "Thursday"]);
  });

  it("ved, om der er åbent fredag kl. 17.45 og søndag", () => {
    expect(getOpenStatus(gaagade.hours, new Date("2027-01-08T16:45:00Z"))!.open).toBe(true);
    expect(getOpenStatus(gaagade.hours, new Date("2027-01-07T16:45:00Z"))!.open).toBe(false);
    expect(getOpenStatus(gaagade.hours, new Date("2027-01-10T11:00:00Z"))!.open).toBe(false);
    expect(getOpenStatus(gaagade.hours, new Date("2027-01-09T16:00:00Z"))!.label).toMatch(/mandag/i);
  });

  it("kan først vælges fra åbningsdagen, dansk tid", () => {
    expect(isStoreOpened(gaagade, new Date("2026-12-17T22:59:00Z"))).toBe(false);
    expect(isStoreOpened(gaagade, new Date("2026-12-17T23:00:00Z"))).toBe(true);
    expect(openedStoreIds(new Date("2026-12-17T12:00:00Z"))).toEqual(["vejle", "slagelse"]);
    expect(openedStoreIds(new Date("2026-12-18T12:00:00Z"))).toEqual(["vejle", "vejle-gaagade", "slagelse"]);
  });

  it("sender henvendelser til Vejles postkasse, som stadig tilhører Vejle", () => {
    expect(getStaffRecipients("vejle-gaagade").to).toBe("vejle@phonespot.dk");
    expect(storeIdFor("vejle@phonespot.dk")).toBe("vejle");
    expect(storeIdFor("info@phonespot.dk")).toBeNull();
  });

  describe("click and collect", () => {
    afterEach(() => vi.useRealTimers());

    it("finder præcis den valgte butik", () => {
      expect(storeForPickupMethod("pickup_vejle-gaagade")?.street).toBe("Torvegade 1C");
      expect(storeForPickupMethod("pickup_vejle")?.street).toBe("Løversysselvej 3B");
      expect(storeForPickupMethod("click_collect_slagelse")?.slug).toBe("slagelse");
      expect(storeForPickupMethod("pickup_esbjerg")?.street).toBe("Gl. Vardevej 230");
      expect(storeForPickupMethod("pickup_constructor")).toBeNull();
      expect(storeForPickupMethod("pakkeshop")).toBeNull();
    });

    it("kan først købes fra åbningsdagen og aldrig i en ukendt butik", () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date("2026-12-17T12:00:00Z"));
      expect(getShippingPrice("pickup_vejle-gaagade")).toBeUndefined();
      expect(getShippingPrice("pickup_vejle")).toBe(0);
      vi.setSystemTime(new Date("2026-12-18T12:00:00Z"));
      expect(getShippingPrice("pickup_vejle-gaagade")).toBe(0);
      expect(getShippingPrice("pickup_esbjerg")).toBeUndefined();
      vi.setSystemTime(new Date("2026-12-21T12:00:00Z"));
      expect(getShippingPrice("pickup_esbjerg")).toBe(0);
    });

    it("tæller omsætningen hos den rigtige butik", () => {
      expect(pickupStoreSlug("pickup_vejle-gaagade")).toBe("vejle-gaagade");
      expect(pickupStoreSlug("pickup_vejle")).toBe("vejle");
    });

    it("skriver tiderne kompakt i mails og booking", () => {
      expect(openingHoursShort(gaagade.hours)).toBe("Man-Tor 10-17:30 · Fre 10-18 · Lør 10-15 · Søn lukket");
      expect(openingHoursShort(STORES.vejle.hours)).toBe("Man-Fre 10-17:30 · Lør-Søn 10-15");
      expect(openingHoursShort(STORES.slagelse.hours)).toBe("Man-Fre 10-19 · Lør-Søn 10-17");
    });
  });
});

describe("åbningstilbud", () => {
  it("gælder fra åbning til og med 1. januar 2027, dansk tid", () => {
    const at = (iso: string) => openingOfferActive("vejle-gaagade", new Date(iso));
    expect(at("2026-12-17T12:00:00Z")).toBe(false);
    expect(at("2026-12-18T09:00:00Z")).toBe(true);
    expect(at("2027-01-01T22:59:00Z")).toBe(true);
    expect(at("2027-01-01T23:00:00Z")).toBe(false);
    expect(openingOfferActive("vejle", new Date("2026-12-20T12:00:00Z"))).toBe(false);
  });
});

describe("Esbjerg", () => {
  it("er en åben butik fra 21. december 2026, dansk tid", () => {
    expect(STORES.esbjerg).toMatchObject({ mall: "Esbjerg Storcenter", street: "Gl. Vardevej 230", zip: "6715", opensOn: "2026-12-21" });
    expect(UPCOMING_STORES.esbjerg).toBeUndefined();
    expect(normalizeStoreId("esbjerg")).toBe("esbjerg");
    expect(normalizeStoreId(" Esbjerg ")).toBe("esbjerg");
    expect(storeLabel("esbjerg")).toBe("Esbjerg");
    expect(isStoreOpened(STORES.esbjerg, new Date("2026-12-20T22:59:00Z"))).toBe(false);
    expect(isStoreOpened(STORES.esbjerg, new Date("2026-12-20T23:00:00Z"))).toBe(true);
    expect(openedStoreIds(new Date("2026-12-20T12:00:00Z"))).toEqual(["vejle", "vejle-gaagade", "slagelse"]);
    expect(openedStoreIds(new Date("2026-12-21T12:00:00Z"))).toEqual(["vejle", "vejle-gaagade", "esbjerg", "slagelse"]);
  });

  it("har sin egen postkasse", () => {
    expect(getStaffRecipients("esbjerg").to).toBe("esbjerg@phonespot.dk");
  });

  it("har åbningstilbud til og med 3. januar 2027, dansk tid", () => {
    const at = (iso: string) => openingOfferActive("esbjerg", new Date(iso));
    expect(at("2026-12-20T12:00:00Z")).toBe(false);
    expect(at("2026-12-21T09:00:00Z")).toBe(true);
    expect(at("2027-01-03T22:59:00Z")).toBe(true);
    expect(at("2027-01-03T23:00:00Z")).toBe(false);
  });

  it("tæller afhentninger hos Esbjerg", () => {
    expect(pickupStoreSlug("pickup_esbjerg")).toBe("esbjerg");
  });
});
