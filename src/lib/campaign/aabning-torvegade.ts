/**
 * Åbningen af PhoneSpot Vejle Gågade, Torvegade 1C (18/12-2026).
 * Den eneste sandhed om åbningstilbuddene på hjemmesiden (ejerbeslutning 17/12-2026):
 * - Gratis beskyttelsesglas (iPhone og Samsung) til de første 100 kunder i butikken.
 * - 15 % på reparation i butikken til og med 1. januar 2027 (samme som OPENING_OFFERS i store-config).
 * - Op til 60 % på brugt elektronik i forhold til nypris.
 *
 * Fladerne vises fra udgivelsen og til og med 1. januar 2027. Før åbningsdagen står der "Åbner fredag".
 * Modulet er rent, så server- og klientkomponenter regner ens.
 */
export const AABNING_TORVEGADE = {
  storeSlug: "vejle-gaagade",
  street: "Torvegade 1C",
  city: "Vejle",
  href: "/butik/vejle-gaagade",
  photo: "/images/store/torvegade-1c.webp",
  /** Åbningsdag 00:00 dansk tid. */
  opensAt: Date.parse("2026-12-18T00:00:00+01:00"),
  opensLabel: "fredag 18. december",
  /** 2. jan. 00:00 dansk tid: fladerne forsvinder. */
  endsAt: Date.parse("2027-01-02T00:00:00+01:00"),
  untilLabel: "1. januar",
  offers: [
    {
      key: "glas",
      figure: "Gratis",
      title: "beskyttelsesglas.",
      text: "Til iPhone og Samsung. Til de første 100 kunder i den nye butik.",
      short: "Gratis beskyttelsesglas til de første 100 kunder",
      href: "/butik/vejle-gaagade",
      cta: "Se butikken",
    },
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
      short: "Op til 60 % på brugt elektronik",
      href: "/iphones",
      cta: "Se brugte iPhones",
    },
  ],
} as const;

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
