/**
 * Opslag hos NT Mobiel (nt-mobiel.nl), leverandøren af TUNIQ-covers m.m.
 * Deres webshop (Lightspeed) svarer med JSON på `?format=json`, og en søgning på
 * stregkoden giver præcis den vare, der ligger i æsken: titel, farve, billeder,
 * varenummer og indkøbspris ekskl. moms. Det bruges ved optælling, så en ukendt
 * stregkode kan oprettes uden at personalet taster noget.
 *
 * Rene funktioner uden netværk, så de kan testes mod gemte svar. Hentningen og
 * oprettelsen sker i src/lib/stock/count-supplier.ts.
 */
import { danishCopy, isGtin, type DanishCopy } from "./emc";
import { guessAttributes, matchModels, type SupplierProduct } from "./supplier-paste";

const BASE = "https://www.nt-mobiel.nl/en/";
const IMAGE_BASE = "https://cdn.webshopapp.com/shops/276718/files/";
/** Fast kurs som i EMC-importen. */
const EUR_TO_DKK = 7.46;
export const NT_SUPPLIER = "nt-mobiel";
const MAX_IMAGES = 4;

export interface NtProduct extends SupplierProduct {
  ean: string;
  /** Farve/variant som leverandøren skriver den ("Light Blue"). */
  variant: string | null;
  sourceUrl: string;
}

type Json = Record<string, unknown>;

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "");
const obj = (v: unknown): Json | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Json) : null);

/** Kun rigtige stregkoder slås op hos leverandøren (ikke varenumre eller interne 200-koder). */
export function canLookUpAtNt(code: string): boolean {
  const c = code.trim();
  return isGtin(c) && !/^0?2\d{11,12}$/.test(c.padStart(13, "0").slice(-13));
}

export function ntSearchUrl(ean: string): string {
  return `${BASE}search/${encodeURIComponent(ean)}/?format=json`;
}

/** Varens egen side; `path` er feltet `url` fra søgesvaret. Kun en simpel sti accepteres. */
export function ntProductUrl(path: string): string | null {
  return /^[a-z0-9][a-z0-9._-]*\.html$/i.test(path) ? `${BASE}${path}?format=json` : null;
}

const sameCode = (a: string, b: string) => a.replace(/^0+/, "") === b.replace(/^0+/, "");

/** Den vare i søgesvaret, hvis stregkode er præcis den scannede. Søgningen kan også ramme på tekst. */
export function pickNtMatch(search: unknown, code: string): Json | null {
  const products = obj(obj(obj(search)?.collection)?.products) ?? {};
  const list = Array.isArray(obj(obj(search)?.collection)?.products)
    ? (obj(obj(search)?.collection)?.products as unknown[])
    : Object.values(products);
  const hits = list.map(obj).filter((p): p is Json => p !== null && sameCode(str(p.ean), code.trim()) && str(p.ean) !== "");
  return hits.length === 1 ? hits[0] : null;
}

/** Hvor modelnavnene slutter, og varebeskrivelsen begynder. */
const TYPE_START =
  /\s(back\s+cover|book\s+case|book\s+type|flip|case|cover|bumper|wallet|pouch|sleeve|tempered|screen\s+protector|privacy|full\s+(cover|glue|glass)|glass|lens|camera|protector|hydrogel)\b/i;

/** "iPhone 18 Pro Max/iPhone 17 Pro Max Back Cover Case …" → modeller + resten. */
export function splitNtTitle(rawTitle: string, brand: string | null, variant: string | null): { models: string[]; rest: string } {
  let t = rawTitle.replace(/\s+/g, " ").trim();
  if (brand && t.toLowerCase().startsWith(`${brand.toLowerCase()} `)) t = t.slice(brand.length + 1).trim();
  if (variant) {
    const tail = ` - ${variant}`.toLowerCase();
    if (t.toLowerCase().endsWith(tail)) t = t.slice(0, -tail.length).trim();
  }
  const m = TYPE_START.exec(t);
  if (!m || m.index === 0) return { models: [], rest: t };
  const head = t.slice(0, m.index).trim();
  const rest = t.slice(m.index).trim();
  const parts = head.split("/").map((s) => s.trim()).filter(Boolean);
  // "iPhone 17e/16e": de korte led arver familienavnet fra det første
  const family = parts[0]?.split(" ").filter((w) => !/\d/.test(w)).join(" ") ?? "";
  const models = parts.map((p, i) => (i > 0 && family && !/^[A-Za-z]{3,}/.test(p) ? `${family} ${p}` : p));
  return { models, rest };
}

function matchNtModels(labels: string[]): { slugs: string[]; unknown: string[] } {
  const slugs: string[] = [];
  const unknown: string[] = [];
  for (const label of labels) {
    const hit = matchModels([label]).slugs[0] ?? matchModels([label.replace(/\s+[45]G$/i, "")]).slugs[0];
    if (hit) {
      if (!slugs.includes(hit)) slugs.push(hit);
    } else unknown.push(label);
  }
  return { slugs, unknown };
}

const MATERIAL_WORDS: [RegExp, string][] = [
  [/\btpu\b/i, "tpu"],
  [/\bpc\b/i, "pc"],
  [/\bpu\b/i, "pu leather"],
  [/\bsilicone\b/i, "silicone"],
  [/\bleather\b/i, "leather"],
  [/\b(tempered\s+)?glass\b/i, "tempered glass"],
];

const DA_COLORS: Record<string, string> = {
  black: "sort", white: "hvid", red: "rød", blue: "blå", green: "grøn", purple: "lilla", pink: "pink", grey: "grå", gray: "grå",
  transparent: "gennemsigtig", clear: "gennemsigtig", gold: "guld", silver: "sølv", orange: "orange", brown: "brun", yellow: "gul",
  beige: "beige", titanium: "titanium", navy: "navy", burgundy: "bordeaux", lavender: "lavendel", mint: "mint", rose: "rosa",
  khaki: "khaki", cream: "creme", bordeaux: "bordeaux",
};

/** "Light Blue" → "lyseblå", "Dark Purple" → "mørkelilla", "Burgundy" → "bordeaux". */
export function danishColor(variant: string | null): string | null {
  const v = variant?.trim().toLowerCase();
  if (!v) return null;
  const words = v.split(/\s+/);
  const shade = words.length > 1 && /^(light|dark)$/.test(words[0]) ? (words[0] === "light" ? "lyse" : "mørke") : "";
  const base = (shade ? words.slice(1) : words).map((w) => DA_COLORS[w] ?? w).join(" ");
  return `${shade}${base}`;
}

export function parseNtProduct(product: unknown, fallbackImage?: unknown): NtProduct | null {
  const p = obj(product);
  const ean = str(p?.ean);
  const rawTitle = str(p?.title);
  if (!p || !ean || !rawTitle) return null;
  const brandTitle = str(obj(p.brand)?.title) || null;
  const variant = str(p.variant) || null;
  const { models, rest } = splitNtTitle(rawTitle, brandTitle, variant);
  const { slugs, unknown } = matchNtModels(models);

  const priceEur = Number(obj(p.price)?.price_excl);
  const ids = (Array.isArray(p.images) ? p.images : []).map(str).filter((id) => /^\d+$/.test(id));
  const first = str(p.image) || str(fallbackImage);
  if (ids.length === 0 && /^\d+$/.test(first)) ids.push(first);

  const material = MATERIAL_WORDS.filter(([re]) => re.test(rest)).map(([, name]) => name);
  const color = danishColor(variant);
  const specs: Record<string, string> = {};
  if (color) specs.color = color;
  if (material.length) specs.material = material.join(", ");
  if (/magsafe/i.test(rest)) specs.magsafe = "yes";

  const path = str(p.url);
  return {
    title: rawTitle,
    articleNumber: str(p.code) || null,
    brand: brandTitle ? brandTitle.charAt(0) + brandTitle.slice(1).toLowerCase() : null,
    modelLabels: models,
    modelSlugs: slugs,
    unknownModels: unknown,
    modelCodes: [],
    specs,
    benefits: [],
    description: "",
    imageUrls: ids.slice(0, MAX_IMAGES).map((id) => `${IMAGE_BASE}${id}/1200x1200x2/image.jpg`),
    priceEur: Number.isFinite(priceEur) && priceEur > 0 ? priceEur : null,
    advisedPriceEur: null,
    guess: guessAttributes(rest, {}),
    ean,
    variant,
    sourceUrl: ntProductUrl(path)?.replace("?format=json", "") ?? BASE,
  };
}

/** Indkøbspris i øre af leverandørens europris ekskl. moms. */
export function ntCostOere(priceEur: number | null): number | null {
  return priceEur == null ? null : Math.round(priceEur * EUR_TO_DKK * 100);
}

/**
 * Salgspris i øre. Faste priser pr. varetype, så butik og webshop har samme pris
 * fra første scan; ejeren kan rette dem på varen bagefter.
 */
export function ntSellingPriceOere(p: Pick<NtProduct, "title" | "guess" | "specs" | "priceEur">): number {
  const kr = (() => {
    const sub = p.guess.subcategory;
    if (sub === "cover") return p.guess.attributes.case_type === "Wallet" || p.specs.magsafe ? 199 : 149;
    if (sub === "screen_protector") return /lens|camera/i.test(p.title) ? 129 : /privacy/i.test(p.title) ? 279 : 199;
    const cost = (ntCostOere(p.priceEur) ?? 0) / 100;
    return Math.max(79, Math.ceil((cost * 5 + 1) / 10) * 10 - 1);
  })();
  return kr * 100;
}

/** Dansk titel og tekst, bygget af samme motor som EMC-importen. */
export function ntDanishCopy(p: NtProduct): DanishCopy {
  const { rest } = splitNtTitle(p.title, p.brand, p.variant);
  const sub = p.guess.subcategory;
  // Serienavnet ("Skintouch", "Armour", "Airbag") er det, der er tilbage, når type, materialer og tilvalg er fjernet
  const style = rest
    .replace(/\swith\s.*$/i, "")
    .replace(/\b(back\s+cover|book\s+type|book|case|cover|tempered\s+glass|screen\s+protector|protector|glass)\b/gi, " ")
    .replace(/\b(tpu|pc|pu|silicone|leather|and)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  const english = [p.brand ?? "", style, sub === "cover" ? "Case" : sub === "screen_protector" ? "Tempered Glass" : "", p.specs.magsafe ? "with MagSafe" : ""]
    .filter(Boolean)
    .join(" ");
  const copy = danishCopy({ ...p, title: english });
  const highlights = [...copy.highlights];
  if (sub === "cover" && /\bstand\b/i.test(rest)) highlights.unshift("Indbygget støtte: Stil telefonen op, når du ser video.");
  return { ...copy, highlights: highlights.slice(0, 5) };
}
