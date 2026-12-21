/**
 * Butiks-tilhør (store attribution) — delte hjælpere.
 *
 * Slugs matcher `STORES` i src/lib/store-config.ts og `reservations.store_id`.
 * NULL betyder generel/ukendt henvendelse uden butiks-tilhør.
 */

export type StoreId = "slagelse" | "vejle" | "vejle-gaagade" | "esbjerg";

/** Rækkefølgen er den, kunderne ser: Vejle først (ejerprioritet 2026-11-10). */
export const STORE_IDS: StoreId[] = ["vejle", "vejle-gaagade", "esbjerg", "slagelse"];

export function isStoreId(v: unknown): v is StoreId {
  return typeof v === "string" && (STORE_IDS as string[]).includes(v);
}

/**
 * Normaliserer vilkårligt input til et gyldigt store-slug eller null.
 * "Vejle" / " vejle " -> "vejle"; "Vejle Gågade" -> "vejle-gaagade" (aldrig "vejle"); alt andet (ukendt streng, tal, null, …) -> null.
 * Kender også navnene, kunderne ser fra 2026-12-21: "Vejle C (Gågade)" og "Vejle N (Bredballe)".
 */
export function normalizeStoreId(v: unknown): StoreId | null {
  if (typeof v !== "string") return null;
  const slug = v
    .trim()
    .toLowerCase()
    .replace(/^vejle (gågade|gaagade|c \((gågade|gaagade)\))$/, "vejle-gaagade")
    .replace(/^vejle n \(bredballe\)$/, "vejle");
  return isStoreId(slug) ? slug : null;
}

/** Menneskelæsbar label til admin-UI m.m. */
export function storeLabel(v: StoreId | null): string {
  switch (v) {
    case "slagelse":
      return "Slagelse";
    case "vejle":
      return "Vejle";
    case "vejle-gaagade":
      return "Vejle Gågade";
    case "esbjerg":
      return "Esbjerg";
    default:
      return "Generel";
  }
}
