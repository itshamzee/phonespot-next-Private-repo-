/**
 * Prisskilte til butikken: enhed + skabelon -> felterne på et A6-skilt.
 *
 * Reglerne:
 *  - Vi opfinder aldrig fakta. Mangler et felt (RAM, skærm, batteri), vises det ikke.
 *  - Nypris kommer KUN fra product_templates.new_price (se ProductTemplate.new_price).
 *  - Grade N (eller A med "fabriksny" i noterne) er fabriksny, aldrig "Refurbished".
 *  - Priser er i øre inkl. moms i databasen; skiltet viser hele kroner: "9.999,-".
 */
import { effectiveGrade, isNewGrade } from "@/lib/grades";

export interface TagSpec {
  label: string;
  value: string;
}

/** Alt, der står på ét skilt. Alle felter kan rettes i admin før udskrift. */
export interface PriceTagData {
  /** Lokal nøgle i udskriftslisten. */
  key: string;
  /** Enheden skiltet er lavet fra; null for et tomt skilt. */
  deviceId: string | null;
  /** Prik-etiketten øverst, fx "Refurbished · Stand A" eller "Fabriksny". */
  label: string;
  model: string;
  specs: TagSpec[];
  /** Hele kroner; null = ingen pris på skiltet endnu. */
  priceKr: number | null;
  /** Hele kroner fra skabelonens new_price; null = vis ingen nypris. */
  newPriceKr: number | null;
  /** Garantilinjen nederst. */
  footer: string;
  /** Batteritilstand i procent; null = ikke målt, vises ikke. */
  battery: number | null;
  /** Højformat (105 x 148 mm) til telefoner; ellers liggende (148 x 105 mm). Mangler i ældre gemte lister = liggende. */
  portrait?: boolean;
}

export interface TagDeviceInput {
  id: string;
  grade: string | null;
  condition_notes?: string | null;
  storage: string | null;
  color: string | null;
  battery_health: number | null;
  selling_price: number | null;
}

export interface TagTemplateInput {
  display_name: string;
  brand?: string | null;
  category: string;
  specifications: Record<string, string> | null;
  new_price: number | null;
}

export const DEFAULT_FOOTER = "36 mdr. garanti · 30 dages returret";
export const MAX_SPECS = 4;

/** Computere: Processor, RAM, SSD, Skærm. Alle andre enheder: Lager, Farve, Batteri. */
export function isComputerCategory(category: string | null | undefined): boolean {
  return category === "laptop";
}

/** 999900 øre -> 9999 kr. Afrundes til hele kroner, skiltet viser aldrig ører. */
export function oereToKr(oere: number | null | undefined): number | null {
  if (oere == null || !Number.isFinite(oere) || oere <= 0) return null;
  return Math.round(oere / 100);
}

/** 9999 -> "9.999,-" (dansk tusindtalsseparator, ingen decimaler). */
export function formatTagPrice(kr: number | null | undefined): string {
  if (kr == null || !Number.isFinite(kr)) return "";
  const whole = Math.round(kr);
  const digits = String(Math.abs(whole)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${whole < 0 ? "-" : ""}${digits},-`;
}

/** "9.999,-", "9999", "9 999 kr" -> 9999. Tom tekst -> null. */
export function parseKrInput(input: string): number | null {
  const cleaned = input.replace(/,-\s*$/, "").replace(/,\d{1,2}\s*$/, "").replace(/[^\d]/g, "");
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

export function gradeTagLabel(grade: string | null | undefined, conditionNotes?: string | null): string {
  const g = effectiveGrade({ grade, condition_notes: conditionNotes ?? null });
  return isNewGrade(g) ? "Fabriksny" : `Refurbished · Stand ${g}`;
}

/** Første ikke-tomme værdi blandt nøglerne (store/små bogstaver ligegyldige). */
function pickSpec(specs: Record<string, string> | null, aliases: string[]): string | null {
  if (!specs) return null;
  const wanted = aliases.map((a) => a.toLowerCase());
  for (const alias of wanted) {
    for (const [k, v] of Object.entries(specs)) {
      if (k.trim().toLowerCase() === alias && typeof v === "string" && v.trim()) return v.trim();
    }
  }
  return null;
}

/** "512GB", "1TB SSD NVMe M.2" -> "512 GB", "1 TB". Ukendt format returneres uændret. */
export function formatCapacity(raw: string | null | undefined): string | null {
  if (!raw?.trim()) return null;
  const m = raw.match(/(\d+(?:[.,]\d+)?)\s*(GB|TB)/i);
  return m ? `${m[1]} ${m[2].toUpperCase()}` : raw.trim();
}

/** "QuadCore Intel(R) Core(TM) i5-1145G7" -> "Intel Core i5-1145G7". */
export function cleanProcessor(raw: string): string {
  return raw
    .replace(/\((R|TM|C)\)/gi, "")
    .replace(/^(single|dual|quad|hexa|octa)[- ]?core\s+/i, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/** '14"' og '14' -> '14"'; '13,3 tommer' bevares. */
function cleanScreen(raw: string): string {
  const v = raw.split(/\s+-\s+/)[0].trim();
  return /^\d+(?:[.,]\d+)?$/.test(v) ? `${v}"` : v;
}

export function buildSpecs(device: TagDeviceInput, template: TagTemplateInput): TagSpec[] {
  const specs = template.specifications;
  const out: TagSpec[] = [];
  const push = (label: string, value: string | null | undefined) => {
    if (value && value.trim()) out.push({ label, value: value.trim() });
  };

  if (isComputerCategory(template.category)) {
    const chip = pickSpec(specs, ["Chip"]);
    const cpu = pickSpec(specs, ["Processor", "CPU"]);
    if (chip && !cpu) push("Chip", chip);
    else push("Processor", cpu ? cleanProcessor(cpu) : null);
    push("RAM", formatCapacity(pickSpec(specs, ["RAM", "Hukommelse", "Arbejdshukommelse"])));
    // Enhedens egen lagerplads vinder over skabelonens, den er registreret pr. eksemplar.
    push("SSD", formatCapacity(device.storage) ?? formatCapacity(pickSpec(specs, ["SSD", "Lager", "Storage", "Harddisk", "Lagerplads"])));
    const screen = pickSpec(specs, ["Skærm", "Skærmstørrelse", "screen_size", "Display"]);
    push("Skærm", screen ? cleanScreen(screen) : null);
  } else {
    push("Lager", formatCapacity(device.storage) ?? formatCapacity(pickSpec(specs, ["Lager", "Lagerplads", "Storage"])));
    push("Farve", device.color ?? pickSpec(specs, ["Farve"]));
    if (device.battery_health != null && device.battery_health > 0) push("Batteri", `${device.battery_health} %`);
  }
  return out.slice(0, MAX_SPECS);
}

let keySeq = 0;
export function newTagKey(): string {
  keySeq += 1;
  return `t${Date.now().toString(36)}${keySeq}`;
}

/** Enhed + skabelon -> skilt. Rent og uden I/O, så det kan testes. */
export function deviceToTag(device: TagDeviceInput, template: TagTemplateInput, key: string = newTagKey()): PriceTagData {
  const computer = isComputerCategory(template.category);
  const battery = device.battery_health != null && device.battery_health > 0 ? device.battery_health : null;
  return {
    key,
    deviceId: device.id,
    label: gradeTagLabel(device.grade, device.condition_notes),
    model: template.display_name.trim(),
    specs: buildSpecs(device, template),
    priceKr: oereToKr(device.selling_price),
    newPriceKr: oereToKr(template.new_price),
    footer: DEFAULT_FOOTER,
    // Telefoner, ure og tablets har batteriet i spec-rækken; computere i bunden.
    battery: computer ? battery : null,
    portrait: isPortraitCategory(template.category),
  };
}

export function emptyTag(key: string = newTagKey()): PriceTagData {
  return {
    key,
    deviceId: null,
    label: "Refurbished · Stand A",
    model: "",
    specs: [
      { label: "Processor", value: "" },
      { label: "RAM", value: "" },
      { label: "SSD", value: "" },
      { label: "Skærm", value: "" },
    ],
    priceKr: null,
    newPriceKr: null,
    footer: DEFAULT_FOOTER,
    battery: null,
  };
}

/** Telefoner og ure står i højformat i holderen; computere og tablets liggende. */
export function isPortraitCategory(category: string | null | undefined): boolean {
  return category === "iphone" || category === "smartphone" || category === "smartwatch";
}

/**
 * Ark til udskrift: liggende og højformat kan ikke dele et ark, så de samles hver for sig
 * (i den rækkefølge de første gang optræder) og deles i ark à 4.
 */
export function tagSheets<T extends { portrait?: boolean }>(items: T[], perSheet = 4): { portrait: boolean; tags: T[] }[] {
  const groups: { portrait: boolean; items: T[] }[] = [];
  for (const it of items) {
    const portrait = !!it.portrait;
    let g = groups.find((x) => x.portrait === portrait);
    if (!g) groups.push((g = { portrait, items: [] }));
    g.items.push(it);
  }
  return groups.flatMap((g) => chunkSheets(g.items, perSheet).map((tags) => ({ portrait: g.portrait, tags })));
}

/** Del listen i ark à 4 skilte (A4 = 2 x 2 A6). */
export function chunkSheets<T>(items: T[], perSheet = 4): T[][] {
  const sheets: T[][] = [];
  for (let i = 0; i < items.length; i += perSheet) sheets.push(items.slice(i, i + perSheet));
  return sheets;
}

/** Skriftstørrelse (pt) til modelnavnet, så lange navne stadig holder sig på to linjer. */
export function modelFontSize(model: string): number {
  const n = model.trim().length;
  if (n <= 16) return 30;
  if (n <= 24) return 25;
  if (n <= 34) return 21;
  return 17;
}
