import { describe, expect, it } from "vitest";
import { brandFromModelName, isLeftoverPart, partLabel } from "../count-parts";

describe("count-parts", () => {
  it("viser delen uden modelnavn og med butikkens kvalitetsnavne", () => {
    expect(partLabel("iPhone 14 Pro Max Skærm — Standard In-Cell", "iPhone 14 Pro Max")).toBe("Skærm — In-Cell (Kopi)");
    expect(partLabel("iPhone 14 Pro Max Skærm — Premium Soft OLED", "iPhone 14 Pro Max")).toBe("Skærm — Soft OLED (Premium)");
    expect(partLabel("iPhone 14 Pro Max Skærm — Service Pack", "iPhone 14 Pro Max")).toBe("Skærm — Original (Service Pack)");
    expect(partLabel("iPhone 14 Pro Ladeport", "iPhone 14 Pro")).toBe("Ladeport");
  });

  it("skjuler kvaliteter og dubletter fra den gamle import", () => {
    expect(isLeftoverPart("iPhone 14 Pro Max Skærm — Original (Pulled)", "Original (Pulled)")).toBe(true);
    expect(isLeftoverPart("iPhone 14 Pro Max Skærm — Refurbished", "Refurbished")).toBe(true);
    expect(isLeftoverPart("iPhone 14 Pro Max: Skærm (Kopi)", "Standard In-Cell")).toBe(true);
    expect(isLeftoverPart("iPhone 14 Pro Max Skærm — Standard In-Cell", "Standard In-Cell")).toBe(false);
  });

  it("finder mærket ud fra modelnavnet", () => {
    expect(brandFromModelName("iPhone 11", "Apple")).toBe("iPhone");
    expect(brandFromModelName("Galaxy S22", "Samsung")).toBe("Samsung");
    expect(brandFromModelName("Pixel 8", "Google")).toBe("Google");
  });
});
