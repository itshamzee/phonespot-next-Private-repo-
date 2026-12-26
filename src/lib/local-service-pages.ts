import type { Metadata } from "next";
import type { ServicePriceColumn } from "@/lib/supabase/repairs";
import { SITE_URL } from "@/lib/local-repair-towns";
import { PC_BRAND_SLUGS } from "@/lib/repairs/pc-catalog";

/**
 * Lokale ydelsessider: én side pr. by og ydelse, fx /reparation-vejle/ipad.
 *
 * Bygget 2026-11-10 ud fra Search Console: telefonreparation ligger nr. 1-3
 * lokalt, men computer-/pc-reparation i Vejle og Slagelse ligger på plads
 * 13-24, iPad-reparation på 17, og PS5-reparation har efterspørgsel uden en
 * lokal side. Hver side har egen tekst og FAQ, live priser fra databasen og
 * butikkens egne oplysninger, så de ikke er tynde kopier af hinanden.
 *
 * Esbjerg har sine sider før åbning. De viser åbningstidspunktet og ingen
 * booking, indtil butikken flyttes fra UPCOMING_STORES til STORES.
 */

export type LocalServiceStore = "vejle" | "slagelse" | "esbjerg";
export type LocalServiceKey = "ipad" | "playstation" | "computer";

export type LocalServiceFaq = { question: string; answer: string };

/** Fælles for ydelsen, uanset by. */
type ServiceDefinition = {
  key: LocalServiceKey;
  /** Kort navn til brødkrumme og links, fx "iPad". */
  shortName: string;
  /** Navn på ydelsen i schema, fx "iPad-reparation". */
  serviceName: string;
  eyebrow: string;
  priceModels: { brand: string; model: string }[];
  priceColumns: ServicePriceColumn[];
  priceIntro: string;
  /** Link under pristabellen til alle modeller. */
  allModelsHref: string;
  allModelsLabel: string;
  /** Typiske fejl: overskrift + forklaring. */
  problems: { title: string; text: string }[];
  steps: { title: string; text: string }[];
  /** Garanti-linje på siden. Følger warranty-copy.ts; konsolpakken har egne vilkår. */
  warrantyLine: string;
  mailInText: string;
  guides: { href: string; label: string }[];
};

/** Byspecifik tekst. */
type CityCopy = {
  metaTitle: string;
  metaDescription: string;
  h1: string;
  heroLead: string;
  /** Svar først: de første 40-60 ord, adresse og nøglefakta. */
  answerFirst: string;
  intro: string[];
  tiles: { title: string; desc: string }[];
  faqs: LocalServiceFaq[];
};

export type LocalServicePage = ServiceDefinition &
  CityCopy & {
    store: LocalServiceStore;
    city: string;
    path: string;
    hubPath: string;
  };

const IPAD_MODELS = [
  { brand: "ipad", model: "ipad-7-gen-2019" },
  { brand: "ipad", model: "ipad-8-gen-2020" },
  { brand: "ipad", model: "ipad-9-gen-2021" },
  { brand: "ipad", model: "ipad-10-gen-2022" },
  { brand: "ipad", model: "ipad-mini-6-gen-2021" },
  { brand: "ipad", model: "ipad-air-5-gen-2022" },
  { brand: "ipad", model: "ipad-air-11-m2-2024" },
  { brand: "ipad", model: "ipad-pro-11-4-gen-2022" },
  { brand: "ipad", model: "ipad-pro-129-6-gen-2022" },
];

const CONSOLE_MODELS = [
  { brand: "playstation", model: "playstation-5" },
  { brand: "playstation", model: "playstation-5-digital" },
  { brand: "playstation", model: "playstation-5-pro" },
  { brand: "playstation", model: "playstation-4" },
  { brand: "playstation", model: "playstation-4-pro" },
  { brand: "xbox", model: "xbox-series-x" },
  { brand: "xbox", model: "xbox-series-s" },
  { brand: "nintendo", model: "nintendo-switch-oled" },
];

const MACBOOK_MODELS = [
  { brand: "macbook", model: "macbook-air-13-m1" },
  { brand: "macbook", model: "macbook-air-13-m2" },
  { brand: "macbook", model: "macbook-air-13-m3" },
  { brand: "macbook", model: "macbook-air-13-m4" },
  { brand: "macbook", model: "macbook-air-15-m3" },
  { brand: "macbook", model: "macbook-pro-13-m1" },
  { brand: "macbook", model: "macbook-pro-13-m2" },
  { brand: "macbook", model: "macbook-pro-14-m3" },
  { brand: "macbook", model: "macbook-pro-14-m4" },
];

const SERVICES: Record<LocalServiceKey, ServiceDefinition> = {
  ipad: {
    key: "ipad",
    shortName: "iPad",
    serviceName: "iPad-reparation",
    eyebrow: "iPad-reparation",
    priceModels: IPAD_MODELS,
    priceColumns: [
      { key: "port", label: "Ladestik", names: ["Opladerstik"], categories: ["Ladestik"] },
      { key: "screen", label: "Skærm/glas fra", categories: ["Skærmskift"], names: ["Skærmskift", "Glas/touch-skift"] },
      { key: "battery", label: "Batteri", categories: ["Batteriskift"] },
    ],
    priceIntro:
      "Faste priser inklusive moms, reservedel og garanti. Ladestikket er den reparation, vi laver oftest på iPads, og det koster 899 kr. uanset model.",
    allModelsHref: "/reparation/ipad",
    allModelsLabel: "Se priser på alle iPad-modeller",
    problems: [
      {
        title: "iPaden lader ikke, eller kablet sidder løst",
        text: "Oftest er ladestikket slidt eller knækket indvendigt. På de fleste nyere iPads sidder stikket loddet på bundkortet, så det skal skiftes med mikrolodning. Det koster 899 kr. på alle modeller og tager 2-3 hverdage.",
      },
      {
        title: "Knust glas eller touch, der ikke reagerer",
        text: "Vi skifter glas og skærm på iPad, iPad Air, iPad mini og iPad Pro. Du får en fast pris, før vi går i gang.",
      },
      {
        title: "Batteriet holder ikke dagen",
        text: "Et nyt batteri giver iPaden fuld kapacitet igen. Det er ofte en billig løsning i forhold til en ny iPad.",
      },
      {
        title: "Ingen lyd eller dårlig lyd",
        text: "Vi skifter højttalere og renser porte og højttalergitre for snavs, der dæmper lyden.",
      },
    ],
    steps: [
      { title: "Kom forbi eller book", text: "Ingen tidsbestilling nødvendig. Vi kigger på iPaden ved disken." },
      { title: "Fast pris", text: "Du får prisen, før vi går i gang. Hurtigt tjek ved disken er gratis." },
      { title: "Reparation", text: "Ladestik tager 2-3 hverdage. Du får besked, når iPaden er klar." },
      { title: "Test", text: "Vi tester opladning, touch, lyd og kamera, før du får den igen." },
    ],
    warrantyLine:
      "Livstidsgaranti på arbejde og dele (6 måneder på batteriskift, 3 måneder på vandskade). Garantien dækker ikke nye fald eller væske.",
    mailInText:
      "Kan du ikke komme forbi, så send iPaden ind med en gratis fragtlabel. Vi reparerer den og sender den retur med samme garanti som i butikken.",
    guides: [
      { href: "/blog/ipad-lader-ikke-ladestik-reparation", label: "iPad lader ikke? Sådan reparerer vi ladestikket" },
      { href: "/blog/refurbished-ipad-guide", label: "Guide til refurbished iPad" },
    ],
  },
  playstation: {
    key: "playstation",
    shortName: "PlayStation og konsol",
    serviceName: "PS5- og konsolreparation",
    eyebrow: "Konsolreparation",
    priceModels: CONSOLE_MODELS,
    priceColumns: [
      { key: "bundle", label: "HDMI + rengøring", names: ["HDMI-port + rengøring"] },
      { key: "hdmi", label: "HDMI-port", names: ["HDMI-port"] },
      { key: "fan", label: "Blæser", names: ["Blæser"] },
      { key: "clean", label: "Rens + kølepasta", names: ["Rens + ny kølepasta"] },
    ],
    priceIntro:
      "Faste priser inklusive moms og reservedel. På PS5 er HDMI-port og indvendig rengøring samlet i én pakke, som er billigere end porten alene. Larmer konsollen, renser vi den og fornyer kølingen for 899 kr.",
    allModelsHref: "/reparation/playstation",
    allModelsLabel: "Se alle PlayStation-priser",
    problems: [
      {
        title: "Sort skærm eller intet signal",
        text: "Lampen lyser, men tv'et er sort. Den hyppigste årsag er en knækket eller bøjet HDMI-port. Porten sidder loddet på bundkortet og skiftes med mikrolodning.",
      },
      {
        title: "Konsollen larmer eller bliver varm",
        text: "Støv i blæser og køleprofil får konsollen til at larme og slukke af varme. Vi renser den indvendigt og fornyer kølepasta og termopuder for 899 kr. Klar til GTA 6 på 1-2 hverdage.",
      },
      {
        title: "Controller med stick-drift eller dødt batteri",
        text: "Vi reparerer DualSense, DualSense Edge og Xbox-controllere: stick-drift, USB-C-port og batteri.",
      },
      {
        title: "Xbox og Nintendo Switch",
        text: "Vi skifter også HDMI-port, blæser og termisk pasta på Xbox Series X og S og Nintendo Switch.",
      },
    ],
    steps: [
      { title: "Aflever konsollen", text: "Tag kun selve konsollen med. Controller og kabler kan blive hjemme." },
      { title: "Fejlfinding", text: "Vi bekræfter fejlen og giver dig en fast pris, før vi går i gang." },
      { title: "Reparation", text: "Rens og ny køling tager 1-2 hverdage. HDMI-port og rengøring tager 2-3 hverdage." },
      { title: "Test", text: "Vi tester billede, lyd og temperatur, før du får konsollen igen." },
    ],
    warrantyLine:
      "Konsolreparation har 2 års garanti. Garantien dækker ikke nye skader, fx hvis kablet bliver revet ud igen.",
    mailInText:
      "Bor du længere væk, kan du sende konsollen ind. Pak den godt ind, gerne i den originale æske, så sender vi den retur, når den er klar.",
    guides: [
      { href: "/blog/gta-6-klar-ps5-rens-koelepasta", label: "Gør din PS5 klar til GTA 6: rens og ny køling" },
      { href: "/blog/ps5-sort-skaerm-hdmi-reparation", label: "Sort skærm på PS5? Så er det ofte HDMI-porten" },
      { href: "/reparation/xbox", label: "Xbox-reparation" },
      { href: "/reparation/nintendo", label: "Nintendo Switch-reparation" },
    ],
  },
  computer: {
    key: "computer",
    shortName: "Computer og MacBook",
    serviceName: "Computer- og MacBook-reparation",
    eyebrow: "Computerreparation",
    priceModels: MACBOOK_MODELS,
    priceColumns: [
      { key: "battery", label: "Batteri", categories: ["Batteriskift"] },
      { key: "screen", label: "Skærm", names: ["Skærmskift"], categories: ["Skærmskift"] },
      { key: "keyboard", label: "Tastatur", names: ["Tastatur"] },
      { key: "fan", label: "Blæser", names: ["Blæser"] },
    ],
    priceIntro:
      "Faste priser på MacBook inklusive moms og reservedel. Har du en Lenovo, HP, Dell eller en anden pc, kan du booke en tid eller komme forbi. Vi ser på den ved disken og giver dig en fast pris, før vi går i gang.",
    allModelsHref: "/reparation/macbook",
    allModelsLabel: "Se priser på alle MacBook-modeller",
    problems: [
      {
        title: "Batteriet holder ikke, eller computeren slukker",
        text: "Et nyt batteri er den mest almindelige reparation på MacBook. Den gamle computer kører som før, uden at du skal købe ny.",
      },
      {
        title: "Computeren er langsom, varm eller larmer",
        text: "Støv i blæseren og udtørret termisk pasta får computeren til at køre varm og skrue ned for farten. Vi renser den og skifter pasta eller blæser.",
      },
      {
        title: "Knust skærm eller streger i billedet",
        text: "Vi skifter skærm på MacBook Air og MacBook Pro. Prisen afhænger af model og størrelse.",
      },
      {
        title: "Taster, der ikke virker, eller væske på tastaturet",
        text: "Vi skifter tastatur og topcase og behandler vandskade. Sluk computeren med det samme, og kom forbi så hurtigt som muligt.",
      },
    ],
    steps: [
      { title: "Kom forbi", text: "Tag computer og oplader med. Vi kigger på den ved disken." },
      { title: "Fast pris", text: "Du får prisen og en tidsramme, før vi går i gang." },
      { title: "Reparation", text: "Vi reparerer på eget værksted og rører ikke dine data." },
      { title: "Test", text: "Vi tester batteri, skærm, tastatur og opladning, før du henter den." },
    ],
    warrantyLine:
      "Garantien på computerreparation aftaler vi ved den enkelte reparation, og den står på din kvittering. Behandling af vandskade har 3 måneders garanti.",
    mailInText:
      "Du kan også sende computeren ind. Tag en sikkerhedskopi først, og læg opladeren med i pakken.",
    guides: [
      { href: "/reparation/computer", label: "Computerreparation: alle mærker" },
      { href: "/reparation/lenovo", label: "Lenovo reparation" },
      { href: "/reparation/hp", label: "HP reparation" },
      { href: "/reparation/dell", label: "Dell reparation" },
      { href: "/reparation/asus", label: "Asus reparation" },
      { href: "/reparation/acer", label: "Acer reparation" },
      { href: "/reparation/baerbar", label: "Andre bærbare" },
      { href: "/reparation/stationaer-pc", label: "Stationær pc" },
      { href: "/blog/hvad-koster-macbook-reparation", label: "Hvad koster MacBook-reparation?" },
      { href: "/blog/macbook-batteriskift-guide", label: "Guide til batteriskift på MacBook" },
      { href: "/blog/macbook-gaar-langsomt", label: "MacBook går langsomt? Det kan du gøre" },
    ],
  },
};

const CITY_COPY: Record<LocalServiceStore, Record<LocalServiceKey, CityCopy>> = {
  vejle: {
    ipad: {
      metaTitle: "iPad-reparation i Vejle: ladestik og skærm | PhoneSpot",
      metaDescription:
        "iPad lader ikke eller knust skærm? Vi reparerer iPad på Løversysselvej 3B i Vejle. Nyt ladestik 899 kr. på alle modeller, 2-3 hverdage, livstidsgaranti. Gratis parkering.",
      h1: "iPad-reparation i Vejle",
      heroLead:
        "Lader din iPad ikke, eller er glasset knust? Aflever den på værkstedet på Løversysselvej 3B uden tidsbestilling. Et nyt ladestik koster 899 kr. på alle modeller og er klar på 2-3 hverdage.",
      answerFirst:
        "PhoneSpot Vejle, Løversysselvej 3B, 7100 Vejle, reparerer iPad, iPad Air, iPad mini og iPad Pro. Ladestikket er den fejl, vi ser oftest. Det skiftes med mikrolodning, koster 899 kr. uanset model og tager 2-3 hverdage. Du får livstidsgaranti på arbejde og dele, og der er gratis parkering ved butikken.",
      intro: [
        "Mange af de iPads, vi får ind i Vejle, fejler det samme: De lader pludselig ikke, eller kablet skal holdes i en bestemt vinkel. Det skyldes næsten altid ladestikket. En iPad bliver brugt i sofaen og af børn, mens den lader, og det slider på stikket.",
        "På nyere iPads sidder ladestikket loddet fast på bundkortet. Det kræver mikrolodning at skifte det, og det har vi specialister til på værkstedet. Du afleverer iPaden og får besked, når den er klar, typisk efter 2-3 hverdage.",
      ],
      tiles: [
        { title: "899 kr.", desc: "Nyt ladestik, alle iPad-modeller" },
        { title: "2-3 hverdage", desc: "Mikrolodning på eget værksted" },
        { title: "Livstidsgaranti", desc: "Arbejde og dele, batteri 6 mdr." },
        { title: "Gratis parkering", desc: "Ved butikken i Vejle" },
      ],
      faqs: [
        {
          question: "Hvor kan jeg få repareret min iPad i Vejle?",
          answer:
            "Hos PhoneSpot på Løversysselvej 3B, 7100 Vejle. Kom forbi uden tidsbestilling i åbningstiden. Der er gratis parkering ved butikken.",
        },
        {
          question: "Hvor lang tid tager det at skifte ladestik på en iPad?",
          answer:
            "2-3 hverdage fra aflevering. Du får besked, når iPaden er klar til afhentning.",
        },
        {
          question: "Hvad koster et nyt ladestik til iPad i Vejle?",
          answer:
            "899 kr. på alle iPad-modeller, inklusive moms, reservedel og livstidsgaranti. Prisen er den samme i alle vores butikker og ved indsendelse.",
        },
        {
          question: "Kan I reparere iPads fra Horsens, Kolding og Fredericia?",
          answer:
            "Ja. Aflever iPaden i Vejle, eller send den ind med en gratis fragtlabel, så sender vi den retur, når den er klar.",
        },
      ],
    },
    playstation: {
      metaTitle: "PS5-reparation i Vejle: rens og HDMI-port | PhoneSpot",
      metaDescription:
        "PS5-reparation på Løversysselvej 3B i Vejle: rens og ny køling 899 kr., HDMI-port og rengøring 1.300 kr. 2 års garanti. Aflever i butikken, eller send den ind.",
      h1: "PS5- og konsolreparation i Vejle",
      heroLead:
        "Sort skærm, intet signal eller en konsol, der larmer? Aflever din PlayStation, Xbox eller Nintendo Switch på Løversysselvej 3B i Vejle. På PS5 skifter vi HDMI-porten og renser konsollen indvendigt i én pakke til 1.300 kr.",
      answerFirst:
        "PhoneSpot Vejle, Løversysselvej 3B, 7100 Vejle, reparerer PS5, PS4, Xbox og Nintendo Switch. Larmer konsollen, renser vi den og fornyer kølingen for 899 kr. på 1-2 hverdage. Sort skærm skyldes oftest HDMI-porten: port og rengøring på PS5 koster 1.300 kr. og tager 2-3 hverdage. Du får 2 års garanti.",
      intro: [
        "En PS5 med sort skærm er en af de reparationer, vi oftest får ind i Vejle. Typisk er HDMI-kablet blevet trukket eller presset skævt, og porten er knækket indvendigt. Konsollen tænder, men tv'et får intet signal.",
        "HDMI-porten sidder loddet på bundkortet og har mange små ben. Vi skifter den med mikrolodning og renser samtidig blæser og køleprofil, fordi konsollen alligevel er åben. Det giver en køligere og mere stille konsol.",
      ],
      tiles: [
        { title: "899 kr.", desc: "Rens + ny køling, 1-2 hverdage" },
        { title: "1.300 kr.", desc: "PS5 HDMI-port + rengøring" },
        { title: "2 års garanti", desc: "På konsolreparation" },
        { title: "Gratis parkering", desc: "Ved butikken i Vejle" },
      ],
      faqs: [
        {
          question: "Hvor kan jeg få repareret min PS5 i Vejle?",
          answer:
            "Hos PhoneSpot på Løversysselvej 3B, 7100 Vejle. Aflever konsollen i åbningstiden, eller send den ind, hvis du bor længere væk.",
        },
        {
          question: "Hvad koster det at skifte HDMI-port på en PS5?",
          answer:
            "1.300 kr. for HDMI-port og indvendig rengøring i én pakke. Porten alene koster 1.599 kr. Prisen gælder PS5, PS5 Digital og PS5 Pro.",
        },
        {
          question: "Hvad koster det at rense en PS5 i Vejle?",
          answer:
            "Rens og ny køling koster 899 kr. og tager 1-2 hverdage. Vi renser blæser og køleprofil, skifter termopuder og tjekker det flydende metal på chippen. Prisen gælder også PS5 Digital, PS5 Pro, PS4 og Xbox Series X og S.",
        },
        {
          question: "Hvor lang tid tager en PS5-reparation?",
          answer: "Rens og ny køling tager 1-2 hverdage. HDMI-port og rengøring tager 2-3 hverdage.",
        },
        {
          question: "Mister jeg mine spil og gemte data?",
          answer:
            "Normalt ikke. Vi rører ikke lagringen, når vi skifter HDMI-porten. Har du PS Plus, ligger dine gemte spil også i skyen.",
        },
      ],
    },
    computer: {
      metaTitle: "Computer- og pc-reparation i Vejle | PhoneSpot",
      metaDescription:
        "Computer- og pc-reparation i Vejle: batteri, skærm, tastatur og rens af MacBook og bærbare pc'er. Fast pris før vi går i gang. Løversysselvej 3B, gratis parkering.",
      h1: "Computer- og pc-reparation i Vejle",
      heroLead:
        "Batteri, der ikke holder, en computer, der larmer, eller en knust skærm? Vi reparerer MacBook Air, MacBook Pro og bærbare pc'er fra andre mærker på værkstedet på Løversysselvej 3B i Vejle. Du får prisen, før vi går i gang.",
      answerFirst:
        "PhoneSpot Vejle, Løversysselvej 3B, 7100 Vejle, reparerer MacBook og bærbare pc'er: batteri, skærm, tastatur, ladestik og rens af computere, der bliver varme. Priserne på MacBook står på siden, og bærbare fra Lenovo, HP, Dell, Asus, Acer og andre mærker ser vi på ved disken, før vi giver en fast pris. Der er gratis parkering ved butikken.",
      intro: [
        "De fleste computere, vi får ind i Vejle, er MacBooks med et træt batteri eller en blæser fuld af støv. Begge dele kan løses for en brøkdel af prisen på en ny computer. Har du en bærbar fra et andet mærke, så tag den med, så kigger vi på den ved disken.",
        "Vi reparerer på eget værksted og rører ikke dine data. Tag alligevel en sikkerhedskopi, før du afleverer, og husk opladeren, så vi kan teste opladningen bagefter.",
      ],
      tiles: [
        { title: "Faste priser", desc: "På MacBook, før vi går i gang" },
        { title: "Eget værksted", desc: "Vi rører ikke dine data" },
        { title: "Alle mærker", desc: "Lenovo, HP, Dell, Asus, Acer m.fl." },
        { title: "Gratis parkering", desc: "Ved butikken i Vejle" },
      ],
      faqs: [
        {
          question: "Hvor kan jeg få repareret min computer i Vejle?",
          answer:
            "Hos PhoneSpot på Løversysselvej 3B, 7100 Vejle. Kom forbi med computeren og opladeren i åbningstiden. Der er gratis parkering ved butikken.",
        },
        {
          question: "Reparerer I bærbare pc'er, ikke kun MacBook?",
          answer:
            "Ja. Vi reparerer bærbare fra Lenovo, HP, Dell, Asus, Acer, MSI og Surface og stationære pc'er. Book en tid eller kom forbi, så ser vi på computeren ved disken og giver dig en fast pris, før vi går i gang. Faste priser på siden gælder MacBook.",
        },
        {
          question: "Hvad koster et nyt batteri til MacBook?",
          answer:
            "Det afhænger af modellen. Se tabellen på siden for de mest almindelige MacBook Air- og Pro-modeller.",
        },
        {
          question: "Mister jeg mine data ved en reparation?",
          answer:
            "Vi rører ikke dine data ved batteri-, skærm- eller tastaturskift. Tag alligevel en sikkerhedskopi, før du afleverer computeren.",
        },
      ],
    },
  },
  slagelse: {
    ipad: {
      metaTitle: "iPad-reparation i Slagelse: ladestik og skærm | PhoneSpot",
      metaDescription:
        "iPad lader ikke eller knust skærm? Vi reparerer iPad i VestsjællandsCentret i Slagelse. Nyt ladestik 899 kr. på alle modeller, 2-3 hverdage og livstidsgaranti.",
      h1: "iPad-reparation i Slagelse",
      heroLead:
        "Lader din iPad ikke, eller er skærmen knust? Aflever den i butikken i VestsjællandsCentret uden tidsbestilling. Et nyt ladestik koster 899 kr. på alle modeller og er klar på 2-3 hverdage.",
      answerFirst:
        "PhoneSpot Slagelse i VestsjællandsCentret 10A, 103, 4200 Slagelse, reparerer iPad, iPad Air, iPad mini og iPad Pro. Et defekt ladestik er den fejl, vi ser oftest. Det skiftes med mikrolodning, koster 899 kr. uanset model og tager 2-3 hverdage. Du får livstidsgaranti på arbejde og dele, og vi har åbent alle ugens dage.",
      intro: [
        "I Slagelse får vi mange iPads ind, der pludselig er holdt op med at lade. Det er sjældent batteriet. Oftest er det ladestikket, der er slidt eller knækket, fordi iPaden bliver brugt, mens den lader.",
        "Ladestikket sidder loddet fast på bundkortet på de fleste nyere iPads, så det skal skiftes med mikrolodning. Reparationen tager 2-3 hverdage. Du afleverer iPaden i VestsjællandsCentret og henter den, når vi har givet besked.",
      ],
      tiles: [
        { title: "899 kr.", desc: "Nyt ladestik, alle iPad-modeller" },
        { title: "2-3 hverdage", desc: "Mikrolodning på værkstedet" },
        { title: "Livstidsgaranti", desc: "Arbejde og dele, batteri 6 mdr." },
        { title: "Åbent hver dag", desc: "I VestsjællandsCentret" },
      ],
      faqs: [
        {
          question: "Hvor kan jeg få repareret min iPad i Slagelse?",
          answer:
            "Hos PhoneSpot i VestsjællandsCentret 10A, 103, 4200 Slagelse. Kom forbi uden tidsbestilling. Vi har åbent alle ugens dage.",
        },
        {
          question: "Hvor lang tid tager det at skifte ladestik på en iPad?",
          answer:
            "2-3 hverdage fra aflevering. Du får besked, når iPaden er klar til afhentning.",
        },
        {
          question: "Kan I reparere iPads fra Næstved, Korsør og Sorø?",
          answer:
            "Ja. Kom forbi butikken i Slagelse, eller send iPaden ind med en gratis fragtlabel.",
        },
        {
          question: "Reparerer I også porte på andre enheder?",
          answer:
            "Ja. Vi skifter ladestik på iPad, iPhone og Samsung, og HDMI-port på PlayStation, Xbox og Nintendo Switch.",
        },
      ],
    },
    playstation: {
      metaTitle: "PS5-reparation i Slagelse: rens og HDMI-port | PhoneSpot",
      metaDescription:
        "PS5-reparation i VestsjællandsCentret, Slagelse: rens og ny køling 899 kr., HDMI-port og rengøring 1.300 kr. 2 års garanti. Åbent alle ugens dage.",
      h1: "PS5- og konsolreparation i Slagelse",
      heroLead:
        "Sort skærm på PS5, en Xbox der larmer, eller en Switch der ikke vil vise billede på tv'et? Aflever konsollen i VestsjællandsCentret. På PS5 skifter vi HDMI-porten og renser konsollen i én pakke til 1.300 kr.",
      answerFirst:
        "PhoneSpot Slagelse i VestsjællandsCentret 10A, 103, 4200 Slagelse, reparerer porte og konsoller: HDMI-port på PS5, PS4 og Xbox, blæsere og controllere. Rens og ny køling koster 899 kr. og tager 1-2 hverdage. HDMI-port og rengøring på PS5 koster 1.300 kr. og tager 2-3 hverdage. Du får 2 års garanti.",
      intro: [
        "Reparation af porte er noget af det, vi oftest bliver spurgt om i Slagelse. På konsoller er det næsten altid HDMI-porten: Kablet er blevet trukket ud skævt, og porten er knækket indvendigt. Konsollen tænder, men skærmen er sort.",
        "Porten sidder loddet på bundkortet og skiftes med mikrolodning. Når konsollen er åben, renser vi også blæser og køleprofil. Du afleverer konsollen i VestsjællandsCentret og får besked, når den er klar.",
      ],
      tiles: [
        { title: "899 kr.", desc: "Rens + ny køling, 1-2 hverdage" },
        { title: "1.300 kr.", desc: "PS5 HDMI-port + rengøring" },
        { title: "2 års garanti", desc: "På konsolreparation" },
        { title: "Åbent hver dag", desc: "I VestsjællandsCentret" },
      ],
      faqs: [
        {
          question: "Hvor kan jeg få repareret min PS5 i Slagelse?",
          answer:
            "Hos PhoneSpot i VestsjællandsCentret 10A, 103, 4200 Slagelse. Aflever konsollen alle ugens dage, eller send den ind.",
        },
        {
          question: "Hvad koster det at skifte HDMI-port på en PS5?",
          answer:
            "1.300 kr. for HDMI-port og indvendig rengøring i én pakke. Porten alene koster 1.599 kr. Prisen gælder PS5, PS5 Digital og PS5 Pro.",
        },
        {
          question: "Reparerer I porte på andre konsoller?",
          answer:
            "Ja. Vi skifter HDMI-port på PS4, Xbox Series X og S og Nintendo Switch. Se priserne i tabellen.",
        },
        {
          question: "Kan I rense min PS5 i Slagelse?",
          answer:
            "Ja. Rens og ny køling koster 899 kr. og tager 1-2 hverdage. Vi renser blæser og køleprofil og tester konsollen under belastning, før du får den igen. Prisen gælder også PS5 Digital, PS5 Pro, PS4 og Xbox Series X og S.",
        },
        {
          question: "Hvor lang tid tager det?",
          answer: "Rens og ny køling tager 1-2 hverdage. HDMI-port og rengøring på PS5 tager 2-3 hverdage.",
        },
      ],
    },
    computer: {
      metaTitle: "Computer- og pc-reparation i Slagelse | PhoneSpot",
      metaDescription:
        "Computerreparation i Slagelse: batteri, skærm, tastatur og rens af MacBook og bærbare pc'er. Fast pris før vi går i gang. VestsjællandsCentret, åbent alle dage.",
      h1: "Computer- og pc-reparation i Slagelse",
      heroLead:
        "Computeren er langsom, varm eller holder ikke strøm? Vi reparerer MacBook og bærbare pc'er i butikken i VestsjællandsCentret. Du får prisen, før vi går i gang.",
      answerFirst:
        "PhoneSpot Slagelse i VestsjællandsCentret 10A, 103, 4200 Slagelse, reparerer MacBook og bærbare pc'er: batteri, skærm, tastatur, ladestik og rens af computere, der bliver varme eller larmer. Priserne på MacBook står på siden, og bærbare fra Lenovo, HP, Dell, Asus, Acer og andre mærker ser vi på ved disken, før vi giver en fast pris. Butikken har åbent alle ugens dage.",
      intro: [
        "I Slagelse kommer mange med en bærbar, der er blevet langsom og varm. Ofte er blæseren fyldt med støv, og den termiske pasta er tørret ud. En rensning kan give computeren et nyt liv for en lille pris.",
        "Vi reparerer MacBook Air og MacBook Pro til faste priser og kigger på bærbare fra andre mærker ved disken. Tag opladeren med, så vi kan teste opladningen, og tag en sikkerhedskopi, før du afleverer.",
      ],
      tiles: [
        { title: "Faste priser", desc: "På MacBook, før vi går i gang" },
        { title: "Eget værksted", desc: "Vi rører ikke dine data" },
        { title: "Alle mærker", desc: "Lenovo, HP, Dell, Asus, Acer m.fl." },
        { title: "Åbent hver dag", desc: "I VestsjællandsCentret" },
      ],
      faqs: [
        {
          question: "Hvor kan jeg få repareret min computer i Slagelse?",
          answer:
            "Hos PhoneSpot i VestsjællandsCentret 10A, 103, 4200 Slagelse. Kom forbi med computeren og opladeren. Vi har åbent alle ugens dage.",
        },
        {
          question: "Reparerer I bærbare pc'er i Slagelse, ikke kun MacBook?",
          answer:
            "Ja. Vi reparerer bærbare fra Lenovo, HP, Dell, Asus, Acer, MSI og Surface og stationære pc'er. Book en tid eller kom forbi, så ser vi på computeren ved disken og giver dig en fast pris, før vi går i gang. Faste priser på siden gælder MacBook.",
        },
        {
          question: "Min computer er langsom og varm. Hvad kan I gøre?",
          answer:
            "Vi renser blæser og køleprofil og skifter termisk pasta. Det løser ofte både varme, støj og en computer, der skruer ned for farten.",
        },
        {
          question: "Kan jeg sende computeren ind?",
          answer:
            "Ja. Pak den godt ind med opladeren, og send den med en gratis fragtlabel.",
        },
      ],
    },
  },
  esbjerg: {
    ipad: {
      metaTitle: "iPad-reparation i Esbjerg: skærm og ladestik | PhoneSpot",
      metaDescription:
        "Knust glas på iPaden, eller vil den ikke lade? iPad-reparation i Esbjerg Storcenter. Nyt ladestik 899 kr. på alle modeller. Livstidsgaranti.",
      h1: "iPad-reparation i Esbjerg",
      heroLead:
        "Revnet glas, et batteri der er brugt op, eller en iPad der ikke vil lade: Vi reparerer den i Esbjerg Storcenter. Du får prisen, før vi går i gang.",
      answerFirst:
        "PhoneSpot i Esbjerg Storcenter, Gl. Vardevej 230, 6715 Esbjerg N, reparerer iPad, iPad Air, iPad mini og iPad Pro. Et nyt ladestik koster 899 kr. på alle modeller og tager 2-3 hverdage. Prisen på skærm og batteri afhænger af modellen og står i tabellen. Du får livstidsgaranti på arbejde og dele (6 måneder på batteriskift).",
      intro: [
        "En iPad bliver ofte brugt af hele familien, og det kan ses på den. De fejl, vi møder mest, er knust glas efter et fald og et ladestik, der er slidt af, at iPaden bliver brugt med kablet i.",
        "Er du i tvivl om modellen, så se under Indstillinger, Generelt og Om. Nummeret begynder med A og står også bag på iPaden. Med det kan vi hurtigt finde den rigtige pris og se, om delen er på lager.",
      ],
      tiles: [
        { title: "899 kr.", desc: "Nyt ladestik, alle iPad-modeller" },
        { title: "2-3 hverdage", desc: "Skift af ladestik" },
        { title: "Livstidsgaranti", desc: "Arbejde og dele, batteri 6 mdr." },
        { title: "Esbjerg Storcenter", desc: "Uden tidsbestilling" },
      ],
      faqs: [
        { question: "Hvor kan jeg få repareret en iPad i Esbjerg?", answer: "Hos PhoneSpot i Esbjerg Storcenter, Gl. Vardevej 230, 6715 Esbjerg N. Du behøver ikke bestille tid." },
        { question: "Hvad koster et nyt ladestik til iPad?", answer: "899 kr. på alle iPad-modeller. Det tager 2-3 hverdage, og du får besked, når iPaden er klar." },
        { question: "Kan det betale sig at reparere en ældre iPad?", answer: "Det kommer an på modellen og fejlen. Vi siger det ærligt ved disken, hvis reparationen koster mere, end iPaden er værd, og så kan vi i stedet give et bud på at købe den." },
        { question: "Mister jeg mine billeder?", answer: "Vi sletter ikke noget ved et skift af skærm, batteri eller ladestik. Tag alligevel en sikkerhedskopi først, hvis iPaden kan tændes." },
      ],
    },
    playstation: {
      metaTitle: "PS5- og konsolreparation i Esbjerg | PhoneSpot",
      metaDescription:
        "PS5 med sort skærm eller støj? Konsolreparation i Esbjerg Storcenter: HDMI-port og rengøring 1.300 kr., rens med ny køling 899 kr. 2 års garanti.",
      h1: "PS5- og konsolreparation i Esbjerg",
      heroLead:
        "Intet billede på tv'et, høj blæserstøj eller en konsol, der slukker midt i spillet? Aflever den i Esbjerg Storcenter. Vi reparerer PlayStation, Xbox og Nintendo Switch.",
      answerFirst:
        "PhoneSpot i Esbjerg Storcenter, Gl. Vardevej 230, 6715 Esbjerg N, reparerer PS5, PS4, Xbox og Nintendo Switch. HDMI-port og rengøring på PS5 koster 1.300 kr. og tager 2-3 hverdage. Rens og ny køling koster 899 kr. og tager 1-2 hverdage. Du får 2 års garanti på konsolreparation.",
      intro: [
        "Tænder konsollen med lyd og lys, men uden billede, er det næsten altid HDMI-porten. Den knækker, når kablet bliver revet ud, eller konsollen bliver flyttet med kablet i. Prøv først et andet kabel og et andet tv. Hjælper det ikke, skal porten skiftes.",
        "Er problemet varme eller støj, er det som regel støv i køleprofilen og kølemiddel, der er blevet for gammelt. Så hjælper en rens med ny køling. Tag strømkablet med, men lad gerne spil og controllere blive hjemme.",
      ],
      tiles: [
        { title: "1.300 kr.", desc: "PS5 HDMI-port + rengøring" },
        { title: "899 kr.", desc: "Rens + ny køling, 1-2 hverdage" },
        { title: "2 års garanti", desc: "På konsolreparation" },
        { title: "Esbjerg Storcenter", desc: "Aflever uden tidsbestilling" },
      ],
      faqs: [
        { question: "Hvem reparerer PS5 i Esbjerg?", answer: "Det gør PhoneSpot i Esbjerg Storcenter, Gl. Vardevej 230, 6715 Esbjerg N. Du kan også sende konsollen ind med en gratis fragtlabel." },
        { question: "Hvad koster en ny HDMI-port på PS5?", answer: "1.300 kr. for HDMI-port og indvendig rengøring i én pakke. Det gælder PS5, PS5 Digital og PS5 Pro." },
        { question: "Hvornår trænger min PS5 til en rens?", answer: "Når blæseren er tydeligt højere end før, eller konsollen advarer om varme eller slukker selv. En rens med ny køling koster 899 kr. og tager 1-2 hverdage." },
        { question: "Reparerer I også Xbox og Nintendo Switch?", answer: "Ja. Vi skifter HDMI-port på Xbox Series X og S og reparerer Nintendo Switch. Priserne står i tabellen." },
      ],
    },
    computer: {
      metaTitle: "Computer- og MacBook-reparation i Esbjerg | PhoneSpot",
      metaDescription:
        "Computerreparation i Esbjerg Storcenter: batteri, skærm, tastatur og rens af MacBook og bærbare pc'er. Du får prisen, før vi går i gang.",
      h1: "Computer- og pc-reparation i Esbjerg",
      heroLead:
        "Holder batteriet ikke til en time på sofaen, eller er skærmen gået? Vi reparerer MacBook og bærbare pc'er i Esbjerg Storcenter og giver dig prisen, før vi går i gang.",
      answerFirst:
        "PhoneSpot i Esbjerg Storcenter, Gl. Vardevej 230, 6715 Esbjerg N, reparerer MacBook Air, MacBook Pro og bærbare pc'er: batteri, skærm, tastatur, ladestik og rens. Priserne på MacBook står på siden. Andre mærker vurderer vi ved disken, og du siger ja til prisen, før vi begynder.",
      intro: [
        "De fleste bærbare bliver skiftet ud for tidligt. Et nyt batteri eller en rens kan være nok til, at computeren holder et par år mere, og det er både billigere og mindre besværligt end at flytte alt over på en ny.",
        "Tag opladeren med, og skriv gerne ned, hvornår fejlen kommer: ved start, på batteri eller når computeren har kørt længe. Det gør fejlsøgningen hurtigere. Tag også en sikkerhedskopi, hvis computeren kan tændes.",
      ],
      tiles: [
        { title: "Faste priser", desc: "På MacBook, før vi går i gang" },
        { title: "Alle mærker", desc: "Lenovo, HP, Dell, Asus, Acer m.fl." },
        { title: "Dine data", desc: "Dem rører vi ikke" },
        { title: "Esbjerg Storcenter", desc: "Uden tidsbestilling" },
      ],
      faqs: [
        { question: "Hvor kan jeg få repareret min computer i Esbjerg?", answer: "Hos PhoneSpot i Esbjerg Storcenter, Gl. Vardevej 230, 6715 Esbjerg N. Tag computeren og opladeren med." },
        { question: "Reparerer I andre mærker end Apple?", answer: "Ja. Vi reparerer bærbare fra Lenovo, HP, Dell, Asus, Acer, MSI og Surface og stationære pc'er. Book en tid eller kom forbi, så ser vi på computeren ved disken og giver dig en fast pris, før vi går i gang. De faste priser på siden gælder MacBook." },
        { question: "Hvad koster et nyt batteri til MacBook?", answer: "Prisen afhænger af modellen og står i tabellen her på siden. Den inkluderer moms, batteri og montering." },
        { question: "Køber I også gamle computere?", answer: "Ja. Kan det ikke betale sig at reparere, kan du få et tilbud på computeren i stedet." },
      ],
    },
  },
};

const CITY_NAME: Record<LocalServiceStore, string> = { vejle: "Vejle", slagelse: "Slagelse", esbjerg: "Esbjerg" };

export const LOCAL_SERVICE_KEYS: LocalServiceKey[] = ["ipad", "playstation", "computer"];
export const LOCAL_SERVICE_STORES: LocalServiceStore[] = ["vejle", "esbjerg", "slagelse"];

export function getLocalServicePage(
  store: LocalServiceStore,
  key: string,
): LocalServicePage | null {
  if (!LOCAL_SERVICE_KEYS.includes(key as LocalServiceKey)) return null;
  const service = SERVICES[key as LocalServiceKey];
  return {
    ...service,
    ...CITY_COPY[store][key as LocalServiceKey],
    store,
    city: CITY_NAME[store],
    path: `/reparation-${store}/${key}`,
    hubPath: `/reparation-${store}`,
  };
}

/** Hvilken lokal ydelsesside et reparationsmærke hører til (til brand-hubbens bylinks). */
export function localServiceKeyForBrand(brandSlug: string): LocalServiceKey | null {
  if (brandSlug === "ipad") return "ipad";
  if (brandSlug === "macbook" || PC_BRAND_SLUGS.has(brandSlug)) return "computer";
  if (["playstation", "xbox", "nintendo"].includes(brandSlug)) return "playstation";
  return null;
}

/** Alle sider, fx til sitemap og llms.txt. */
export function getAllLocalServicePages(): LocalServicePage[] {
  return LOCAL_SERVICE_STORES.flatMap((store) =>
    LOCAL_SERVICE_KEYS.map((key) => getLocalServicePage(store, key)!),
  );
}

export function buildLocalServiceMetadata(page: LocalServicePage): Metadata {
  const url = `${SITE_URL}${page.path}`;
  return {
    title: { absolute: page.metaTitle },
    description: page.metaDescription,
    alternates: { canonical: url },
    openGraph: {
      title: page.metaTitle,
      description: page.metaDescription,
      url,
      type: "website",
    },
  };
}
