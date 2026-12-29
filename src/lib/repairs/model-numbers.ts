// Apples modelnumre (A-numre) pr. reparationsmodel, så kunden kan søge på det
// nummer, der står på bagsiden af iPad'en eller under MacBook'en.
// Nøgle: "mærke-slug/model-slug" fra reparationskataloget.
// Kilder (læst 29/12 2026): support.apple.com/en-us/108043 (iPad) og
// Wikipedias modeltabeller for MacBook Air og MacBook Pro (Apple-chip og Intel).
// Samme nummer kan dække flere modeller: A2338 er både MacBook Pro 13" M1 og M2.
export const MODEL_NUMBERS: Record<string, string[]> = {
  "ipad/ipad-5-gen-2017": ["A1822", "A1823"],
  "ipad/ipad-6-gen-2018": ["A1893", "A1954"],
  "ipad/ipad-7-gen-2019": ["A2197", "A2198", "A2200"],
  "ipad/ipad-8-gen-2020": ["A2270", "A2428", "A2429", "A2430"],
  "ipad/ipad-9-gen-2021": ["A2602", "A2603", "A2604"],
  "ipad/ipad-10-gen-2022": ["A2696", "A2757"],
  "ipad/ipad-11-gen-a16-2025": ["A3354", "A3355"],
  "ipad/ipad-mini-5-gen-2019": ["A2133", "A2124", "A2126"],
  "ipad/ipad-mini-6-gen-2021": ["A2567", "A2568"],
  "ipad/ipad-mini-7-gen-2024": ["A2993", "A2995"],
  "ipad/ipad-mini-a20-pro-2026": ["A3595", "A3596"],
  "ipad/ipad-air-3-gen-2019": ["A2152", "A2123", "A2153"],
  "ipad/ipad-air-4-gen-2020": ["A2316", "A2324", "A2325", "A2072"],
  "ipad/ipad-air-5-gen-2022": ["A2588", "A2589", "A2591"],
  "ipad/ipad-air-11-m2-2024": ["A2902", "A2903"],
  "ipad/ipad-air-13-m2-2024": ["A2898", "A2899"],
  "ipad/ipad-air-11-m3-2025": ["A3266", "A3267"],
  "ipad/ipad-air-13-m3-2025": ["A3268", "A3269"],
  "ipad/ipad-air-11-m4-2026": ["A3459", "A3460"],
  "ipad/ipad-air-13-m4-2026": ["A3461", "A3462"],
  "ipad/ipad-pro-11-1-gen-2018": ["A1980", "A2013", "A1934"],
  "ipad/ipad-pro-129-3-gen-2018": ["A1876", "A2014", "A1895"],
  "ipad/ipad-pro-11-2-gen-2020": ["A2228", "A2068", "A2230"],
  "ipad/ipad-pro-129-4-gen-2020": ["A2229", "A2069", "A2232"],
  "ipad/ipad-pro-11-3-gen-2021": ["A2377", "A2459", "A2301"],
  "ipad/ipad-pro-129-5-gen-2021": ["A2378", "A2461", "A2379"],
  "ipad/ipad-pro-11-4-gen-2022": ["A2759", "A2761", "A2435"],
  "ipad/ipad-pro-129-6-gen-2022": ["A2436", "A2437", "A2764"],
  "ipad/ipad-pro-11-m4-2024": ["A2836", "A2837"],
  "ipad/ipad-pro-13-m4-2024": ["A2925", "A2926"],
  "ipad/ipad-pro-11-m5-2025": ["A3357", "A3358"],
  "ipad/ipad-pro-13-m5-2025": ["A3360", "A3361"],
  "macbook/macbook-air-13-retina-2018-2020": ["A1932", "A2179"],
  "macbook/macbook-air-13-m1": ["A2337"],
  "macbook/macbook-air-13-m2": ["A2681"],
  "macbook/macbook-air-15-m2": ["A2941"],
  "macbook/macbook-air-13-m3": ["A3113"],
  "macbook/macbook-air-15-m3": ["A3114"],
  "macbook/macbook-air-13-m4": ["A3240"],
  "macbook/macbook-air-15-m4": ["A3241"],
  "macbook/macbook-air-13-m5": ["A3449"],
  "macbook/macbook-air-15-m5": ["A3448"],
  "macbook/macbook-pro-13-2016-2020": ["A1706", "A1708", "A1989", "A2159", "A2251", "A2289"],
  "macbook/macbook-pro-15-2016-2019": ["A1707", "A1990"],
  "macbook/macbook-pro-16-2019": ["A2141"],
  "macbook/macbook-pro-13-m1": ["A2338"],
  "macbook/macbook-pro-13-m2": ["A2338"],
  "macbook/macbook-pro-14-m1-pro-max": ["A2442"],
  "macbook/macbook-pro-16-m1-pro-max": ["A2485"],
  "macbook/macbook-pro-14-m2-pro-max": ["A2779"],
  "macbook/macbook-pro-16-m2-pro-max": ["A2780"],
  "macbook/macbook-pro-14-m3": ["A2918"],
  "macbook/macbook-pro-14-m3-pro-max": ["A2992"],
  "macbook/macbook-pro-16-m3-pro-max": ["A2991"],
  "macbook/macbook-pro-14-m4": ["A3112"],
  "macbook/macbook-pro-14-m4-pro-max": ["A3401", "A3185"],
  "macbook/macbook-pro-16-m4-pro-max": ["A3403", "A3186"],
  "macbook/macbook-pro-14-m5": ["A3434"],
  "macbook/macbook-pro-14-m5-pro-max": ["A3426", "A3427"],
  "macbook/macbook-pro-16-m5-pro-max": ["A3428", "A3429"],
  "macbook/macbook-pro-14-proled-m5-pro-max": ["A3468", "A3375"],
  "macbook/macbook-pro-16-proled-m5-pro-max": ["A3469", "A3376"],
  "macbook/macbook-pro-14-m6": ["A3536"],
};

/** Mærker, hvor søgefeltet skal nævne modelnummer. */
export const MODEL_NUMBER_BRANDS = new Set(
  Object.keys(MODEL_NUMBERS).map((key) => key.split("/")[0]),
);

export function modelNumbersFor(brandSlug: string, modelSlug: string): string[] {
  return MODEL_NUMBERS[`${brandSlug}/${modelSlug}`] ?? [];
}

/**
 * Cifrene i en søgning, der ligner et modelnummer: "A2338", "a 2338", "2338"
 * og en påbegyndt indtastning som "A233". Ellers null (almindelig navnesøgning).
 */
export function modelNumberDigits(query: string): string | null {
  const compact = query.replace(/[\s\-.]/g, "").toUpperCase();
  const match = /^A(\d{3,4})$/.exec(compact) ?? /^(\d{4})$/.exec(compact);
  return match ? match[1] : null;
}

/** Det modelnummer på modellen, som søgningen rammer (til visning i resultatet). */
export function matchedModelNumber(
  brandSlug: string,
  modelSlug: string,
  query: string,
): string | null {
  const digits = modelNumberDigits(query);
  if (!digits) return null;
  return (
    modelNumbersFor(brandSlug, modelSlug).find((n) => n.slice(1).startsWith(digits)) ?? null
  );
}

/** Hvor nummeret står på enheden. */
export function modelNumberHelp(brandSlug: string): string | null {
  if (brandSlug === "ipad")
    return "Modelnummeret står med småt på bagsiden af din iPad, fx A2602. Du finder det også under Indstillinger > Generelt > Om (tryk på Modelnummer).";
  if (brandSlug === "macbook")
    return "Modelnummeret står på undersiden af din MacBook, fx A2338.";
  return null;
}
