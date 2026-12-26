import { STORE_IDS, normalizeStoreId, type StoreId } from "@/lib/stores";
import { LEGAL_ENTITY } from "@/lib/company";

// Declared before the store tables because UPCOMING_STORES uses it.
const COMPANY_EMAIL_ADDRESS = "info@phonespot.dk";

export interface StoreLocationConfig {
  slug: string;
  name: string;
  /** Kort navn i valg og lister. Byen alene er ikke entydig: Vejle har to butikker. */
  label: string;
  company: string;
  mall: string | null;
  street: string;
  city: string;
  zip: string;
  country: string;
  countryCode: string;
  phone: string;
  email: string;
  shopifyLocationId: string | null;
  hours: {
    /** Mandag-fredag, eller mandag-torsdag når `friday` er sat. */
    weekdays: string;
    friday?: string;
    saturday: string;
    /** "10:00 – 15:00" eller "Lukket". */
    sunday: string;
  };
  /** Første åbningsdag (YYYY-MM-DD, dansk tid). Før den kan butikken ikke vælges. */
  opensOn?: string;
  /** Butikkens Google-profil (fast profil-id), til sameAs i schema. */
  googleProfileUrl?: string;
  googleMapsUrl: string;
  googleMapsEmbed: string;
  coordinates: { lat: number; lng: number };
}

// TODO(lokal SEO): Begge butikker bruger i dag samme telefonnummer
// (+45 61 10 00 48). Google Business Profile og lokal søgning forventer et
// separat, lokalt nummer pr. lokation (NAP-konsistens). Når Vejle og Slagelse
// får hvert sit nummer, opdateres `phone` her, og de kommer automatisk med i
// JSON-LD, sidefod og llms.txt. Ret IKKE nummeret, før de nye numre er oprettet.
export const STORES: Record<string, StoreLocationConfig> = {
  slagelse: {
    slug: "slagelse",
    name: "PhoneSpot Slagelse (VestsjællandsCentret)",
    label: "Slagelse",
    company: LEGAL_ENTITY.name,
    mall: "VestsjællandsCentret",
    street: "VestsjællandsCentret 10A, 103",
    city: "Slagelse",
    zip: "4200",
    country: "Danmark",
    countryCode: "DK",
    phone: "+45 61 10 00 48",
    email: "slagelse@phonespot.dk",
    shopifyLocationId: "90389381464",
    hours: {
      weekdays: "10:00 – 19:00",
      saturday: "10:00 – 17:00",
      sunday: "10:00 – 17:00",
    },
    // Intentionally NOT "street" (VestsjællandsCentret 10A, 103): Google's
    // text-search query is fuzzy on the mall name but breaks on the precise
    // entrance/unit suffix. Verified against a geocoder — "...10A, 103,
    // 4200 Slagelse" returns zero results, while "...10, 4200 Slagelse"
    // resolves fine near the mall. Keep this query mall-only so the pin
    // keeps resolving; the precise unit lives in `street` for copy/labels.
    googleMapsUrl:
      "https://maps.google.com/?q=VestsjællandsCentret+10,+4200+Slagelse",
    googleMapsEmbed:
      "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d2245.5!2d11.3531!3d55.4028!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x464d93d2c7b5c5a1%3A0x0!2sVestsj%C3%A6llandsCentret!5e0!3m2!1sda!2sdk!4v1",
    coordinates: { lat: 55.4028, lng: 11.3531 },
  },
  vejle: {
    slug: "vejle",
    name: "PhoneSpot Vejle N (Bredballe)",
    label: "Vejle N (Bredballe)",
    company: LEGAL_ENTITY.name,
    mall: null,
    street: "Løversysselvej 3B",
    city: "Vejle",
    zip: "7100",
    country: "Danmark",
    countryCode: "DK",
    phone: "+45 61 10 00 48",
    email: "vejle@phonespot.dk",
    shopifyLocationId: null,
    hours: {
      weekdays: "10:00 – 17:30",
      saturday: "10:00 – 15:00",
      sunday: "10:00 – 15:00",
    },
    googleMapsUrl:
      "https://maps.google.com/?q=Løversysselvej+3B,+7100+Vejle",
    googleMapsEmbed:
      "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d2240!2d9.5554!3d55.7076!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x464c94f2a3b5c5a1%3A0x0!2sL%C3%B8versysselvej+3B!5e0!3m2!1sda!2sdk!4v1",
    coordinates: { lat: 55.7076, lng: 9.5554 },
  },
  "vejle-gaagade": {
    slug: "vejle-gaagade",
    name: "PhoneSpot Vejle C (Gågade)",
    label: "Vejle C (Gågade)",
    company: LEGAL_ENTITY.name,
    mall: null,
    street: "Torvegade 1C",
    city: "Vejle",
    zip: "7100",
    country: "Danmark",
    countryCode: "DK",
    phone: "+45 61 10 00 48",
    // Butikken har ingen egen postkasse; Vejles modtager begges henvendelser.
    email: "vejle@phonespot.dk",
    shopifyLocationId: null,
    // Fra Google-profilen (ejeren 2026-12-16).
    hours: {
      weekdays: "10:00 – 17:30",
      friday: "10:00 – 18:00",
      saturday: "10:00 – 15:00",
      sunday: "Lukket",
    },
    opensOn: "2026-12-18",
    googleMapsUrl: "https://maps.google.com/?q=Torvegade+1C,+7100+Vejle",
    googleMapsEmbed: "https://www.google.com/maps/embed?origin=mfe&pb=!1m2!2m1!1sTorvegade+1C,+7100+Vejle",
    coordinates: { lat: 55.708321, lng: 9.532943 },
  },
  esbjerg: {
    slug: "esbjerg",
    name: "PhoneSpot Esbjerg Storcenter",
    label: "Esbjerg Storcenter",
    company: LEGAL_ENTITY.name,
    // Adressen er frigivet af ejeren 2026-12-16.
    mall: "Esbjerg Storcenter",
    street: "Gl. Vardevej 230",
    city: "Esbjerg N",
    zip: "6715",
    country: "Danmark",
    countryCode: "DK",
    phone: "+45 61 10 00 48",
    email: "esbjerg@phonespot.dk",
    shopifyLocationId: null,
    // Storcentrets åbningstider; ikke bekræftet af ejeren (2026-12-21).
    hours: {
      weekdays: "10:00 – 19:00",
      saturday: "10:00 – 16:00",
      sunday: "10:00 – 16:00",
    },
    googleMapsUrl: "https://maps.google.com/?q=Esbjerg+Storcenter,+Gl.+Vardevej+230,+6715+Esbjerg+N",
    googleMapsEmbed: "https://www.google.com/maps/embed?origin=mfe&pb=!1m2!2m1!1sEsbjerg+Storcenter,+Gl.+Vardevej+230,+6715+Esbjerg+N",
    googleProfileUrl: "https://www.google.com/search?kgmid=/g/11p7fq60jz",
    opensOn: "2026-12-21",
    coordinates: { lat: 55.508717, lng: 8.447385 },
  },
};

/** Dagens dato i Danmark som YYYY-MM-DD. */
function danishDate(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Copenhagen" }).format(now);
}

/** Har butikken åbnet? Butikker uden `opensOn` har været åbne længe. */
export function isStoreOpened(store: Pick<StoreLocationConfig, "opensOn">, now: Date = new Date()): boolean {
  return !store.opensOn || danishDate(now) >= store.opensOn;
}

/** De butikker, en kunde kan vælge lige nu, i visningsrækkefølge. */
export function openedStoreIds(now: Date = new Date()): StoreId[] {
  return STORE_IDS.filter((id) => isStoreOpened(STORES[id], now));
}

/**
 * Butikken bag en afhentningsmetode ("pickup_vejle", ældre: "click_collect_vejle").
 * Præcis sammenligning, så "pickup_vejle-gaagade" aldrig bliver til Vejle eller Slagelse.
 */
export function storeForPickupMethod(method: string | null | undefined): StoreLocationConfig | null {
  const slug = /^(?:pickup|click_collect)_(.+)$/.exec(method ?? "")?.[1];
  return slug && Object.hasOwn(STORES, slug) ? STORES[slug] : null;
}

/** "fredag den 18. december" for en butik med fast åbningsdato. */
export function openingDateLabel(opensOn: string): string {
  // Samles selv: "den" mangler i nogle udgaver af ICU, så teksten ville skifte med serveren.
  const date = new Date(`${opensOn}T12:00:00Z`);
  const part = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("da-DK", { ...options, timeZone: "UTC" }).format(date);
  return `${part({ weekday: "long" })} den ${date.getUTCDate()}. ${part({ month: "long" })}`;
}

/** Siden om reparation for butikken. Vejle Gågade har ingen egen ydelsesside: byens sider ligger under Vejle. */
export function repairPagePath(store: Pick<StoreLocationConfig, "slug">): string {
  return ["vejle", "slagelse", "esbjerg"].includes(store.slug) ? `/reparation-${store.slug}` : `/butik/${store.slug}`;
}

/** Butikker, der er annonceret, men ikke åbne endnu, med hvornår de åbner ("fredag den 18. december", "uge 52"). */
export function notYetOpenStores(now: Date = new Date()): (StoreLocationConfig & { opens: string })[] {
  return [
    ...STORE_IDS.map((id) => STORES[id])
      .filter((store) => !isStoreOpened(store, now))
      .map((store) => ({ ...store, opens: openingDateLabel(store.opensOn!) })),
    ...Object.values(UPCOMING_STORES),
  ];
}

/** Butikken bag et slug, også før den er åbnet. */
export function storeBySlug(slug: string): StoreLocationConfig {
  const store = STORES[slug] ?? UPCOMING_STORES[slug];
  if (!store) throw new Error(`Ukendt butik: ${slug}`);
  return store;
}

/** Byens navn i løbende tekst: "Esbjerg", selvom postadressen er "Esbjerg N". */
export function storeTown(store: StoreLocationConfig): string {
  return store.city.replace(/ [NSVØ]$/, "");
}

/**
 * Byerne med en åben butik i løbende tekst: "Vejle og Slagelse", og
 * "Vejle, Esbjerg og Slagelse" fra den dag Esbjerg er flyttet til STORES og åbnet.
 */
export function storeTowns(word: "og" | "eller" = "og", now: Date = new Date()): string {
  const opened = new Set(openedStoreIds(now).map((id) => storeTown(STORES[id])));
  const towns = ["Vejle", "Esbjerg", "Slagelse"].filter((town) => opened.has(town));
  return towns.length < 2 ? towns.join("") : `${towns.slice(0, -1).join(", ")} ${word} ${towns.at(-1)}`;
}

/** "fredag den 18. december" / "i uge 52", eller null når butikken er åben. */
export function opensWhen(store: StoreLocationConfig | UpcomingStoreConfig, now: Date = new Date()): string | null {
  if ("opens" in store) return `i ${store.opens}`;
  return isStoreOpened(store, now) ? null : openingDateLabel(store.opensOn!);
}

/** Teksten kunden ser for en afhentningsmetode, ellers null. */
export function pickupLabel(method: string | null | undefined): string | null {
  const store = storeForPickupMethod(method);
  return store ? `Afhentning i ${store.name}` : null;
}

/** Fejltekst, hvis nogen prøver at booke i en butik, der ikke er åbnet, ellers null. */
export function notOpenYetError(storeId: unknown, now: Date = new Date()): string | null {
  if (typeof storeId !== "string") return null;
  const slug = normalizeStoreId(storeId) ?? storeId.trim().toLowerCase();
  const store = notYetOpenStores(now).find((s) => s.slug === slug);
  return store ? `${store.name} er ikke åbnet endnu. Vælg en anden butik.` : null;
}

/** Åbningstilbud i nye butikker. `until` er sidste dag, inklusive. */
export const OPENING_OFFERS: Record<string, { text: string; until: string; untilLabel: string }> = {
  "vejle-gaagade": { text: "15 % på reparation", until: "2027-01-01", untilLabel: "1. januar 2027" },
  esbjerg: { text: "15 % på reparation", until: "2027-01-03", untilLabel: "3. januar 2027" },
};

export function openingOfferActive(slug: string, now: Date = new Date()): boolean {
  const offer = OPENING_OFFERS[slug];
  const store = STORES[slug];
  return Boolean(offer && store && isStoreOpened(store, now) && danishDate(now) <= offer.until);
}

/**
 * Google-anmeldelseslink pr. butik, brugt i SMS'en "anmeldelse" når en
 * reparation er afhentet. Tom streng = ingen anmodning sendes.
 * Links fra Google Business Profile > "Få flere
 * anmeldelser" (sat 2026-10-15).
 * Må aldrig kobles til rabat eller anden belønning (forbudt hos Google).
 */
export const GOOGLE_REVIEW_URLS: Record<string, string> = {
  vejle: "https://g.page/r/CTgFSwlcffcGEAE/review",
  slagelse: "https://g.page/r/Cbc4IBW5zl20EAE/review",
  "vejle-gaagade": "https://g.page/r/CccUd4IK3FYDEBM/review",
  esbjerg: "https://g.page/r/CQCdgWKK_pZdEBM/review",
};

/** En annonceret butik uden fast åbningsdato. Adressen er offentlig. */
export interface UpcomingStoreConfig extends StoreLocationConfig {
  /** Vises som "Åbner {opens}": en uge, ikke en dato, indtil datoen er fast. */
  opens: string;
}

/**
 * Stores that are announced but not open yet. Deliberately kept out of STORES:
 * everything that iterates STORES (checkout pickup, booking, contact form,
 * mail signatures, the mail agent) would otherwise offer a store customers
 * cannot visit. Only the /butik pages read this. When a store opens, move it
 * into STORES and add it to StoreId in src/lib/stores.ts.
 */
export const UPCOMING_STORES: Record<string, UpcomingStoreConfig> = {
};

// Backwards compatibility
export const STORE = STORES.slagelse;

/**
 * The company-wide inbox, as opposed to a single store's.
 *
 * Anything that speaks for PhoneSpot as a whole — the footer, general contact
 * details — must use this rather than STORE.email, which is Slagelse's own
 * mailbox and stopped being the shared one when slagelse@ was created.
 */
export const COMPANY_EMAIL = COMPANY_EMAIL_ADDRESS;

/**
 * The store a record belongs to, for signing customer mail with the right
 * address. Falls back to Slagelse for records with no store — that is what
 * every one of these mails was hardcoded to before store attribution existed,
 * and the customer still has to be given an address to turn up at.
 */
export function storeForId(storeId?: string | null): StoreLocationConfig {
  const slug = normalizeStoreId(storeId);
  return slug ? STORES[slug] : STORE;
}
export type StoreConfig = StoreLocationConfig;

/** "10:00 – 19:00" (config format) → JSON-LD OpeningHoursSpecification entries. */
export function openingHoursJsonLd(hours: StoreLocationConfig["hours"]) {
  const span = (s: string) => {
    const [opens, closes] = s.split("–").map((t) => t.trim());
    return { opens, closes };
  };
  const days: [string[], string][] = hours.friday
    ? [
        [["Monday", "Tuesday", "Wednesday", "Thursday"], hours.weekdays],
        [["Friday"], hours.friday],
      ]
    : [[["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"], hours.weekdays]];
  days.push([["Saturday"], hours.saturday], [["Sunday"], hours.sunday]);
  // Lukkede dage udelades: schema.org læser en manglende dag som lukket.
  return days
    .filter(([, hoursText]) => hoursText.includes("–"))
    .map(([dayOfWeek, hoursText]) => ({ "@type": "OpeningHoursSpecification", dayOfWeek, ...span(hoursText) }));
}

/** Åbningstider som rækker til visning. Fredag får sin egen række, når den afviger. */
/** Centret, når det ikke allerede står i butiksnavnet ("PhoneSpot Esbjerg Storcenter"). */
export function mallOutsideName(store: Pick<StoreLocationConfig, "name" | "mall">): string | null {
  return store.mall && !store.name.includes(store.mall) ? store.mall : null;
}

export function openingHoursRows(hours: StoreLocationConfig["hours"]): { label: string; value: string }[] {
  return [
    { label: hours.friday ? "Mandag–torsdag" : "Mandag–fredag", value: hours.weekdays },
    ...(hours.friday ? [{ label: "Fredag", value: hours.friday }] : []),
    { label: "Lørdag", value: hours.saturday },
    { label: "Søndag", value: hours.sunday },
  ];
}

/** Kompakt linje: "Man-Tor 10-17:30 · Fre 10-18 · Lør 10-15 · Søn lukket". */
export function openingHoursShort(hours: StoreLocationConfig["hours"], dash = "-"): string {
  const compact = (range: string) => range.replace(/:00/g, "").replace(/\s*–\s*/g, dash);
  const week = hours.friday
    ? [`Man${dash}Tor ${compact(hours.weekdays)}`, `Fre ${compact(hours.friday)}`]
    : [`Man${dash}Fre ${compact(hours.weekdays)}`];
  const weekend =
    hours.saturday === hours.sunday
      ? [`Lør${dash}Søn ${compact(hours.saturday)}`]
      : [`Lør ${compact(hours.saturday)}`, `Søn ${hours.sunday === "Lukket" ? "lukket" : compact(hours.sunday)}`];
  return [...week, ...weekend].join(" · ");
}

/** Åbningstider i en sætning: "mandag–torsdag 10:00 – 17:30, fredag ...". */
export function openingHoursText(hours: StoreLocationConfig["hours"]): string {
  return openingHoursRows(hours).map((r) => `${r.label.toLowerCase()} ${r.value.toLowerCase()}`).join(", ");
}

/** Butikkens Google-anmeldelseslink, eller null hvis det endnu ikke er sat. */
export function googleReviewUrl(storeId?: string | null): string | null {
  const url = GOOGLE_REVIEW_URLS[storeForId(storeId).slug]?.trim();
  return url ? url : null;
}

/**
 * Anmeldelseslinket i SMS'en: phonespot.dk/anmeld/<butik>, som videresender til
 * Google. GatewayAPI afviser links, der ikke er whitelistet (0x1903), og
 * godkender ikke forkortede links som g.page, så SMS'er linker kun til eget domæne.
 */
export function smsReviewUrl(storeId?: string | null): string | null {
  if (!googleReviewUrl(storeId)) return null;
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? "https://phonespot.dk";
  return `${base}/anmeld/${storeForId(storeId).slug}`;
}
