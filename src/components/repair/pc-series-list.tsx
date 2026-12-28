import Link from "next/link";
import pc from "@/components/repair/pc.module.css";
import { PcPart, PcRepairs, PcTiles } from "@/components/repair/pc-sections";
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
 * Serierne og reparationerne på et pc-mærkes side. Pc-serier har ingen
 * produktbilleder og ingen listepriser, så de vises som fliser med en linje
 * om, hvilke modeller der hører under.
 */
export function PcSeriesList({ brand }: { brand: PcBrand }) {
  return (
    <>
      <PcPart
        id="find-din-model"
        title="Vælg din serie"
        intro="Der findes for mange modeller til en fast prisliste. Vælg serien, så ser du, hvad vi kan lave, og kan booke en tid."
      >
        <PcTiles
          wide
          tiles={[
            ...brand.series.map((series) => ({
              href: `/reparation/${brand.slug}/${series.slug}`,
              name: series.name,
              text: series.summary,
            })),
            {
              href: `/reparation/${brand.slug}/${PC_OTHER_MODEL_SLUG}`,
              name: otherModelName(brand),
              text: "Står din serie ikke på listen, eller er du i tvivl? Vælg denne.",
            },
          ]}
        />
      </PcPart>
      <PcPart
        id="reparationer"
        title="Det reparerer vi"
        intro={`${QUOTE_ONLY_LABEL} på alle reparationer. ${brand.findModel}`}
      >
        <PcRepairs
          repairs={pcServicesFor(brand.slug).map((service) => ({
            slug: service.slug,
            name: service.name,
            description: service.description,
          }))}
        />
        <Link href={pcBookingHref(brand.slug)} className={pc.bookButton}>
          Book tid til {brand.label}
        </Link>
      </PcPart>
    </>
  );
}
