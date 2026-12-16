import { REPAIR_WARRANTY_ANSWER } from "@/lib/repairs/warranty-copy";
import { openingHoursText, type StoreLocationConfig } from "@/lib/store-config";

/** Egen tekst til de to butikker, der åbner i december 2026. Kun bekræftede oplysninger. */
export type NewStoreContent = {
  metaTitle: string;
  metaDescription: string;
  /** "midt i Vejle" / "i Esbjerg Storcenter" */
  placeLine: string;
  findWay: string[];
  links: { repair: string; iphones: string; laptops: string; sell: string; glass: string; services: { href: string; label: string }[] };
  faqs: (store: StoreLocationConfig, open: boolean) => { question: string; answer: string }[];
};

const commonFaqs = (town: string, open: boolean) => [
  {
    question: `Skal jeg bestille tid til reparation i ${town}?`,
    answer: open
      ? "Nej, du kan komme forbi uden tid. Du kan også booke online, så kan vi se på forhånd, om reservedelen til din model er på lager."
      : "Nej, når butikken er åbnet, kan du komme forbi uden tid. Du kan også booke online fra åbningsdagen.",
  },
  {
    question: "Kan jeg vente, mens telefonen bliver repareret?",
    answer:
      "Ja, reparationerne laves i butikken. 90 % af vores skærm- og batteriskift er klar på 30 minutter. Andre fejl kan tage længere tid, og du får tiden at vide, før vi går i gang.",
  },
  { question: "Hvilken garanti er der på en reparation?", answer: REPAIR_WARRANTY_ANSWER },
  {
    question: `Kan jeg hente en webordre i ${town}?`,
    answer: open
      ? "Ja. Vælg butikken under levering i kassen, og vent på mailen om, at varen er klar. Ligger den ikke i butikken, sender vi den dertil, typisk på 2-4 hverdage."
      : "Ja, fra den dag butikken åbner. Så kan du vælge den under levering i kassen. Indtil da kan du få varen sendt eller hente den i en af vores andre butikker.",
  },
  {
    question: `Køber I brugte telefoner i ${town}?`,
    answer: open
      ? "Ja, også tablets, computere og konsoller, både virkende og defekte. Beskriv enheden online og få et tilbud, før du kommer. Pengene kommer samme dag, som vi modtager enheden."
      : "Ja, når butikken åbner, kan du aflevere telefoner, tablets, computere og konsoller, både virkende og defekte. Vil du sælge før, kan du få et tilbud online og sende enheden gratis.",
  },
];

export const NEW_STORE_CONTENT: Record<string, NewStoreContent> = {
  "vejle-gaagade": {
    metaTitle: "PhoneSpot Vejle Gågade – Torvegade 1C | Reparation og mobil",
    metaDescription:
      "PhoneSpot på Torvegade 1C midt i Vejle: skærmskift mens du venter, brugte iPhones med 36 mdr. garanti og opkøb af din gamle telefon. Se åbningstider.",
    placeLine: "midt i Vejle",
    findWay: [
      "Butikken ligger på Torvegade 1C i gågaden i Vejle. Har du et ærinde i byen, kan du aflevere telefonen på vejen og hente den, når du er færdig.",
      "Kommer du i bil og vil helt til døren, har vores anden butik på Løversysselvej 3B gratis parkering. Den ligger ca. 1 km fra centrum og har også åbent om søndagen.",
    ],
    links: {
      repair: "/reparation-vejle",
      iphones: "/iphones-vejle",
      laptops: "/baerbare-vejle",
      sell: "/saelg-din-enhed/vejle",
      glass: "/beskyttelsesglas/vejle",
      services: [
        { href: "/reparation-vejle/ipad", label: "iPad-reparation i Vejle" },
        { href: "/reparation-vejle/computer", label: "Computer-reparation i Vejle" },
        { href: "/reparation-vejle/playstation", label: "PlayStation-reparation i Vejle" },
      ],
    },
    faqs: (store, open) => [
      {
        question: "Hvor ligger PhoneSpot i Vejle midtby?",
        answer: `På ${store.street}, ${store.zip} ${store.city}, i gågaden. Vi har også en butik på Løversysselvej 3B i Vejle med gratis parkering ved døren.`,
      },
      { question: "Hvornår har butikken på Torvegade åbent?", answer: `${open ? "Butikken har åbent" : "Når butikken er åbnet, er åbningstiderne"} ${openingHoursText(store.hours)}. På helligdage kan tiderne være anderledes.` },
      {
        question: "Hvad er forskellen på de to butikker i Vejle?",
        answer:
          "Priser, garanti og ydelser er de samme. Torvegade 1C ligger i gågaden og er nemmest, når du alligevel er i byen. Løversysselvej 3B har gratis parkering ved døren og har åbent om søndagen.",
      },
      ...commonFaqs("Vejle", open),
    ],
  },
  esbjerg: {
    metaTitle: "PhoneSpot Esbjerg Storcenter – reparation og brugte iPhones",
    metaDescription:
      "PhoneSpot i Esbjerg Storcenter: reparation af iPhone, Samsung, iPad og konsol, brugte iPhones med 36 mdr. garanti og opkøb af din gamle telefon.",
    placeLine: "i Esbjerg Storcenter",
    findWay: [
      "Butikken ligger i Esbjerg Storcenter på Gl. Vardevej 230 i Esbjerg N. Aflever telefonen, ordn dine andre ærinder i centret, og hent den igen på vej ud.",
      "Bor du i Varde, Ribe eller Bramming, kan du også sende enheden ind med en gratis fragtlabel i stedet for at køre.",
    ],
    links: {
      repair: "/reparation-esbjerg",
      iphones: "/iphones-esbjerg",
      laptops: "/baerbare-esbjerg",
      sell: "/saelg-din-enhed/esbjerg",
      glass: "/beskyttelsesglas/esbjerg",
      services: [
        { href: "/reparation-esbjerg/ipad", label: "iPad-reparation i Esbjerg" },
        { href: "/reparation-esbjerg/computer", label: "Computer-reparation i Esbjerg" },
        { href: "/reparation-esbjerg/playstation", label: "PlayStation-reparation i Esbjerg" },
      ],
    },
    faqs: (store, open) => [
      {
        question: "Hvor ligger PhoneSpot i Esbjerg?",
        answer: `I ${store.mall}, ${store.street}, ${store.zip} ${store.city}.`,
      },
      { question: "Hvad er åbningstiderne i Esbjerg?", answer: `${open ? "Butikken har åbent" : "Når butikken er åbnet, er åbningstiderne"} ${openingHoursText(store.hours)}. På helligdage kan tiderne være anderledes.` },
      ...commonFaqs("Esbjerg", open),
    ],
  },
};
