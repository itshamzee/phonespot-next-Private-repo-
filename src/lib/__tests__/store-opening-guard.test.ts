import { describe, expect, it } from "vitest";
import { NEW_STORE_CONTENT } from "@/lib/new-store-content";
import { STORES, notOpenYetError, pickupLabel } from "@/lib/store-config";

const BEFORE = new Date("2026-12-17T22:59:00Z"); // 23.59 dansk tid den 17.
const OPENING_DAY = new Date("2026-12-17T23:00:00Z"); // midnat dansk tid den 18.

describe("notOpenYetError", () => {
  it("afviser Torvegade før åbningen og slipper den igennem på dagen", () => {
    expect(notOpenYetError("vejle-gaagade", BEFORE)).toMatch(/ikke åbnet endnu/);
    expect(notOpenYetError("Vejle Gågade", BEFORE)).toMatch(/ikke åbnet endnu/);
    expect(notOpenYetError("vejle-gaagade", OPENING_DAY)).toBeNull();
  });
  it("afviser Esbjerg, men rører ikke de åbne butikker eller tomme værdier", () => {
    expect(notOpenYetError("esbjerg", OPENING_DAY)).toMatch(/Esbjerg/);
    for (const v of ["vejle", "slagelse", "", null, undefined, 3]) expect(notOpenYetError(v, BEFORE)).toBeNull();
  });
});

describe("pickupLabel", () => {
  it("viser butikkens navn og aldrig den rå metode", () => {
    expect(pickupLabel("pickup_vejle-gaagade")).toBe("Afhentning i PhoneSpot Vejle C (Gågade)");
    expect(pickupLabel("pickup_vejle")).toBe("Afhentning i PhoneSpot Vejle N (Bredballe)");
    expect(pickupLabel("gls_home")).toBeNull();
  });
});

describe("spørgsmål og svar før åbning", () => {
  it("lover ikke booking, afhentning eller aflevering, før butikken er åben", () => {
    const text = (open: boolean) => JSON.stringify(NEW_STORE_CONTENT["vejle-gaagade"].faqs(STORES["vejle-gaagade"], open));
    expect(text(true)).toContain("Vælg butikken under levering");
    expect(text(false)).not.toContain("Vælg butikken under levering");
    expect(text(false)).not.toContain("Butikken har åbent");
  });
});
