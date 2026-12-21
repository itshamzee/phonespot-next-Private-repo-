import type { Metadata } from "next";
import { BesoegPage } from "@/components/besoeg/besoeg-page";

export const metadata: Metadata = {
  title: "PhoneSpot Vejle C (Gågade) | Ny butik på Torvegade 1C",
  description:
    "Besøg PhoneSpot på gågaden i Vejle, Torvegade 1C. Brugte iPhones, iPads og bærbare med 36 måneders garanti, covers og beskyttelsesglas.",
  alternates: { canonical: "https://phonespot.dk/besoeg-vejle-gaagade" },
  robots: { index: false, follow: true },
};

// Åbningstilbuddene forsvinder selv efter 1. januar; siden bygges om hver time.
export const revalidate = 3600;

export default function BesoegVejleGaagadePage() {
  return <BesoegPage slug="vejle-gaagade" />;
}
