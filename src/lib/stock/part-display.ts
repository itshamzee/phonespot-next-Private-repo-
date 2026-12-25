/**
 * Visning af reservedele (uden serverkode, så klientkomponenter kan bruge den):
 * farveprikker, butikkens navne for deltyper og grupperne i varelisten.
 */

export const COLOR_HEX: Record<string, string> = {
  Sort: "#1D1D1F",
  Hvid: "#FFFFFF",
  "Space Grey": "#535150",
  "Space Black": "#2E2C2B",
  Grafit: "#54524F",
  Midnat: "#232A31",
  Stjerneskær: "#F6F2EA",
  Skyhvid: "#F4F5F7",
  Sølv: "#E3E4E5",
  Guld: "#EBD3B5",
  "Lyst guld": "#F1E4CC",
  Rød: "#BF0013",
  Koral: "#FF6E5A",
  Pink: "#F9D1D6",
  Gul: "#F9E479",
  Grøn: "#B5D9B9",
  Midnatsgrøn: "#4E5851",
  "Alpine Grøn": "#576856",
  Salviegrøn: "#A9B89E",
  Blågrøn: "#B0D4D2",
  Blå: "#A7C1D9",
  "Pacific Blå": "#2D4E5C",
  "Sierra Blå": "#A7C1D9",
  Tågeblå: "#A9BEDB",
  Himmelblå: "#DCE8F4",
  Dybblå: "#32374A",
  Ultramarin: "#9AADF6",
  Lilla: "#D1CDDA",
  Dyblilla: "#594F63",
  Lavendel: "#DCD3EA",
  "Kosmisk orange": "#F77E2D",
  "Naturlig Titanium": "#BAB4A9",
  "Blå Titanium": "#3F4856",
  "Hvid Titanium": "#F2F1EB",
  "Sort Titanium": "#3C3C3D",
  "Ørken Titanium": "#BFA48F",
};

export const CATEGORY_LABELS: Record<string, string> = {
  Højttaler: "Bundhøjttaler",
  "Hovedtelefon/Mikrofon": "Ørehøjttaler",
  Opladningsstik: "Ladestik",
  Bagcover: "Bagglas og bagcover",
};

/** Farven i et delnavn som "iPhone 13 Pro Bagglas — Guld", hvis den er en kendt farve. */
export function partColor(name: string): { name: string; hex: string } | null {
  const at = name.lastIndexOf(" — ");
  if (at < 0) return null;
  const color = name.slice(at + 3).trim();
  const hex = COLOR_HEX[color];
  return hex ? { name: color, hex } : null;
}

/** Grupperne en models dele deles op i, i den rækkefølge de vises. */
export const PART_GROUPS = ["Skærme", "Batterier", "Bagsider", "Kameraer", "Små reservedele"] as const;
export type PartGroup = (typeof PART_GROUPS)[number];

const GROUP_BY_CATEGORY: Record<string, PartGroup> = {
  Skærm: "Skærme",
  Batteri: "Batterier",
  Bagcover: "Bagsider",
  Kamera: "Kameraer",
  Kameralinse: "Kameraer",
};

/** Alt, der ikke er skærm, batteri, bagside eller kamera, er en lille reservedel. */
export function partGroup(category: string | null): PartGroup {
  return (category && GROUP_BY_CATEGORY[category]) || "Små reservedele";
}

const TIER_LABELS: [string, string][] = [
  ["Standard In-Cell", "In-Cell (Kopi)"],
  ["Premium Soft OLED", "Soft OLED (Premium)"],
  ["Service Pack", "Original (Service Pack)"],
];

/** Fjerner modelnavnet fra titlen og bruger butikkens navne: "iPhone 13 Skærm — Standard In-Cell" bliver "Skærm — In-Cell (Kopi)". */
export function partLabel(title: string, model: string): string {
  let rest = title.toLowerCase().startsWith(model.toLowerCase()) ? title.slice(model.length).replace(/^[\s:—–-]+/, "") : title;
  for (const [from, to] of TIER_LABELS) rest = rest.replace(from, to);
  return rest || title;
}

/** Kvaliteter fra en gammel import, som ikke bruges i nogen reparation. Vises kun, hvis der står noget på dem. */
const UNUSED_TIERS = new Set(["Original (Pulled)", "Refurbished"]);

/** Dubletter fra samme import har titlen "Model: Del (Kopi)". */
export function isLeftoverPart(title: string, tier: string | null): boolean {
  return (tier !== null && UNUSED_TIERS.has(tier)) || /: .+\(Kopi\)$/.test(title);
}
