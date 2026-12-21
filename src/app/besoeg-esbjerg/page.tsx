import type { Metadata } from "next";
import { BesoegPage } from "@/components/besoeg/besoeg-page";

export const metadata: Metadata = {
  title: "PhoneSpot Esbjerg | Ny butik i Esbjerg Storcenter",
  description:
    "Besøg PhoneSpot i Esbjerg Storcenter, Gl. Vardevej 230. Brugte iPhones, iPads og bærbare med 36 måneders garanti, covers og beskyttelsesglas.",
  alternates: { canonical: "https://phonespot.dk/besoeg-esbjerg" },
  robots: { index: false, follow: true },
};

// Åbningstilbuddene forsvinder selv efter 3. januar; siden bygges om hver time.
export const revalidate = 3600;

export default function BesoegEsbjergPage() {
  return <BesoegPage slug="esbjerg" />;
}
