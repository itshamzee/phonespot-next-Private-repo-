import { describe, expect, it } from "vitest";
import {
  MODEL_NUMBERS,
  matchedModelNumber,
  modelNumberDigits,
  modelNumbersFor,
} from "../model-numbers";

describe("modelnumre", () => {
  it("genkender et modelnummer uanset skrivemåde", () => {
    expect(modelNumberDigits("A2338")).toBe("2338");
    expect(modelNumberDigits("a 2338")).toBe("2338");
    expect(modelNumberDigits(" a-2338 ")).toBe("2338");
    expect(modelNumberDigits("2338")).toBe("2338");
    expect(modelNumberDigits("A233")).toBe("233");
  });

  it("lader almindelige søgninger være", () => {
    expect(modelNumberDigits("iPad Air")).toBeNull();
    expect(modelNumberDigits("Air 5")).toBeNull();
    expect(modelNumberDigits("A")).toBeNull();
    expect(modelNumberDigits("12")).toBeNull();
    // Galaxy A23 er et modelnavn, ikke et Apple-nummer.
    expect(modelNumberDigits("A23")).toBeNull();
  });

  it("A2338 rammer både MacBook Pro 13 M1 og M2", () => {
    const hits = Object.keys(MODEL_NUMBERS).filter((key) => {
      const [brand, model] = key.split("/");
      return matchedModelNumber(brand, model, "a2338");
    });
    expect(hits.sort()).toEqual(["macbook/macbook-pro-13-m1", "macbook/macbook-pro-13-m2"]);
  });

  it("finder iPad på nummer og på påbegyndt nummer", () => {
    expect(matchedModelNumber("ipad", "ipad-9-gen-2021", "A2602")).toBe("A2602");
    expect(matchedModelNumber("ipad", "ipad-9-gen-2021", "A260")).toBe("A2602");
    expect(matchedModelNumber("ipad", "ipad-9-gen-2021", "A2338")).toBeNull();
    expect(matchedModelNumber("iphone", "iphone-15", "A2846")).toBeNull();
  });

  it("har kun gyldige numre, og kun MacBook Pro 13 deler nummer", () => {
    const owners = new Map<string, string[]>();
    for (const [key, numbers] of Object.entries(MODEL_NUMBERS)) {
      expect(numbers.length).toBeGreaterThan(0);
      for (const n of numbers) {
        expect(n).toMatch(/^A\d{4}$/);
        owners.set(n, [...(owners.get(n) ?? []), key]);
      }
    }
    const shared = [...owners].filter(([, keys]) => keys.length > 1).map(([n]) => n);
    expect(shared).toEqual(["A2338"]);
    expect(modelNumbersFor("macbook", "macbook-air-13-m1")).toEqual(["A2337"]);
  });
});
