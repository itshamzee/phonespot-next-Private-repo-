import { SellCityPage, sellCityMetadata } from "@/components/sell-device/sell-city-page";

export const metadata = sellCityMetadata("esbjerg");

export default function SellInEsbjergPage() {
  return <SellCityPage slug="esbjerg" />;
}
