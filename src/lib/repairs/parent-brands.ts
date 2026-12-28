/**
 * Forældermærker i reparationskataloget: iPhone, iPad, MacBook og Apple Watch
 * hører alle under "Apple" osv. Delt mellem hjemmesidens mærkevælger
 * (src/app/reparation/brand-picker.tsx) og admin-kataloget
 * (/api/admin/repair-catalog/tree), så grupperingen aldrig kan skille.
 */

/** repair_brands.slug -> forælder. Ukendte mærker er deres eget forælder (slug). */
export const PARENT_BRAND_MAP: Record<string, string> = {
  iphone: "apple",
  ipad: "apple",
  macbook: "apple",
  "apple-watch": "apple",
  samsung: "samsung",
  "google-pixel": "google",
  oneplus: "oneplus",
  huawei: "huawei",
  sony: "sony",
  xiaomi: "xiaomi",
  motorola: "motorola",
};

export const PARENT_BRAND_META: Record<string, { name: string; logo?: string }> = {
  // Intet Apple-logo: Apples retningslinjer tillader kun navnet i tekst hos uafhængige værksteder.
  apple: { name: "Apple" },
  samsung: { name: "Samsung", logo: "/images/brands/samsung.svg" },
  google: { name: "Google", logo: "/images/brands/google.svg" },
  oneplus: { name: "OnePlus", logo: "/images/brands/oneplus.svg" },
  huawei: { name: "Huawei", logo: "/images/brands/huawei.svg" },
  sony: { name: "Sony", logo: "/images/brands/sony.svg" },
  xiaomi: { name: "Xiaomi", logo: "/images/brands/xiaomi.svg" },
  motorola: { name: "Motorola", logo: "/images/brands/motorola.svg" },
  lenovo: { name: "Lenovo", logo: "/images/brands/lenovo.svg" },
  hp: { name: "HP", logo: "/images/brands/hp.svg" },
  dell: { name: "Dell", logo: "/images/brands/dell.svg" },
  asus: { name: "Asus", logo: "/images/brands/asus.svg" },
  acer: { name: "Acer", logo: "/images/brands/acer.svg" },
  msi: { name: "MSI", logo: "/images/brands/msi.svg" },
  "microsoft-surface": { name: "Microsoft Surface", logo: "/images/brands/microsoft.svg" },
  playstation: { name: "PlayStation", logo: "/images/brands/playstation.svg" },
  nintendo: { name: "Nintendo", logo: "/images/brands/nintendo.png" },
  xbox: { name: "Xbox", logo: "/images/brands/xbox.png" },
  dyson: { name: "Dyson", logo: "/images/brands/dyson.png" },
  roborock: { name: "Roborock", logo: "/images/brands/roborock.png" },
  irobot: { name: "iRobot", logo: "/images/brands/irobot.png" },
  nespresso: { name: "Nespresso", logo: "/images/brands/nespresso.png" },
  delonghi: { name: "De'Longhi", logo: "/images/brands/delonghi.png" },
};

export const PARENT_BRAND_ORDER = [
  "apple",
  "samsung",
  "google",
  "oneplus",
  "huawei",
  "xiaomi",
  "sony",
  "motorola",
  // Pc-mærker (se pc-catalog.ts).
  "lenovo",
  "hp",
  "dell",
  "asus",
  "acer",
  "msi",
  "microsoft-surface",
  "baerbar",
  "stationaer-pc",
  "playstation",
  "nintendo",
  "xbox",
  "dyson",
  "roborock",
  "irobot",
  "nespresso",
  "delonghi",
];

export function parentBrandKey(brandSlug: string): string {
  return PARENT_BRAND_MAP[brandSlug] ?? brandSlug;
}
