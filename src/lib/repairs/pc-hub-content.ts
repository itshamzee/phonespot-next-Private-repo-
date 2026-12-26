import { storeTowns } from "@/lib/store-config";
import { fitTitle } from "@/lib/repairs/hub-meta";
import type { BrandHubContent, HubFaq } from "./brand-hub-content";
import type { ConsoleModelPage } from "./console-model-content";
import {
  PC_BRANDS,
  PC_OTHER_MODEL_SLUG,
  getPcBrand,
  getPcSeries,
  otherModelName,
  type PcBrand,
} from "./pc-catalog";

/**
 * Tekst til pc-mærkernes sider. Bygger på pc-catalog.ts.
 *
 * Garantien på computerreparation følger samme linje som de lokale
 * computer-sider (local-service-pages.ts): den aftales ved den enkelte
 * reparation og står på kvitteringen. Ingen priser, før ejeren har fastsat dem.
 */

export const PC_WARRANTY_LINE =
  "Garantien aftaler vi ved den enkelte reparation, og den står på din kvittering.";

export const PC_QUOTE_LINE =
  "Du får en fast pris, før vi går i gang, og du betaler ikke for en reparation, du ikke har sagt ja til.";

const isLaptopBrand = (brand: PcBrand) => brand.slug !== "stationaer-pc";

function faqs(brand: PcBrand): HubFaq[] {
  const thing = brand.noun;
  return [
    {
      question: `Hvad koster det at reparere en ${thing}?`,
      answer: `Prisen afhænger af modellen og af, hvilken del der skal skiftes. Der findes så mange modeller, at vi ikke har en fast prisliste. Kom forbi med computeren eller book en tid, så ser vi på den ved disken og giver dig en fast pris, før vi går i gang.`,
    },
    {
      question: "Hvor finder jeg modelnummeret?",
      answer: brand.findModel,
    },
    {
      question: "Hvor lang tid tager reparationen?",
      answer:
        "Det afhænger af, om delen er på lager. Skal den bestilles hjem, går der typisk nogle hverdage, og du får en tidsramme sammen med prisen. Rens og ny kølepasta kan ofte klares uden at bestille dele.",
    },
    {
      question: "Hvad sker der med mine filer?",
      answer:
        "Vi rører ikke dine filer ved skift af skærm, tastatur, batteri, ladestik eller blæser. Tag alligevel en sikkerhedskopi, før du afleverer computeren, hvis du kan.",
    },
    {
      question: "Hvilken garanti får jeg?",
      answer: `${PC_WARRANTY_LINE} Behandling af væskeskade har 3 måneders garanti.`,
    },
    ...(isLaptopBrand(brand) && brand.slug !== "baerbar"
      ? [
          {
            question: `Er I tilknyttet ${brand.name}?`,
            answer: `Nej, vi er et uafhængigt værksted og ikke tilknyttet ${brand.name}. Er computeren stadig dækket af producentens garanti eller reklamationsretten hos butikken, bør du henvende dig dér først.`,
          },
        ]
      : []),
    {
      question: "Kan det betale sig at reparere den?",
      answer:
        "Det siger vi ærligt, når vi har set computeren. Koster reparationen mere, end computeren er værd, fraråder vi den, og så kan vi i stedet give et bud på at købe den, som den er.",
    },
    {
      question: "Skal jeg bestille tid?",
      answer:
        "Nej, du kan komme forbi uden tid i åbningstiden. Du kan også booke online og vælge butik og dag, så ved vi, at du kommer.",
    },
  ];
}

export function getPcHubContent(slug: string): BrandHubContent | null {
  const brand = getPcBrand(slug);
  if (!brand) return null;
  const towns = storeTowns();
  const what =
    brand.slug === "stationaer-pc"
      ? "strømforsyning, blæsere, grafikkort, SSD og rens"
      : "skærm, tastatur, batteri, ladestik, hængsler og rens";
  return {
    label: brand.label,
    answer: () =>
      `Vi reparerer ${brand.slug === "baerbar" ? "bærbare computere" : brand.slug === "stationaer-pc" ? "stationære pc'er" : `${brand.name}-computere`} i ${towns}: ${what}. Vælg din serie og book en tid, eller kom forbi uden tid. Vi ser på computeren ved disken. ${PC_QUOTE_LINE}`,
    body: brand.intro,
    categoryNotes: {},
    cityNote: `Tag din ${brand.noun} og opladeren med, så ser vi på den ved disken og giver dig en fast pris.`,
    faqs: faqs(brand),
    guides: [
      { href: "/reparation/computer", label: "Computerreparation: alle mærker" },
      ...PC_BRANDS.filter((b) => b.slug !== brand.slug)
        .slice(0, 5)
        .map((b) => ({ href: `/reparation/${b.slug}`, label: `${b.label}-reparation` })),
      { href: "/reparation/macbook", label: "MacBook-reparation" },
    ],
    warrantyLine: PC_WARRANTY_LINE,
  };
}

/** Title og meta description til mærkesiden. */
export function pcHubMeta(slug: string): { title: string; description: string } | null {
  const brand = getPcBrand(slug);
  if (!brand) return null;
  const towns = storeTowns();
  if (brand.slug === "baerbar") {
    return {
      title: fitTitle([
        `Bærbar reparation i ${towns} | PhoneSpot`,
        "Bærbar reparation: skærm, tastatur og batteri | PhoneSpot",
        "Bærbar reparation | PhoneSpot",
      ]),
      description: `Bærbar reparation i ${towns}: skærm, tastatur, batteri, ladestik og rens. Alle mærker. Fast pris, før vi går i gang.`,
    };
  }
  if (brand.slug === "stationaer-pc") {
    return {
      title: fitTitle([
        `Reparation af stationær pc i ${towns} | PhoneSpot`,
        "Reparation af stationær pc og gaming-pc | PhoneSpot",
      ]),
      description: `Reparation af stationær pc og gaming-pc i ${towns}: strømforsyning, blæsere, grafikkort, SSD og rens. Fast pris, før vi går i gang.`,
    };
  }
  const series = brand.series
    .slice(0, 3)
    .map((s) => s.name.replace(`${brand.name} `, ""))
    .join(", ");
  return {
    title: fitTitle([
      `${brand.label} reparation i ${towns} | PhoneSpot`,
      `${brand.label} reparation: skærm, tastatur, batteri | PhoneSpot`,
      `${brand.label} reparation | PhoneSpot`,
    ]),
    description: `${brand.label} reparation i ${towns}: ${series}. Skærm, tastatur, batteri og rens. Fast pris, før vi går i gang.`,
  };
}

/** H1 til mærkesiden. */
export function pcHubHeading(slug: string): string | null {
  const brand = getPcBrand(slug);
  if (!brand) return null;
  const towns = storeTowns();
  if (brand.slug === "baerbar") return `Bærbar reparation i ${towns}.`;
  if (brand.slug === "stationaer-pc") return `Reparation af stationær pc i ${towns}.`;
  return `${brand.label} reparation i ${towns}.`;
}

/** Seriesiden (/reparation/lenovo/lenovo-thinkpad). Samme form som konsolsiderne. */
export function getPcModelPage(brandSlug: string, modelSlug: string): ConsoleModelPage | null {
  const brand = getPcBrand(brandSlug);
  if (!brand) return null;
  const towns = storeTowns();
  const brandFaqs = faqs(brand);

  if (modelSlug === PC_OTHER_MODEL_SLUG) {
    const name = otherModelName(brand);
    return {
      title: `${name}: reparation | PhoneSpot`,
      description: `Reparation af ${brand.noun} i ${towns}. Fast pris, før vi går i gang.`,
      h1: name,
      eyebrow: `Reparation · ${brand.name}`,
      answer: `Står din model ikke på listen, kan vi som regel stadig hjælpe. Vælg, hvad der er galt, og book en tid i ${towns}. Vi ser på computeren ved disken. ${PC_QUOTE_LINE}`,
      aboutHeading: "Sådan finder du modelnummeret",
      about: [brand.findModel],
      anchors: [],
      faqs: brandFaqs,
      links: [{ href: `/reparation/${brand.slug}`, label: `Alle ${brand.label}-serier` }],
    };
  }

  const series = getPcSeries(brandSlug, modelSlug);
  if (!series) return null;
  const others = brand.series.filter((s) => s.slug !== series.slug);
  const desktop = brand.slug === "stationaer-pc";
  const parts = desktop
    ? "strømforsyning, grafikkort, blæsere, SSD og rens"
    : "skærm, tastatur, batteri, ladestik og rens";
  return {
    title: fitTitle([
      `${series.name} reparation i ${towns} | PhoneSpot`,
      ...(desktop
        ? []
        : [
            `${series.name} reparation: skærm, tastatur, batteri | PhoneSpot`,
            `${series.name} reparation: skærm og tastatur | PhoneSpot`,
            `${series.name} reparation: skærm og batteri | PhoneSpot`,
          ]),
      `${series.name} reparation | PhoneSpot`,
    ]),
    description: `${series.name} reparation i ${towns}: ${parts}. Fast pris, før vi går i gang.`,
    h1: `${series.name} reparation`,
    eyebrow: `Reparation · ${brand.name}`,
    answer: `Vi reparerer ${series.name} i ${towns}: ${series.summary}. Vælg, hvad der er galt, og book en tid, eller kom forbi uden tid. Vi ser på computeren ved disken. ${PC_QUOTE_LINE}`,
    aboutHeading: `Det skal du vide om ${series.name}`,
    about: [...series.about, brand.findModel],
    anchors: [],
    faqs: desktop ? brandFaqs : [
      {
        question: `Hvad koster en ny skærm til ${series.name}?`,
        answer:
          "Det afhænger af skærmens størrelse, opløsning og om den har touch. Vi finder den rigtige skærm ud fra modelnummeret og giver dig en fast pris, før vi bestiller den.",
      },
      ...brandFaqs.slice(1),
    ],
    links: [
      ...others.map((s) => ({ href: `/reparation/${brand.slug}/${s.slug}`, label: `${s.name} reparation` })),
      { href: `/reparation/${brand.slug}`, label: `Alle ${brand.label}-serier` },
      { href: "/reparation/computer", label: "Computerreparation: alle mærker" },
    ],
  };
}
