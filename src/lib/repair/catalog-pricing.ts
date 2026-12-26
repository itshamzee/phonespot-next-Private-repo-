import type { SupabaseClient } from "@supabase/supabase-js";
import {
  discountPercentForServiceCount,
  type BookingDevice,
} from "./booking-devices";
import { isQuoteBookable } from "@/lib/repairs/quote-only";
import type { DeviceType } from "@/lib/supabase/types";

// Priser og rabat kommer ALTID fra databasen. Klienten sender kun, hvilke
// services (id) den vil have, på hvilken model. Alt andet (pris, total, rabat)
// ignoreres, så en kunde ikke kan betale 1 kr. ved at pille i requesten.

type CatalogRow = {
  id: string;
  name: string;
  price_dkk: number;
  active: boolean;
  repair_models: ModelRef | ModelRef[] | null;
};
type BrandRef = { device_type: DeviceType | null };
type ModelRef = { name: string; repair_brands?: BrandRef | BrandRef[] | null };

const norm = (s: string) => s.trim().toLowerCase();

export type CatalogResult =
  | { ok: true; devices: BookingDevice[]; discountPercent: number; serviceCount: number }
  | { ok: false; error: string };

export async function priceFromCatalog(
  supabase: SupabaseClient,
  devices: BookingDevice[],
  // Kun booking uden onlinebetaling må indeholde reparationer uden listepris.
  // Betalingsruten kalder uden flaget og afviser dem derfor altid.
  opts: { allowQuoteOnly?: boolean } = {},
): Promise<CatalogResult> {
  if (devices.length === 0 || devices.some((d) => d.selected_services.length === 0)) {
    return { ok: false, error: "Mindst én service skal vælges" };
  }
  const ids = [...new Set(devices.flatMap((d) => d.selected_services.map((s) => s.id ?? "")))];
  if (ids.some((id) => !id)) return { ok: false, error: "Ukendt service" };

  const { data, error } = await supabase
    .from("repair_services")
    .select("id, name, price_dkk, active, repair_models(name, repair_brands(device_type))")
    .in("id", ids);
  if (error) {
    console.error("[repairs] service lookup failed:", error);
    return { ok: false, error: "Kunne ikke hente priser. Prøv igen senere." };
  }
  const byId = new Map((data as unknown as CatalogRow[] | null ?? []).map((r) => [r.id, r]));

  let serviceCount = 0;
  const out: BookingDevice[] = [];
  for (const device of devices) {
    const seen = new Set<string>();
    const services = [];
    for (const requested of device.selected_services) {
      const id = requested.id as string;
      const row = byId.get(id);
      if (!row || !row.active) return { ok: false, error: "Ukendt eller utilgængelig service" };
      if (seen.has(id)) return { ok: false, error: "Samme service er valgt flere gange" };
      seen.add(id);
      const model = Array.isArray(row.repair_models) ? row.repair_models[0] : row.repair_models;
      if (!model || norm(model.name) !== norm(device.device_model)) {
        return { ok: false, error: `Servicen hører ikke til ${device.device_model}` };
      }
      const price = Number(row.price_dkk);
      if (!Number.isFinite(price) || price < 0) return { ok: false, error: "Ugyldig pris" };
      if (!(price > 0)) {
        const brand = Array.isArray(model.repair_brands) ? model.repair_brands[0] : model.repair_brands;
        if (!opts.allowQuoteOnly || !isQuoteBookable(price, brand?.device_type ?? null)) {
          return {
            ok: false,
            error: `${row.name} har ingen fast pris og kan ikke bookes her. Kontakt os, så finder vi en pris.`,
          };
        }
      }
      if (price !== requested.price_dkk) {
        console.warn("[repairs] client price differs from catalog, using catalog:", id, requested.price_dkk, price);
      }
      services.push({ id, name: row.name, price_dkk: price });
    }
    // Mængderabatten tæller kun reparationer med en listepris. Et computertjek
    // uden pris (price_dkk 0) udløser ikke rabat på de øvrige linjer.
    serviceCount += services.filter((s) => s.price_dkk > 0).length;
    out.push({
      ...device,
      selected_services: services,
      service_type: services.map((s) => s.name).join(", "),
    });
  }

  return {
    ok: true,
    devices: out,
    serviceCount,
    discountPercent: discountPercentForServiceCount(serviceCount),
  };
}
