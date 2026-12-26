import type { Metadata } from "next";
import { REPAIR_WARRANTY_ANSWER } from "@/lib/repairs/warranty-copy";
import Link from "next/link";
import Image from "next/image";
import { StoreHeroPhoto, storeHeroClass } from "@/components/store/store-hero-photo";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/seo/json-ld";
import { FaqAccordion } from "@/components/ui/faq-accordion";
import { STORES, UPCOMING_STORES, openingHoursJsonLd, mallOutsideName, openingHoursRows, opensWhen, type StoreLocationConfig } from "@/lib/store-config";
import { SecondVejleStore } from "@/components/store/second-vejle-store";
import styles from "@/components/ui/information.module.css";
import { NewStorePage } from "@/components/store/new-store-page";
import { NEW_STORE_CONTENT } from "@/lib/new-store-content";
import { getRepairPriceSummaries } from "@/lib/supabase/repairs";
import { localBuyPagesForStore } from "@/lib/local-buy-pages";

// Åbningsdag og åbningstilbud skifter af sig selv, uden en ny udgivelse.
export const revalidate = 3600;

const NEW_STORE_PRICE_MODELS = [
  { brand: "iphone", model: "iphone-16" },
  { brand: "iphone", model: "iphone-15" },
  { brand: "iphone", model: "iphone-14" },
  { brand: "iphone", model: "iphone-13" },
  { brand: "iphone", model: "iphone-12" },
  { brand: "samsung", model: "galaxy-s24" },
  { brand: "samsung", model: "galaxy-a55" },
];

export function generateStaticParams() {
  return [...Object.values(STORES), ...Object.values(UPCOMING_STORES)].map((store) => ({
    slug: store.slug,
  }));
}

/* ------------------------------------------------------------------ */
/*  Dynamic metadata                                                   */
/* ------------------------------------------------------------------ */

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const newStore = NEW_STORE_CONTENT[slug];
  const newStoreConfig = STORES[slug] ?? UPCOMING_STORES[slug];
  if (newStore && newStoreConfig) {
    const when = opensWhen(newStoreConfig);
    const title = newStore.metaTitle;
    const description = when ? `Åbner ${when}. ${newStore.metaDescription}` : newStore.metaDescription;
    const url = `https://phonespot.dk/butik/${slug}`;
    return { title: { absolute: title }, description, alternates: { canonical: url }, openGraph: { title, description, url, type: "website" } };
  }
  const store = STORES[slug];
  if (!store) return {};

  if (slug === "vejle") {
    return {
      title: "PhoneSpot Vejle N (Bredballe) – mobilbutik og reparation",
      description:
        "PhoneSpot Vejle på Løversysselvej 3B: brugte iPhones, iPads og bærbare, reparation mens du venter og opkøb af din gamle telefon. Gratis parkering ved døren.",
      alternates: {
        canonical: "https://phonespot.dk/butik/vejle",
      },
      openGraph: {
        title: "PhoneSpot Vejle — Brugt elektronik og iPhone-reparation",
        description:
          "Professionel iPhone-reparation med livstidsgaranti og refurbished elektronik med 36 mdr. garanti i Vejle. Klarna-delbetaling. Løversysselvej 3B.",
        url: "https://phonespot.dk/butik/vejle",
        type: "website",
      },
    };
  }

  const title = slug === "slagelse"
    ? "PhoneSpot Slagelse – mobilbutik i VestsjællandsCentret"
    : `${store.name} — besøg os${mallOutsideName(store) ? ` i ${store.mall}` : ""}`;
  const description = slug === "slagelse"
    ? "PhoneSpot i VestsjællandsCentret, Slagelse: brugte iPhones og bærbare, reparation mens du venter og opkøb af din gamle telefon. Åbent alle ugens dage."
    : `Besøg ${store.name}${mallOutsideName(store) ? ` i ${store.mall}` : ""}, ${store.city}. Reparation med livstidsgaranti på arbejde og dele, personlig rådgivning og refurbished elektronik med 36 mdr. garanti.`;

  return {
    title,
    description,
    alternates: {
      canonical: `https://phonespot.dk/butik/${store.slug}`,
    },
    openGraph: {
      title,
      description,
      url: `https://phonespot.dk/butik/${store.slug}`,
      type: "website",
    },
  };
}

function getSlagelseFAQs(): Array<{ question: string; answer: string }> {
  return [
    {
      question: "Hvad er åbningstiderne i Slagelse?",
      answer:
        `Vi har åbent mandag til fredag ${STORES.slagelse.hours.weekdays}, lørdag ${STORES.slagelse.hours.saturday} og søndag ${STORES.slagelse.hours.sunday}. Åbningstider kan variere på helligdage.`,
    },
    {
      question: "Er der parkering ved butikken?",
      answer:
        "Ja, VestsjællandsCentret har gratis parkering til alle kunder. Der er adgang fra Løvegade og Parkvej med plads til over 1.000 biler.",
    },
    {
      question: "Kan jeg komme ind med min telefon til reparation uden tidsbestilling?",
      answer:
        "Ja, du kan komme forbi uden tidsbestilling. Tiden afhænger af model, fejl og om reservedelen er på lager. Du kan også booke online og vælge Slagelse.",
    },
    {
      question: "Hvad kan jeg forvente at få for min brugte iPhone?",
      answer:
        "Prisen afhænger af model, stand og lagerkapacitet. Send oplysninger om din enhed online, eller kom forbi butikken for en gratis vurdering. Vi gennemgår din forespørgsel og vender tilbage med et tilbud.",
    },
    {
      question: "Hvad sker der med mine data, når jeg sælger min telefon?",
      answer:
        "Inden vi overtager enheden, sørger vi for at guide dig igennem en fuld fabriksnulstilling, så alle dine personlige data er slettet. Du kan også gøre det selv hjemmefra via iCloud eller din Google-konto.",
    },
  ];
}

function getVejleFAQs(): Array<{ question: string; answer: string }> {
  return [
    {
      question: "Hvad koster iPhone-reparation i Vejle?",
      answer: "Prisen afhænger af model og type reparation. Se aktuelle priser og vilkår på vores reparationsside. Priserne er inklusive moms.",
    },
    {
      question: "Hvor hurtigt kan I skifte skærm i Vejle?",
      answer: "Tiden afhænger af model, fejl og om reservedelen er på lager. Se den forventede tid ved reparationen, eller kontakt butikken inden dit besøg.",
    },
    {
      question: "Er der parkering ved butikken i Vejle?",
      answer: "Ja, der er gratis parkering lige ved butikken på Løversysselvej 3B. Du kan parkere direkte foran døren.",
    },
    {
      question: "Kan jeg sælge min brugte telefon hos jer i Vejle?",
      answer: "Ja, vi vurderer brugte telefoner, tablets og laptops. Kom forbi butikken, eller send oplysninger om model og stand online. Vi gennemgår enheden og vender tilbage med et tilbud.",
    },
    {
      question: "Hvad er jeres garanti på reparationer?",
      answer: `${REPAIR_WARRANTY_ANSWER} På refurbished enheder, vi sælger, giver vi 36 måneders garanti. Tilbehør har 2 års reklamationsret.`,
    },
    {
      question: "Hvilke mærker reparerer I i Vejle?",
      answer: "Vi reparerer alle større mærker: Apple (iPhone, iPad, MacBook), Samsung, Huawei, OnePlus, Google Pixel og flere. Se alle mærker og priser på vores reparationsside.",
    },
  ];
}

function getGenericFAQs(store: StoreLocationConfig): Array<{ question: string; answer: string }> {
  return [
    {
      question: `Hvor ligger ${store.name}?`,
      answer: `${store.name} ligger på ${store.street}, ${store.zip} ${store.city}${mallOutsideName(store) ? ` i ${store.mall}` : ""}. Du kan finde os på Google Maps via linket på denne side.`,
    },
    {
      question: `Hvad er åbningstiderne for ${store.name}?`,
      answer: `Vi har åbent mandag til fredag ${store.hours.weekdays}, lørdag ${store.hours.saturday} og søndag ${store.hours.sunday}${store.mall ? `. Vi følger ${store.mall}s åbningstider, som kan variere på helligdage` : ""}.`,
    },
    {
      question: `Kan jeg komme forbi uden tidsbestilling?`,
      answer: `Ja, du er altid velkommen til at kigge forbi ${store.name} uden tidsbestilling. For reparationer anbefaler vi dog at booke online på forhånd, så vi kan have de rette reservedele klar.`,
    },
  ];
}

/* ------------------------------------------------------------------ */
/*  JSON-LD builder                                                    */
/* ------------------------------------------------------------------ */

function buildJsonLd(store: StoreLocationConfig): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "ElectronicsRepair",
    "@id": `https://phonespot.dk/butik/${store.slug}#store`,
    name: store.name,
    image: "https://phonespot.dk/brand/logo.png",
    url: `https://phonespot.dk/butik/${store.slug}`,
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
    hasMap: store.googleMapsUrl,
    priceRange: "$",
  };
}

function StorePage({ store }: { store: StoreLocationConfig }) {
  const buyPages = localBuyPagesForStore(store.slug);
  const faqs = store.slug === "vejle" ? getVejleFAQs() : store.slug === "slagelse" ? getSlagelseFAQs() : getGenericFAQs(store);
  return (
    <div className={styles.shell}>
      <JsonLd data={buildJsonLd(store)} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "Forside", item: "https://phonespot.dk" },
        { "@type": "ListItem", position: 2, name: "Butikker", item: "https://phonespot.dk/butik" },
        { "@type": "ListItem", position: 3, name: store.name, item: `https://phonespot.dk/butik/${store.slug}` },
      ] }} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map((faq) => ({ "@type": "Question", name: faq.question, acceptedAnswer: { "@type": "Answer", text: faq.answer } })) }} />
      <div className={styles.container}>
        <nav aria-label="Brødkrumme" className={styles.breadcrumb}><Link href="/">Forside</Link> / <Link href="/butik">Butikker</Link> / {store.city}</nav>
        <header className={`${styles.header} hero-rise ${storeHeroClass(store.slug)}`}><span className={styles.eyebrow}>Din lokale PhoneSpot</span><h1>{store.name}</h1><p className={styles.intro}>Køb en enhed, få den repareret eller sælg din brugte elektronik. Vi hjælper dig {store.mall ? `i ${store.mall}` : `på ${store.street}`}.</p><StoreHeroPhoto slug={store.slug} /></header>
        <section className={styles.section} aria-label="Planlæg dit besøg">
          <div className={styles.grid}>
            <div className={styles.panel}>
              <h2>Find os i {store.city}</h2>
              <address className={styles.address}>{store.company}<br />{store.street}<br />{store.zip} {store.city}</address>
              <a className={styles.textLink} href={`tel:${store.phone.replace(/\s/g, "")}`}>{store.phone}</a><br />
              <a className={styles.textLink} href={`mailto:${store.email}`}>{store.email}</a>
              <div className={styles.actions}><a className={styles.button} href={store.googleMapsUrl} target="_blank" rel="noopener noreferrer">Find vej</a><Link className={styles.secondary} href={`/reparation/booking?store=${store.slug}`}>Book reparation</Link></div>
            </div>
            <div className={styles.panel}><h2>Åbningstider</h2><dl className={styles.hours}>
              {openingHoursRows(store.hours).map((row) => <div key={row.label}><dt>{row.label}</dt><dd>{row.value}</dd></div>)}
            </dl>{store.mall && <p>Åbningstiderne kan variere på helligdage i {store.mall}.</p>}<p>Du er velkommen uden tidsbestilling. Kontakt os gerne inden besøget, hvis du søger en bestemt enhed.</p></div>
          </div>
        </section>
        <section className={styles.services} aria-label="Hjælp i butikken">
          <div><h2>Køb refurbished</h2><p>Se og prøv vores enheder. Vi hjælper med model, kosmetisk stand og batteri.</p>{buyPages.map((entry) => <span key={entry.path}><Link href={`/${entry.path}`} className={styles.textLink}>{entry.h1} →</Link><br /></span>)}<Link href="/iphones" className={styles.textLink}>Se alle iPhones →</Link></div>
          <div><h2>Reparation</h2><p>Find skærmskift, batteriskift og andre reparationer. Tid og garanti fremgår ved den valgte service.</p><Link href={`/reparation-${store.slug}`} className={styles.textLink}>Mobilreparation i {store.city}: priser →</Link></div>
          <div><h2>Sælg din enhed</h2><p>Vi vurderer din enhed ud fra model og stand. Send en forespørgsel eller kom forbi butikken.</p><Link href="/saelg-din-enhed" className={styles.textLink}>Få en vurdering →</Link></div>
        </section>
        <section className={styles.section}><div className={styles.grid}>
          <div><h2>{store.mall ? `Besøg os i ${store.mall}` : `Find vej til ${store.name}`}</h2><p className={styles.intro}>{store.slug === "vejle" ? "Butikken ligger tæt på Bredballe og er nem at komme til fra Vejle-området. Der er gratis parkering ved butikken på Løversysselvej 3B." : store.slug === "slagelse" ? "Du finder os i VestsjællandsCentret. Kombinér dit besøg med en tur i centret. Der er gratis parkering med adgang fra Løvegade og Parkvej." : `Du finder os på ${store.street}, ${store.zip} ${store.city}.`}</p><div className={styles.actions}><a href={store.googleMapsUrl} className={styles.textLink} target="_blank" rel="noopener noreferrer">Åbn rutevejledning →</a></div></div>
          <iframe src={store.googleMapsEmbed} title={`Google Maps – ${store.name}`} className={styles.map} loading="lazy" allowFullScreen referrerPolicy="no-referrer-when-downgrade" />
        </div></section>
        {store.slug === "vejle" && <SecondVejleStore what="Vores anden butik i Vejle ligger i gågaden. Her kan du også købe, sælge og få repareret elektronik." />}
        {store.slug === "slagelse" && <figure className={styles.photo}><Image src="/images/store/butik-indvendig.jpg" alt="Enheder og tilbehør i PhoneSpots butik" width={1248} height={650} sizes="(max-width: 700px) 100vw, 1248px" /><figcaption>Et kig indenfor hos PhoneSpot.</figcaption></figure>}
        <div className={styles.reading}>
          <section><h2>iPhone-reparation i {store.city}</h2><p>Vi hjælper med skærme, batterier og opladningsporte på din iPhone. Du kan komme forbi i butikken eller booke en tid. Tiden afhænger af model, fejl og reservedelens tilgængelighed.</p><Link href={`/reparation-${store.slug}`} className={styles.textLink}>iPhone-reparation i {store.city}: priser og garanti →</Link></section>
          <section><h2>Køb brugte iPhones i {store.city}</h2><p>Vores refurbished enheder er testet og renset, og enhederne har 36 måneders garanti. Se og prøv dem i butikken, og læs om stand og den enkelte enheds batteri, inden du vælger.</p><div className={styles.actions}><Link href="/kvalitet" className={styles.textLink}>Sådan vurderer vi kvalitet →</Link><Link href="/garanti" className={styles.textLink}>Læs garantivilkårene →</Link></div></section>
          <section><h2>Sælg din brugte telefon i {store.city}</h2><p>Har du en iPhone, Samsung eller iPad liggende? Kig forbi {store.street} for en gratis og uforpligtende vurdering. Du kan også sende oplysninger om din enhed online. Vi gennemgår din forespørgsel og vender tilbage med et tilbud.</p><Link href={store.slug === "vejle" || store.slug === "slagelse" ? `/saelg-din-enhed/${store.slug}` : "/saelg-din-enhed"} className={styles.textLink}>Fortæl os om din enhed →</Link></section>
          <section><h2>Afhentning i butikken</h2><p>Vælg afhentning, når du bestiller online, og afvent besked om, at din ordre er klar. Kontakt os, hvis du har spørgsmål til afhentning i {store.city}.</p></section>
          <section><h2>Spørgsmål om butikken</h2><FaqAccordion items={faqs} /></section>
        </div>
      </div>
    </div>
  );
}

export default async function StoreDetailPage({ params }: { params: Promise<{ slug: string }> }) {
 const { slug } = await params;
 const store = STORES[slug] ?? UPCOMING_STORES[slug];
 if (!store) notFound();
 if (NEW_STORE_CONTENT[slug]) {
   const prices = await getRepairPriceSummaries(NEW_STORE_PRICE_MODELS);
   return <NewStorePage store={store} prices={prices} />;
 }
 return <StorePage store={store} />;
}
