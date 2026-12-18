import { staffScopeForPage } from "@/lib/auth/store-scope-page";
import { SCOPE_LABELS, isOwner, normalizeScopeSlug, staffStoreSlug, type ScopeSlug } from "@/lib/auth/store-scope";
import { loadLocationIndex } from "@/lib/auth/store-scope-server";
import { createServerClient } from "@/lib/supabase/client";
import { PriceTagStudio, type TagDeviceOption } from "@/components/admin/prisskilte/price-tag-studio";

export const dynamic = "force-dynamic";

type Row = {
  id: string;
  barcode: string | null;
  grade: string | null;
  condition_notes: string | null;
  storage: string | null;
  color: string | null;
  battery_health: number | null;
  selling_price: number | null;
  location_id: string | null;
  listed_at: string | null;
  product_templates: {
    display_name: string;
    brand: string | null;
    category: string;
    specifications: Record<string, string> | null;
    new_price: number | null;
  } | null;
};

/**
 * Prisskilte til butikken: vælg enheder til salg, ret teksten og udskriv A6-skilte (4 pr. A4).
 * Kun enheder med status 'listed' og fysisk lager (leverandørens fjernlager er udeladt, det står ikke i butikken).
 */
export default async function PrisskiltePage() {
  const auth = await staffScopeForPage();
  if (!auth) return <p className="text-[15px] text-[#5E6A63]">Log ind som personale for at lave prisskilte.</p>;
  const { staff, scope } = auth;

  const supabase = createServerClient();
  const [{ data, error }, index] = await Promise.all([
    supabase
      .from("devices")
      .select(
        "id, barcode, grade, condition_notes, storage, color, battery_health, selling_price, location_id, listed_at, product_templates(display_name, brand, category, specifications, new_price)",
      )
      .eq("status", "listed")
      .neq("source", "foxway")
      .order("listed_at", { ascending: false, nullsFirst: false })
      .limit(2000),
    loadLocationIndex().catch(() => null),
  ]);

  if (error) {
    return <p className="text-[15px] text-[#B42318]">Kunne ikke hente enhederne: {error.message}</p>;
  }

  const devices: TagDeviceOption[] = ((data ?? []) as unknown as Row[])
    .filter((r) => r.product_templates)
    .map((r) => ({
      id: r.id,
      barcode: r.barcode,
      grade: r.grade,
      condition_notes: r.condition_notes,
      storage: r.storage,
      color: r.color,
      battery_health: r.battery_health,
      selling_price: r.selling_price,
      locationSlug: (r.location_id && index?.slugById[r.location_id]) || null,
      template: r.product_templates!,
    }));

  const present = new Set(devices.map((d) => d.locationSlug).filter((s): s is ScopeSlug => !!s));
  const locations = [...present].map((slug) => ({ slug, label: SCOPE_LABELS[slug] }));

  // Ejeren starter i butikken fra topbjælken (eller alle); medarbejdere i egen butik, hvis den har enheder.
  const preferred = isOwner(staff) ? normalizeScopeSlug(scope) : staffStoreSlug(staff);
  const defaultLocation = preferred && present.has(preferred) ? preferred : "alle";

  return <PriceTagStudio devices={devices} locations={locations} defaultLocation={defaultLocation} />;
}
