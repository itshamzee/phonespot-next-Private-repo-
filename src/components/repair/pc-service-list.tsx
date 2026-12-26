import Link from "next/link";
import hub from "@/components/repair/brand-hub.module.css";
import { QUOTE_ONLY_LABEL } from "@/lib/repairs/quote-only";
import { pcBookingHref } from "@/components/repair/pc-series-list";

type Service = {
  slug: string;
  name: string;
  description: string | null;
  info_note: string | null;
};

/**
 * Reparationerne på en pc-serie. Ingen listepriser og derfor ingen kurv:
 * hver række sender til booking med mærke, serie og reparation valgt.
 */
export function PcServiceList({
  services,
  brandSlug,
  modelSlug,
  modelName,
}: {
  services: Service[];
  brandSlug: string;
  modelSlug: string;
  modelName: string;
}) {
  return (
    <div className={hub.block} style={{ borderTop: 0 }}>
      <div>
        <h2>Hvad er der galt?</h2>
        <p>
          Vælg det, der passer bedst, og book en tid. Vi ser på computeren ved
          disken og giver dig en fast pris, før vi går i gang.
        </p>
        <p className={hub.linkLine}>
          <Link href={pcBookingHref(brandSlug, modelSlug)}>Book tid til {modelName}</Link>
        </p>
      </div>
      <ul className={hub.rows}>
        {services.map((service) => (
          <li key={service.slug}>
            <strong>{service.name}</strong>
            <span className={hub.price}>{QUOTE_ONLY_LABEL}</span>
            {service.description && <p>{service.description}</p>}
            {service.info_note && <p>{service.info_note}</p>}
            <p className={hub.linkLine} style={{ marginTop: 4 }}>
              <Link href={pcBookingHref(brandSlug, modelSlug, service.slug)}>
                Book {service.name.charAt(0).toLocaleLowerCase("da-DK") + service.name.slice(1)}
              </Link>
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
