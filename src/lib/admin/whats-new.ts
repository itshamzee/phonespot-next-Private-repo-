/** Poster til "Nyt i admin"-dialogen. Nyeste først. Nyt id = vises igen for alle. */
export interface WhatsNewEntry {
  id: string;
  /** ISO-dato (ÅÅÅÅ-MM-DD). */
  date: string;
  title: string;
  items: { text: string; href?: string }[];
  ownerOnly?: boolean;
  /** Primært link i dialogen; uden den vises kun "Forstået". */
  cta?: { label: string; href: string };
}

export const WHATS_NEW: WhatsNewEntry[] = [
  {
    id: "2026-12-07-erhverv-dokumenter",
    date: "2026-12-07",
    title: "Erhvervskunder står på kvitteringen",
    items: [
      { text: "Når kunden på salget er en erhvervskunde, står firmanavn og CVR-nummer nu på kvitteringen og kreditnotaen, også når den sendes på mail eller sms." },
      { text: "Det samme gælder faktura, pakkeliste, garantibevis og indleveringsbevis. EAN-nummer, kontaktperson og firmaets adresse kommer med, når de er udfyldt på kunden." },
      { text: "I kassen kan du søge kunden frem på firmanavn eller CVR-nummer under Tilføj kunde. Vælg kunden, før du tager betaling, så kommer oplysningerne med." },
      { text: "Gamle kvitteringer får også firmaoplysningerne, når de udskrives igen." },
    ],
  },
  {
    id: "2026-12-03-nat",
    date: "2026-12-03",
    ownerOnly: true,
    title: "Nattens arbejde: SEO, blog, lager og kunder",
    cta: { label: "Se bloggen", href: "/blog" },
    items: [
      { text: "Google: 2.737 klik de seneste 28 dage mod 1.437 de 28 dage før. Sælg-siderne og bloggen trækker mest." },
      { text: "10 nye guides er live med priser fra prislisten: skærmskift på iPhone, Samsung og iPad, bagglas, ladestik, stick drift, Hurtig start, nulstil før salg, iPhone 17 vs 16 og brugt iPhone i julegave." },
      { text: "Telerepair har ingen sider for Vejle, Slagelse eller Esbjerg. De udgiver et blogindlæg hver anden dag, men uden priser. Vores nye guides har pristabeller." },
      { text: "Vejle: \"iphone reparation vejle\" og \"mobil reparation vejle\" er faldet fra plads 1-2 til 4-5 de seneste 14 dage, og reparationssagerne faldt fra 21 til 8 om ugen, da Black November sluttede." },
      { text: "Lager: 318 enheder uden IMEI under Online er taget af siden. Nu vises kun de 6 i Vejle og 4 i Slagelse. Modelsiderne findes stadig og viser udsolgt. Backup ligger i docs/marketing-2026-12." },
      { text: "Tre kundesager fra i går er afsluttet: slutseddel og kvittering på opkøbet, ordre- og refusionsbekræftelse, og en reparationskvittering med garantibevis. Detaljerne står i chatten." },
      { text: "Garantibevis står nu på alle reparationskvitteringer." },
      { text: "SMS virker stadig ikke. Nøglen hos GatewayAPI har IP-begrænsning: tøm feltet med tilladte IP-adresser, og skriv til Claude." },
    ],
  },
  {
    id: "2026-11-19-mapper-fiks",
    date: "2026-11-19",
    title: "Mapper, flueben og Fiks på hjemmesiden",
    cta: { label: "Åbn kundecenter", href: "/admin/kundecenter" },
    items: [
      { text: "Kundecenter har fået mapper: Opkøb, info@, slagelse@ og ha@. De viser alt, der ikke er færdigt, med det der skal besvares øverst." },
      { text: "Fluebenet på hver række lukker sagen med ét klik, uden at du åbner den. Du kan fortryde i 10 sekunder." },
      { text: "Mærket \"Kunden skrev sidst\" viser besvarede sager, hvor kunden har skrevet igen." },
      {
        text: "Messenger-knappen på hjemmesiden er erstattet af Fiks, en chatassistent der svarer på priser, opkøb, åbningstider og garanti. Samtalerne ligger under Chat på sitet.",
      },
      { text: "Beder en kunde om at blive kontaktet, lander chatten i Ikke tildelt med navn og mail eller telefon. Svar som på enhver anden sag." },
    ],
  },
  {
    id: "2026-11-19-kundecenter",
    date: "2026-11-19",
    title: "Nyt kundecenter og en klogere assistent",
    cta: { label: "Åbn kundecenter", href: "/admin/kundecenter" },
    items: [
      {
        text: "Kundecenter: alle henvendelser samlet som en indbakke med visninger, tråd og kundekort. Den gamle side Henvendelser findes stadig.",
      },
      { text: "Tag en sag, udsæt den, eller skriv en intern note til en kollega. Kunden ser ikke noterne." },
      {
        text: "Assistenten slår nu reparationspriser og vejledende opkøbspriser op og kobler en beskrevet fejl til den rigtige reparation. Du godkender stadig hvert svar.",
      },
      { text: "Et udkast med et beløb, der ikke kommer fra et opslag, bliver altid sendt til en medarbejder." },
      { text: "SMS-svar: et svar gemmes først, når sms'en er sendt, og fejl vises tydeligt." },
      {
        text: "Når en kunde svarer på en besvaret sag, dukker den nu op igen. Før blev den stående som Besvaret.",
      },
    ],
  },
  {
    id: "2026-11-19-ejer",
    date: "2026-11-19",
    ownerOnly: true,
    title: "Til dig som ejer",
    items: [
      { text: "Automatisk afsendelse er ikke tændt. Alle svar til kunder kræver stadig et ja." },
      { text: "Næste skridt står i docs/MORGENSTATUS-2026-11-19.md." },
    ],
  },
];

/** Poster, medarbejderen ikke har set, og må se. Rækkefølgen bevares. */
export function unseenEntries(entries: WhatsNewEntry[], seenIds: string[], isOwner: boolean): WhatsNewEntry[] {
  const seen = new Set(seenIds);
  return entries.filter((x) => !seen.has(x.id) && (isOwner || !x.ownerOnly));
}
