import type { DeviceType } from "@/lib/supabase/types";

/**
 * Bærbare og stationære pc'er findes i tusindvis af modeller, så de fleste
 * reparationer har ingen listepris. Dem kan kunden stadig booke: vi ser på
 * computeren ved disken og giver en fast pris, før vi går i gang.
 *
 * Gælder kun computere (device_type "laptop"). Telefoner, tablets og apparater
 * uden pris sender stadig kunden til kontakt, som hidtil.
 */
export const QUOTE_ONLY_LABEL = "Fast pris efter tjek";

export function isQuoteBookable(
  priceDkk: number,
  deviceType: DeviceType | null | undefined,
): boolean {
  return !(priceDkk > 0) && deviceType === "laptop";
}

/** Pris til visning: beløb, eller "Fast pris efter tjek" når der ingen listepris er. */
export function priceOrQuoteLabel(priceDkk: number): string {
  return priceDkk > 0 ? priceDkk.toLocaleString("da-DK") + " kr." : QUOTE_ONLY_LABEL;
}

/** Linjen kunden skriver sit modelnummer i, lagt forrest i fejlbeskrivelsen. */
export function withModelNumber(description: string, modelNumber: string): string {
  const model = modelNumber.trim();
  const text = description.trim();
  if (!model) return text;
  return text ? `Modelnummer: ${model}\n${text}` : `Modelnummer: ${model}`;
}
