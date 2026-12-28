import { storeTowns } from "@/lib/store-config";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getAllBrandSlugs,
  getBrandBySlug,
  getBrandHubData,
} from "@/lib/supabase/repairs";
import { JsonLd } from "@/components/seo/json-ld";
import {
  Breadcrumb,
  CityLinks,
  CommonRepairs,
  FaqSection,
  SITE,
  breadcrumbJsonLd,
  faqJsonLd,
  formatKr,
  hubStyles as hub,
  serviceJsonLd,
} from "@/components/repair/brand-hub";
import { ModelGrid, type ModelCardData } from "./model-grid";
import { getHubContent, hasLifetimeWarranty } from "@/lib/repairs/brand-hub-content";
import { fitTitle } from "@/lib/repairs/hub-meta";
import styles from "@/components/repair/repair.module.css";
import { localServiceKeyForBrand } from "@/lib/local-service-pages";
import { getPcBrand } from "@/lib/repairs/pc-catalog";
import { pcHubHeading, pcHubMeta } from "@/lib/repairs/pc-hub-content";
import { PcSeriesList, pcBookingHref } from "@/components/repair/pc-series-list";
import { PC_PHOTOS, PcFacts, PcHero, PcJump, PcSplit } from "@/components/repair/pc-sections";

export const revalidate = 3600;

type Props = { params: Promise<{ brand: string }> };

export async function generateStaticParams() {
  const slugs = await getAllBrandSlugs();
  return slugs.map((brand) => ({ brand }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { brand: brandSlug } = await params;
  const brand = await getBrandBySlug(brandSlug);
  if (!brand) return {};

  // Pc-mærker har ingen listepriser: egen titel og beskrivelse uden "fra"-pris.
  const pcMeta = pcHubMeta(brand.slug);
  if (pcMeta) {
    return {
      ...pcMeta,
      alternates: { canonical: `${SITE}/reparation/${brand.slug}` },
      openGraph: { ...pcMeta, url: `${SITE}/reparation/${brand.slug}`, type: "website" },
    };
  }

  const { fromPrice } = await getBrandHubData(brand.id);
  const content = getHubContent(brand.slug, brand.name, brand.device_type);
  const price = fromPrice ? ` fra ${formatKr(fromPrice)}` : "";
  const title = fitTitle([
    `${content.label}-reparation i ${storeTowns()}${price} | PhoneSpot`,
    `${content.label}-reparation${price} | PhoneSpot`,
    `${content.label}-reparation | PhoneSpot`,
  ]);
  const warranty = content.warrantyLine
    ? content.warrantyLine.charAt(0).toUpperCase() + content.warrantyLine.slice(1)
    : hasLifetimeWarranty(brand.device_type)
      ? "Livstidsgaranti på arbejde og dele."
      : brand.device_type === "appliance"
        ? "12 måneders garanti på dele og arbejde."
        : "Fast pris før vi går i gang.";
  const description = `${content.label}-reparation i ${storeTowns()}${price ? `:${price}` : ""}. ${warranty} Kom forbi uden tid eller send ind med gratis fragtlabel.`;

  return {
    title,
    description: description.length <= 160 ? description : `${content.label}-reparation i ${storeTowns()}${price ? `:${price}` : ""}. ${warranty}`,
    alternates: { canonical: `${SITE}/reparation/${brand.slug}` },
    openGraph: {
      title,
      description,
      url: `${SITE}/reparation/${brand.slug}`,
      type: "website",
    },
  };
}

export default async function BrandPage({ params }: Props) {
  const { brand: brandSlug } = await params;
  const brand = await getBrandBySlug(brandSlug);
  if (!brand) notFound();

  const { models, categories, fromPrice } = await getBrandHubData(brand.id);
  const content = getHubContent(brand.slug, brand.name, brand.device_type);
  const url = `${SITE}/reparation/${brand.slug}`;
  const pcBrand = getPcBrand(brand.slug);

  const modelCards: ModelCardData[] = models.map((model) => ({
    slug: model.slug,
    name: model.name,
    series: model.series,
    cheapestPrice: model.cheapest,
    brandSlug: brand.slug,
    imageUrl: model.image_url,
    deviceType: brand.device_type,
  }));

  const trail = [
    { name: "Reparation", href: "/reparation" },
    { name: brand.name, href: `/reparation/${brand.slug}` },
  ];

  return (
    <div className={styles.shell}>
      <JsonLd data={breadcrumbJsonLd(trail)} />
      <JsonLd
        data={serviceJsonLd({
          name: `${content.label}-reparation`,
          url,
          description: content.answer(fromPrice ? formatKr(fromPrice) : null),
          categories,
        })}
      />
      <JsonLd data={faqJsonLd(content.faqs)} />
      <div className={styles.container}>
        <Breadcrumb trail={[{ name: "Reparation", href: "/reparation" }, { name: brand.name }]} />
        {pcBrand ? (
          <>
            <PcHero
              title={pcHubHeading(brand.slug) ?? `${content.label}-reparation i ${storeTowns()}.`}
              lead={content.answer(null)}
              photo={pcBrand.slug === "stationaer-pc" ? PC_PHOTOS.desktop : PC_PHOTOS.keyboard}
              primary={{ href: pcBookingHref(pcBrand.slug), label: `Book tid til ${pcBrand.label}` }}
              secondary={{ href: "#find-din-model", label: "Vælg din serie" }}
            />
            <PcFacts towns={storeTowns()} />
            <PcJump
              items={[
                { href: "#find-din-model", label: "Serier" },
                { href: "#reparationer", label: "Det reparerer vi" },
                { href: "#by", label: "Butikker" },
                { href: "#faq", label: "Spørgsmål" },
              ]}
            />
          </>
        ) : (
          <header className={styles.header}>
            <span className={styles.eyebrow}>Reparation · {brand.name}</span>
            <h1>{pcHubHeading(brand.slug) ?? `${content.label}-reparation i ${storeTowns()}.`}</h1>
            <p className={hub.answer}>{content.answer(fromPrice ? formatKr(fromPrice) : null)}</p>
            <div className={hub.body}>
              {content.body.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
          </header>
        )}
        <CommonRepairs categories={categories} notes={content.categoryNotes} label={content.label} />
        {pcBrand ? (
          <>
            <PcSeriesList brand={pcBrand} />
            <PcSplit
              photo={pcBrand.slug === "stationaer-pc" ? PC_PHOTOS.store : PC_PHOTOS.opened}
              title={`Godt at vide om ${content.label}.`}
            >
              {content.body.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </PcSplit>
          </>
        ) : (
          <section id="find-din-model" className={styles.section} aria-labelledby="find-model">
            <h2 id="find-model">Find din model</h2>
            <ModelGrid models={modelCards} brandName={brand.name} />
          </section>
        )}
        {content.guides && content.guides.length > 0 && (
          <section className={styles.section} aria-labelledby="guides">
            <h2 id="guides">Guides og relaterede reparationer</h2>
            <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
              {content.guides.map((g) => (
                <li key={g.href}>
                  <Link href={g.href} className={styles.textLink}>
                    {g.label}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        <CityLinks
          label={content.label}
          note={content.cityNote}
          serviceKey={localServiceKeyForBrand(brand.slug)}
        />
        <FaqSection title={`Spørgsmål om ${content.label}-reparation`} faqs={content.faqs} />
        <section className={styles.help}>
          <div>
            <h2>Brug for hjælp til at vælge?</h2>
            <p>
              Vi hjælper med at finde din model og den rette reparation.{" "}
              {content.warrantyLine
                ? `Du får ${content.warrantyLine}`
                : hasLifetimeWarranty(brand.device_type)
                ? "Telefon- og tabletreparationer har livstidsgaranti på arbejde og dele."
                : brand.device_type === "appliance"
                  ? "Apparatreparationer har 12 måneders garanti på dele og arbejde."
                  : "Vilkårene aftales ved den enkelte reparation."}
            </p>
            <Link href="/kontakt">Kontakt os</Link>
          </div>
          <div className={styles.storeLinks}>
            <Link href="/butik/vejle">
              <span>
                <strong>Vejle</strong>
                <small>Find vej og åbningstider</small>
              </span>
              <span aria-hidden="true">→</span>
            </Link>
            <Link href="/butik/slagelse">
              <span>
                <strong>Slagelse</strong>
                <small>Find vej og åbningstider</small>
              </span>
              <span aria-hidden="true">→</span>
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
