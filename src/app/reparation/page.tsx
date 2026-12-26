import { BlackNovemberStrip } from "@/components/campaign/black-november";
import { isBlackNovember } from "@/lib/campaign/black-november";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { JsonLd } from "@/components/seo/json-ld";
import { STORE, STORES, notYetOpenStores, openedStoreIds, openingHoursJsonLd, repairPagePath, storeTowns } from "@/lib/store-config";
import { getActiveBrands, getAllModelsWithBrand, getRepairPriceSummaries } from "@/lib/supabase/repairs";
import { BrandPicker } from "./brand-picker";
import styles from "@/components/repair/repair.module.css";
import { RepairMethodVideo } from "@/components/repair/repair-method-video";
import { StorefrontIcon } from "@/components/ui/storefront-icon";
import landing from "@/components/repair/repair-landing.module.css";
import { REPAIR_WARRANTY_ANSWER } from "@/lib/repairs/warranty-copy";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: `Mobil- og telefonreparation i ${storeTowns()} | PhoneSpot`,
  description:
    `Reparation af iPhone, Samsung, iPad og MacBook i ${storeTowns()}. Find din model og se faste priser på skærm og batteri. Livstidsgaranti på arbejde og dele.`,
  keywords:
    "iphone reparation, ipad reparation, samsung reparation, skærmskift, batteriskift, reparation slagelse, macbook reparation, telefon reparation slagelse, reparation vestsjællandscentret, reparation vejle, telefon reparation vejle, macbook service, mac reparation, macbook batteriskift, macbook skærmskift",
  alternates: {
    canonical: "https://phonespot.dk/reparation",
  },
  openGraph: {
    title: `Mobil- og telefonreparation i ${storeTowns()} | PhoneSpot`,
    description:
      `Reparation af telefoner, tablets og bærbare i ${storeTowns()}. Find din model, se priser og book skærmskift, batteriskift eller anden reparation.`,
    url: "https://phonespot.dk/reparation",
    type: "website",
    images: [{ url: "https://phonespot.dk/images/repair/tekniker-reparerer.jpg", alt: "Reparation af en tablet ved arbejdsbordet" }],
  },
};

// ---------------------------------------------------------------------------
// FAQ data
// ---------------------------------------------------------------------------

// "Fra"-priserne i svaret hentes fra de mest solgte modeller, så hubben kan
// citeres med et konkret tal, der altid følger prislisten.
const HUB_PRICE_MODELS = [
  { brand: "iphone", model: "iphone-17" },
  { brand: "iphone", model: "iphone-16" },
  { brand: "iphone", model: "iphone-15" },
  { brand: "iphone", model: "iphone-14" },
  { brand: "iphone", model: "iphone-13" },
  { brand: "iphone", model: "iphone-12" },
  { brand: "iphone", model: "iphone-11" },
  { brand: "samsung", model: "galaxy-s24" },
  { brand: "samsung", model: "galaxy-s23" },
];

const kr = (n: number) => `${n.toLocaleString("da-DK")} kr.`;

function hubPrices(summaries: { screenFrom: number | null; battery: number | null }[]) {
  const min = (xs: (number | null)[]) => {
    const n = xs.filter((x): x is number => typeof x === "number" && x > 0);
    return n.length ? Math.min(...n) : null;
  };
  return { screen: min(summaries.map((s) => s.screenFrom)), battery: min(summaries.map((s) => s.battery)) };
}

function buildRepairFaq(prices: { screen: number | null; battery: number | null }) {
  const priceText = [
    prices.screen && `skærmskift fra ${kr(prices.screen)}`,
    prices.battery && `batteriskift fra ${kr(prices.battery)}`,
  ].filter(Boolean).join(" og ");
  return [
  {
    question: "Hvad koster en skærmudskiftning?",
    answer: priceText
      ? `På de mest solgte iPhone- og Samsung-modeller koster ${priceText} Prisen afhænger af modellen og den valgte skærmkvalitet (fx Budget, OEM eller Original), og den er fast og inklusive moms og reservedel. Se prisen for din model i modelvælgeren eller i den samlede prisliste på phonespot.dk/reparation/priser.`
      : "Prisen afhænger af din model og den valgte reservedel. Find din model ovenfor for at se priser på skærmskift, batteriskift og andre reparationer. Priserne er i danske kroner inklusive moms.",
  },
  {
    question: "Hvor lang tid tager en reparation?",
    answer:
      "90 % af skærm- og batteriskift er klar på 30 minutter, så du kan vente i butikken. Andre reparationer tager længere tid, og vi giver dig et tidspunkt, når vi har set enheden. Det forventede tidsforbrug står ved hver reparation på modelsiden.",
  },
  {
    question: "Hvilken garanti gælder for reparationen?",
    answer: `${REPAIR_WARRANTY_ANSWER} Se også vores reparationsbetingelser.`,
  },
  {
    question: "Kan jeg komme forbi uden tidsbestilling?",
    answer:
      `Ja. Du kan komme ind uden tidsbestilling i butikkerne i ${storeTowns()}. Du kan også booke online og vælge, hvilken butik du vil aflevere i, eller sende enheden ind med en gratis fragtlabel.`,
  },
  {
    question: "Skal jeg tage backup først?",
    answer:
      "Vi anbefaler, at du tager en backup af dine data, inden du afleverer din enhed til reparation.",
  },
  {
    question: "Reparerer I også iPad og MacBook?",
    answer:
      "Ja. Vælg Apple og derefter din enhedstype i modelvælgeren. Find din model for at se de tilgængelige reparationer, eller kontakt os for hjælp.",
  },
  {
    question: "Reparerer I PS5 og andre konsoller?",
    answer:
      "Ja. Larmer konsollen eller bliver den varm, renser vi den og fornyer kølingen for 899 kr. Det gælder PS5, PS5 Digital, PS5 Pro, PS4 og Xbox Series X og S. Sort skærm på PS5 skyldes oftest HDMI-porten, og port og rengøring koster 1.300 kr.",
  },
];
}

const repairServiceJsonLd = () => openedStoreIds().map((id) => STORES[id]).map((store) => ({
  "@context": "https://schema.org",
  "@type": "ElectronicsRepair",
  name: store.name,
  description: `Mobil-, tablet- og MacBook-reparation i ${store.city} med livstidsgaranti på arbejde og dele (6 måneder på batteriskift). Find din model for priser på skærmskift, batteriskift og andre reparationer.`,
  url: `https://phonespot.dk${repairPagePath(store)}`,
  image: "https://phonespot.dk/images/store/butik-indvendig.jpg",
  telephone: store.phone,
  email: store.email,
  address: {
    "@type": "PostalAddress",
    streetAddress: store.street,
    addressLocality: store.city,
    postalCode: store.zip,
    addressCountry: store.countryCode,
  },
  geo: {
    "@type": "GeoCoordinates",
    latitude: store.coordinates.lat,
    longitude: store.coordinates.lng,
  },
  openingHoursSpecification: openingHoursJsonLd(store.hours),
  priceRange: "$$",
  sameAs: [
    "https://dk.trustpilot.com/review/phonespot.dk",
    "https://www.facebook.com/phonespot.dk/",
  ],
  hasOfferCatalog: {
    "@type": "OfferCatalog",
    name: "Reparationer",
    itemListElement: [
      ["Skærmskift", "Professionel udskiftning af skærm på smartphones og tablets"],
      ["Batteriskift", "Udskiftning af batteri på telefoner og tablets"],
      ["Behandling af vandskader", "Rensning og behandling af vandskadede enheder"],
    ].map(([name, description]) => ({
      "@type": "Offer",
      itemOffered: { "@type": "Service", name, description },
    })),
  },
}));

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default async function ReparationPage() {
  const [brands, allModels, priceSummaries] = await Promise.all([
    getActiveBrands(),
    getAllModelsWithBrand(),
    getRepairPriceSummaries(HUB_PRICE_MODELS),
  ]);
  const prices = hubPrices(priceSummaries);
  const REPAIR_FAQ = buildRepairFaq(prices);

  return (
    <div className={`${styles.shell} ${landing.page}`}>
      {repairServiceJsonLd().map((data) => (
        <JsonLd key={data.name} data={data} />
      ))}
      <JsonLd data={{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "Forside", item: "https://phonespot.dk" },
        { "@type": "ListItem", position: 2, name: "Reparation", item: "https://phonespot.dk/reparation" },
      ] }} />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: REPAIR_FAQ.map((item) => ({
            "@type": "Question",
            name: item.question,
            acceptedAnswer: { "@type": "Answer", text: item.answer },
          })),
        }}
      />
      <div className={landing.wrap}>
        <BlackNovemberStrip kind="repair" serverActive={isBlackNovember()} />
        <nav aria-label="Brødkrumme" className={styles.breadcrumb}>
          <ol>
            <li>
              <Link href="/">Forside</Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page">Reparation</li>
          </ol>
        </nav>
        <section className={landing.hero} aria-labelledby="repair-title">
          <div className={`${landing.heroCopy} hero-rise`}>
            <span className={styles.eyebrow}>Reparation hos PhoneSpot</span>
            <h1 id="repair-title">Mobilreparation.<br />Tilbage til hverdagen.</h1>
            <p>Telefonreparation af iPhone og Samsung, og reparation af iPad og MacBook i {storeTowns()}. En ny skærm, et nyt batteri eller hjælp til en fejl, du ikke kender. Find din model og se dine muligheder. Alle priser står på siden, og du får livstidsgaranti på arbejde og dele (6 måneder på batteriskift).{prices.screen && prices.battery ? ` Skærmskift koster fra ${kr(prices.screen)} og batteriskift fra ${kr(prices.battery)} på de mest solgte iPhones og Samsung.` : ""}</p>
            <div className={landing.actions}>
              <a href="#find-din-pris" className="nudge">Find model og pris <StorefrontIcon kind="arrow" /></a>
              <a href="#reparationsforloeb">Sådan foregår det</a>
            </div>
            <span className={landing.heroLocation}><StorefrontIcon kind="pin" /> I {storeTowns()}</span>
          </div>
          <div className={landing.heroPhoto}>
            <Image src="/images/repair/tekniker-reparerer.jpg" alt="En tekniker reparerer en tablet ved arbejdsbordet" fill priority sizes="(max-width: 700px) 100vw, 650px" />
            <span>Et blik for detaljerne.</span>
          </div>
        </section>
        <div className={landing.facts}>
          <span><StorefrontIcon kind="check" /> Se pris og reservedel til din model</span>
          <span><StorefrontIcon kind="pin" /> Book online eller kom forbi</span>
          <span><StorefrontIcon kind="phone" /> Hjælp på <a href={`tel:${STORE.phone.replace(/\s/g, "")}`}>61 10 00 48</a></span>
        </div>
        <section id="find-din-pris" className={landing.finder} aria-labelledby="finder-title">
          <div className={landing.sectionHeading}>
            <div><h2 id="finder-title">Hvad skal vi reparere?</h2><p>Find din model for at se reparationer, reservedele og priser. Apple finder du under <Link href="/reparation/iphone">iPhone</Link>, <Link href="/reparation/ipad">iPad</Link> og <Link href="/reparation/macbook">MacBook</Link>.</p></div>
            <Link href="/kontakt">Kan du ikke finde din model? <StorefrontIcon kind="arrow" /></Link>
          </div>
          <BrandPicker brands={brands} models={allModels} />
        </section>
        <section id="reparationsforloeb" className={landing.method} aria-labelledby="method-title">
          <div className={landing.methodCopy}>
            <span className={styles.eyebrow}>Fra fejl til reparation</span>
            <h2 id="method-title">Sådan får du hjælp.</h2>
            <p>Find din model og vælg reparation. Book en aflevering, eller kom forbi en af vores butikker.</p>
            <ol>
              <li><span>01</span><div><h3>Find model og reparation</h3><p>Se priser og oplysninger om reservedele til din enhed.</p></div></li>
              <li><span>02</span><div><h3>Vælg butik og aflevering</h3><p>Book online, og tag en backup inden dit besøg.</p></div></li>
              <li><span>03</span><div><h3>Vi tager os af reparationen</h3><p>Tal med butikken om tidsforbrug og afhentning.</p></div></li>
            </ol>
          </div>
          <RepairMethodVideo />
        </section>
        <section className={landing.repairs} aria-labelledby="common-repairs-title">
          <div className={landing.sectionHeading}>
            <div><span className={styles.eyebrow}>Mere tid med det, du har</span><h2 id="common-repairs-title">En fejl behøver ikke<br />være farvel.</h2></div>
            <p>Skærmen, batteriet eller forbindelsen til opladeren. Nogle gange er det én del, der står mellem dig og en enhed, du stadig er glad for.</p>
          </div>
          <div className={landing.repairEditorial}>
            <article className={landing.screenStory}>
              <div className={landing.screenPhoto}><Image src="/images/repair/telefon-med-smadret-skaerm.jpg" alt="En knust telefonskærm taget af en telefon" fill sizes="(max-width: 700px) 90vw, 560px" /></div>
              <div><h3>Skærmskift</h3><p>Revner i glasset, streger i billedet eller en skærm, der ikke reagerer? Find din model for at se muligheder og priser på skærmudskiftning. Den valgte reservedel har betydning for prisen.</p><a href="#find-din-pris">Se reparationer til din model <StorefrontIcon kind="arrow" /></a></div>
            </article>
            <div className={landing.repairTopics}>
              <article><h3>Batteriskift</h3><p>Løber telefonen hurtigt tør, eller holder din bærbare kun strøm med opladeren i? Et batteriskift kan være en mulighed. Vælg din model, og se de tilgængelige reparationer.</p></article>
              <article><h3>Ladestik, kamera og lyd</h3><p>En løs forbindelse, et kamera med fejl eller lyd, der driller. Fortæl os, hvad du oplever, og om fejlen opstår hele tiden eller kun indimellem. Det hjælper os med at finde årsagen.</p></article>
              <article><h3>Væskeskade eller ukendt fejl</h3><p>Du behøver ikke kende den præcise fejl for at få hjælp. Kontakt os eller kom forbi med enheden, så vi kan tale om undersøgelse og muligheder. Pris og tid afhænger af, hvad der skal laves.</p><Link href="/kontakt">Tal med os om fejlen <StorefrontIcon kind="arrow" /></Link></article>
            </div>
          </div>
        </section>
        <section id="butikker" className={landing.storeSection} aria-labelledby="repair-stores-title">
          <div className={landing.storePhoto}><Image src="/images/store/butik-indvendig.jpg" alt="Inde i PhoneSpots butik i Slagelse" fill sizes="(max-width: 700px) 100vw, 600px" /></div>
          <div className={landing.storeCopy}>
            <span className={styles.eyebrow}>Hjælp tæt på dig</span>
            <h2 id="repair-stores-title">Reparation i<br />{storeTowns()}.</h2>
            <p>Er du i tvivl om modellen eller fejlen? Tag din enhed med i butikken, eller kontakt os før dit besøg.</p>
            <div className={styles.storeLinks}>
              {openedStoreIds().map(id => STORES[id]).map(store => <Link key={store.slug} href={repairPagePath(store)}><span><strong>{store.label}</strong><small>{store.street}, {store.zip} {store.city}</small><small>Priser, garanti og walk-in</small></span><StorefrontIcon kind="arrow" /></Link>)}
              {notYetOpenStores().map(store => <Link key={store.slug} href={`/butik/${store.slug}`}><span><strong>{store.label}</strong><small>{store.mall ? `${store.mall}, ` : ""}{store.street}, {store.zip} {store.city}</small><small>Åbner {store.opens}</small></span><StorefrontIcon kind="arrow" /></Link>)}
            </div>
            <Link className={landing.contactLink} href="/reparation/priser">Priser, garanti og åbningstider samlet <StorefrontIcon kind="arrow" /></Link>
            <Link className={landing.contactLink} href="/reparation/indsend">Bor du langt væk? Send ind med gratis fragtlabel <StorefrontIcon kind="arrow" /></Link>
            <Link className={landing.contactLink} href="/kontakt">Få hjælp til din reparation <StorefrontIcon kind="arrow" /></Link>
          </div>
        </section>
        <section className={landing.deviceGuide} aria-labelledby="repair-devices-title">
          <h2 id="repair-devices-title">Reparation af telefoner, tablets, bærbare og konsoller</h2>
          <div>
            <article><h3>iPhone og Samsung</h3><p>Find reparation til din iPhone eller Samsung Galaxy. Vælg den præcise model, så du ser de rigtige skærme, batterier og andre reservedele. Du kan også søge efter modeller fra blandt andre Google, OnePlus og Huawei i modelvælgeren.</p><a href="#find-din-pris">Find din telefon <StorefrontIcon kind="arrow" /></a> <Link href="/reparation/iphone">Apple iPhone-reparation <StorefrontIcon kind="arrow" /></Link> <Link href="/reparation/android">Android-reparation <StorefrontIcon kind="arrow" /></Link> <Link href="/reparation/samsung">Samsung-reparation <StorefrontIcon kind="arrow" /></Link></article>
            <article><h3>iPad og MacBook</h3><p>Vi hjælper også med reparation af iPad, MacBook Air og MacBook Pro. Vælg Apple og derefter din enhedstype. Beskriv gerne problemer med skærm, batteri, tastatur eller opladning, så vi kan hjælpe dig videre.</p><a href="#find-din-pris">Find din iPad eller MacBook <StorefrontIcon kind="arrow" /></a> <Link href="/reparation/ipad">iPad-reparation <StorefrontIcon kind="arrow" /></Link> <Link href="/reparation/tablet">Tablet-reparation <StorefrontIcon kind="arrow" /></Link> <Link href="/reparation/macbook">MacBook-reparation <StorefrontIcon kind="arrow" /></Link></article>
            <article className={landing.consoleGuide}><h3>PS5, Xbox og andre konsoller</h3><p>Larmer din PS5 eller Xbox, eller er tv&apos;et sort, selvom konsollen tænder? Vi renser konsollen og fornyer kølingen for 899 kr. og skifter HDMI-porten med mikrolodning. Aflever den i {storeTowns("eller")}, eller send den ind.</p><Link href="/reparation/playstation/playstation-5">PS5-reparation <StorefrontIcon kind="arrow" /></Link> <Link href="/reparation/playstation">PlayStation-reparation <StorefrontIcon kind="arrow" /></Link> <Link href="/reparation/xbox">Xbox-reparation <StorefrontIcon kind="arrow" /></Link> <Link href="/blog/gta-6-klar-ps5-rens-koelepasta">PS5 rens før GTA 6 <StorefrontIcon kind="arrow" /></Link></article>
          </div>
          <p className={landing.longerLife}>Bærbar eller stationær pc? Vi reparerer <Link href="/reparation/lenovo">Lenovo</Link>, <Link href="/reparation/hp">HP</Link>, <Link href="/reparation/dell">Dell</Link>, <Link href="/reparation/asus">Asus</Link>, <Link href="/reparation/acer">Acer</Link> og <Link href="/reparation/microsoft-surface">Surface</Link>: skærm, tastatur, batteri og rens. <Link href="/reparation/computer">Se computerreparation <StorefrontIcon kind="arrow" /></Link></p>
          <p className={landing.longerLife}>Vi reparerer også <Link href="/reparation/dyson">Dyson</Link>, <Link href="/reparation/roborock">Roborock</Link>, <Link href="/reparation/irobot">iRobot</Link>, <Link href="/reparation/nespresso">Nespresso</Link> og <Link href="/reparation/delonghi">De&apos;Longhi</Link>. <Link href="/reparation/dyson">Se apparater <StorefrontIcon kind="arrow" /></Link></p>
          <p className={landing.longerLife}>Når en reparation holder din enhed i brug, får du mere ud af det, du allerede har. Er reparation ikke den rette løsning for dig, kan du også <Link href="/saelg-din-enhed">få din brugte enhed vurderet</Link>.</p>
        </section>
        <section className={`${styles.faq} ${landing.faq}`}>
          <div>
            <h2>
              Godt at vide
              <br />
              før reparationen.
            </h2>
            <Link href="/handelsbetingelser" className={styles.textLink}>
              Læs reparationsbetingelserne
            </Link>
          </div>
          <div>
            {REPAIR_FAQ.map((item) => (
              <details key={item.question}>
                <summary>{item.question}</summary>
                <p>{item.answer}</p>
              </details>
            ))}
          </div>
        </section>
        <aside className={landing.business}>
          <div><h2>Flere enheder på arbejdet?</h2><p>Vi kører ud til virksomheder på hele Sjælland og i hele Jylland, når flere enheder skal repareres.</p></div>
          <Link href="/erhverv">Se reparation til erhverv <StorefrontIcon kind="arrow" /></Link>
        </aside>
        <aside className={landing.insurance}>
          <Image src="/brand/partners/storstrom-forsikring-white.svg" alt="Storstrøm Forsikring" width={120} height={35} />
          <div><h2>Elektronikforsikring via Storstrøm</h2><p>Læs om muligheder og vilkår for elektronikforsikring i samarbejde med Storstrøm Forsikring.</p></div>
          <Link href="/forsikring">Se elektronikforsikring <StorefrontIcon kind="arrow" /></Link>
        </aside>
      </div>
    </div>
  );
}
