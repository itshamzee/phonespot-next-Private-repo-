/**
 * Åbningen af PhoneSpot Vejle Gågade, Torvegade 1C (18/12-2026).
 * Den eneste sandhed om åbningstilbuddene på hjemmesiden (ejerbeslutning 17/12-2026):
 * - Gratis beskyttelsesglas til de første 100 kunder er STOPPET 19/12-2026 (ejerbeslutning) og må ikke nævnes.
 * - 15 % på reparation i butikken til og med 1. januar 2027 (samme som OPENING_OFFERS i store-config).
 * - Op til 60 % på brugt elektronik i forhold til nypris.
 *
 * Fladerne vises fra udgivelsen og til og med 1. januar 2027. Før åbningsdagen står der "Åbner fredag".
 * Modulet er rent, så server- og klientkomponenter regner ens.
 */
export type OpeningOffer = {
  key: string;
  figure: string;
  title: string;
  text: string;
  short: string;
  href: string;
  cta: string;
};

export type OpeningCampaign = {
  storeSlug: string;
  street: string;
  city: string;
  /** Hvor butikken ligger i løbende tekst: "på Torvegade 1C", "i Esbjerg Storcenter". */
  place: string;
  /** Kort sted i bjælken og overskrifter: "Torvegade 1C, Vejle". */
  placeShort: string;
  headlineOpen: string;
  headlineSoon: string;
  lead: string;
  hoursLine: string;
  mapsUrl: string;
  href: string;
  /** Hvor bjælken linker på salgs- og besøgssider. */
  visitHref: string;
  photo: string;
  photoAlt: string;
  opensAt: number;
  opensLabel: string;
  endsAt: number;
  untilLabel: string;
  offers: readonly OpeningOffer[];
};

export const AABNING_TORVEGADE: OpeningCampaign = {
  storeSlug: "vejle-gaagade",
  street: "Torvegade 1C",
  city: "Vejle",
  place: "på Torvegade 1C",
  placeShort: "Torvegade 1C, Vejle",
  headlineOpen: "Vi har åbnet på gågaden.",
  headlineSoon: "Ny butik på gågaden.",
  lead: "Reparation, brugte iPhones med 36 måneders garanti, opkøb og tilbehør midt i Vejle.",
  hoursLine: "Man-tor 10-17.30 · Fre 10-18 · Lør 10-15",
  mapsUrl: "https://maps.google.com/?q=Torvegade+1C,+7100+Vejle",
  href: "/butik/vejle-gaagade",
  visitHref: "/besoeg-vejle-gaagade",
  photo: "/images/store/torvegade-1c.webp",
  photoAlt: "PhoneSpot på Torvegade 1C i Vejle",
  /** Åbningsdag 00:00 dansk tid. */
  opensAt: Date.parse("2026-12-18T00:00:00+01:00"),
  opensLabel: "fredag 18. december",
  /** 2. jan. 00:00 dansk tid: fladerne forsvinder. */
  endsAt: Date.parse("2027-01-02T00:00:00+01:00"),
  untilLabel: "1. januar",
  offers: [
    {
      key: "reparation",
      figure: "15 %",
      title: "på reparation.",
      text: "I butikken på Torvegade 1C til og med 1. januar.",
      short: "15 % på reparation",
      href: "/reparation/booking?store=vejle-gaagade",
      cta: "Book reparation",
    },
    {
      key: "brugt",
      figure: "Op til 60 %",
      title: "på brugt elektronik.",
      text: "I forhold til nypris. 36 måneders garanti og testet og klar.",
      short: "Op til 60 % på brugt elektronik i forhold til nypris",
      href: "/iphones",
      cta: "Se brugte iPhones",
    },
  ],
};

/**
 * Åbningen af PhoneSpot Esbjerg, Esbjerg Storcenter (mandag 21/12-2026).
 * Ejerbesked 21/12: "åbningstilbud masse gaver, 15% på alle reparationer op til 60% på brugt elektronik".
 * Slutdato 3/1-2027 er sat af mig (ikke ejerens); ret her, hvis ejeren vælger en anden.
 */
export const AABNING_ESBJERG: OpeningCampaign = {
  storeSlug: "esbjerg",
  street: "Gl. Vardevej 230",
  city: "Esbjerg",
  place: "i Esbjerg Storcenter",
  placeShort: "Esbjerg Storcenter",
  headlineOpen: "Vi har åbnet i Esbjerg.",
  headlineSoon: "Ny butik i Esbjerg.",
  lead: "Reparation, brugte iPhones og bærbare med 36 måneders garanti, opkøb og tilbehør i Esbjerg Storcenter.",
  hoursLine: "Esbjerg Storcenter · Gl. Vardevej 230, 6715 Esbjerg N",
  mapsUrl: "https://maps.google.com/?q=Esbjerg+Storcenter,+Gl.+Vardevej+230,+6715+Esbjerg+N",
  href: "/butik/esbjerg",
  visitHref: "/besoeg-esbjerg",
  photo: "/images/store/esbjerg/facade.webp",
  photoAlt: "PhoneSpots butik i Esbjerg Storcenter set fra centergangen",
  opensAt: Date.parse("2026-12-21T00:00:00+01:00"),
  opensLabel: "mandag 21. december",
  endsAt: Date.parse("2027-01-04T00:00:00+01:00"),
  untilLabel: "3. januar",
  offers: [
    {
      key: "gaver",
      figure: "Gaver",
      title: "til åbningen.",
      text: "Masser af åbningsgaver i butikken, så længe lager haves.",
      short: "Åbningsgaver i butikken",
      href: "https://maps.google.com/?q=Esbjerg+Storcenter,+Gl.+Vardevej+230,+6715+Esbjerg+N",
      cta: "Find vej",
    },
    {
      key: "reparation",
      figure: "15 %",
      title: "på alle reparationer.",
      text: "I butikken i Esbjerg Storcenter til og med 3. januar.",
      short: "15 % på alle reparationer",
      href: "/reparation-esbjerg",
      cta: "Se priser",
    },
    {
      key: "brugt",
      figure: "Op til 60 %",
      title: "på brugt elektronik.",
      text: "I forhold til nypris. 36 måneders garanti og testet og klar.",
      short: "Op til 60 % på brugt elektronik i forhold til nypris",
      href: "/iphones-esbjerg",
      cta: "Se brugte iPhones",
    },
  ],
};

/** Den åbning, bjælken og forsiden viser nu: den nyeste, der stadig kører. */
export function currentOpening(now: number = Date.now()): OpeningCampaign | null {
  return [AABNING_ESBJERG, AABNING_TORVEGADE].find((c) => now < c.endsAt) ?? null;
}

/** Alle åbninger, hvis butik er åbnet og hvis tilbud stadig kører. Vejle først (ejerprioritet). */
export function activeOpenings(now: number = Date.now()): OpeningCampaign[] {
  return [AABNING_TORVEGADE, AABNING_ESBJERG].filter((c) => now >= c.opensAt && now < c.endsAt);
}

/** Åbningen for en butik, hvis dens tilbud stadig kører. */
export function openingForStore(slug: string, now: number = Date.now()): OpeningCampaign | null {
  return [AABNING_ESBJERG, AABNING_TORVEGADE].find((c) => c.storeSlug === slug && now < c.endsAt) ?? null;
}

/** Købstilbuddene (uden reparation) for en åbning. */
export function salesOffers(c: OpeningCampaign): readonly OpeningOffer[] {
  return c.offers.filter((o) => o.key !== "reparation");
}

/** Butikssiden uden reparation: den side, annoncer for butikken lander på. */
export const TORVEGADE_VISIT_HREF = "/besoeg-vejle-gaagade";

/** Tilbuddene, der handler om køb. Bruges på salgs- og butikssider, som annoncer lander på. */
export const TORVEGADE_SALES_OFFERS = AABNING_TORVEGADE.offers.filter((o) => o.key !== "reparation");

/**
 * Salgs- og besøgssider. Her viser åbningsbjælken kun købstilbuddene og linker til
 * besøgssiden, for alle besøgende: Google Ads tillader ikke reparationstilbud på
 * sider, som annoncer lander på.
 */
const SALES_PATHS = ["/besoeg-", "/iphones", "/ipads", "/baerbare", "/tilbehoer", "/saelg-din-enhed"];
export function isSalesLandingPath(pathname: string): boolean {
  return SALES_PATHS.some((p) => pathname === p || pathname.startsWith(p.endsWith("-") ? p : `${p}/`) || pathname.startsWith(`${p}-`));
}

/** Skal åbningsfladerne vises nu? */
export function isTorvegadeOpeningCampaign(now: number = Date.now()): boolean {
  return now < AABNING_TORVEGADE.endsAt;
}

/** Er butikken åbnet? Før åbningsdagen skriver fladerne "Åbner fredag 18. december". */
export function isTorvegadeOpen(now: number = Date.now()): boolean {
  return now >= AABNING_TORVEGADE.opensAt;
}

/** Er butikken bag åbningen åbnet? */
export function isOpeningOpen(c: OpeningCampaign, now: number = Date.now()): boolean {
  return now >= c.opensAt;
}
