import type { Metadata } from "next";
import { storeBySlug } from "@/lib/store-config";
import { LocalCityPage } from "../_components/LocalCityPage";

export const metadata: Metadata = {
  title: "Beskyttelsesglas i Esbjerg · gratis montering · PhoneSpot",
  description: "Beskyttelsesglas i Esbjerg. Få hjælp til valg og gratis montering ved køb hos PhoneSpot i Esbjerg Storcenter. Se adresse og åbningstider.",
  alternates: { canonical: "/beskyttelsesglas/esbjerg" },
};

export default function EsbjergPage() {
  return <LocalCityPage store={storeBySlug("esbjerg")} heroImage="/spot/hero.png" />;
}
