/**
 * Pc-kataloget: bærbare og stationære computere fra andre mærker end Apple.
 *
 * Én kilde til tre ting:
 *  - rækkerne i repair_brands / repair_models / repair_services
 *    (supabase/migrations/20261227100000_repair_pc_brands.sql er genereret herfra
 *    og holdes ens af src/lib/repairs/__tests__/pc-catalog.test.ts),
 *  - teksten på mærkesiderne (/reparation/lenovo) og seriesiderne
 *    (/reparation/lenovo/lenovo-thinkpad),
 *  - computer-hubben (/reparation/computer).
 *
 * Der findes tusindvis af pc-modeller, så kataloget går kun ned til serien
 * (ThinkPad, Pavilion, Latitude). Reparationerne har ingen listepris
 * (price_dkk = 0): kunden booker et tjek, og vi giver en fast pris ved disken,
 * før vi går i gang. Se src/lib/repairs/quote-only.ts.
 *
 * Tekstregler: vi er et uafhængigt værksted (aldrig "autoriseret"), ingen
 * garantiløfter ud over det, der står i local-service-pages.ts for computer,
 * og ingen priser, før ejeren har fastsat dem.
 */

export type PcSeries = {
  /** repair_models.slug */
  slug: string;
  /** repair_models.name, med mærket forrest, fx "Lenovo ThinkPad". */
  name: string;
  /** Kort linje til serielisten på mærkesiden. */
  summary: string;
  /** Viden, der kun gælder serien: bruges på seriesiden. */
  about: string[];
};

export type PcBrand = {
  /** repair_brands.slug */
  slug: string;
  /** repair_brands.name */
  name: string;
  /** Kort navn i title/H1, fx "Lenovo". */
  label: string;
  sortOrder: number;
  /** Det, folk kalder mærkets computere, fx "Lenovo-bærbar". */
  noun: string;
  intro: string[];
  /** Hvor modelnummeret står på mærkets computere. */
  findModel: string;
  series: PcSeries[];
};

export type PcService = {
  slug: string;
  name: string;
  category: string;
  description: string;
  /** Hvad kunden skal vide, før vi kan give en pris. */
  note: string;
};

/** Slug på opsamlingsmodellen under hvert mærke ("Anden Lenovo-model"). */
export const PC_OTHER_MODEL_SLUG = "anden-model";

/** Reparationerne er de samme for alle serier. Rækkefølgen er sort_order. */
export const PC_SERVICES: PcService[] = [
  {
    slug: "skaermskift",
    name: "Skærmskift",
    category: "Skærmskift",
    description:
      "Knust glas, streger, flimmer eller en skærm, der er helt sort. Vi skifter panelet og tester lysstyrke, farver og eventuel touch.",
    note: "Prisen afhænger af skærmens størrelse, opløsning og om den har touch.",
  },
  {
    slug: "tastatur",
    name: "Tastatur",
    category: "Tastatur",
    description:
      "Taster, der hænger, mangler eller ikke reagerer, og tastaturer, der har fået væske. Vi skifter tastaturet eller hele overdelen, hvis tastaturet sidder fast i den.",
    note: "På nogle computere kan tastaturet skiftes alene, på andre følger det med overdelen. Det afgør prisen.",
  },
  {
    slug: "batteriskift",
    name: "Batteriskift",
    category: "Batteriskift",
    description:
      "Holder computeren kun strøm med opladeren i, eller buler bunden ud? Vi skifter batteriet og tester opladning og driftstid.",
    note: "Batteriet bestilles ud fra computerens modelnummer.",
  },
  {
    slug: "ladestik",
    name: "Ladestik",
    category: "Ladestik",
    description:
      "Sidder opladeren løst, eller lader computeren kun i en bestemt vinkel? Vi skifter ladestikket, uanset om det er et rundt stik eller USB-C.",
    note: "Tag opladeren med, så vi kan udelukke, at fejlen sidder i den.",
  },
  {
    slug: "rens-koelepasta",
    name: "Rens og ny kølepasta",
    category: "Rens og køling",
    description:
      "En computer, der bliver varm, larmer eller slukker under belastning, er ofte fyldt med støv. Vi renser blæser og køleprofil og lægger ny kølepasta.",
    note: "Er blæseren slidt, oplyser vi prisen på en ny, før vi skifter den.",
  },
  {
    slug: "blaeser",
    name: "Blæser",
    category: "Rens og køling",
    description:
      "Blæser, der skramler, hyler eller står helt stille. Vi skifter den og renser kølingen i samme omgang.",
    note: "Blæseren bestilles ud fra computerens modelnummer.",
  },
  {
    slug: "haengsel",
    name: "Hængsel og kabinet",
    category: "Hængsel og kabinet",
    description:
      "Knækkede hængsler, et låg, der står skævt, eller kabinetdele, der er revnet omkring hængslet. Vi skifter hængsel og de dele, det har revet med sig.",
    note: "Fortsæt ikke med at åbne og lukke computeren. Et knækket hængsel kan ødelægge skærmkablet.",
  },
  {
    slug: "ssd-ram",
    name: "SSD og RAM",
    category: "Opgradering",
    description:
      "Ny eller større SSD og mere RAM, så en langsom computer bliver hurtig igen. Vi oplyser først, hvad din model kan tage.",
    note: "På nogle tynde computere er RAM loddet fast og kan ikke udvides. Det siger vi, før du betaler for noget.",
  },
  {
    slug: "vaeskeskade",
    name: "Væskeskade",
    category: "Væskeskade",
    description:
      "Vand, kaffe eller sodavand i computeren. Vi åbner den, renser bundkort og stik og vurderer, hvilke dele der skal skiftes.",
    note: "Sluk computeren med det samme, og lad være med at tænde eller oplade den. Kom forbi så hurtigt som muligt.",
  },
  {
    slug: "taender-ikke",
    name: "Tænder ikke",
    category: "Fejlsøgning",
    description:
      "Computeren er død, starter og slukker igen, eller viser kun sort skærm. Vi finder årsagen og giver dig en fast pris på reparationen.",
    note: "Tag opladeren med. Du betaler ikke for en reparation, du ikke har sagt ja til.",
  },
];

/** En stationær pc har hverken skærm, tastatur, batteri eller hængsler indbygget. */
const DESKTOP_ONLY: PcService[] = [
  {
    slug: "stroemforsyning",
    name: "Strømforsyning",
    category: "Strømforsyning",
    description:
      "Pc'en er helt død, slukker pludseligt eller lugter brændt. Vi tester strømforsyningen og skifter den, hvis den er defekt.",
    note: "Vi vælger en strømforsyning, der passer til grafikkort og de øvrige dele.",
  },
  {
    slug: "grafikkort",
    name: "Grafikkort",
    category: "Grafikkort",
    description:
      "Intet billede, striber på skærmen eller en pc, der går ned i spil. Vi tester grafikkortet og skifter eller monterer et nyt.",
    note: "Har du selv købt et nyt grafikkort, monterer vi det og tjekker, at strømforsyningen kan trække det.",
  },
];

const DESKTOP_SHARED = new Set(["rens-koelepasta", "blaeser", "ssd-ram", "vaeskeskade", "taender-ikke"]);

const business =
  "Serien er bygget til at blive serviceret: bunddækslet kan skrues af, og batteri, SSD og ofte også RAM kan skiftes.";

export const PC_BRANDS: PcBrand[] = [
  {
    slug: "lenovo",
    name: "Lenovo",
    label: "Lenovo",
    sortOrder: 20,
    noun: "Lenovo-bærbar",
    intro: [
      "Lenovo spænder fra ThinkPad til arbejdsbrug over IdeaPad og Yoga til Legion og LOQ til spil, og de er bygget meget forskelligt. En ThinkPad er skruet sammen og let at komme ind i, mens en tynd Yoga har touchskærm og dele, der sidder tættere. Derfor starter vi med at finde din præcise model.",
      "De fejl, folk oftest kommer med, er en knust skærm, et slidt batteri, taster, der er holdt op med at virke, og en computer, der er blevet varm og larmende.",
    ],
    findModel:
      "Vend computeren om. På mærkaten i bunden står modelnavnet (fx ThinkPad T14 Gen 2) og en typebetegnelse på fire tegn, fx 20W0, 21HD eller 82RK.",
    series: [
      {
        slug: "lenovo-thinkpad",
        name: "Lenovo ThinkPad",
        summary: "T-, X-, L-, E- og P-serien til arbejde",
        about: [
          `ThinkPad er Lenovos arbejdsserie og omfatter T-, X-, L-, E- og P-modellerne samt X1 Carbon. ${business}`,
          "På de fleste ThinkPads er batteriet indbygget og sidder under bunddækslet. Tastaturet kan på mange modeller skiftes som en separat del, mens det på andre sidder i overdelen. Den røde TrackPoint og knapperne over pegefeltet følger med tastaturet.",
          "X1 Carbon og de tyndeste X-modeller har loddet RAM, så her er det SSD'en, der kan opgraderes.",
        ],
      },
      {
        slug: "lenovo-ideapad",
        name: "Lenovo IdeaPad",
        summary: "IdeaPad 1, 3, 5 og Slim til hjemmet og studiet",
        about: [
          "IdeaPad er Lenovos serie til hjemmet og studiet: IdeaPad 1, 3 og 5, IdeaPad Slim og IdeaPad Flex.",
          "På IdeaPad sidder tastaturet typisk fast i overdelen, så et tastaturskift betyder som regel, at hele overdelen skiftes. Batteriet er indbygget og sidder under bunddækslet.",
          "Hængslerne er fastgjort i plastbeslag i låget og bunden. Begynder låget at knage eller stå skævt, er det billigst at få det ordnet, før beslaget flækker kabinettet.",
        ],
      },
      {
        slug: "lenovo-yoga",
        name: "Lenovo Yoga",
        summary: "Yoga og Yoga Slim med touchskærm",
        about: [
          "Yoga er Lenovos tynde serie, hvor mange modeller har touchskærm og et låg, der kan vendes helt om.",
          "Touchskærmen er en samlet enhed af glas og panel, og mange Yoga-modeller har OLED-skærm. Det gør skærmen dyrere end på en almindelig bærbar, og vi skal kende den præcise model for at finde den rigtige.",
          "RAM er loddet fast på de fleste Yoga-modeller. SSD'en kan normalt skiftes.",
        ],
      },
      {
        slug: "lenovo-legion",
        name: "Lenovo Legion",
        summary: "Legion og LOQ til spil",
        about: [
          "Legion og LOQ er Lenovos computere til spil, med kraftigt grafikkort og to blæsere.",
          "En gamingbærbar trækker meget luft igennem sig og samler støv hurtigere end en almindelig computer. Bliver den varm, larmer den eller taber billeder i spil, er en rens med ny kølepasta ofte det, der skal til.",
          "Enkelte Legion-modeller køler med flydende metal i stedet for almindelig kølepasta. Det tager vi højde for, når vi åbner den. Både SSD og RAM kan normalt opgraderes.",
        ],
      },
      {
        slug: "lenovo-thinkbook",
        name: "Lenovo ThinkBook",
        summary: "ThinkBook 13, 14, 15 og 16",
        about: [
          "ThinkBook ligger mellem IdeaPad og ThinkPad og bruges meget i mindre virksomheder og på studiet.",
          "Bunddækslet kan skrues af, og batteri og SSD kan skiftes. Mange ThinkBooks har én loddet RAM-blok og én ledig plads, så RAM ofte kan udvides.",
        ],
      },
    ],
  },
  {
    slug: "hp",
    name: "HP",
    label: "HP",
    sortOrder: 21,
    noun: "HP-bærbar",
    intro: [
      "HP laver alt fra Pavilion og HP 15 til hjemmet over EliteBook og ProBook til arbejde, de tynde Envy og Spectre og Omen og Victus til spil. Reservedelene er forskellige fra serie til serie, og ofte også fra årgang til årgang.",
      "Vi reparerer bærbare fra HP: skærm, tastatur, batteri, ladestik, hængsler og køling. Printere reparerer vi ikke.",
    ],
    findModel:
      "Vend computeren om. I bunden står et produktnummer, fx 15-fd0034no eller 6F6Z1EA. På nyere modeller er det præget i kabinettet med meget lille skrift.",
    series: [
      {
        slug: "hp-pavilion",
        name: "HP Pavilion",
        summary: "Pavilion, HP 14, HP 15 og HP 17",
        about: [
          "Pavilion og de enkle HP 14-, 15- og 17-modeller er HP's computere til hjemmet og studiet.",
          "Hængslerne er fastgjort i plast, og et hængsel, der går trægt, kan trække beslaget ud af låget eller bunden. Knager låget, eller åbner kabinettet sig ved hængslet, så få det set efter, før skærmen tager skade.",
          "Tastaturet sidder fast i overdelen på de fleste Pavilion-modeller. SSD og RAM kan normalt opgraderes.",
        ],
      },
      {
        slug: "hp-elitebook",
        name: "HP EliteBook",
        summary: "EliteBook 800- og 1000-serien",
        about: [
          `EliteBook er HP's arbejdsserie, fx EliteBook 840 og 850. ${business}`,
          "Mange EliteBooks sælges brugt efter nogle år i en virksomhed. Med nyt batteri og en større SSD har de typisk flere gode år i sig.",
          "De tyndeste modeller, fx EliteBook 1040 og Dragonfly, har loddet RAM.",
        ],
      },
      {
        slug: "hp-probook",
        name: "HP ProBook",
        summary: "ProBook 400- og 600-serien",
        about: [
          `ProBook er HP's billigere arbejdsserie, fx ProBook 440 og 450. ${business}`,
          "Tastaturet sidder på de fleste ProBooks i overdelen, mens batteri, SSD og RAM er lette at komme til.",
        ],
      },
      {
        slug: "hp-envy",
        name: "HP Envy",
        summary: "Envy, Envy x360 og Spectre",
        about: [
          "Envy og Spectre er HP's tynde computere i metal. x360-modellerne har touchskærm og et låg, der kan vendes helt om.",
          "Touchskærmen er en samlet enhed af glas og panel, og mange Spectre-modeller har OLED-skærm. Vi skal kende den præcise model for at finde den rigtige skærm.",
          "RAM er loddet fast på mange Envy- og Spectre-modeller. SSD'en kan normalt skiftes.",
        ],
      },
      {
        slug: "hp-omen",
        name: "HP Omen",
        summary: "Omen og Victus til spil",
        about: [
          "Omen og Victus er HP's computere til spil.",
          "En gamingbærbar samler støv hurtigere end en almindelig computer. Bliver den varm, larmer den eller skruer ned for farten, er en rens med ny kølepasta ofte det, der skal til.",
          "Hængslerne på Victus er fastgjort i plast. Står låget skævt, eller vipper det, så få det ordnet, før kabinettet revner. Både SSD og RAM kan normalt opgraderes.",
        ],
      },
    ],
  },
  {
    slug: "dell",
    name: "Dell",
    label: "Dell",
    sortOrder: 22,
    noun: "Dell-bærbar",
    intro: [
      "Dell sælger Latitude og Vostro til arbejde, Inspiron til hjemmet, XPS som den tynde topmodel og Alienware og Dell G til spil. Dell har de seneste år omdøbt serierne til Dell, Dell Pro og Dell Pro Max, men delene bestilles stadig ud fra computerens servicekode.",
      "Vi reparerer bærbare fra Dell: skærm, tastatur, batteri, ladestik, hængsler og køling.",
    ],
    findModel:
      "Vend computeren om. Dell kalder koden Service Tag: syv tegn med tal og bogstaver, fx 5XK2P73. Med den kan vi slå computerens præcise dele op.",
    series: [
      {
        slug: "dell-latitude",
        name: "Dell Latitude",
        summary: "Latitude 3000-, 5000- og 7000-serien",
        about: [
          `Latitude er Dells arbejdsserie. ${business}`,
          "Mange Latitudes sælges brugt efter nogle år i en virksomhed. Med nyt batteri og en større SSD har de typisk flere gode år i sig.",
          "De tyndeste modeller i 7000- og 9000-serien har loddet RAM.",
        ],
      },
      {
        slug: "dell-inspiron",
        name: "Dell Inspiron",
        summary: "Inspiron 14, 15 og 16",
        about: [
          "Inspiron er Dells serie til hjemmet og studiet.",
          "På flere Inspiron-modeller løfter låget computeren op bagtil, når den åbnes, så hængslerne bærer mere vægt end normalt. Knager låget, eller står det skævt, så få det set efter, før kabinettet tager skade.",
          "Tastaturet sidder fast i overdelen på de fleste Inspiron-modeller. SSD og RAM kan normalt opgraderes.",
        ],
      },
      {
        slug: "dell-xps",
        name: "Dell XPS",
        summary: "XPS 13, 14, 15 og 16",
        about: [
          "XPS er Dells tynde topmodel i aluminium med skærm helt ud til kanten.",
          "Skærmen skiftes som en samlet enhed med låget, og mange XPS-modeller har touch eller OLED. Det gør skærmen dyrere end på en almindelig bærbar.",
          "Et opsvulmet batteri viser sig ofte ved, at pegefeltet løfter sig eller bliver svært at klikke på. Hold op med at bruge computeren, og kom forbi med den. XPS 13 og de nyeste XPS 14 og 16 har loddet RAM, mens XPS 15 og 17 kan opgraderes.",
        ],
      },
      {
        slug: "dell-vostro",
        name: "Dell Vostro",
        summary: "Vostro 3000- og 5000-serien",
        about: [
          "Vostro er Dells serie til mindre virksomheder og ligner Inspiron i opbygningen.",
          "Bunddækslet kan skrues af, og batteri, SSD og RAM er lette at komme til. Tastaturet sidder som regel i overdelen.",
        ],
      },
      {
        slug: "dell-alienware",
        name: "Dell Alienware",
        summary: "Alienware og Dell G til spil",
        about: [
          "Alienware og Dell G-serien er Dells computere til spil.",
          "De har kraftig køling med flere blæsere og samler støv hurtigere end en almindelig computer. Bliver den varm eller larmende, er en rens med ny kølepasta ofte det, der skal til.",
          "Enkelte Alienware-modeller køler med et særligt kølemateriale i stedet for almindelig kølepasta. Det tager vi højde for, når vi åbner den.",
        ],
      },
    ],
  },
  {
    slug: "asus",
    name: "Asus",
    label: "Asus",
    sortOrder: 23,
    noun: "Asus-bærbar",
    intro: [
      "Asus laver VivoBook til hjemmet og studiet, den tynde ZenBook, ExpertBook til arbejde og ROG og TUF Gaming til spil. Asus bruger mange forskellige modelnumre til computere, der ser ens ud, så vi finder altid det præcise nummer, før vi bestiller dele.",
      "Vi reparerer bærbare fra Asus: skærm, tastatur, batteri, ladestik, hængsler og køling.",
    ],
    findModel:
      "Vend computeren om. På mærkaten i bunden står modelnummeret, fx X1504VA, UX3405MA eller FX507ZC.",
    series: [
      {
        slug: "asus-vivobook",
        name: "Asus VivoBook",
        summary: "VivoBook 14, 15, 16 og VivoBook Go",
        about: [
          "VivoBook er Asus' serie til hjemmet og studiet.",
          "Tastaturet sidder fast i overdelen, så et tastaturskift betyder som regel, at hele overdelen skiftes. Batteriet er indbygget og sidder under bunddækslet.",
          "Mange VivoBooks har én loddet RAM-blok og én ledig plads, så RAM ofte kan udvides. SSD'en kan normalt skiftes.",
        ],
      },
      {
        slug: "asus-zenbook",
        name: "Asus ZenBook",
        summary: "ZenBook 13, 14, S og Duo",
        about: [
          "ZenBook er Asus' tynde serie i metal, og de fleste nyere modeller har OLED-skærm.",
          "En OLED-skærm koster mere end en almindelig skærm og skiftes ofte som en samlet enhed med låget. Vi skal kende den præcise model for at finde den rigtige.",
          "RAM er loddet fast på ZenBook. SSD'en kan normalt skiftes.",
        ],
      },
      {
        slug: "asus-rog",
        name: "Asus ROG",
        summary: "ROG Strix, Zephyrus og Flow",
        about: [
          "ROG er Asus' topserie til spil: Strix, Zephyrus og Flow.",
          "Mange ROG-modeller køler processoren med flydende metal i stedet for almindelig kølepasta. Det kræver en anden fremgangsmåde, når computeren renses, og det tager vi højde for.",
          "En gamingbærbar samler støv hurtigere end en almindelig computer. Bliver den varm, larmer den eller taber billeder i spil, så start med en rens.",
        ],
      },
      {
        slug: "asus-tuf-gaming",
        name: "Asus TUF Gaming",
        summary: "TUF Gaming A15, F15, A16 og F17",
        about: [
          "TUF Gaming er Asus' billigere serie til spil.",
          "Bunddækslet kan skrues af, og både SSD og RAM kan normalt opgraderes. Mange TUF-modeller har plads til en ekstra SSD.",
          "Bliver computeren varm eller larmende, er en rens med ny kølepasta ofte det, der skal til.",
        ],
      },
    ],
  },
  {
    slug: "acer",
    name: "Acer",
    label: "Acer",
    sortOrder: 24,
    noun: "Acer-bærbar",
    intro: [
      "Acer laver Aspire til hjemmet og studiet, den tynde Swift, TravelMate til arbejde og Nitro og Predator til spil.",
      "Vi reparerer bærbare fra Acer: skærm, tastatur, batteri, ladestik, hængsler og køling.",
    ],
    findModel:
      "Vend computeren om. På mærkaten i bunden står modelnummeret, fx A515-58M, SF314-512 eller AN515-58.",
    series: [
      {
        slug: "acer-aspire",
        name: "Acer Aspire",
        summary: "Aspire 3, 5, 7 og Aspire Go",
        about: [
          "Aspire er Acers serie til hjemmet og studiet.",
          "Hængslerne er fastgjort i plast i låget og bunden. Begynder låget at knage, eller åbner kabinettet sig ved hængslet, er det billigst at få det ordnet, før skærmen tager skade.",
          "Tastaturet sidder fast i overdelen på de fleste Aspire-modeller. SSD og RAM kan normalt opgraderes.",
        ],
      },
      {
        slug: "acer-swift",
        name: "Acer Swift",
        summary: "Swift 1, 3, Go og Swift X",
        about: [
          "Swift er Acers tynde og lette serie.",
          "RAM er loddet fast på de fleste Swift-modeller, så her er det SSD'en, der kan opgraderes. Batteriet er indbygget og sidder under bunddækslet.",
        ],
      },
      {
        slug: "acer-nitro",
        name: "Acer Nitro",
        summary: "Nitro 5, Nitro V og Predator til spil",
        about: [
          "Nitro og Predator er Acers computere til spil.",
          "En gamingbærbar samler støv hurtigere end en almindelig computer. Bliver den varm, larmer den eller skruer ned for farten, er en rens med ny kølepasta ofte det, der skal til.",
          "Bunddækslet kan skrues af, og både SSD og RAM kan normalt opgraderes. Enkelte Predator-modeller køler med flydende metal, og det tager vi højde for.",
        ],
      },
    ],
  },
  {
    slug: "msi",
    name: "MSI",
    label: "MSI",
    sortOrder: 25,
    noun: "MSI-bærbar",
    intro: [
      "MSI er mest kendt for computere til spil: Katana, Cyborg, Thin, Stealth og Raider, og derudover Modern og Prestige til arbejde og studie.",
      "Vi reparerer bærbare fra MSI: skærm, tastatur, batteri, ladestik, hængsler og køling.",
    ],
    findModel:
      "Vend computeren om. På mærkaten i bunden står modelnavnet og et nummer, der begynder med MS-, fx MS-1585.",
    series: [
      {
        slug: "msi-gaming",
        name: "MSI gaming-bærbar",
        summary: "Katana, Cyborg, Thin, Stealth og Raider",
        about: [
          "MSI's gamingbærbare har kraftigt grafikkort og to blæsere, og de trækker meget luft igennem sig.",
          "Bliver computeren varm, larmer den eller taber billeder i spil, er en rens med ny kølepasta ofte det, der skal til. Hængslerne på de billigere modeller er fastgjort i plast, så få et skævt låg ordnet i tide.",
          "Bunddækslet kan skrues af, og både SSD og RAM kan normalt opgraderes.",
        ],
      },
      {
        slug: "msi-modern",
        name: "MSI Modern",
        summary: "Modern, Prestige og Summit",
        about: [
          "Modern, Prestige og Summit er MSI's tynde computere til arbejde og studie.",
          "Batteriet er indbygget og sidder under bunddækslet, og SSD'en kan normalt skiftes. Om RAM kan udvides, afhænger af modellen.",
        ],
      },
    ],
  },
  {
    slug: "microsoft-surface",
    name: "Microsoft Surface",
    label: "Surface",
    sortOrder: 26,
    noun: "Surface",
    intro: [
      "Surface er bygget anderledes end de fleste andre computere. Surface Pro er en tablet, hvor skærmen er limet på, og alt indmaden sidder bag den. Surface Laptop er nemmere at komme ind i på de nyere modeller end på de første.",
      "Derfor ser vi altid på din Surface, før vi lover noget. Kan en reparation ikke betale sig, eller er risikoen for stor, siger vi det, før vi går i gang.",
    ],
    findModel:
      "På Surface Pro står modelnummeret under støttebenet på bagsiden. På Surface Laptop står det på undersiden ved hængslet. Det er fire cifre, fx 1960 eller 1950.",
    series: [
      {
        slug: "surface-pro",
        name: "Surface Pro",
        summary: "Surface Pro 4 til 11 og Surface Go",
        about: [
          "Surface Pro og Surface Go er tablets med aftageligt tastatur. Skærmen er limet på, og batteri og bundkort sidder bag den.",
          "Det betyder, at skærmen skal af ved næsten alle reparationer. Glasset er tyndt, og en skærm, der allerede er revnet, går ofte helt i stykker, når den tages af. Derfor regner vi skærmen med, når vi giver en pris på fx et batteriskift.",
          "På Surface Pro 7+ og nyere sidder SSD'en bag en lille lem og kan skiftes uden at åbne tabletten.",
        ],
      },
      {
        slug: "surface-laptop",
        name: "Surface Laptop",
        summary: "Surface Laptop 1 til 7, Laptop Go og Laptop Studio",
        about: [
          "Surface Laptop findes i flere generationer, og de er meget forskellige at reparere.",
          "De to første generationer er limet sammen under stofbeklædningen og kan ikke åbnes uden at beskadige overdelen. Fra Surface Laptop 3 kan overdelen løftes af, så batteri og SSD kan skiftes.",
          "Tag computeren med, så siger vi, hvad der kan lade sig gøre på netop din model.",
        ],
      },
    ],
  },
  {
    slug: "baerbar",
    name: "Bærbar pc",
    label: "Bærbar",
    sortOrder: 27,
    noun: "bærbar",
    intro: [
      "Står dit mærke ikke på listen? Vi reparerer også bærbare fra Huawei, Samsung, Razer, Medion, Fujitsu, Toshiba og andre mærker. De fleste bærbare er bygget efter de samme principper, og delene kan bestilles ud fra modelnummeret.",
      "De fejl, folk oftest kommer med, er en knust skærm, et slidt batteri, taster, der er holdt op med at virke, et løst ladestik og en computer, der er blevet varm og larmende.",
    ],
    findModel:
      "Vend computeren om. På mærkaten i bunden står modelnavn og modelnummer. Er mærkaten slidt af, finder vi nummeret, når du afleverer computeren.",
    series: [
      {
        slug: "huawei-matebook",
        name: "Huawei MateBook",
        summary: "MateBook D, 14, X og X Pro",
        about: [
          "MateBook er Huaweis tynde bærbare i metal.",
          "RAM er loddet fast, og på flere ældre MateBook-modeller sidder kameraet under en tast i tastaturet, så det følger med, når tastaturet skiftes. Batteriet er indbygget og sidder under bunddækslet, og SSD'en kan normalt skiftes.",
        ],
      },
      {
        slug: "samsung-galaxy-book",
        name: "Samsung Galaxy Book",
        summary: "Galaxy Book 2, 3, 4 og 5",
        about: [
          "Galaxy Book er Samsungs tynde bærbare, og mange modeller har AMOLED-skærm. 360-modellerne har touchskærm og et låg, der kan vendes helt om.",
          "AMOLED-skærmen skiftes som en samlet enhed og koster mere end en almindelig skærm. RAM er loddet fast, mens SSD'en kan skiftes på de fleste modeller.",
        ],
      },
    ],
  },
  {
    slug: "stationaer-pc",
    name: "Stationær pc",
    label: "Stationær pc",
    sortOrder: 28,
    noun: "stationær pc",
    intro: [
      "En stationær pc er den computer, der er lettest at reparere og opgradere, fordi delene er standard og sidder hver for sig. En død strømforsyning, en blæser, der larmer, eller en harddisk, der er blevet langsom, kan skiftes uden at røre resten.",
      "Vi reparerer både almindelige stationære og gaming-pc'er, uanset om den er købt færdig eller bygget selv.",
    ],
    findModel:
      "Er pc'en købt færdig, står modelnavnet på en mærkat på siden eller bagsiden. Er den bygget selv, så tag den med, så ser vi, hvilke dele der sidder i den.",
    series: [
      {
        slug: "stationaer-computer",
        name: "Stationær computer",
        summary: "Almindelig stationær pc til hjem og kontor",
        about: [
          "En stationær, der ikke vil starte, har som regel en fejl i strømforsyningen, bundkortet eller RAM. Vi tester delene en for en og skifter kun den, der er defekt.",
          "Er pc'en bare blevet langsom, er en SSD i stedet for den gamle harddisk den opgradering, der kan mærkes mest.",
        ],
      },
      {
        slug: "gaming-pc",
        name: "Gaming-pc",
        summary: "Gaming-pc med grafikkort",
        about: [
          "En gaming-pc trækker meget luft igennem sig og samler støv i blæsere, køleprofiler og grafikkort. Bliver den varm, larmer den eller går ned i spil, så start med en rens og ny kølepasta.",
          "Vi skifter også strømforsyning, blæsere, køler og grafikkort og monterer de dele, du selv har købt.",
        ],
      },
    ],
  },
];

/** Reparationerne på en stationær pc. */
export const PC_DESKTOP_SERVICES: PcService[] = [
  ...DESKTOP_ONLY,
  ...PC_SERVICES.filter((service) => DESKTOP_SHARED.has(service.slug)),
];

/** Reparationerne, der kan bookes på et mærke. */
export function pcServicesFor(brandSlug: string): PcService[] {
  return brandSlug === "stationaer-pc" ? PC_DESKTOP_SERVICES : PC_SERVICES;
}

export const PC_BRAND_SLUGS = new Set(PC_BRANDS.map((b) => b.slug));

export function getPcBrand(slug: string): PcBrand | null {
  return PC_BRANDS.find((b) => b.slug === slug) ?? null;
}

export function getPcSeries(brandSlug: string, seriesSlug: string): PcSeries | null {
  return getPcBrand(brandSlug)?.series.find((s) => s.slug === seriesSlug) ?? null;
}

/** Navnet på opsamlingsmodellen, fx "Anden Lenovo-model". */
export function otherModelName(brand: PcBrand): string {
  if (brand.slug === "baerbar") return "Anden bærbar";
  if (brand.slug === "stationaer-pc") return "Anden stationær pc";
  return `Anden ${brand.label}-model`;
}

/** Alle modeller under et mærke, inkl. opsamlingsmodellen til sidst. */
export function pcModelsFor(brand: PcBrand): { slug: string; name: string; series: string | null }[] {
  return [
    ...brand.series.map((s) => ({ slug: s.slug, name: s.name, series: null })),
    { slug: PC_OTHER_MODEL_SLUG, name: otherModelName(brand), series: null },
  ];
}
