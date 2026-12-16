import type { Metadata } from "next";
import { REPAIR_WARRANTY_ANSWER } from "@/lib/repairs/warranty-copy";

export const SITE_URL = "https://phonespot.dk";

export type LocalRepairFaq = { question: string; answer: string };

export type LocalRepairTown = {
  /** Byen siden handler om (bruges i tekst og som areaServed). */
  name: string;
  /** Hvilken af vores butikker kunden kommer til. */
  storeSlug: "vejle" | "slagelse" | "esbjerg";
  path: string;
  metaTitle: string;
  metaDescription: string;
  h1: string;
  heroLead: string;
  /** Byspecifik indledning, 2 afsnit. */
  intro: string[];
  travel: {
    /** Stor typografisk overskrift, fx "Ca. 25 min". */
    headline: string;
    /** Kort undertekst under overskriften. */
    caption: string;
    /** Byspecifikke afsnit om vejen til butikken. */
    paragraphs: string[];
  };
  /** Korte omegnsbyer, der nævnes naturligt på siden. */
  nearbyLine?: string;
  /** Ekstra tekstsektioner (fx iPad, MacBook, vandskade) uden egne URL'er. */
  extraSections?: { heading: string; text: string; links?: { href: string; label: string }[] }[];
  mailIn: { heading: string; text: string };
  faqs: LocalRepairFaq[];
};

export const LOCAL_REPAIR_TOWNS: Record<string, LocalRepairTown> = {
  horsens: {
    name: "Horsens",
    storeSlug: "vejle",
    path: "/reparation-horsens",
    metaTitle: "Mobil- og telefonreparation for Horsens | PhoneSpot",
    metaDescription:
      "Ca. 25 min. ad E45 til PhoneSpot i Vejle, eller send telefonen ind med gratis fragtlabel. 90 % af skærm- og batteriskift klar på 30 min.",
    h1: "Mobilreparation til dig i Horsens",
    heroLead:
      "Vores værksted ligger i Vejle, ca. 25 minutter fra Horsens ad E45. Kom forbi uden tidsbestilling, og få 90 % af skærm- og batteriskift klar på 30 minutter. Foretrækker du ikke at køre, sender du enheden ind med en gratis fragtlabel.",
    intro: [
      "Har du knust skærmen eller et batteri, der ikke holder dagen, behøver du ikke vente på en tid. PhoneSpot i Vejle tager imod reparationer uden tidsbestilling, og de fleste skærm- og batteriskift er færdige på 30 minutter. Du kan derfor tage turen fra Horsens, få telefonen repareret og køre hjem igen.",
      "Du vælger selv skærmkvaliteten: budget, OEM eller original. Prisen er fast og oplyst, før vi går i gang, og du får livstidsgaranti på arbejde og dele. Her på siden kan du se aktuelle priser for de mest almindelige modeller.",
    ],
    travel: {
      headline: "Ca. 25 min",
      caption: "fra Horsens til Vejle ad E45",
      paragraphs: [
        "Fra Horsens følger du E45 mod Vejle. Turen tager ca. 25 minutter, afhængigt af trafikken. Butikken ligger på Løversysselvej 3B i Vejle.",
        "Der er gratis parkering ved butikken, så du kan stille bilen og gå direkte ind. Mens reparationen står på, kan du vente i butikken.",
      ],
    },
    nearbyLine:
      "Vi tager også imod kunder fra Hedensted, Juelsminde, Give, Jelling, Børkop og Egtved. Fra Hedensted er der ca. 15 minutter til butikken i Vejle.",
    mailIn: {
      heading: "Vil du helst slippe for turen til Vejle?",
      text: "Så send enheden ind. Du booker online og vælger Send ind, og vi mailer dig en gratis fragtlabel. Du afleverer pakken i en pakkeshop i Horsens, og vi reparerer enheden og kontakter dig, når den er færdig.",
    },
    faqs: [
      {
        question: "Hvor langt er der fra Horsens til PhoneSpot i Vejle?",
        answer:
          "Der er ca. 25 minutters kørsel ad E45 fra Horsens til Løversysselvej 3B i Vejle. Tiden afhænger af trafikken.",
      },
      {
        question: "Kan jeg komme forbi fra Horsens uden tidsbestilling?",
        answer:
          "Ja, du kan komme som walk-in. 90 % af skærm- og batteriskift er klar på 30 minutter, så du kan vente i butikken og køre hjem med en repareret telefon. Vil du være sikker på, at vi har tid, kan du også booke online og vælge Vejle.",
      },
      {
        question: "Er der gratis parkering ved butikken i Vejle?",
        answer:
          "Ja, der er gratis parkering ved butikken på Løversysselvej 3B.",
      },
      {
        question: "Jeg vil ikke køre til Vejle. Kan jeg sende telefonen ind fra Horsens?",
        answer:
          "Ja. Du booker online og vælger Send ind. Så mailer vi dig en gratis fragtlabel, og du afleverer pakken i en pakkeshop. Vi reparerer enheden og kontakter dig, når den er færdig. Garantien er den samme som ved en reparation i butikken.",
      },
      {
        question: "Hvad koster en skærmreparation, hvis jeg kommer fra Horsens?",
        answer:
          "Prisen er den samme, uanset hvor du bor. Den afhænger af model og den skærmkvalitet, du vælger: budget, OEM eller original. Se prisoversigten på siden eller find din model under reparation. Prisen er fast og inkluderer moms, reservedel og garanti.",
      },
      {
        question: "Skal jeg betale for at få tjekket fejlen?",
        answer:
          "Nej, vi laver en gratis hurtigt tjek ved disken i butikken. Kræver fejlen en fuld diagnose, fx fejl på printet, koster den 249 kr., og det aftaler vi med dig først.",
      },
    ],
  },

  kolding: {
    name: "Kolding",
    storeSlug: "vejle",
    path: "/reparation-kolding",
    metaTitle: "Mobil- og telefonreparation for Kolding | PhoneSpot",
    metaDescription:
      "Ca. 25 min. ad E45 til PhoneSpot i Vejle, eller send telefonen ind med gratis fragtlabel. 90 % af skærm- og batteriskift klar på 30 min.",
    h1: "Mobilreparation til dig i Kolding",
    heroLead:
      "Fra Kolding er der ca. 25 minutter ad E45 til vores værksted i Vejle. Kom forbi uden tidsbestilling, eller book en tid online. Vil du ikke køre, kan du sende din telefon ind med en gratis fragtlabel.",
    intro: [
      "En knust skærm eller et træt batteri skal ikke tage en hel dag. Kører du fra Kolding nordpå ad E45, når du PhoneSpot i Vejle på ca. 25 minutter, og 90 % af skærm- og batteriskift er klar på 30 minutter. Det gør turen til et ærinde, der kan klares på en formiddag eller i en eftermiddagspause.",
      "Du bestemmer selv, om skærmen skal være budget, OEM eller original, og vi oplyser en fast pris, inden vi begynder. Reparationen følges af livstidsgaranti på arbejde og dele. Se aktuelle priser længere nede på siden.",
    ],
    travel: {
      headline: "Ca. 25 min",
      caption: "fra Kolding til Vejle ad E45",
      paragraphs: [
        "Fra Kolding kører du nordpå ad E45 mod Vejle. Turen tager ca. 25 minutter, afhængigt af trafikken. Vi ligger på Løversysselvej 3B i Vejle.",
        "Parkering ved butikken er gratis. Har du ikke lyst til at køre frem og tilbage, kan du i stedet sende enheden ind.",
      ],
    },
    mailIn: {
      heading: "Kolding til Vejle og retur er ikke nødvendigt",
      text: "Book online, og vælg Send ind. Vi mailer en gratis fragtlabel, du afleverer pakken i en pakkeshop, og vi kontakter dig, når enheden er repareret. Du slipper for turen, men får samme garanti som i butikken.",
    },
    faqs: [
      {
        question: "Hvor lang tid tager det at køre fra Kolding til Vejle?",
        answer:
          "Ca. 25 minutter ad E45 til Løversysselvej 3B i Vejle. Tiden afhænger af trafikken.",
      },
      {
        question: "Kan jeg vente, mens min telefon bliver repareret?",
        answer:
          "Ja. Du kan komme uden tidsbestilling, og 90 % af skærm- og batteriskift er klar på 30 minutter. Så kan du vente i butikken og tage telefonen med hjem samme dag.",
      },
      {
        question: "Er der gratis parkering i Vejle?",
        answer:
          "Ja, der er gratis parkering ved butikken på Løversysselvej 3B.",
      },
      {
        question: "Kan jeg sende min telefon ind fra Kolding i stedet for at køre?",
        answer:
          "Ja. Du booker online og vælger Send ind. Vi mailer en gratis fragtlabel, du afleverer pakken i en pakkeshop, og vi reparerer og kontakter dig, når den er færdig. Vi sender enheden tilbage til dig.",
      },
      {
        question: "Gælder garantien også, hvis jeg bor i Kolding?",
        answer:
          `Ja, garantien er den samme, uanset hvor du bor, og uanset om enheden er afleveret i butikken eller sendt ind. ${REPAIR_WARRANTY_ANSWER}`,
      },
      {
        question: "Kan jeg vælge skærmkvalitet?",
        answer:
          "Ja. Du vælger mellem budget, OEM og original, hvor tilbuddet findes til din model. Prisen er fast og oplyses, før vi går i gang.",
      },
    ],
  },

  fredericia: {
    name: "Fredericia",
    storeSlug: "vejle",
    path: "/reparation-fredericia",
    metaTitle: "Mobil- og telefonreparation for Fredericia | PhoneSpot",
    metaDescription:
      "Ca. 25 min. via E45 til PhoneSpot i Vejle, eller send telefonen ind med gratis fragtlabel. 90 % af skærm- og batteriskift klar på 30 min.",
    h1: "Mobilreparation til dig i Fredericia",
    heroLead:
      "Fra Fredericia er der ca. 25 minutter til vores værksted i Vejle via E45 og Vejle Fjordbro. Kom forbi uden tidsbestilling, eller send telefonen ind med en gratis fragtlabel.",
    intro: [
      "Er skærmen revnet, eller holder batteriet ikke længere? Fra Fredericia kører du til PhoneSpot i Vejle på ca. 25 minutter, og 90 % af skærm- og batteriskift er klar på 30 minutter. Du kan komme som walk-in og vente, mens vi arbejder.",
      "Prisen er fast og oplyses, før reparationen begynder. Du vælger selv mellem budget, OEM og original skærm, og du får livstidsgaranti på arbejde og dele. Se priser på de mest almindelige modeller længere nede.",
    ],
    travel: {
      headline: "Ca. 25 min",
      caption: "fra Fredericia til Vejle via E45 / Vejle Fjordbro",
      paragraphs: [
        "Fra Fredericia kører du mod Vejle via E45 eller Vejle Fjordbro. Turen tager ca. 25 minutter, afhængigt af trafikken. Butikken ligger på Løversysselvej 3B i Vejle.",
        "Der er gratis parkering ved butikken. Kommer du fra Fredericia med arbejde i Vejle, kan du også aflevere telefonen og hente den igen, når den er klar.",
      ],
    },
    nearbyLine:
      "Vi tager også imod kunder fra Børkop, Egtved, Jelling, Give, Hedensted og Juelsminde.",
    mailIn: {
      heading: "Foretrækker du at blive hjemme i Fredericia?",
      text: "Book online og vælg Send ind. Vi mailer en gratis fragtlabel, du afleverer pakken i en pakkeshop, og vi reparerer enheden og kontakter dig, når den er færdig.",
    },
    faqs: [
      {
        question: "Hvor langt er der fra Fredericia til jeres butik i Vejle?",
        answer:
          "Der er ca. 25 minutters kørsel via E45 eller Vejle Fjordbro til Løversysselvej 3B i Vejle. Tiden afhænger af trafikken.",
      },
      {
        question: "Kan jeg komme forbi uden at bestille tid?",
        answer:
          "Ja, du kan komme som walk-in. 90 % af skærm- og batteriskift er klar på 30 minutter. Vil du være sikker på, at vi har tid, kan du booke online og vælge Vejle.",
      },
      {
        question: "Er der parkering ved butikken?",
        answer:
          "Ja, der er gratis parkering ved butikken på Løversysselvej 3B.",
      },
      {
        question: "Kan jeg sende min iPhone eller Samsung ind fra Fredericia?",
        answer:
          "Ja. Du booker online og vælger Send ind. Vi mailer en gratis fragtlabel, du afleverer pakken i en pakkeshop, og vi reparerer og kontakter dig, når den er færdig.",
      },
      {
        question: "Hvad hvis fejlen ikke er en skærm eller et batteri?",
        answer:
          "Kom forbi, så laver vi en gratis hurtigt tjek ved disken. Kræver fejlen en fuld diagnose, fx fejl på printet, koster den 249 kr., og det aftaler vi med dig først.",
      },
      {
        question: "Hvilken garanti får jeg på reparationen?",
        answer:
          `${REPAIR_WARRANTY_ANSWER} Garantien gælder både ved reparation i butikken og ved indsendelse.`,
      },
    ],
  },

  hedensted: {
    name: "Hedensted",
    storeSlug: "vejle",
    path: "/reparation-hedensted",
    metaTitle: "Mobil- og telefonreparation for Hedensted | PhoneSpot",
    metaDescription:
      "Fra Hedensted er der ca. 15 min ad E45 til PhoneSpot i Vejle. Skærm- og batteriskift mens du venter, livstidsgaranti og gratis parkering.",
    h1: "Mobilreparation til dig i Hedensted",
    heroLead:
      "Vores værksted i Vejle ligger ca. 15 minutter fra Hedensted ad E45. Kom forbi uden tidsbestilling, og få 90 % af skærm- og batteriskift klar på 30 minutter. Vil du hellere blive hjemme, sender du telefonen ind med en gratis fragtlabel.",
    intro: [
      "Bor du i Hedensted, er PhoneSpot i Vejle det nærmeste værksted med skærm- og batteriskift, mens du venter. Turen tager ca. 15 minutter, og de fleste reparationer er klar på 30 minutter, så du er hjemme igen, før du ville have nået at sende telefonen afsted.",
      "Du vælger selv skærmkvaliteten: budget, OEM eller original. Prisen er fast og oplyst, før vi går i gang, og du får livstidsgaranti på arbejde og dele. Længere nede kan du se aktuelle priser på de mest almindelige modeller.",
    ],
    travel: {
      headline: "Ca. 15 min",
      caption: "fra Hedensted til Vejle ad E45",
      paragraphs: [
        "Fra Hedensted kører du på E45 mod Vejle. Turen tager ca. 15 minutter, afhængigt af trafikken. Butikken ligger på Løversysselvej 3B i Vejle.",
        "Der er gratis parkering ved butikken, så du kan køre direkte hen og vente, mens vi arbejder. Kommer du forbi efter arbejde, kan du også aflevere telefonen og hente den, når den er klar.",
      ],
    },
    nearbyLine:
      "Vi tager også imod kunder fra Juelsminde, Løsning, Daugård, Stouby og Barrit.",
    mailIn: {
      heading: "Vil du hellere blive i Hedensted?",
      text: "Book online og vælg Send ind. Vi mailer dig en gratis fragtlabel, du afleverer pakken i en pakkeshop i Hedensted, og vi reparerer enheden og kontakter dig, når den er færdig.",
    },
    faqs: [
      {
        question: "Hvor langt er der fra Hedensted til PhoneSpot i Vejle?",
        answer:
          "Der er ca. 15 minutters kørsel ad E45 fra Hedensted til Løversysselvej 3B i Vejle. Tiden afhænger af trafikken.",
      },
      {
        question: "Kan jeg komme forbi uden at bestille tid?",
        answer:
          "Ja, du kan komme som walk-in. 90 % af skærm- og batteriskift er klar på 30 minutter, så du kan vente i butikken. Vil du være sikker på, at vi har tid, kan du booke online og vælge Vejle.",
      },
      {
        question: "Er der gratis parkering ved butikken?",
        answer:
          "Ja, der er gratis parkering ved butikken på Løversysselvej 3B i Vejle.",
      },
      {
        question: "Kan jeg sende min telefon ind fra Hedensted?",
        answer:
          "Ja. Du booker online og vælger Send ind. Vi mailer en gratis fragtlabel, du afleverer pakken i en pakkeshop, og vi reparerer og kontakter dig, når den er færdig. Garantien er den samme som ved reparation i butikken.",
      },
      {
        question: "Koster det mere, når jeg kommer fra Hedensted?",
        answer:
          "Nej, prisen er den samme, uanset hvor du bor. Den afhænger af model og den skærmkvalitet, du vælger. Prisen er fast og inkluderer moms, reservedel og garanti.",
      },
      {
        question: "Skal jeg betale for at få tjekket fejlen?",
        answer:
          "Nej, vi laver en gratis hurtigt tjek ved disken i butikken. Kræver fejlen en fuld diagnose, fx fejl på printet, koster den 249 kr., og det aftaler vi med dig først.",
      },
    ],
  },

  slagelse: {
    name: "Slagelse",
    storeSlug: "slagelse",
    path: "/reparation-slagelse",
    metaTitle: "Mobil- og iPhone-reparation i Slagelse | PhoneSpot",
    metaDescription:
      "Mobilreparation i VestsjællandsCentret, Slagelse: iPhone, Samsung, iPad og computer uden tidsbestilling. 90 % af skærm- og batteriskift klar på 30 min.",
    h1: "Mobil- og iPhone-reparation i Slagelse, mens du venter",
    heroLead:
      "Kom forbi PhoneSpot i VestsjællandsCentret uden tidsbestilling. 90 % af skærm- og batteriskift er klar på 30 minutter, og du får livstidsgaranti på arbejde og dele (6 måneder på batteriskift).",
    intro: [
      "PhoneSpot Slagelse ligger i VestsjællandsCentret. Du kan komme forbi med din iPhone, Samsung, iPad eller MacBook uden at bestille tid, og vi tjekker fejlen gratis ved disken, før vi giver dig en fast pris.",
      "Vi skifter skærme, batterier og opladerstik, og du vælger selv skærmkvaliteten: budget, OEM eller original. 90 % af skærm- og batteriskift er klar på 30 minutter, så du kan gøre andre ærinder i centret, mens du venter. Butikken har åbent alle ugens dage, på hverdage til kl. 19.",
    ],
    extraSections: [
      {
        heading: "Reparation af porte",
        text: "Lader telefonen eller iPaden ikke, eller skal kablet holdes i en bestemt vinkel, er det ofte ladestikket. Vi skifter ladestik på iPhone, Samsung og iPad, og på iPad koster det 899 kr. uanset model. Konsoller med sort skærm får ny HDMI-port, se konsolafsnittet længere nede.",
        links: [
          { href: "/reparation-slagelse/ipad", label: "Ladestik på iPad i Slagelse" },
          { href: "/reparation-slagelse/playstation", label: "HDMI-port på PS5 i Slagelse" },
        ],
      },
      {
        heading: "Vandskade",
        text: "Har telefonen været i vand, så kom forbi hurtigst muligt og sluk den, til den er tjekket. Vi renser og behandler enheden. Behandling af vandskade har 3 måneders garanti. Kræver fejlen en fuld diagnose, koster den 249 kr., og det aftaler vi med dig først.",
      },
    ],
    nearbyLine:
      "Vi tager også imod kunder fra Korsør, Skælskør, Sorø, Ringsted og Kalundborg.",
    travel: {
      headline: "I centret",
      caption: "VestsjællandsCentret 10A, 103 i Slagelse",
      paragraphs: [
        "Butikken ligger i VestsjællandsCentret, Slagelse, og har parkering ved centret. Brug Google Maps-linket ovenfor, hvis du vil have rutevejledning.",
        "Bor du længere væk, eller har du ikke tid til at komme forbi, kan du sende enheden ind med en gratis fragtlabel.",
      ],
    },
    mailIn: {
      heading: "Bor du længere væk?",
      text: "Book online og vælg Send ind. Vi mailer en gratis fragtlabel, du afleverer pakken i en pakkeshop, og vi reparerer enheden og kontakter dig, når den er færdig.",
    },
    faqs: [
      {
        question: "Hvor ligger PhoneSpot Slagelse?",
        answer:
          "PhoneSpot Slagelse ligger i VestsjællandsCentret, VestsjællandsCentret 10A, 103, 4200 Slagelse. Der er parkering ved centret.",
      },
      {
        question: "Kan jeg komme forbi uden tidsbestilling?",
        answer:
          "Ja, vi tager imod reparationer uden tidsbestilling. 90 % af skærm- og batteriskift er klar på 30 minutter.",
      },
      {
        question: "Hvad er jeres åbningstider i Slagelse?",
        answer:
          "Mandag til fredag kl. 10:00 – 19:00, lørdag kl. 10:00 – 17:00 og søndag kl. 10:00 – 17:00.",
      },
      {
        question: "Hvad koster reparation i Slagelse?",
        answer:
          "Prisen afhænger af model, reparation og den skærmkvalitet, du vælger. Se prisoversigten her på siden. Priserne er faste og inkluderer moms, reservedel og garanti.",
      },
      {
        question: "Hvad er jeres garanti på reparationer?",
        answer:
          REPAIR_WARRANTY_ANSWER,
      },
      {
        question: "Reparerer I computere og MacBook i Slagelse?",
        answer:
          "Ja. Vi skifter batteri, skærm, tastatur og ladestik på MacBook Air og MacBook Pro og renser computere, der bliver varme eller larmer. Har du en bærbar pc fra et andet mærke, så kom forbi, så vurderer vi den ved disken og giver dig en pris, før vi går i gang.",
      },
      {
        question: "Kan jeg sende min telefon ind i stedet?",
        answer:
          "Ja. Du booker online og vælger Send ind. Vi mailer en gratis fragtlabel, du afleverer pakken i en pakkeshop, og vi kontakter dig, når enheden er repareret.",
      },
    ],
  },

  naestved: {
    name: "Næstved",
    storeSlug: "slagelse",
    path: "/reparation-naestved",
    metaTitle: "Mobil- og telefonreparation for Næstved | PhoneSpot",
    metaDescription:
      "Ca. 30 min. ad rute 22 til PhoneSpot i VestsjællandsCentret, Slagelse. Åbent alle ugens dage. Eller send telefonen ind med gratis fragtlabel.",
    h1: "Mobilreparation til dig i Næstved",
    heroLead:
      "Vi har ikke en butik i Næstved. Vores nærmeste værksted ligger i VestsjællandsCentret i Slagelse, ca. 30 minutter ad rute 22. Butikken har åbent alle ugens dage, på hverdage til kl. 19. Vil du ikke køre, sender du telefonen ind med en gratis fragtlabel.",
    intro: [
      "Siden her er til dig i Næstved, der vil vide, om turen til Slagelse kan betale sig. Kommer du forbi, er 90 % af skærm- og batteriskift klar på 30 minutter, så du kan vente i centret og køre hjem med telefonen samme dag. Fordi vi også har åbent om aftenen og i weekenden, kan turen lægges uden for arbejdstid.",
      "Er det ikke besværet værd at køre, er indsendelse det oplagte valg. Du booker online, får en gratis fragtlabel og afleverer pakken i en pakkeshop i Næstved. Prisen og garantien er de samme som i butikken: fast pris, før vi går i gang, og livstidsgaranti på arbejde og dele (6 måneder på batteriskift).",
    ],
    travel: {
      headline: "Ca. 30 min",
      caption: "fra Næstved til Slagelse ad rute 22",
      paragraphs: [
        "Fra Næstved kører du ad rute 22 mod Slagelse. Turen tager ca. 30 minutter, afhængigt af trafikken. Butikken ligger i VestsjællandsCentret, VestsjællandsCentret 10A, 103, 4200 Slagelse.",
        "Der er parkering ved centret, og mens vi reparerer, kan du handle i centret.",
      ],
    },
    nearbyLine:
      "Vi tager også imod kunder fra Fuglebjerg, Dalmose, Glumsø og Fensmark.",
    mailIn: {
      heading: "Vil du hellere blive i Næstved?",
      text: "Book online og vælg Send ind. Vi mailer dig en gratis fragtlabel, du afleverer pakken i en pakkeshop i Næstved, og vi reparerer enheden og kontakter dig, når den er færdig. Vi sender den retur til dig.",
    },
    faqs: [
      {
        question: "Har PhoneSpot en butik i Næstved?",
        answer:
          "Nej. Vores nærmeste butik ligger i VestsjællandsCentret i Slagelse, ca. 30 minutters kørsel ad rute 22. Du kan også sende telefonen ind med en gratis fragtlabel.",
      },
      {
        question: "Hvornår har butikken i Slagelse åbent?",
        answer:
          "Mandag til fredag kl. 10:00 – 19:00, lørdag kl. 10:00 – 17:00 og søndag kl. 10:00 – 17:00. Du kan komme uden tidsbestilling.",
      },
      {
        question: "Kan jeg vente, mens telefonen bliver repareret?",
        answer:
          "Ja. 90 % af skærm- og batteriskift er klar på 30 minutter. Vil du være sikker på, at vi har tid, kan du booke online og vælge Slagelse.",
      },
      {
        question: "Hvordan sender jeg min telefon ind fra Næstved?",
        answer:
          "Du booker online og vælger Send ind. Vi mailer en gratis fragtlabel, du afleverer pakken i en pakkeshop, og vi reparerer og kontakter dig, når den er færdig. Garantien er den samme som ved reparation i butikken.",
      },
      {
        question: "Koster det mere, når jeg kommer fra Næstved?",
        answer:
          "Nej, prisen er den samme, uanset hvor du bor. Den afhænger af model og den skærmkvalitet, du vælger. Prisen er fast og inkluderer moms, reservedel og garanti.",
      },
      {
        question: "Hvilken garanti får jeg?",
        answer: REPAIR_WARRANTY_ANSWER,
      },
    ],
  },

  esbjerg: {
    name: "Esbjerg",
    storeSlug: "esbjerg",
    path: "/reparation-esbjerg",
    metaTitle: "Mobil- og iPhone-reparation i Esbjerg | PhoneSpot",
    metaDescription:
      "iPhone-, Samsung-, iPad- og konsolreparation i Esbjerg Storcenter uden tidsbestilling. 90 % af skærm- og batteriskift klar på 30 min. Livstidsgaranti.",
    h1: "Mobil- og iPhone-reparation i Esbjerg",
    heroLead:
      "Knust skærm eller træt batteri? Hos PhoneSpot i Esbjerg Storcenter er 90 % af skærm- og batteriskift klar på 30 minutter. Du behøver ikke bestille tid, og du får livstidsgaranti på arbejde og dele (6 måneder på batteriskift).",
    intro: [
      "PhoneSpot Esbjerg ligger i Esbjerg Storcenter på Gl. Vardevej 230. Reparationerne bliver lavet i butikken, så telefonen ikke skal sendes væk for at få en ny skærm. Vi kigger på fejlen gratis ved disken og giver dig en fast pris, før vi går i gang.",
      "Vi skifter skærme, batterier, ladestik og kameraer på iPhone og Samsung, og du vælger selv skærmkvaliteten: budget, OEM eller original. Mens vi arbejder, kan du klare dine ærinder i centret.",
    ],
    extraSections: [
      {
        heading: "Telefonen lader ikke",
        text: "Sidder kablet løst, eller lader telefonen kun i en bestemt vinkel, er det ofte ladestikket. Nogle gange er det bare snavs, og det tjekker vi først. Et nyt ladestik på iPad koster 899 kr. på alle modeller, og på konsoller uden billede skifter vi HDMI-porten.",
        links: [
          { href: "/reparation-esbjerg/ipad", label: "Ladestik på iPad i Esbjerg" },
          { href: "/reparation-esbjerg/playstation", label: "HDMI-port på PS5 i Esbjerg" },
        ],
      },
      {
        heading: "Telefonen har fået vand",
        text: "Sluk den, lad være med at oplade den, og kom forbi hurtigst muligt. Vi åbner, renser og behandler enheden. Behandling af vandskade har 3 måneders garanti. Kræver fejlen en fuld diagnose, koster den 249 kr., og det aftaler vi med dig først.",
      },
    ],
    nearbyLine: "Vi tager også imod kunder fra Hjerting, Sædding, Guldager, Tjæreborg og Fanø.",
    travel: {
      headline: "I centret",
      caption: "Esbjerg Storcenter, Gl. Vardevej 230",
      paragraphs: [
        "Butikken ligger i Esbjerg Storcenter i den nordlige del af byen, 6715 Esbjerg N. Brug linket til Google Maps, hvis du vil have en rute.",
        "Kan du ikke komme forbi, kan du sende enheden ind med en gratis fragtlabel. Prisen og garantien er de samme.",
      ],
    },
    mailIn: {
      heading: "Langt til Esbjerg?",
      text: "Book online og vælg Send ind. Vi mailer en gratis fragtlabel, du afleverer pakken i en pakkeshop, og vi kontakter dig, når enheden er repareret.",
    },
    faqs: [
      {
        question: "Hvor kan jeg få repareret min telefon i Esbjerg?",
        answer: "Hos PhoneSpot i Esbjerg Storcenter, Gl. Vardevej 230, 6715 Esbjerg N. Vi reparerer iPhone, Samsung, iPad, MacBook og spillekonsoller.",
      },
      {
        question: "Hvor lang tid tager et skærmskift?",
        answer: "90 % af skærm- og batteriskift er klar på 30 minutter. Er reservedelen ikke på lager, får du besked, før du afleverer telefonen.",
      },
      {
        question: "Hvad koster det at få skiftet skærm i Esbjerg?",
        answer: "Det afhænger af modellen og den skærmkvalitet, du vælger. Priserne er de samme i alle vores butikker og står i tabellen her på siden. De inkluderer moms, reservedel og garanti.",
      },
      { question: "Skal jeg bestille tid?", answer: "Nej, du kan komme uden tidsbestilling. Booker du online, kan vi på forhånd se, om vi har reservedelen til din model." },
      { question: "Hvilken garanti får jeg på en reparation?", answer: REPAIR_WARRANTY_ANSWER },
      {
        question: "Reparerer I også computere og konsoller i Esbjerg?",
        answer: "Ja. Vi skifter batteri, skærm, tastatur og ladestik på MacBook, vurderer andre bærbare ved disken og reparerer PlayStation, Xbox og Nintendo Switch.",
      },
    ],
  },

  varde: {
    name: "Varde",
    storeSlug: "esbjerg",
    path: "/reparation-varde",
    metaTitle: "Mobil- og telefonreparation for Varde | PhoneSpot",
    metaDescription:
      "Ca. 20 min. ad rute 12 til PhoneSpot i Esbjerg Storcenter, eller send telefonen ind med gratis fragtlabel. Fast pris og livstidsgaranti.",
    h1: "Mobilreparation til dig i Varde",
    heroLead:
      "Vi har ikke en butik i Varde, men PhoneSpot i Esbjerg Storcenter ligger ca. 20 minutter væk ad rute 12. Du kan også blive hjemme og sende telefonen ind med en gratis fragtlabel.",
    intro: [
      "Kommer du fra Varde, ligger Esbjerg Storcenter i den rigtige ende af byen: Du kører mod Esbjerg ad rute 12 og er fremme, før du når centrum. 90 % af skærm- og batteriskift er klar på 30 minutter, så telefonen kan blive lavet, mens du handler.",
      "Du får prisen, før vi går i gang, og vælger selv skærmkvalitet: budget, OEM eller original. Både iPhone, Samsung, iPad, computer og konsol bliver repareret i butikken.",
    ],
    travel: {
      headline: "Ca. 20 min",
      caption: "fra Varde til Esbjerg Storcenter ad rute 12",
      paragraphs: [
        "Fra Varde kører du ad rute 12 mod Esbjerg. Turen er ca. 15 km og tager ca. 20 minutter. Butikken ligger i Esbjerg Storcenter, Gl. Vardevej 230, 6715 Esbjerg N.",
        "Er det en iPad eller en konsol, der skal have nyt ladestik eller ny HDMI-port, tager det 2-3 hverdage. Så kan det være nemmere at sende den ind og få den retur.",
      ],
    },
    nearbyLine: "Vi tager også imod kunder fra Oksbøl, Nørre Nebel, Tistrup, Ølgod og Alslev.",
    mailIn: {
      heading: "Vil du hellere blive i Varde?",
      text: "Book online og vælg Send ind. Du får en gratis fragtlabel på mail, afleverer pakken i en pakkeshop i Varde, og vi sender enheden retur, når den er repareret.",
    },
    faqs: [
      {
        question: "Har PhoneSpot en butik i Varde?",
        answer: "Nej. Den nærmeste er PhoneSpot i Esbjerg Storcenter, Gl. Vardevej 230, 6715 Esbjerg N, ca. 20 minutters kørsel ad rute 12. Du kan også sende telefonen ind med en gratis fragtlabel.",
      },
      {
        question: "Hvor lang tid tager en reparation?",
        answer: "90 % af skærm- og batteriskift er klar på 30 minutter. Ladestik på iPad og HDMI-port på konsoller tager 2-3 hverdage.",
      },
      {
        question: "Hvordan sender jeg min telefon ind fra Varde?",
        answer: "Du booker online og vælger Send ind. Vi mailer en gratis fragtlabel, og du afleverer pakken i en pakkeshop. Prisen og garantien er de samme som i butikken.",
      },
      {
        question: "Skal jeg bestille tid?",
        answer: "Nej, du kan komme uden tidsbestilling. Booker du online, kan vi på forhånd se, om reservedelen til din model er på lager.",
      },
      { question: "Hvilken garanti får jeg?", answer: REPAIR_WARRANTY_ANSWER },
    ],
  },

  ribe: {
    name: "Ribe",
    storeSlug: "esbjerg",
    path: "/reparation-ribe",
    metaTitle: "Mobil- og telefonreparation for Ribe | PhoneSpot",
    metaDescription:
      "Bor du i Ribe? Send telefonen ind med gratis fragtlabel, eller kør ca. 35 min. ad rute 24 til PhoneSpot i Esbjerg Storcenter. Livstidsgaranti.",
    h1: "Mobilreparation til dig i Ribe",
    heroLead:
      "Fra Ribe er der ca. 35 minutter til PhoneSpot i Esbjerg Storcenter. Synes du, det er langt at køre for en skærm, kan du sende telefonen ind fra Ribe med en gratis fragtlabel til samme pris.",
    intro: [
      "Vi har ikke en butik i Ribe, og vi siger det ligeud: For mange er det nemmest at sende enheden ind. Du afleverer pakken i en pakkeshop, vi reparerer, og du får enheden retur med samme garanti, som hvis du selv var kommet forbi.",
      "Skal du alligevel til Esbjerg, kan du tage telefonen med uden tidsbestilling. 90 % af skærm- og batteriskift er klar på 30 minutter, og prisen ligger fast, før vi begynder.",
    ],
    travel: {
      headline: "Ca. 35 min",
      caption: "fra Ribe til Esbjerg Storcenter ad rute 24",
      paragraphs: [
        "Fra Ribe kører du ad rute 24 mod Esbjerg og videre til den nordlige del af byen. Turen er ca. 35 km og tager ca. 35 minutter. Adressen er Esbjerg Storcenter, Gl. Vardevej 230, 6715 Esbjerg N.",
        "Ring gerne, før du kører, hvis det er en ældre eller sjælden model. Så tjekker vi, om vi har reservedelen.",
      ],
    },
    nearbyLine: "Vi tager også imod kunder fra Gredstedbro, Skærbæk, Vester Vedsted og Gram.",
    mailIn: {
      heading: "Send telefonen fra Ribe",
      text: "Book online og vælg Send ind. Vi mailer en gratis fragtlabel, som du bruger i en pakkeshop i Ribe. Vi kontakter dig, når enheden er færdig, og sender den retur til dig.",
    },
    faqs: [
      {
        question: "Kan jeg få repareret min telefon i Ribe?",
        answer: "Vi har ikke en butik i Ribe. Du kan sende telefonen ind med en gratis fragtlabel eller komme forbi PhoneSpot i Esbjerg Storcenter, Gl. Vardevej 230, 6715 Esbjerg N, ca. 35 minutter væk.",
      },
      {
        question: "Koster det ekstra at sende telefonen ind?",
        answer: "Nej. Fragtlabelen er gratis, og prisen på reparationen er den samme som i butikken.",
      },
      {
        question: "Kan jeg vente på telefonen, hvis jeg kører til Esbjerg?",
        answer: "Ja. 90 % af skærm- og batteriskift er klar på 30 minutter, så du kan tage telefonen med hjem samme dag.",
      },
      {
        question: "Hvad skal jeg gøre, før jeg sender telefonen?",
        answer: "Tag en sikkerhedskopi, og pak telefonen godt ind, så den ligger fast i æsken. Skriv i bookingen, hvad der er galt.",
      },
      { question: "Hvilken garanti får jeg?", answer: REPAIR_WARRANTY_ANSWER },
    ],
  },

  bramming: {
    name: "Bramming",
    storeSlug: "esbjerg",
    path: "/reparation-bramming",
    metaTitle: "Mobil- og telefonreparation for Bramming | PhoneSpot",
    metaDescription:
      "Ca. 20 min. ad E20 fra Bramming til PhoneSpot i Esbjerg Storcenter. Skærm- og batteriskift, oftest mens du venter, eller send ind med gratis label.",
    h1: "Mobilreparation til dig i Bramming",
    heroLead:
      "Fra Bramming er der ca. 20 minutter ad E20 til PhoneSpot i Esbjerg Storcenter. Kom uden tidsbestilling, eller send enheden ind med en gratis fragtlabel.",
    intro: [
      "Bor du i Bramming, kan en knust skærm klares på en tur til Esbjerg efter arbejde. Du afleverer telefonen i butikken i storcentret, og 90 % af skærm- og batteriskift er klar på 30 minutter.",
      "Vi reparerer iPhone, Samsung, iPad, MacBook og spillekonsoller. Prisen er fast og inkluderer moms, reservedel og garanti. Se eksempler længere nede på siden.",
    ],
    travel: {
      headline: "Ca. 20 min",
      caption: "fra Bramming til Esbjerg Storcenter ad E20",
      paragraphs: [
        "Fra Bramming kører du ad E20 mod Esbjerg og følger derefter vejen nord om byen. Turen er ca. 22 km og tager ca. 20 minutter. Butikken ligger i Esbjerg Storcenter, Gl. Vardevej 230, 6715 Esbjerg N.",
        "Har du ikke bilen eller tiden, kan du sende enheden ind fra en pakkeshop i stedet.",
      ],
    },
    nearbyLine: "Vi tager også imod kunder fra Gørding, Holsted, Tjæreborg og Glejbjerg.",
    mailIn: {
      heading: "Ikke tid til turen?",
      text: "Book online og vælg Send ind. Du får en gratis fragtlabel på mail og afleverer pakken i en pakkeshop. Vi reparerer enheden og sender den retur til dig.",
    },
    faqs: [
      {
        question: "Hvor er den nærmeste PhoneSpot til Bramming?",
        answer: "PhoneSpot i Esbjerg Storcenter, Gl. Vardevej 230, 6715 Esbjerg N, ca. 20 minutters kørsel ad E20.",
      },
      {
        question: "Kan jeg få skiftet skærm samme dag?",
        answer: "Ja, i de fleste tilfælde. 90 % af skærm- og batteriskift er klar på 30 minutter, når reservedelen er på lager. Book online, hvis du vil være sikker på, at vi har delen.",
      },
      {
        question: "Reparerer I andet end telefoner?",
        answer: "Ja: iPad og andre tablets, MacBook og bærbare pc'er, PlayStation, Xbox og Nintendo Switch.",
      },
      {
        question: "Kan jeg sælge min gamle telefon samme sted?",
        answer: "Ja, vi køber også brugte telefoner, tablets, computere og konsoller. Beskriv enheden online, så får du et tilbud først.",
      },
      { question: "Hvilken garanti får jeg?", answer: REPAIR_WARRANTY_ANSWER },
    ],
  },
};

export function buildTownMetadata(town: LocalRepairTown): Metadata {
  const url = `${SITE_URL}${town.path}`;
  return {
    title: town.metaTitle,
    description: town.metaDescription,
    alternates: { canonical: url },
    openGraph: {
      title: town.metaTitle,
      description: town.metaDescription,
      url,
      type: "website",
    },
  };
}

/** Byer, der linkes til fra /reparation-vejle ("Kunder fra omegnen"). */
export const SATELLITE_TOWN_KEYS = ["hedensted", "horsens", "kolding", "fredericia"] as const;

/** Byer, der linkes til fra /reparation-slagelse. Kun byer med ægte søgedata (GSC). */
export const SLAGELSE_SATELLITE_TOWN_KEYS = ["naestved"] as const;

/** Byer, der linkes til fra /reparation-esbjerg (ejerens valg 2026-12-16). */
export const ESBJERG_SATELLITE_TOWN_KEYS = ["varde", "ribe", "bramming"] as const;
