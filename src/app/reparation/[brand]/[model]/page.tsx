import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";

import { JsonLd } from "@/components/seo/json-ld";
import { STORES, notYetOpenStores, openedStoreIds, repairPagePath, storeTown, storeTowns } from "@/lib/store-config";
import Image from "next/image";
import { DeviceImage } from "@/components/repair/device-image";
import { RepairCart } from "@/components/repair/repair-cart";
import { RepairPriceTable } from "@/components/repair/repair-price-table";
import { RepairStoreFinder } from "@/components/repair/repair-store-finder";
import { RepairUpsell } from "@/components/repair/repair-upsell";
import { getModelUpsell } from "@/lib/product/model-accessories";
import { accessoryModelSlug } from "@/lib/product/accessory-models";
import { StorstromInsuranceTeaser } from "@/components/ui/storstrom-insurance-teaser";
import styles from "@/components/repair/repair.module.css";
import sectionStyles from "@/components/repair/model-sections.module.css";
import {
  getBrandBySlug,
  getModelBySlug,
  getServicesByModel,
  getAllModelSlugs,
} from "@/lib/supabase/repairs";
import { countsTowardFromPrice } from "@/lib/repairs/from-price";
import { fitTitle } from "@/lib/repairs/hub-meta";
import { BLACK_NOVEMBER, isBlackNovember } from "@/lib/campaign/black-november";
import { sellLinkForRepairModel } from "@/lib/sell-links";
import { consolePricesFrom, getConsoleModelPage } from "@/lib/repairs/console-model-content";
import { buildRepairModelAnswer } from "@/lib/repairs/model-answer";
import { getPcModelPage } from "@/lib/repairs/pc-hub-content";
import { PC_OTHER_MODEL_SLUG } from "@/lib/repairs/pc-catalog";
import { modelNumbersFor } from "@/lib/repairs/model-numbers";
import { PcServiceList } from "@/components/repair/pc-service-list";
import { pcBookingHref } from "@/components/repair/pc-series-list";
import { PC_PHOTOS, PcFacts } from "@/components/repair/pc-sections";
import pc from "@/components/repair/pc.module.css";

export const revalidate = 3600;

type Props = {
  params: Promise<{ brand: string; model: string }>;
};

export async function generateStaticParams() {
  const slugs = await getAllModelSlugs();
  return slugs.map(({ brand, model }) => ({ brand, model }));
}

const isPhoneLike = (deviceType: string) =>
  deviceType === "smartphone" || deviceType === "tablet" || deviceType === "watch";

/** Titel- og tekstvarianter, så konsol og apparat aldrig lover skærm/batteri. */
function metaCopy(deviceType: string): { topics: string; soon: string } {
  if (isPhoneLike(deviceType)) {
    return { topics: "Skærmskift, batteriskift og mere", soon: "skærmskift og batteriskift" };
  }
  if (deviceType === "appliance") {
    return { topics: "Fejlsøgning, batteri og reparation", soon: "reparation" };
  }
  return { topics: "Reparation og fejlsøgning", soon: "reparation" };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { brand: brandSlug, model: modelSlug } = await params;
  const brand = await getBrandBySlug(brandSlug);
  if (!brand) return {};
  const model = await getModelBySlug(brand.id, modelSlug);
  if (!model) return {};

  const allServices = await getServicesByModel(model.id);
  const cheapest = allServices
    .filter((s) => countsTowardFromPrice(s))
    .sort((a, b) => a.price_dkk - b.price_dkk)[0];

  // Konsoller har egen titel og beskrivelse pr. model, så PS5, PS5 Digital og
  // PS5 Pro ikke konkurrerer med den samme skabelontekst.
  const consolePage =
    brand.device_type === "console"
      ? getConsoleModelPage(model.slug, consolePricesFrom(allServices))
      : null;
  // Pc-serier har egen titel og beskrivelse uden pris. Har serien fået
  // listepriser, bruges den almindelige prisside nedenfor.
  const pcPage = cheapest ? null : getPcModelPage(brand.slug, model.slug);
  const customPage = consolePage ?? pcPage;
  if (customPage) {
    const url = `https://phonespot.dk/reparation/${brand.slug}/${model.slug}`;
    return {
      title: customPage.title,
      description: customPage.description,
      alternates: { canonical: url },
      // Opsamlingsmodellen ("Anden Lenovo-model") er kun til booking.
      ...(pcPage && model.slug === PC_OTHER_MODEL_SLUG && { robots: { index: false, follow: true } }),
      openGraph: {
        title: customPage.title,
        description: customPage.description,
        url,
        type: "website",
      },
    };
  }

  // Helt nye modeller oprettes uden services, så siden kan indekseres fra
  // lanceringsdagen — titlen må ikke love en pris, der ikke findes endnu.
  const copy = metaCopy(brand.device_type);
  if (!cheapest) {
    return {
      title: isPhoneLike(brand.device_type)
        ? `${model.name} Reparation — Skærmskift & Batteriskift | PhoneSpot`
        : `${model.name} reparation i ${storeTowns()} | PhoneSpot`,
      description: `${model.name} reparation hos PhoneSpot i ${storeTowns()}. Priser på ${copy.soon} offentliggøres snart — kontakt os for en vurdering allerede i dag.`,
      alternates: {
        canonical: `https://phonespot.dk/reparation/${brand.slug}/${model.slug}`,
      },
    };
  }

  // Titler over ca. 60 tegn bliver klippet i Google, så den lokale del og
  // prisen forsvinder. Vælg den længste variant, der kan stå fuldt ud.
  const from = `fra ${cheapest.price_dkk.toLocaleString("da-DK")} kr.`;
  const numbers = modelNumbersFor(brand.slug, model.slug);
  return {
    title: fitTitle([
      `${model.name} reparation i ${storeTowns()} — ${from} | PhoneSpot`,
      `${model.name} reparation i ${storeTowns()} — ${from}`,
      `${model.name} reparation ${from} | PhoneSpot`,
    ]),
    description: `${model.name}${numbers.length ? ` (${numbers.join(", ")})` : ""} reparation i ${storeTowns()}. ${copy.topics} fra ${cheapest.price_dkk.toLocaleString("da-DK")} kr. Se priser og oplysninger om hver reparation hos PhoneSpot.`,
    alternates: {
      canonical: `https://phonespot.dk/reparation/${brand.slug}/${model.slug}`,
    },
  };
}

export default async function ModelPricePage({ params }: Props) {
  const { brand: brandSlug, model: modelSlug } = await params;

  const brand = await getBrandBySlug(brandSlug);
  if (!brand) notFound();

  const model = await getModelBySlug(brand.id, modelSlug);
  if (!model) notFound();

  const [services, upsell] = await Promise.all([
    getServicesByModel(model.id),
    getModelUpsell(model.name),
  ]);
  const paidServices = services.filter((s) => countsTowardFromPrice(s));
  const cheapest =
    paidServices.length > 0
      ? Math.min(...paidServices.map((s) => s.price_dkk))
      : null;

  // Tillidslinjen bygger på modellens egne data, så den aldrig lover mere end
  // reparationerne faktisk har: garanti fra warranty_info, tid fra estimated_minutes.
  const repairs = services.filter((s) => s.slug !== "diagnostik");
  const isConsole = brand.device_type === "console";
  const consolePage = isConsole
    ? getConsoleModelPage(model.slug, consolePricesFrom(services))
    : null;
  // Pc-serie uden listepriser: egen tekst og en liste, der sender til booking.
  const pcPage =
    paidServices.length === 0 ? getPcModelPage(brand.slug, model.slug) : null;
  const customPage = consolePage ?? pcPage;
  const sellLink = sellLinkForRepairModel(brand.slug, model.slug, model.name);
  const lifetimeCount = repairs.filter((s) =>
    s.warranty_info?.toLocaleLowerCase("da-DK").includes("livstid"),
  ).length;
  const minutes = repairs
    .map((s) => s.estimated_minutes ?? 0)
    .filter((m) => m > 0);
  const twelveMonthCount = repairs.filter((s) =>
    s.warranty_info?.toLocaleLowerCase("da-DK").includes("12 måneders garanti"),
  ).length;
  const trust = [
    // Kun selve konsollerne (ikke controllere), hvor 2 års garanti er besluttet.
    consolePage && {
      title: "2 års garanti",
      text: "På konsolreparation",
    },
    twelveMonthCount > 0 && {
      title: "12 mdr. garanti",
      text:
        twelveMonthCount === repairs.length
          ? "På dele og arbejde"
          : "På de fleste reparationer",
    },
    lifetimeCount > 0 && {
      title: "Livstidsgaranti",
      text:
        lifetimeCount === repairs.length
          ? "På arbejde og dele"
          : "På de fleste reparationer",
    },
    minutes.length > 0 && {
      title:
        Math.min(...minutes) === Math.max(...minutes)
          ? "Ca. " + minutes[0] + " min."
          : Math.min(...minutes) + "–" + Math.max(...minutes) + " min.",
      text: "Forventet tid pr. reparation",
    },
    {
      title: "Gratis hurtigt tjek",
      text: "Ved disken i butikken",
    },
    {
      title: "Anmeldelser",
      text: "Læs dem på Trustpilot",
      href: "https://dk.trustpilot.com/review/phonespot.dk",
    },
  ].filter(Boolean) as { title: string; text: string; href?: string }[];

  const openStores = openedStoreIds().map((id) => STORES[id]);
  const storeCities = [...new Set(openStores.map((store) => storeTown(store)))];
  // Svar-først og FAQ pr. model ud fra prislisten (konsoller har egen tekst).
  const modelNumbers = modelNumbersFor(brand.slug, model.slug);
  const modelAnswer = customPage
    ? null
    : buildRepairModelAnswer({
        modelName: model.name,
        deviceType: brand.device_type,
        services,
        // Vejle først: hovedbutikken og den by, folk oftest søger på.
        storeCities,
      });
  const campaignActive = isBlackNovember();
  // Heroens pris skal matche det, folk kommer for: skærm og batteri, ikke den
  // billigste softwareydelse.
  const fromPriceOf = (pattern: RegExp) => {
    const prices = paidServices
      .filter((s) => pattern.test(((s.service_category ?? "") + " " + s.slug).toLocaleLowerCase("da-DK")))
      .map((s) => s.price_dkk);
    return prices.length ? Math.min(...prices) : null;
  };
  const anchorPrices = consolePage
    ? consolePage.anchors
    : [
        { label: "Skærm", price: fromPriceOf(/sk(æ|ae)rm/) },
        { label: "Batteri", price: fromPriceOf(/batteri/) },
      ].filter((a): a is { label: string; price: number } => a.price != null);
  const finderStores = openStores.map((store) => ({
    slug: store.slug,
    name: store.name,
    label: store.label,
    city: store.city,
    street: store.street,
    zip: store.zip,
    mall: store.mall,
    phone: store.phone,
    href: repairPagePath(store),
    mapsUrl: store.googleMapsUrl,
    hours: store.hours,
    coordinates: store.coordinates,
  }));
  const upcomingStores = notYetOpenStores().map((store) => ({
    slug: store.slug,
    label: store.label,
    place: store.mall ?? store.street,
    opens: store.opens,
  }));

  // Reparationerne udføres i alle åbne butikker, så schemaet beskriver ydelsen
  // med dem alle som udbyder i stedet for at binde modelsiden til én adresse.
  const providers = openStores.map((store) => ({
    "@type": "ElectronicsRepair",
    name: store.name,
    telephone: store.phone,
    url: `https://phonespot.dk${repairPagePath(store)}`,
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
  }));

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Service",
    name: `${model.name} reparation`,
    url: `https://phonespot.dk/reparation/${brand.slug}/${model.slug}`,
    ...(customPage
      ? { description: customPage.answer }
      : modelAnswer && { description: modelAnswer.answer }),
    serviceType: brand.device_type === "appliance" ? "Reparation af husholdningsapparater" : brand.device_type === "console" ? "Konsolreparation" : brand.device_type === "laptop" ? "Computerreparation" : "Mobilreparation",
    provider: providers,
    areaServed: storeCities,
    // Uden services ville kataloget være tomt — udelad det, så schemaet
    // stadig validerer på "priser kommer snart"-sider.
    ...(paidServices.length > 0 && {
      hasOfferCatalog: {
        "@type": "OfferCatalog",
        name: `${model.name} Reparation`,
        itemListElement: paidServices.map((s) => ({
          "@type": "Offer",
          itemOffered: { "@type": "Service", name: s.name },
          price: s.price_dkk,
          priceCurrency: "DKK",
        })),
      },
    }),
  };

  // FAQPage kun, hvor spørgsmålene er skrevet til modellen og står synligt på siden.
  const pageFaqs = customPage ? customPage.faqs : modelAnswer?.faqs ?? null;
  const faqJsonLd = pageFaqs && {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: pageFaqs.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: { "@type": "Answer", text: f.answer },
    })),
  };

  return (
    <div className={styles.shell}>
      <JsonLd data={jsonLd} />
      {faqJsonLd && <JsonLd data={faqJsonLd} />}
      <div className={styles.container}>
        <nav aria-label="Brødkrumme" className={styles.breadcrumb}>
          <ol>
            <li>
              <Link href="/">Forside</Link>
            </li>
            <li aria-hidden="true">/</li>
            <li>
              <Link href="/reparation">Reparation</Link>
            </li>
            <li aria-hidden="true">/</li>
            <li>
              <Link href={"/reparation/" + brand.slug}>{brand.name}</Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page">{model.name}</li>
          </ol>
        </nav>
        <header className={styles.header}>
          <div className={pcPage ? pc.seriesTop : styles.modelHeader}>
            {model.image_url && (
              <div className={styles.modelHeaderPhoto}>
                <DeviceImage
                  brandSlug={brand.slug}
                  deviceType={brand.device_type}
                  imageUrl={model.image_url}
                  modelName={model.name}
                  className="h-full w-full"
                />
              </div>
            )}
            <div>
              <span className={styles.eyebrow}>
                {customPage ? customPage.eyebrow : "Reparation hos PhoneSpot"}
              </span>
              <h1>{customPage ? customPage.h1 : model.name}</h1>
              {modelNumbers.length > 0 && (
                <span className={styles.modelNumberLine}>
                  {modelNumbers.length === 1 ? "Modelnummer" : "Modelnumre"}: {modelNumbers.join(", ")}
                </span>
              )}
              <p>
                {customPage
                  ? customPage.answer
                  : modelAnswer
                    ? modelAnswer.answer
                    : "Vælg, hvad vi skal hjælpe med. Se den konkrete pris og oplysninger om reservedelen, før du booker."}
              </p>
              <div className={styles.priceLine}>
                {anchorPrices.length > 0 ? (
                  anchorPrices.map((a) => (
                    <span key={a.label}>
                      {a.label} fra {a.price.toLocaleString("da-DK")} kr.
                    </span>
                  ))
                ) : (
                  <span>
                    {cheapest
                      ? "Fra " + cheapest.toLocaleString("da-DK") + " kr."
                      : pcPage
                        ? "Fast pris efter tjek"
                        : "Priser kommer snart"}
                  </span>
                )}
                <span>{storeCities.join(" og ")}</span>
              </div>
              {campaignActive && paidServices.length > 0 && (
                <p className={styles.heroCampaign}>
                  <strong>Black November:</strong> {BLACK_NOVEMBER.repairPercent} % på alle
                  reparationer til og med 30. november.
                </p>
              )}
              {pcPage && (
                <Link href={pcBookingHref(brand.slug, model.slug)} className={pc.bookButton}>
                  Book tid til {model.name}
                </Link>
              )}
            </div>
            {pcPage && (
              <div className={pc.seriesPhoto}>
                <Image
                  src={(brand.slug === "stationaer-pc" ? PC_PHOTOS.desktop : PC_PHOTOS.opened).src}
                  alt={(brand.slug === "stationaer-pc" ? PC_PHOTOS.desktop : PC_PHOTOS.opened).alt}
                  fill
                  priority
                  sizes="(max-width: 900px) 100vw, 520px"
                />
              </div>
            )}
          </div>
          {services.length > 0 && pcPage && <PcFacts towns={storeTowns()} />}
          {services.length > 0 && !pcPage && (
            <ul className={sectionStyles.trustLine} aria-label="Derfor PhoneSpot">
              {trust.map((item) => (
                <li key={item.title}>
                  <strong>{item.title}</strong>
                  {item.href ? (
                    <a href={item.href} target="_blank" rel="noopener noreferrer">
                      {item.text}
                    </a>
                  ) : (
                    <span>{item.text}</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </header>
        <section
          id="reparationer"
          className={styles.section}
          aria-label="Reparationer og priser"
        >
          {services.length === 0 ? (
            <div className={styles.empty}>
              <h2>Priser kommer snart</h2>
              <p>
                Vi har endnu ikke offentliggjort reparationspriser til{" "}
                {model.name}. Kontakt os, så hjælper vi med at vurdere fejlen og
                mulighederne.
              </p>
              <Link href="/kontakt">Kontakt os om {model.name}</Link>
              <p className="mt-5">
                <Link href={"/reparation/" + brand.slug}>
                  Se alle {brand.name}-modeller
                </Link>
              </p>
            </div>
          ) : pcPage ? (
            <PcServiceList
              services={services.map((s) => ({
                slug: s.slug,
                name: s.name,
                description: s.description,
                info_note: s.info_note,
              }))}
              brandSlug={brand.slug}
              modelSlug={model.slug}
              modelName={model.name}
            />
          ) : (
            <RepairCart
              services={services.map((s) => ({
                id: s.id,
                name: s.name,
                slug: s.slug,
                price_dkk: s.price_dkk,
                estimated_minutes: s.estimated_minutes,
                description: s.description,
                warranty_info: s.warranty_info,
                includes: s.includes,
                quality_tier: s.quality_tier,
                service_category: s.service_category,
                info_note: s.info_note,
              }))}
              brandSlug={brand.slug}
              brandName={brand.name}
              modelSlug={model.slug}
              modelName={model.name}
              deviceType={brand.device_type}
              campaignActive={campaignActive}
            />
          )}
        </section>
        <RepairUpsell
          modelName={model.name}
          items={upsell}
          allHref={"/tilbehoer?model=" + accessoryModelSlug(model.name)}
        />
        {services.length > 0 && !pcPage && (
          <RepairPriceTable
            modelName={model.name}
            services={services.map((s) => ({
              id: s.id,
              name: s.name,
              slug: s.slug,
              price_dkk: s.price_dkk,
              estimated_minutes: s.estimated_minutes,
              warranty_info: s.warranty_info,
              quality_tier: s.quality_tier,
              service_category: s.service_category,
            }))}
          />
        )}
        {customPage && (
          <section className={styles.section} aria-labelledby="om-reparationen">
            <h2 id="om-reparationen">{customPage.aboutHeading}</h2>
            <div className="max-w-[680px] space-y-4 text-[15px] leading-relaxed text-[#444449]">
              {customPage.about.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
            <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm">
              {customPage.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className={styles.textLink}>
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        <p className="py-6 text-sm">
          <Link href={"/reparation/" + brand.slug} className="font-semibold text-[#1A3D2E] underline underline-offset-4">
            Se alle {brand.name}-reparationer
          </Link>
        </p>
        {sellLink && (
          <p className="pb-6 text-sm">
            Er reparationen ikke pengene værd? Vi køber også {model.name}, virkende eller defekt.{" "}
            <Link href={sellLink.href} className="font-semibold text-[#1A3D2E] underline underline-offset-4">
              {sellLink.label}
            </Link>
          </p>
        )}
        <RepairStoreFinder
          modelName={model.name}
          stores={finderStores}
          upcoming={upcomingStores}
        />
        {customPage ? (
          <section className={styles.faq}>
            <h2>Spørgsmål om {customPage.h1.split(":")[0]}</h2>
            <div>
              {customPage.faqs.map((f) => (
                <details key={f.question}>
                  <summary>{f.question}</summary>
                  <p>{f.answer}</p>
                </details>
              ))}
            </div>
          </section>
        ) : modelAnswer ? (
          <section className={styles.faq}>
            <h2>Spørgsmål om {model.name} reparation</h2>
            <div>
              {modelAnswer.faqs.map((f) => (
                <details key={f.question}>
                  <summary>{f.question}</summary>
                  <p>{f.answer}</p>
                </details>
              ))}
            </div>
          </section>
        ) : (
        <section className={styles.faq}>
          <h2>Inden du afleverer.</h2>
          <div>
            <details>
              <summary>Hvor lang tid tager reparationen?</summary>
              <p>
                Det forventede tidsforbrug står ved reparationen, når det er
                oplyst. Tid og tilgængelighed afhænger af fejlen og
                reservedelen. Kontakt butikken, hvis du har brug for at afklare
                tiden.
              </p>
            </details>
            <details>
              <summary>Hvad gælder for garanti?</summary>
              <p>
                {brand.device_type === "appliance"
                  ? "Reparation af husholdningsapparater har 12 måneders garanti på dele og arbejde."
                  : brand.device_type === "console"
                    ? "Garantivilkårene oplyses ved den enkelte reparation, før vi går i gang."
                    : "Telefon- og tabletreparationer har livstidsgaranti på arbejde og dele, og vandskade har 3 måneders garanti."}{" "}Se også{" "}
                <Link className={styles.textLink} href="/handelsbetingelser">
                  vores reparationsbetingelser
                </Link>
                .
              </p>
            </details>
            {brand.device_type !== "appliance" && (
              <details>
                <summary>Skal jeg tage backup?</summary>
                <p>
                  Vi anbefaler, at du tager en backup af dine data inden
                  reparationen.
                </p>
              </details>
            )}
          </div>
        </section>
        )}
        {brand.device_type !== "appliance" && (
          <div className={styles.section}>
            <StorstromInsuranceTeaser variant="repair" />
          </div>
        )}
      </div>
    </div>
  );
}
