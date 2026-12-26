import Link from "next/link";
import hub from "@/components/repair/brand-hub.module.css";
import { QUOTE_ONLY_LABEL } from "@/lib/repairs/quote-only";
import {
  PC_OTHER_MODEL_SLUG,
  otherModelName,
  pcServicesFor,
  type PcBrand,
} from "@/lib/repairs/pc-catalog";

/** Booking med mærke, serie og evt. reparation valgt på forhånd. */
export function pcBookingHref(brandSlug: string, modelSlug?: string, serviceSlug?: string): string {
  const params = new URLSearchParams({ brand: brandSlug });
  if (modelSlug) params.set("model", modelSlug);
  if (serviceSlug) params.set("service", serviceSlug);
  return `/reparation/booking?${params.toString()}`;
}

/**
 * Serielisten på et pc-mærkes side. Pc-serier har ingen produktbilleder og
 * ingen listepriser, så de vises som rækker i stedet for modelgitteret.
 */
export function PcSeriesList({ brand }: { brand: PcBrand }) {
  return (
    <>
      <section id="find-din-model" className={hub.block} aria-labelledby="serier">
        <div>
          <h2 id="serier">Vælg din serie</h2>
          <p>
            Der findes for mange modeller til en fast prisliste. Vælg serien, så
            ser du, hvad vi kan lave, og kan booke en tid.
          </p>
          <p className={hub.linkLine}>
            <Link href={pcBookingHref(brand.slug)}>Book tid til {brand.label}</Link>
          </p>
        </div>
        <ul className={hub.rows}>
          {brand.series.map((series) => (
            <li key={series.slug}>
              <Link href={`/reparation/${brand.slug}/${series.slug}`}>
                <strong>{series.name}</strong>
              </Link>
              <span className={hub.price}>{QUOTE_ONLY_LABEL}</span>
              <p>{series.summary}</p>
            </li>
          ))}
          <li>
            <Link href={`/reparation/${brand.slug}/${PC_OTHER_MODEL_SLUG}`}>
              <strong>{otherModelName(brand)}</strong>
            </Link>
            <span className={hub.price}>{QUOTE_ONLY_LABEL}</span>
            <p>Står din serie ikke på listen, eller er du i tvivl? Vælg denne.</p>
          </li>
        </ul>
      </section>
      <section className={hub.block} aria-labelledby="det-laver-vi">
        <div>
          <h2 id="det-laver-vi">Det reparerer vi</h2>
          <p>{brand.findModel}</p>
        </div>
        <ul className={hub.rows}>
          {pcServicesFor(brand.slug).map((service) => (
            <li key={service.slug}>
              <strong>{service.name}</strong>
              <span className={hub.price}>{QUOTE_ONLY_LABEL}</span>
              <p>{service.description}</p>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
