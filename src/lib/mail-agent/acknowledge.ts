/**
 * Kvittering til kunder, når assistenten ikke selv kan svare.
 *
 * En kunde, der skriver til en postkasse med kvittering slået til, hører altid
 * noget med det samme: enten assistentens eget svar eller denne kvittering om,
 * at et menneske svarer inden for åbningstiden. Slået fra som standard
 * (`app_settings.mail_agent.ackMailboxes`).
 */
import { STORES, type StoreLocationConfig } from "@/lib/store-config";
import type { MailAgentSettings, MailCategory } from "./types";

/** Navnet på kvitteringens række i tråden. Bruges også til at se, om tråden allerede har fået en. */
export const ACK_STAFF_NAME = "Automatisk kvittering";

type Hours = StoreLocationConfig["hours"];

/** Kategorier, hvor en kunde venter på et menneske. Leverandører og støj får ingen kvittering. */
const ACK_CATEGORIES: MailCategory[] = ["ordre", "reparation", "opkoeb", "retur_reklamation", "andet"];

/** Afsendere og emner, der er maskiner eller autosvar: dem svarer vi aldrig automatisk. */
const MACHINE_SENDER = /^(no-?reply|noreply|do-?not-?reply|mailer-daemon|postmaster|bounce|notifications?)@|@(.*\.)?(noreply|no-reply)\./i;
const AUTO_SUBJECT = /^(auto(matic|matisk)?[ -]?(reply|svar)|autosvar|out of office|ikke på kontoret|fraværende|undeliverable|delivery status)/i;

/** Åbningstider for kundeservice på en postkasse: butikkens egne, ellers Vejle (hovedbutik). */
export function serviceHoursFor(storeId: "slagelse" | "vejle" | null): Hours {
  return (storeId ? STORES[storeId] : STORES.vejle).hours;
}

function minutes(clock: string): number | null {
  const m = clock.trim().match(/^(\d{1,2})[:.](\d{2})$/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

function span(text: string | undefined): { from: number; to: number; fromLabel: string } | null {
  if (!text) return null;
  const [a, b] = text.split(/[–—-]/).map((t) => t.trim());
  const from = minutes(a ?? "");
  const to = minutes(b ?? "");
  if (from === null || to === null) return null;
  return { from, to, fromLabel: (a ?? "").replace(":", ".") };
}

function spanForDay(hours: Hours, weekday: number) {
  // 0 = søndag … 6 = lørdag
  if (weekday === 0) return span(hours.sunday);
  if (weekday === 6) return span(hours.saturday);
  return span(hours.weekdays);
}

function copenhagen(now: Date): { weekday: number; minute: number } {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Copenhagen",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  return { weekday, minute: Number(get("hour")) * 60 + Number(get("minute")) };
}

const DAY_NAMES = ["søndag", "mandag", "tirsdag", "onsdag", "torsdag", "fredag", "lørdag"];

/** Er der åbent nu, og ellers hvornår der næste gang svares ("i dag fra kl. 10.00"). */
export function serviceWindow(hours: Hours, now: Date): { open: boolean; next: string | null } {
  const { weekday, minute } = copenhagen(now);
  const today = spanForDay(hours, weekday);
  if (today && minute >= today.from && minute < today.to) return { open: true, next: null };
  if (today && minute < today.from) return { open: false, next: `i dag fra kl. ${today.fromLabel}` };
  for (let i = 1; i <= 7; i++) {
    const day = (weekday + i) % 7;
    const s = spanForDay(hours, day);
    if (s) return { open: false, next: `${i === 1 ? "i morgen" : `på ${DAY_NAMES[day]}`} fra kl. ${s.fromLabel}` };
  }
  return { open: false, next: null };
}

/** Kvitteringens tekst. Hilsen og signatur lægges på af mailskabelonen. */
export function acknowledgementBody(opts: { hours: Hours; phone: string; now: Date }): string {
  const w = serviceWindow(opts.hours, opts.now);
  const when = w.open
    ? "Vi har modtaget den og vender tilbage med et svar inden for åbningstiden, typisk inden for 2 timer."
    : w.next
      ? `Vi har modtaget den. Vi har lukket lige nu og svarer ${w.next}.`
      : "Vi har modtaget den og vender tilbage med et svar hurtigst muligt.";
  const phone = opts.phone.replace(/^\+45\s*/, "");
  return [
    "Tak for din henvendelse.",
    when,
    `Haster det, er du velkommen til at ringe til os på ${phone} i åbningstiden.`,
    "Du behøver ikke skrive igen. Vi svarer i denne tråd.",
  ].join("\n\n");
}

export interface AckDecisionInput {
  settings: MailAgentSettings;
  mailbox: string;
  category: MailCategory;
  /** Ny tråd: kun den første mail i en tråd får kvittering. */
  newThread: boolean;
  /** Assistenten har selv svaret på mailen. */
  autoSent: boolean;
  fromEmail: string;
  subject: string;
  listUnsubscribe: boolean;
}

/** Kun rigtige kunder, kun første mail i tråden, og kun når assistenten ikke selv har svaret. */
export function shouldAcknowledge(i: AckDecisionInput): boolean {
  if (!i.settings.enabled) return false;
  if (!i.settings.ackMailboxes.includes(i.mailbox.toLowerCase())) return false;
  if (i.autoSent || !i.newThread) return false;
  if (!ACK_CATEGORIES.includes(i.category)) return false;
  if (i.listUnsubscribe) return false;
  if (MACHINE_SENDER.test(i.fromEmail) || AUTO_SUBJECT.test(i.subject.trim())) return false;
  if (i.fromEmail.toLowerCase().endsWith("@phonespot.dk")) return false;
  return true;
}
