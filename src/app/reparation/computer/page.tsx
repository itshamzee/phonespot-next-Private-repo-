import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/seo/json-ld";
import {
  Breadcrumb,
  CityLinks,
  FaqSection,
  SITE,
  breadcrumbJsonLd,
  faqJsonLd,
  serviceJsonLd,
} from "@/components/repair/brand-hub";
import styles from "@/components/repair/repair.module.css";
import pc from "@/components/repair/pc.module.css";
import {
  DESKTOP_ICON,
  LAPTOP_ICON,
  PC_PHOTOS,
  PcFacts,
  PcHero,
  PcJump,
  PcPart,
  PcPhotos,
  PcRepairs,
  PcSplit,
  PcSteps,
  PcTiles,
} from "@/components/repair/pc-sections";
import { pcBookingHref } from "@/components/repair/pc-series-list";
import { PARENT_BRAND_META } from "@/lib/repairs/parent-brands";
import { fitTitle } from "@/lib/repairs/hub-meta";
import { PC_BRANDS, PC_SERVICES } from "@/lib/repairs/pc-catalog";
import { PC_QUOTE_LINE, PC_WARRANTY_LINE } from "@/lib/repairs/pc-hub-content";
import { QUOTE_ONLY_LABEL } from "@/lib/repairs/quote-only";
import { storeTowns } from "@/lib/store-config";

export const revalidate = 3600;

const URL = `${SITE}/reparation/computer`;

const description = () =>
  `Computerreparation i ${storeTowns()}: bærbar og stationær pc fra Lenovo, HP, Dell, Asus, Acer og MacBook. Skærm, tastatur, batteri og rens. Fast pris, før vi går i gang.`;

export function generateMetadata(): Metadata {
  const title = fitTitle([
    `Computer reparation i ${storeTowns()} | PhoneSpot`,
    "Computer reparation: bærbar og stationær pc | PhoneSpot",
  ]);
  return {
    title,
    description: description(),
    alternates: { canonical: URL },
    openGraph: { title, description: description(), url: URL, type: "website" },
  };
}

const FAQS = [
  {
    question: "Hvad koster en computerreparation?",
    answer:
      "Det afhænger af computeren og af, hvilken del der skal skiftes. På MacBook har vi faste priser, som står på siden for din model. På andre bærbare og stationære findes der så mange modeller, at vi ser på computeren ved disken og giver dig en fast pris, før vi går i gang.",
  },
  {
    question: "Hvilke mærker reparerer I?",
    answer:
      "Vi reparerer bærbare fra Lenovo, HP, Dell, Asus, Acer, MSI, Microsoft Surface, Huawei og Samsung, MacBook Air og MacBook Pro fra Apple og stationære pc'er og gaming-pc'er. Står dit mærke ikke på listen, så tag computeren med alligevel.",
  },
  {
    question: "Kan I skifte tastaturet på en bærbar?",
    answer:
      "Ja. På nogle bærbare kan tastaturet skiftes alene, på andre sidder det fast i overdelen, så hele overdelen skiftes. Det afgør prisen, og du får den at vide, før vi bestiller delen.",
  },
  {
    question: "Min computer er blevet langsom og varm. Kan det repareres?",
    answer:
      "Ofte ja. Støv i blæseren og udtørret kølepasta får computeren til at blive varm og skrue ned for farten. Vi renser kølingen og lægger ny kølepasta. Er computeren langsom, fordi den har en gammel harddisk, kan en SSD gøre en stor forskel.",
  },
  {
    question: "Min computer tænder ikke. Hvad gør jeg?",
    answer:
      "Tag computeren og opladeren med. Vi finder ud af, om fejlen sidder i opladeren, batteriet, ladestikket eller bundkortet, og giver dig en fast pris på reparationen. Du betaler ikke for en reparation, du ikke har sagt ja til.",
  },
  {
    question: "Hvad sker der med mine filer?",
    answer:
      "Vi rører ikke dine filer ved skift af skærm, tastatur, batteri, ladestik eller blæser. Tag alligevel en sikkerhedskopi, før du afleverer computeren, hvis du kan.",
  },
  {
    question: "Hvor lang tid tager det?",
    answer:
      "Det afhænger af, om delen er på lager. Skal den bestilles hjem, går der typisk nogle hverdage, og du får en tidsramme sammen med prisen.",
  },
  {
    question: "Hvilken garanti får jeg på en computerreparation?",
    answer: `${PC_WARRANTY_LINE} Behandling af væskeskade har 3 måneders garanti.`,
  },
  {
    question: "Skal jeg bestille tid?",
    answer:
      "Nej, du kan komme forbi uden tid i åbningstiden. Du kan også booke online og vælge butik og dag, så ved vi, at du kommer.",
  },
  {
    question: "Kan jeg sende computeren ind?",
    answer:
      "Ja. Bor du langt fra vores butikker, kan du sende computeren ind. Tag en sikkerhedskopi først, og læg opladeren med i pakken.",
  },
];

const STEPS = [
  {
    title: "Book en tid, eller kom forbi",
    text: "Vælg mærke og serie, og fortæl, hvad der er galt. Tag computer og oplader med.",
  },
  {
    title: "Du får en fast pris",
    text: "Vi ser på computeren ved disken og finder den rigtige del ud fra modelnummeret. Du får pris og tidsramme og siger selv ja eller nej.",
  },
  {
    title: "Vi reparerer",
    text: "Reparationen laves på vores eget værksted. Skal delen bestilles hjem, får du besked, når den er kommet.",
  },
  {
    title: "Vi tester, og du henter",
    text: "Vi tester skærm, tastatur, opladning og køling, før du får computeren igen. Du betaler ved afhentning.",
  },
];

export default function ComputerRepairPage() {
  const towns = storeTowns();
  const answer = `Vi reparerer bærbare og stationære computere i ${towns}: skærm, tastatur, batteri, ladestik, hængsler, blæser og rens med ny kølepasta. Det gælder Lenovo, HP, Dell, Asus, Acer, MSI, Surface og MacBook. ${PC_QUOTE_LINE}`;
  const trail = [
    { name: "Reparation", href: "/reparation" },
    { name: "Computer", href: "/reparation/computer" },
  ];

  return (
    <div className={styles.shell}>
      <JsonLd data={breadcrumbJsonLd(trail)} />
      <JsonLd
        data={serviceJsonLd({
          name: "Computerreparation",
          url: URL,
          description: answer,
          categories: [],
        })}
      />
      <JsonLd data={faqJsonLd(FAQS)} />
      <div className={styles.container}>
        <Breadcrumb trail={[{ name: "Reparation", href: "/reparation" }, { name: "Computer" }]} />
        <PcHero
          title={`Computerreparation i ${towns}.`}
          lead={answer}
          photo={PC_PHOTOS.opened}
          primary={{ href: "/reparation/booking", label: "Book en tid" }}
          secondary={{ href: "#maerker", label: "Vælg dit mærke" }}
        />
        <PcFacts towns={towns} />
        <PcJump
          items={[
            { href: "#maerker", label: "Mærker" },
            { href: "#reparationer", label: "Det reparerer vi" },
            { href: "#forloeb", label: "Sådan foregår det" },
            { href: "#by", label: "Butikker" },
            { href: "#faq", label: "Spørgsmål" },
          ]}
        />

        <PcPart
          id="maerker"
          title="Vælg dit mærke"
          intro="Vælg mærket for at se serierne og booke en tid. Står dit mærke ikke her, så vælg Bærbar fra et andet mærke."
        >
          <PcTiles
            tiles={[
              ...PC_BRANDS.map((brand) => ({
                href: `/reparation/${brand.slug}`,
                name: brand.slug === "baerbar" ? "Bærbar fra et andet mærke" : brand.name,
                text: brand.series.map((s) => s.name.replace(`${brand.name} `, "")).join(", "),
                logo: PARENT_BRAND_META[brand.slug]?.logo,
                icon: brand.slug === "stationaer-pc" ? DESKTOP_ICON : LAPTOP_ICON,
              })),
              {
                href: "/reparation/macbook",
                name: "Apple MacBook",
                text: "MacBook Air og MacBook Pro. Faste priser pr. model.",
                icon: LAPTOP_ICON,
              },
            ]}
          />
        </PcPart>

        <PcPart
          id="reparationer"
          title="Det reparerer vi"
          intro={
            <>
              {QUOTE_ONLY_LABEL} på alle reparationer. Er du i tvivl om, hvad der er
              galt, så vælg Tænder ikke, når du booker, og beskriv fejlen.
            </>
          }
        >
          <PcPhotos
            photos={[
              { ...PC_PHOTOS.fan, title: "Rens og køling", text: "Støv i blæseren gør computeren varm og langsom." },
              { ...PC_PHOTOS.keyboard, title: "Tastatur", text: "Enkelte taster eller hele tastaturet." },
              { ...PC_PHOTOS.ram, title: "SSD og RAM", text: "Mere plads og fart i en ældre computer." },
            ]}
          />
          <PcRepairs repairs={PC_SERVICES} />
          <Link href="/reparation/booking" className={pc.bookButton}>
            Book en tid
          </Link>
        </PcPart>

        <PcPart id="forloeb" title="Sådan foregår det" intro="Du kender prisen, før vi går i gang.">
          <PcSteps steps={STEPS} />
        </PcPart>

        <PcSplit photo={PC_PHOTOS.store} title="Én del skiftet, og computeren kører videre.">
          <p>
            En bærbar, der er blevet langsom, har fået en knust skærm eller ikke
            længere holder strøm, kan næsten altid repareres. Ofte er det én del,
            der skal skiftes, og så kører computeren flere år endnu.
          </p>
          <p>
            Der findes tusindvis af pc-modeller, og delene er forskellige fra
            model til model. Derfor har vi faste priser på MacBook, mens du på
            andre computere får en fast pris, når vi har set den.
          </p>
          <p>
            <Link href="/reparation/booking">Book en tid med det samme</Link>
          </p>
        </PcSplit>

        <CityLinks
          label="Computer"
          note="Tag computeren og opladeren med, så ser vi på den ved disken og giver dig en fast pris."
          serviceKey="computer"
        />

        <section className={styles.section} aria-labelledby="guides">
          <h2 id="guides">Guides og relaterede sider</h2>
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            {[
              { href: "/blog/hvad-koster-macbook-reparation", label: "Hvad koster MacBook-reparation?" },
              { href: "/blog/macbook-batteriskift-guide", label: "Guide til batteriskift på MacBook" },
              { href: "/blog/macbook-overopheder", label: "Computeren bliver for varm" },
              { href: "/reparation/indsend", label: "Send din computer ind" },
              { href: "/saelg-din-enhed", label: "Sælg din brugte computer" },
              { href: pcBookingHref("baerbar"), label: "Book tid til en bærbar" },
            ].map((g) => (
              <li key={g.href}>
                <Link href={g.href} className={styles.textLink}>
                  {g.label}
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <FaqSection title="Spørgsmål om computerreparation" faqs={FAQS} />
      </div>
    </div>
  );
}
