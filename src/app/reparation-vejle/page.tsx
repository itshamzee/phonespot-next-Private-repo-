import { BlackNovemberStrip } from "@/components/campaign/black-november";
import { isBlackNovember } from "@/lib/campaign/black-november";
import { CityCategorySections } from "@/components/repair/city-category-sections";
import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/seo/json-ld";
import { OpenNowStatus } from "@/components/repair/open-now-status";
import { MobileContactBar } from "@/components/repair/mobile-contact-bar";
import { SecondVejleStore } from "@/components/store/second-vejle-store";
import { STORES, openingHoursJsonLd } from "@/lib/store-config";
import { REPAIR_WARRANTY_ANSWER, REPAIR_WARRANTY_SHORT } from "@/lib/repairs/warranty-copy";
import { getRepairPriceSummaries } from "@/lib/supabase/repairs";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "iPhone-reparation i Vejle – mens du venter | PhoneSpot",
  description:
    "iPhone-, Samsung- og MacBook-reparation i Vejle. 90 % af skærm- og batteriskift klar på 30 min. Livstidsgaranti på arbejde og dele. Værksted i gågaden, Torvegade 1C.",
  alternates: { canonical: "https://phonespot.dk/reparation-vejle" },
  openGraph: {
    title: "iPhone-reparation i Vejle – mens du venter | PhoneSpot",
    description:
      "Skærmskift og batteriskift i Vejle mens du venter. Livstidsgaranti på arbejde og dele, faste priser og værksted i butikken. Torvegade 1C, 7100 Vejle.",
    url: "https://phonespot.dk/reparation-vejle",
    type: "website",
  },
};

// Vejle C (gågaden) har værkstedet og er den butik, vi sender kunderne til
// først (ejerbeslutning 2026-12-21). Vejle N nævnes som butik nr. 2.
const store = STORES["vejle-gaagade"];
const storeNorth = STORES.vejle;

// Fælles garantitekst for bysiderne (ejerbeslutning 2026-10-16).
const WARRANTY_ANSWER = REPAIR_WARRANTY_ANSWER;

const WARRANTY_TERMS = [
  {
    title: "Det dækker",
    text: "Fejl på den del, vi har skiftet, og på vores arbejde. Opstår den samme fejl igen, reparerer vi den uden beregning — så længe du ejer enheden.",
  },
  {
    title: "Det dækker ikke",
    text: "Nye skader som fald, slag, tryk og væske, eller hvis enheden efterfølgende er åbnet af andre. Et batteris naturlige kapacitetsfald over tid er ikke en fejl.",
  },
  {
    title: "Batteri og vandskade",
    text: "Batteriskift har 6 måneders garanti. Behandling af vandskade har 3 måneders garanti.",
  },
  {
    title: "Sådan bruger du den",
    text: "Kom forbi butikken med enheden og din kvittering. Garantien gælder ud over din lovpligtige reklamationsret.",
  },
];

const PRICE_MODELS = [
  { brand: "iphone", model: "iphone-16" },
  { brand: "iphone", model: "iphone-15" },
  { brand: "iphone", model: "iphone-14" },
  { brand: "iphone", model: "iphone-13" },
  { brand: "iphone", model: "iphone-12" },
  { brand: "iphone", model: "iphone-11" },
  { brand: "samsung", model: "galaxy-s24" },
  { brand: "samsung", model: "galaxy-s23" },
  { brand: "samsung", model: "galaxy-a55" },
];

const formatKr = (value: number | null) =>
  value === null ? "—" : `${value.toLocaleString("da-DK")} kr.`;

const localBusinessJsonLd = {
  "@context": "https://schema.org",
  "@type": "ElectronicsRepair",
  name: store.name,
  image: "https://phonespot.dk/images/store/torvegade-1c.webp",
  url: "https://phonespot.dk/reparation-vejle",
  sameAs: [
    "https://dk.trustpilot.com/review/phonespot.dk",
    "https://www.facebook.com/phonespot.dk/",
  ],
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
  hasOfferCatalog: {
    "@type": "OfferCatalog",
    name: "Reparationer i Vejle",
    itemListElement: [
      {
        "@type": "Offer",
        itemOffered: {
          "@type": "Service",
          name: "Skærmskift",
          description: "Udskiftning af knust eller defekt skærm på iPhone og Samsung",
        },
      },
      {
        "@type": "Offer",
        itemOffered: {
          "@type": "Service",
          name: "Batteriskift",
          description: "Udskiftning af batteri med nedsat kapacitet",
        },
      },
      {
        "@type": "Offer",
        itemOffered: {
          "@type": "Service",
          name: "Reparation af opladerstik",
          description: "Reparation af defekte Lightning- og USB-C-porte",
        },
      },
      {
        "@type": "Offer",
        itemOffered: {
          "@type": "Service",
          name: "Behandling af vandskader",
          description: "Professionel rensning og reparation af vandskadede enheder",
        },
      },
      {
        "@type": "Offer",
        itemOffered: {
          "@type": "Service",
          name: "MacBook- og computerreparation",
          description: "Batteri, skærm, tastatur, ladestik og rensning af MacBook Air og MacBook Pro",
        },
      },
    ],
  },
};

const SERVICES = [
  {
    title: "Skærmskift",
    description:
      "Knust eller sort skærm? Vi skifter skærmen på iPhone, Samsung, iPad og andre enheder. 90 % af skærm- og batteriskift er klar på 30 minutter.",
  },
  {
    title: "Batteriskift",
    description:
      "Batteri, der ikke holder? Vi udskifter det med et batteri med høj kapacitet — enheden føles som ny igen.",
  },
  {
    title: "Opladerstik",
    description:
      "Defekt Lightning-port eller USB-C-stik? Vi reparerer opladningsporte på de fleste smartphone-modeller.",
  },
  {
    title: "Vandskade",
    description:
      "Telefon tabt i vand? Bring den til os hurtigst muligt for professionel rensning og behandling.",
  },
  {
    title: "Kamera",
    description:
      "Slørede billeder eller defekt kamera? Vi reparerer både for- og bagkamera på iPhone og Samsung.",
  },
  {
    title: "Højttaler og mikrofon",
    description:
      "Problemer med lyd? Vi reparerer højttaler, mikrofon og ørestykke på alle større modeller.",
  },
];

const FAQS = [
  {
    question: "Hvor ligger PhoneSpot Vejle?",
    answer:
      "Værkstedet ligger i PhoneSpot Vejle C, Torvegade 1C i gågaden, 7100 Vejle. Vi har også butik i Vejle N, Løversysselvej 3B.",
  },
  {
    question: "Kan jeg komme forbi uden tidsbestilling?",
    answer:
      "Ja, vi tager imod reparationer uden tidsbestilling. 90 % af skærm- og batteriskift er klar på 30 minutter. Du er altid velkommen til at kigge forbi uden forudgående aftale.",
  },
  {
    question: "Hvor parkerer jeg?",
    answer:
      "Der er 2 timers gratis parkering i Bryggen, få minutters gang fra butikken i gågaden. Kommer du fra nord, har butikken i Vejle N på Løversysselvej 3B parkering ved døren.",
  },
  {
    question: "Hvad koster reparation i Vejle?",
    answer:
      "Prisen afhænger af model, reparation og den skærmkvalitet, du vælger. Se prisoversigten her på siden eller alle priser på /reparation. Priserne er faste og inkluderer moms, reservedel og garanti.",
  },
  {
    question: "Hvad er jeres garanti på reparationer?",
    answer:
      WARRANTY_ANSWER,
  },
  {
    question: "Koster det noget at få tjekket fejlen?",
    answer:
      "Nej. Kom forbi butikken, så tjekker vi fejlen gratis ved disken og giver dig en fast pris, før vi går i gang. Kræver fejlen en fuld diagnose — fx ved vandskade eller fejl på printet — koster den 249 kr., og det aftaler vi med dig først.",
  },
  {
    question: "Reparerer I computere og MacBook i Vejle?",
    answer:
      "Ja. Vi skifter batteri, skærm, tastatur og ladestik på MacBook Air og MacBook Pro og renser computere, der bliver varme eller larmer. Har du en anden bærbar, så kom forbi butikken i gågaden, så vurderer vi den ved disken og giver dig en pris, før vi går i gang.",
  },
  {
    question: "Hvilke mærker reparerer I i Vejle?",
    answer:
      "Vi reparerer iPhone, iPad, MacBook og Samsung, og vi reparerer de fleste andre mærker. Ring og hør, om vi kan hjælpe med din model. Se priser på de mest almindelige modeller på vores reparationsside.",
  },
];

// Generated from the visible FAQ so the schema never drifts from the page.
const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQS.map((faq) => ({
    "@type": "Question",
    name: faq.question,
    acceptedAnswer: { "@type": "Answer", text: faq.answer },
  })),
};

export default async function ReparationVejlePage() {
  const prices = await getRepairPriceSummaries(PRICE_MODELS);
  const screenPrices = prices
    .map((row) => row.screenFrom)
    .filter((value): value is number => value !== null);
  const fromPrice = screenPrices.length > 0 ? Math.min(...screenPrices) : null;

  return (
    <>
      <JsonLd data={localBusinessJsonLd} />
      <JsonLd data={faqJsonLd} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "Forside", item: "https://phonespot.dk" },
        { "@type": "ListItem", position: 2, name: "Reparation", item: "https://phonespot.dk/reparation" },
        { "@type": "ListItem", position: 3, name: "Reparation i Vejle", item: "https://phonespot.dk/reparation-vejle" },
      ] }} />
      <MobileContactBar
        phone={store.phone}
        bookingHref={`/reparation/booking?store=${store.slug}`}
        storeName={store.name}
      />

      {/* Hero */}
      <section className="bg-[#1A3D2E] py-20 md:py-28">
        <div className="mx-auto max-w-4xl px-4 text-center">
          <div className="text-left">
            <BlackNovemberStrip kind="repair" serverActive={isBlackNovember()} />
          </div>
          <p className="mb-4 text-sm font-semibold tracking-wide text-white/60">
            Telefon- og tabletreparation
          </p>
          <h1 className="font-display text-4xl font-bold leading-tight text-white md:text-5xl">
            iPhone- og mobilreparation i Vejle — mens du venter
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-white/75">
            Kom forbi uden tidsbestilling. 90 % af skærm- og batteriskift er
            klar på 30 minutter, og du får livstidsgaranti på arbejde og dele
            (6 måneder på batteriskift). Gratis parkering lige ved døren.
          </p>

          <OpenNowStatus hours={store.hours} tone="dark" className="mt-6" />

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/reparation/booking"
              className="inline-flex items-center gap-2 rounded-full bg-white px-7 py-3.5 text-sm font-bold text-[#1A3D2E] transition-all hover:bg-white/90"
            >
              Book reparation
            </Link>
            <a
              href={`tel:${store.phone.replace(/\s/g, "")}`}
              className="inline-flex items-center gap-2 rounded-full border border-white/40 bg-white/10 px-7 py-3.5 text-sm font-bold text-white backdrop-blur-sm transition-all hover:bg-white/20"
            >
              Ring {store.phone}
            </a>
          </div>

          <div className="mx-auto mt-12 grid max-w-3xl grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { title: "Livstidsgaranti", desc: "Arbejde og dele, batteri 6 mdr." },
              { title: "30 minutter", desc: "90 % af skærm- og batteriskift" },
              { title: "Gratis hurtigt tjek", desc: "Ved disken, uden tidsbestilling" },
              { title: "Gratis parkering", desc: "Lige ved døren" },
            ].map(({ title, desc }) => (
              <div
                key={title}
                className="rounded-xl border border-white/15 bg-white/10 px-4 py-4 backdrop-blur-sm"
              >
                <p className="text-sm font-bold text-white">{title}</p>
                <p className="mt-0.5 text-xs text-white/60">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Svar først */}
      <section className="border-b border-[#E5E5EA] bg-white">
        <p className="mx-auto max-w-3xl px-4 py-8 text-base leading-relaxed text-[#111111]">
          PhoneSpot Vejle C, Torvegade 1C i gågaden, reparerer iPhone,
          Samsung, iPad og MacBook uden tidsbestilling. 90 % af skærm- og
          batteriskift er klar på 30 minutter.
          {fromPrice !== null && ` Skærmskift starter fra ${formatKr(fromPrice)}`}
          {` Du får ${REPAIR_WARRANTY_SHORT}.`} Værkstedet ligger i butikken, og der er 2 timers gratis parkering i Bryggen.{" "}
          <Link href="/reparation/dyson" className="font-semibold text-[#1A3D2E] underline underline-offset-4">Vi reparerer også Dyson, Roborock, iRobot, Nespresso og De&apos;Longhi.</Link>
        </p>
      </section>

      {/* Store info */}
      <section className="border-b border-[#E5E5EA] bg-white">
        <div className="mx-auto max-w-4xl px-4 py-10">
          <div className="grid gap-6 sm:grid-cols-3">
            <div className="flex gap-4 rounded-2xl border border-[#E5E5EA] bg-[#F7F7F8] p-5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1A3D2E]/10">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  className="h-5 w-5 text-[#1A3D2E]"
                  aria-hidden="true"
                >
                  <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
              </div>
              <div>
                <p className="text-sm font-bold text-[#111111]">Adresse</p>
                <p className="mt-1 text-sm text-[#6E6E73]">{store.street}</p>
                <p className="text-sm text-[#6E6E73]">
                  {store.zip} {store.city}
                </p>
                <a
                  href={store.googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-block text-xs font-semibold text-[#1A3D2E] hover:underline"
                >
                  Se på Google Maps
                </a>
              </div>
            </div>

            <div className="flex gap-4 rounded-2xl border border-[#E5E5EA] bg-[#F7F7F8] p-5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1A3D2E]/10">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  className="h-5 w-5 text-[#1A3D2E]"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
              </div>
              <div>
                <p className="text-sm font-bold text-[#111111]">Åbningstider</p>
                <OpenNowStatus hours={store.hours} className="mt-1 !text-xs" />
                <div className="mt-2 space-y-1 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-[#6E6E73]">Man–Fre</span>
                    <span className="font-medium text-[#111111]">
                      {store.hours.weekdays}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#6E6E73]">Lørdag</span>
                    <span className="font-medium text-[#111111]">
                      {store.hours.saturday}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#6E6E73]">Søndag</span>
                    <span className="font-medium text-[#111111]">
                      {store.hours.sunday}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex gap-4 rounded-2xl border border-[#E5E5EA] bg-[#F7F7F8] p-5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1A3D2E]/10">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.5}
                  className="h-5 w-5 text-[#1A3D2E]"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 0 0 2.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 0 1-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 0 0-1.091-.852H4.5A2.25 2.25 0 0 0 2.25 4.5v2.25Z"
                  />
                </svg>
              </div>
              <div>
                <p className="text-sm font-bold text-[#111111]">Kontakt</p>
                <a
                  href={`tel:${store.phone.replace(/\s/g, "")}`}
                  className="mt-1 block text-sm text-[#1A3D2E] hover:underline"
                >
                  {store.phone}
                </a>
                <a
                  href={`mailto:${store.email}`}
                  className="block text-sm text-[#1A3D2E] hover:underline"
                >
                  {store.email}
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      <SecondVejleStore what="Du kan også aflevere din telefon, tablet, computer eller konsol til reparation i vores butik i gågaden." />

      {/* Mail-in band */}
      <section className="border-b border-[#E5E5EA] bg-white py-10" aria-labelledby="send-ind">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-6 px-4">
          <div className="max-w-xl">
            <h2 id="send-ind" className="font-display text-xl font-bold text-[#111111]">
              Bor du langt væk? Send din telefon ind
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#6E6E73]">
              Book online og vælg Send ind, så mailer vi en gratis fragtlabel.
              Du afleverer pakken i en pakkeshop, og vi kontakter dig, når
              reparationen er færdig. Garantien er den samme.
            </p>
          </div>
          <Link
            href="/reparation/indsend"
            className="inline-flex items-center gap-2 rounded-full bg-[#1A3D2E] px-7 py-3.5 text-sm font-bold text-white transition-all hover:bg-[#2D6B45] hover-fine:shadow-raised active:shadow-none"
          >
            Se hvordan det virker
          </Link>
        </div>
      </section>

      {/* Prices */}
      {prices.length > 0 && (
        <section className="bg-[#F7F7F8] py-16" aria-labelledby="priser">
          <div className="mx-auto max-w-4xl px-4">
            <div className="mb-8 text-center">
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-[#1A3D2E]">
                Faste priser
              </p>
              <h2
                id="priser"
                className="font-display text-3xl font-bold tracking-tight text-[#111111]"
              >
                Hvad koster det?
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-base text-[#6E6E73]">
                Du vælger selv skærmkvaliteten — fra vores billigste skærm til en
                original. Prisen er fast og inkluderer moms, reservedel og garanti.
              </p>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-[#E5E5EA] bg-white">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead className="bg-[#F7F7F8] text-xs font-semibold text-[#6E6E73]">
                  <tr>
                    <th scope="col" className="px-5 py-3">Model</th>
                    <th scope="col" className="px-5 py-3">Skærm fra</th>
                    <th scope="col" className="px-5 py-3">Original skærm</th>
                    <th scope="col" className="px-5 py-3">Batteri</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5EA]">
                  {prices.map((row) => (
                    <tr key={row.modelSlug}>
                      <th scope="row" className="px-5 py-3 font-semibold text-[#111111]">
                        <Link
                          href={`/reparation/${row.brandSlug}/${row.modelSlug}`}
                          className="hover:text-[#1A3D2E] hover:underline"
                        >
                          {row.modelName}
                        </Link>
                      </th>
                      <td className="px-5 py-3 text-[#111111]">{formatKr(row.screenFrom)}</td>
                      <td className="px-5 py-3 text-[#6E6E73]">{formatKr(row.screenOriginal)}</td>
                      <td className="px-5 py-3 text-[#111111]">{formatKr(row.battery)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className="mt-4 text-center text-sm text-[#6E6E73]">
              Din model er ikke på listen?{" "}
              <Link href="/reparation" className="font-semibold text-[#1A3D2E] hover:underline">
                Se priser på alle modeller
              </Link>
              .
            </p>
            <p className="mt-2 text-center text-sm text-[#6E6E73]">
              Gratis hurtigt tjek ved disken. Fuld diagnose 249 kr.
            </p>
          </div>
        </section>
      )}

      {/* Services grid */}
      <section className="bg-white py-16">
        <div className="mx-auto max-w-4xl px-4">
          <div className="mb-10 text-center">
            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-[#1A3D2E]">
              Vores services
            </p>
            <h2 className="font-display text-3xl font-bold tracking-tight text-[#111111]">
              Hvad kan vi reparere?
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-base text-[#6E6E73]">
              Vi reparerer alle større mærker og modeller, og du kan komme forbi
              uden tidsbestilling.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {SERVICES.map((service) => (
              <div
                key={service.title}
                className="rounded-2xl border border-[#E5E5EA] bg-white p-6"
              >
                <p className="font-display text-base font-bold text-[#111111]">
                  {service.title}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-[#6E6E73]">
                  {service.description}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-10 text-center">
            <Link
              href="/reparation"
              className="inline-flex items-center gap-2 rounded-full bg-[#1A3D2E] px-8 py-3.5 text-sm font-bold text-white transition-all hover:bg-[#2D6B45] hover-fine:shadow-raised active:shadow-none"
            >
              Se alle priser og modeller
            </Link>
          </div>
        </div>
      </section>

      {/* Warranty */}
      <section id="garanti" className="bg-[#F7F7F8] py-16" aria-labelledby="garanti-titel">
        <div className="mx-auto max-w-4xl px-4">
          <div className="mb-10 text-center">
            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-[#1A3D2E]">
              Garanti
            </p>
            <h2
              id="garanti-titel"
              className="font-display text-3xl font-bold tracking-tight text-[#111111]"
            >
              Livstidsgaranti på arbejde og dele
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-base text-[#6E6E73]">
              Vi står ved vores reparationer. Her er vilkårene i klart sprog.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {WARRANTY_TERMS.map((term) => (
              <div key={term.title} className="rounded-2xl border border-[#E5E5EA] bg-white p-6">
                <p className="font-display text-base font-bold text-[#111111]">
                  {term.title}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-[#6E6E73]">{term.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Trust signals */}
      <section className="bg-white py-16">
        <div className="mx-auto max-w-4xl px-4">
          <div className="mb-10 text-center">
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#111111] sm:text-3xl">
              Hvorfor vælge PhoneSpot Vejle?
            </h2>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                title: "Livstidsgaranti",
                description:
                  "Livstidsgaranti på arbejde og dele. Opstår samme fejl igen, reparerer vi uden beregning. Batteriskift har 6 måneders garanti.",
              },
              {
                title: "Hurtig service",
                description:
                  "90 % af skærm- og batteriskift er klar på 30 minutter. Du kan vente i butikken og tage enheden med samme dag.",
              },
              {
                title: "Professionelle teknikere",
                description:
                  "Reparationen udføres i butikken af vores egne teknikere. Du vælger selv kvaliteten på reservedelen, og vi oplyser prisen, inden vi går i gang.",
              },
              {
                title: "Faste priser",
                description:
                  "Ingen skjulte gebyrer. Prisen er fast og inkluderer moms, reservedele og garanti. Vi oplyser prisen, inden reparationen påbegyndes.",
              },
              {
                title: "Gratis hurtigt tjek ved disken",
                description:
                  "Kig forbi uden tidsbestilling. Vi tjekker fejlen gratis ved disken og giver dig en fast pris, før vi går i gang.",
              },
              {
                title: "Midt i gågaden",
                description:
                  "Værkstedet ligger i butikken på Torvegade 1C. Der er 2 timers gratis parkering i Bryggen, få minutters gang væk.",
              },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-[#E5E5EA] p-6"
              >
                <p className="font-display text-base font-bold text-[#111111]">
                  {item.title}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-[#6E6E73]">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <CityCategorySections store="vejle" />

      {/* SEO text */}
      <section className="bg-[#F7F7F8] py-16">
        <div className="mx-auto max-w-3xl space-y-10 px-4">
          <div>
            <h2 className="font-display text-xl font-bold text-[#111111]">
              iPhone-reparation i Vejle
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[#6E6E73]">
              Hos PhoneSpot Vejle tilbyder vi professionel iPhone-reparation
              uden forudgående tidsbestilling. Vi skifter skærme, batterier,
              opladningsporte og meget mere, og 90 % af skærm- og batteriskift er
              klar på 30 minutter. Du vælger selv skærmkvaliteten, fra budget
              til original, og du får livstidsgaranti på arbejde og dele.
            </p>
          </div>

          <div>
            <h2 className="font-display text-xl font-bold text-[#111111]">
              Sådan finder du os i Vejle
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[#6E6E73]">
              PhoneSpot Vejle C ligger på Torvegade 1C i gågaden, 7100 Vejle,
              og værkstedet er i butikken. Der er 2 timers gratis parkering i
              Bryggen. Vi har også butik i Vejle N, {storeNorth.street}. Se
              åbningstider og kontaktinformation øverst på siden.
            </p>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="bg-white py-16">
        <div className="mx-auto max-w-3xl px-4">
          <div className="mb-8 text-center">
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#111111] sm:text-3xl">
              Ofte stillede spørgsmål
            </h2>
          </div>

          <div className="divide-y divide-[#E5E5EA] rounded-2xl border border-[#E5E5EA] bg-white">
            {FAQS.map((faq) => (
              <details key={faq.question} className="group px-6 py-5">
                <summary className="flex cursor-pointer items-center justify-between font-display text-base font-bold text-[#111111]">
                  {faq.question}
                  <svg
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    className="h-5 w-5 shrink-0 text-[#86868B] transition-transform duration-200 group-open:rotate-180"
                    aria-hidden="true"
                  >
                    <path
                      fillRule="evenodd"
                      d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z"
                      clipRule="evenodd"
                    />
                  </svg>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-[#6E6E73]">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Customers from nearby towns */}
      <section className="border-t border-[#E5E5EA] bg-white py-10">
        <div className="mx-auto max-w-3xl px-4 text-sm text-[#6E6E73]">
          <p className="font-semibold text-[#111111]">Kunder fra omegnen</p>
          <p className="mt-2">
            Kommer du fra en af nabobyerne? Se, hvordan du nemmest kommer til
            os:{" "}
            <Link href="/reparation-hedensted" className="font-semibold text-[#1A3D2E] hover:underline">
              Reparation Hedensted
            </Link>
            ,{" "}
            <Link href="/reparation-horsens" className="font-semibold text-[#1A3D2E] hover:underline">
              Reparation Horsens
            </Link>
            ,{" "}
            <Link href="/reparation-kolding" className="font-semibold text-[#1A3D2E] hover:underline">
              Reparation Kolding
            </Link>{" "}
            og{" "}
            <Link href="/reparation-fredericia" className="font-semibold text-[#1A3D2E] hover:underline">
              Reparation Fredericia
            </Link>
            .
          </p>
          <p className="mt-3">
            Mere i butikken:{" "}
            <Link href="/butik/vejle" className="font-semibold text-[#1A3D2E] hover:underline">
              adresse og åbningstider i Vejle
            </Link>
            ,{" "}
            <Link href="/iphones-vejle" className="font-semibold text-[#1A3D2E] hover:underline">
              brugte iPhones i Vejle
            </Link>
            ,{" "}
            <Link href="/baerbare-vejle" className="font-semibold text-[#1A3D2E] hover:underline">
              brugte bærbare i Vejle
            </Link>{" "}
            og{" "}
            <Link href="/saelg-din-enhed/vejle" className="font-semibold text-[#1A3D2E] hover:underline">
              sælg din telefon i Vejle
            </Link>
            .
          </p>
          <p className="mt-3">
            Bor du på Sjælland? Vi har også en butik i{" "}
            <Link href="/reparation-slagelse" className="font-semibold text-[#1A3D2E] hover:underline">
              Reparation Slagelse
            </Link>
            . I Vestjylland finder du{" "}
            <Link href="/reparation-esbjerg" className="font-semibold text-[#1A3D2E] hover:underline">
              Reparation Esbjerg
            </Link>
            .
          </p>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-[#1A3D2E] py-16">
        <div className="mx-auto max-w-3xl px-4 text-center">
          <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
            Klar til at få repareret din enhed?
          </h2>
          <p className="mt-4 text-base text-white/75">
            Book en tid online eller kig forbi som walk-in i gågaden, Torvegade 1C,
            7100 Vejle. Vi er klar til at hjælpe — hurtigt og professionelt.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link
              href="/reparation/booking"
              className="inline-flex items-center gap-2 rounded-full bg-white px-8 py-3.5 text-sm font-bold text-[#1A3D2E] transition-all hover:bg-white/90"
            >
              Book reparation
            </Link>
            <Link
              href="/reparation"
              className="inline-flex items-center gap-2 rounded-full border border-white/40 bg-white/10 px-8 py-3.5 text-sm font-bold text-white backdrop-blur-sm transition-all hover:bg-white/20"
            >
              Se alle priser
            </Link>
          </div>
          <p className="mt-8 text-sm text-white/50">
            {store.name} · {store.street} · {store.zip} {store.city} ·{" "}
            <a
              href={`tel:${store.phone.replace(/\s/g, "")}`}
              className="hover:text-white/80"
            >
              {store.phone}
            </a>
          </p>
        </div>
      </section>
    </>
  );
}
