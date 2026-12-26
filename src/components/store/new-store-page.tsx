import Image from "next/image";
import { StoreHeroPhoto, storeHeroClass } from "@/components/store/store-hero-photo";
import Link from "next/link";
import { JsonLd } from "@/components/seo/json-ld";
import { FaqAccordion } from "@/components/ui/faq-accordion";
import styles from "@/components/ui/information.module.css";
import {
  OPENING_OFFERS,
  opensWhen,
  openingHoursJsonLd,
  openingHoursRows,
  openingOfferActive,
  type StoreLocationConfig,
  type UpcomingStoreConfig,
} from "@/lib/store-config";
import { NEW_STORE_CONTENT } from "@/lib/new-store-content";
import { TorvegadeOpeningOffers } from "@/components/campaign/aabning-torvegade";
import { openingForStore } from "@/lib/campaign/aabning-torvegade";
import type { RepairPriceSummary } from "@/lib/supabase/repairs";

const BASE = "https://phonespot.dk";
const kr = (value: number | null) => (value === null ? "Spørg os" : `${value.toLocaleString("da-DK")} kr.`);

/** Ejerens egne fotos fra åbningen 18/12-2026. */
const GAAGADE_PHOTOS = [
  { file: "facade", alt: "PhoneSpots facade på Torvegade 1C i Vejle gågade" },
  { file: "covers", alt: "Væg med covers til iPhone og Samsung" },
  { file: "iphones-montre", alt: "Brugte iPhones med prisskilte i en montre" },
  { file: "baerbare", alt: "Bærbare computere udstillet på et bord i butikken" },
  { file: "vaerksted", alt: "Tekniker reparerer en telefon ved værkstedsbordet" },
  { file: "disk", alt: "Bilholdere udstillet i disken" },
];

/** Ejerens egne fotos fra åbningen i Esbjerg Storcenter 21/12-2026. */
const ESBJERG_PHOTOS = [
  { file: "facade", alt: "PhoneSpots butik i Esbjerg Storcenter set fra centergangen" },
  { file: "baerbare-vaeg", alt: "Brugte bærbare på et bord foran væggen med covers" },
  { file: "disk", alt: "Bord med bærbare og væg med covers til iPhone og Samsung" },
  { file: "baerbare", alt: "MacBooks og ThinkPads udstillet på bordet" },
  { file: "disk-lys", alt: "To borde med lys under foran væggen med tilbehør" },
];

const STORE_PHOTOS: Record<string, { dir: string; hero: string; heroAlt: string; photos: { file: string; alt: string }[] }> = {
  "vejle-gaagade": {
    dir: "vejle-gaagade",
    hero: "butik-overblik",
    heroAlt: "Butikken på Torvegade 1C set indefra med bærbare, montrer og disk",
    photos: GAAGADE_PHOTOS,
  },
  esbjerg: {
    dir: "esbjerg",
    hero: "butik-overblik",
    heroAlt: "Butikken i Esbjerg Storcenter set indefra med to borde og væg med tilbehør",
    photos: ESBJERG_PHOTOS,
  },
};

export function NewStorePage({
  store,
  prices,
}: {
  store: StoreLocationConfig | UpcomingStoreConfig;
  prices: RepairPriceSummary[];
}) {
  const content = NEW_STORE_CONTENT[store.slug];
  const when = opensWhen(store);
  const open = when === null;
  const faqs = [
    ...(open ? [] : [{ question: `Hvornår åbner ${store.name}?`, answer: `Vi åbner ${when}.` }]),
    ...content.faqs(store, open),
  ];
  const url = `${BASE}/butik/${store.slug}`;
  const tel = `tel:${store.phone.replace(/\s/g, "")}`;
  const offer = openingOfferActive(store.slug) ? OPENING_OFFERS[store.slug] : null;
  // Nye butikker viser alle åbningstilbud som kort, også dagen før åbning.
  const opening = openingForStore(store.slug);
  const torvegadeOffers = opening !== null;

  return (
    <div className={styles.shell}>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ElectronicsRepair",
          "@id": `${url}#store`,
          name: store.name,
          image: `${BASE}/brand/logo.png`,
          url,
          telephone: store.phone,
          email: store.email,
          address: {
            "@type": "PostalAddress",
            streetAddress: store.street,
            addressLocality: store.city,
            postalCode: store.zip,
            addressCountry: store.countryCode,
          },
          geo: { "@type": "GeoCoordinates", latitude: store.coordinates.lat, longitude: store.coordinates.lng },
          hasMap: store.googleMapsUrl,
          ...(store.googleProfileUrl ? { sameAs: [store.googleProfileUrl] } : {}),
          // Ingen åbningstider før åbning, så søgemaskiner ikke viser butikken som åben.
          ...(open ? { openingHoursSpecification: openingHoursJsonLd(store.hours) } : {}),
          parentOrganization: { "@type": "Organization", name: "PhoneSpot", url: BASE },
          priceRange: "$$",
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Forside", item: BASE },
            { "@type": "ListItem", position: 2, name: "Butikker", item: `${BASE}/butik` },
            { "@type": "ListItem", position: 3, name: store.name, item: url },
          ],
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqs.map((faq) => ({
            "@type": "Question",
            name: faq.question,
            acceptedAnswer: { "@type": "Answer", text: faq.answer },
          })),
        }}
      />
      <div className={styles.container}>
        <nav aria-label="Brødkrumme" className={styles.breadcrumb}>
          <Link href="/">Forside</Link> / <Link href="/butik">Butikker</Link> / {store.label}
        </nav>
        <header className={`${styles.header} hero-rise ${storeHeroClass(store.slug)}`}>
          <span className={styles.eyebrow}>{open ? "Din lokale PhoneSpot" : `Åbner ${when}`}</span>
          <h1>{store.name}</h1>
          <p className={styles.intro}>
            {store.name} {open ? "ligger" : `åbner ${when}`} {content.placeLine} på {store.street}, {store.zip} {store.city}. Her kan du få
            repareret telefon, tablet, computer og konsol, købe brugt elektronik med 36 måneders garanti og sælge din gamle enhed.
          </p>
          <div className={styles.actions}>
            {open ? (
              <Link className={styles.button} href={`/reparation/booking?store=${store.slug}`}>Book reparation</Link>
            ) : (
              <Link className={styles.button} href={content.links.repair}>Se priser på reparation</Link>
            )}
            <a className={styles.secondary} href={store.googleMapsUrl} target="_blank" rel="noopener noreferrer">Find vej</a>
          </div>
          <StoreHeroPhoto slug={store.slug} />
        </header>

        {opening && <TorvegadeOpeningOffers campaign={opening} />}
        {offer && !torvegadeOffers && (
          <section className={styles.notice} aria-label="Åbningstilbud">
            <h2>Åbningstilbud: {offer.text}</h2>
            <p>Gælder i butikken på {store.street} til og med {offer.untilLabel}.</p>
          </section>
        )}

        <section className={styles.section} aria-label="Planlæg dit besøg">
          <div className={styles.grid}>
            <div className={styles.panel}>
              <h2>Adresse og kontakt</h2>
              <address className={styles.address}>
                {store.name}<br />{store.mall && !store.name.includes(store.mall) && <>{store.mall}<br /></>}{store.street}<br />{store.zip} {store.city}
              </address>
              <a className={styles.textLink} href={tel}>{store.phone}</a><br />
              <a className={styles.textLink} href={`mailto:${store.email}`}>{store.email}</a>
            </div>
            <div className={styles.panel}>
              <h2>Åbningstider</h2>
              <dl className={styles.hours}>
                {openingHoursRows(store.hours).map((row) => (
                  <div key={row.label}><dt>{row.label}</dt><dd>{row.value}</dd></div>
                ))}
              </dl>
              <p>{open ? "På helligdage kan tiderne være anderledes." : `Tiderne gælder, når vi åbner ${when}.`}</p>
            </div>
          </div>
        </section>

        <section className={styles.services} aria-label="Det kan vi hjælpe med">
          <div>
            <h2>Reparation</h2>
            <p>Skærm, batteri, ladestik og bagglas på iPhone, Samsung og iPad. Vi reparerer også computere og konsoller.</p>
            <Link href={content.links.repair} className={styles.textLink}>Priser på reparation →</Link>
            {content.links.services.map((link) => (
              <span key={link.href}><br /><Link href={link.href} className={styles.textLink}>{link.label} →</Link></span>
            ))}
          </div>
          <div>
            <h2>Køb brugt med garanti</h2>
            <p>iPhones, iPads og bærbare med 36 måneders garanti og 30 dages returret. Batteriet i iPhones er mindst 90 % ved levering.</p>
            <Link href={content.links.iphones} className={styles.textLink}>Brugte iPhones →</Link><br />
            <Link href={content.links.laptops} className={styles.textLink}>Brugte bærbare →</Link>
          </div>
          <div>
            <h2>Sælg din gamle</h2>
            <p>Få et tilbud online, og aflever enheden i butikken. Pengene kommer samme dag, som vi modtager den.</p>
            <Link href={content.links.sell} className={styles.textLink}>Sælg din enhed →</Link><br />
            <Link href={content.links.glass} className={styles.textLink}>Beskyttelsesglas, sat på gratis →</Link>
          </div>
        </section>

        {prices.length > 0 && (
          <section className={styles.section} aria-labelledby="priser">
            <h2 id="priser">Hvad koster en reparation?</h2>
            <p className={styles.intro}>Prisen er fast og inkluderer reservedel, arbejde og moms.</p>
            <div className="mt-6 overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#d9ddd9]">
                    <th scope="col" className="py-3 pr-4 font-semibold">Model</th>
                    <th scope="col" className="py-3 pr-4 font-semibold">Skærm fra</th>
                    <th scope="col" className="py-3 font-semibold">Batteri</th>
                  </tr>
                </thead>
                <tbody>
                  {prices.map((row) => (
                    <tr key={`${row.brandSlug}-${row.modelSlug}`} className="border-b border-[#e8ebe8]">
                      <th scope="row" className="py-3 pr-4 font-normal">
                        <Link href={`/reparation/${row.brandSlug}/${row.modelSlug}`} className={styles.textLink}>{row.modelName}</Link>
                      </th>
                      <td className="py-3 pr-4 tabular-nums">{kr(row.screenFrom)}</td>
                      <td className="py-3 tabular-nums">{kr(row.battery)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className={styles.actions}><Link href="/reparation/priser" className={styles.textLink}>Se alle priser →</Link></div>
          </section>
        )}

        {STORE_PHOTOS[store.slug] ? (
          <section aria-labelledby="butikken-indefra" className={styles.section}>
            <h2 id="butikken-indefra">Et kig ind i butikken</h2>
            <Image
              src={`/images/store/${STORE_PHOTOS[store.slug].dir}/${STORE_PHOTOS[store.slug].hero}.webp`}
              alt={STORE_PHOTOS[store.slug].heroAlt}
              width={1600}
              height={1200}
              sizes="(max-width: 700px) 100vw, 1248px"
              className="mt-6 aspect-[16/9] w-full rounded-2xl object-cover"
            />
            <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-3">
              {STORE_PHOTOS[store.slug].photos.map((photo) => (
                <Image
                  key={photo.file}
                  src={`/images/store/${STORE_PHOTOS[store.slug].dir}/${photo.file}.webp`}
                  alt={photo.alt}
                  width={800}
                  height={600}
                  sizes="(max-width: 768px) 50vw, 410px"
                  className="aspect-[4/3] w-full rounded-2xl object-cover"
                />
              ))}
            </div>
          </section>
        ) : (
          <figure className={styles.photo}>
            <Image src="/images/store/butik-indvendig.jpg" alt="Tilbehør og enheder på hylderne i en PhoneSpot-butik" width={1248} height={650} sizes="(max-width: 700px) 100vw, 1248px" />
            <figcaption>Billedet er fra en af vores andre butikker.</figcaption>
          </figure>
        )}

        <section className={styles.section}>
          <div className={styles.grid}>
            <div>
              <h2>Find vej til butikken</h2>
              {content.findWay.map((paragraph) => <p key={paragraph} className="mt-4">{paragraph}</p>)}
              <div className={styles.actions}>
                <a href={store.googleMapsUrl} className={styles.textLink} target="_blank" rel="noopener noreferrer">Åbn rutevejledning →</a>
                {!open && <Link href="/reparation/indsend" className={styles.textLink}>Send din enhed ind nu →</Link>}
              </div>
            </div>
            <iframe src={store.googleMapsEmbed} title={`Google Maps – ${store.name}`} className={styles.map} loading="lazy" allowFullScreen referrerPolicy="no-referrer-when-downgrade" />
          </div>
        </section>

        <div className={styles.reading}>
          <section><h2>Spørgsmål om butikken</h2><FaqAccordion items={faqs} /></section>
        </div>
      </div>
    </div>
  );
}
