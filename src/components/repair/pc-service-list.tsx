import Link from "next/link";
import pc from "@/components/repair/pc.module.css";
import { PcPart, PcRepairs } from "@/components/repair/pc-sections";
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
    <PcPart
      id="hvad-er-der-galt"
      title="Hvad er der galt?"
      intro="Vælg det, der passer bedst, og book en tid. Vi ser på computeren ved disken og giver dig en fast pris, før vi går i gang."
    >
      <PcRepairs
        repairs={services.map((service) => ({
          slug: service.slug,
          name: service.name,
          description: service.description,
          note: service.info_note,
          bookHref: pcBookingHref(brandSlug, modelSlug, service.slug),
        }))}
      />
      <Link href={pcBookingHref(brandSlug, modelSlug)} className={pc.bookButton}>
        Book tid til {modelName}
      </Link>
    </PcPart>
  );
}
