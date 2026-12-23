import type { CountCandidate, LastCount } from "@/lib/stock/count";
import { copenhagenDateString } from "@/lib/pos/copenhagen";

/** Rene regler for optællingsskærmen: taltastatur, gentagne scanninger og store forskelle. */

/** `replace`: tallet kom fra en scanning eller +1, så næste ciffer erstatter det. */
export type Entry = { digits: string; replace: boolean };

export const EMPTY_ENTRY: Entry = { digits: "", replace: false };
export const MAX_COUNT = 100_000;

export function pressDigit(entry: Entry, digit: string): Entry {
  const base = entry.replace || entry.digits === "0" ? "" : entry.digits;
  const digits = base + digit;
  if (Number(digits) > MAX_COUNT) return entry;
  return { digits, replace: false };
}

export function pressDelete(entry: Entry): Entry {
  return { digits: entry.digits.slice(0, -1), replace: false };
}

export function pressPlusOne(entry: Entry): Entry {
  return { digits: String(Math.min(MAX_COUNT, Number(entry.digits || "0") + 1)), replace: true };
}

/** Sammenligningsform for en scannet kode: store/små bogstaver og UPC-A kontra EAN-13 med foranstillet 0. */
function codeKey(raw: string): string {
  const code = raw.trim().toLowerCase();
  return /^0\d{12}$/.test(code) ? code.slice(1) : code;
}

/** Hører koden til den vare der allerede er fremme? `codes` er de koder, den er åbnet med. */
export function matchesCode(item: CountCandidate, codes: readonly string[], scanned: string): boolean {
  const key = codeKey(scanned);
  return [item.ean, item.barcode, item.productNumber, ...codes].some((c) => !!c && codeKey(c) === key);
}

export function countedToday(last: LastCount | null, now: Date = new Date()): boolean {
  return !!last && copenhagenDateString(new Date(last.createdAt)) === copenhagenDateString(now);
}

/** "i dag", "i går" eller "d. 12/12" (dansk tid). */
export function dayLabel(iso: string, now: Date = new Date()): string {
  const day = copenhagenDateString(new Date(iso));
  if (day === copenhagenDateString(now)) return "i dag";
  if (day === copenhagenDateString(new Date(now.getTime() - 24 * 3_600_000))) return "i går";
  const [, month, date] = day.split("-");
  return `d. ${Number(date)}/${Number(month)}`;
}

/** Spørg en ekstra gang: mere end 10 og mere end 5 gange så mange, eller 10+ der bliver til 0. */
export function isLargeDifference(previous: number, counted: number): boolean {
  if (previous > 0 && counted > 10 && counted > 5 * previous) return true;
  return previous >= 10 && counted === 0;
}

export type Choice = "add" | "replace";

/** Antallet der gemmes. "Læg til" bygger på det registrerede antal lige nu. */
export function totalToSave(entered: number, registered: number, choice: Choice | null): number {
  return choice === "add" ? registered + entered : entered;
}

export function firstName(name: string | null): string | null {
  return name?.trim().split(/\s+/)[0] || null;
}
