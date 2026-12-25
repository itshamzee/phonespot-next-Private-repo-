import type { NextRequest } from "next/server";
import { createServerClient } from "@/lib/supabase/client";
import { createRequestAuthClient } from "@/lib/supabase/server";
import { deriveLocationSlug, type ScopeSlug } from "@/lib/auth/store-scope";
import { parsePermissions, type Permission } from "@/lib/auth/permissions";
import { INTERN_ROLE, internMayAccess } from "@/lib/auth/intern-access";

export type StaffIdentity = {
  id: string;
  role: string;
  name: string | null;
  email: string | null;
  /** locations.id for medarbejderens butik; null = ingen tildelt (ejeren behøver ingen). */
  location_id: string | null;
  /** 'vejle' | 'slagelse' | 'webshop' — udledt af location_id. */
  location_slug: ScopeSlug | null;
  /** Ekstra tilladelser udover rollens standard (se permissions.ts). */
  permissions: Permission[];
};

/**
 * The one definition of "is staff" in this codebase: a row in the `staff` table
 * whose auth_id is the authenticated Supabase user. Middleware and route
 * handlers both go through here so there is never a second, drifting notion.
 *
 * Uses the service-role client because `staff` is behind RLS.
 * Throws on lookup failure so callers can fail closed rather than fail open.
 */
export async function lookupStaffByAuthId(authId: string): Promise<StaffIdentity | null> {
  // Sessionen er allerede bekræftet af Supabase Auth, når vi når hertil. Selve
  // medarbejderposten huskes i 30 sek., så hvert klik i admin ikke koster to ekstra
  // databaseopslag. En ændret rolle eller deaktivering slår altså igennem inden for 30 sek.
  const hit = staffCache.get(authId);
  if (hit && Date.now() - hit.at < STAFF_CACHE_MS) return hit.staff;
  const staff = await lookupActiveStaff("auth_id", authId);
  if (staff) staffCache.set(authId, { at: Date.now(), staff });
  else staffCache.delete(authId);
  return staff;
}

const STAFF_CACHE_MS = 30_000;
const staffCache = new Map<string, { at: number; staff: StaffIdentity }>();

/** Til tests: glem huskede medarbejderposter. */
export function resetStaffCache() {
  staffCache.clear();
}

/**
 * Active staff member by staff.id — used for the POS operator (ekspedient) who
 * switched in with a pin. Throws on lookup failure, like lookupStaffByAuthId.
 */
export async function lookupStaffById(staffId: string): Promise<StaffIdentity | null> {
  return lookupActiveStaff("id", staffId);
}

async function lookupActiveStaff(column: "auth_id" | "id", value: string): Promise<StaffIdentity | null> {
  const supabase = createServerClient();
  const { data, error } = await supabase
    .from("staff")
    // name and email so a route can record who did something without a second
    // query — "modtaget af hvem" is worth nothing as a bare uuid.
    .select("id, role, name, email, location_id, permissions")
    .eq(column, value)
    .eq("is_active", true)
    .maybeSingle();

  if (error) throw new Error(`staff lookup failed: ${error.message}`);
  if (!data) return null;

  const row = data as {
    id: string;
    role: string;
    name: string | null;
    email: string | null;
    location_id: string | null;
    permissions: unknown;
  };
  return {
    id: row.id,
    role: row.role,
    name: row.name,
    email: row.email,
    location_id: row.location_id ?? null,
    location_slug: row.location_id ? await locationSlugFor(supabase, row.location_id) : null,
    permissions: parsePermissions(row.permissions),
  };
}

/**
 * Slug for en location. Prøver først med `slug`-kolonnen; findes den ikke endnu
 * (migration 20261003100000 ikke kørt) udledes slug af type/navn, så login
 * ikke går i stykker i overgangen.
 */
async function locationSlugFor(
  supabase: ReturnType<typeof createServerClient>,
  locationId: string,
): Promise<ScopeSlug | null> {
  const withSlug = await supabase
    .from("locations")
    .select("id, name, type, slug")
    .eq("id", locationId)
    .maybeSingle();
  if (!withSlug.error) return withSlug.data ? deriveLocationSlug(withSlug.data) : null;

  const legacy = await supabase
    .from("locations")
    .select("id, name, type")
    .eq("id", locationId)
    .maybeSingle();
  if (legacy.error) throw new Error(`location lookup failed: ${legacy.error.message}`);
  return legacy.data ? deriveLocationSlug(legacy.data) : null;
}

/** Verify an `Authorization: Bearer <supabase access token>` header. */
async function staffFromBearer(request: NextRequest | Request): Promise<StaffIdentity | null> {
  const authHeader = request.headers.get("authorization");
  if (!authHeader?.startsWith("Bearer ")) return null;

  const supabase = createServerClient();
  const token = authHeader.slice(7);
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser(token);
  if (error || !user) return null;

  return lookupStaffByAuthId(user.id);
}

/** Verify the @supabase/ssr cookie session on the request. */
async function staffFromCookies(request: NextRequest | Request): Promise<StaffIdentity | null> {
  const supabase = createRequestAuthClient(request);
  if (!supabase) return null;

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return null;

  return lookupStaffByAuthId(user.id);
}

/**
 * Verify the request comes from staff — either a valid staff **cookie** session
 * (the normal admin UI, since `fetch()` sends cookies automatically) or a valid
 * staff **Bearer** token (`staffFetch()` in src/lib/buyback/admin-fetch.ts).
 *
 * Returns the staff record, or null if unauthorized. Never throws: a lookup
 * error is treated as "not staff", which denies.
 */
export async function requireStaff(
  request: NextRequest | Request,
): Promise<StaffIdentity | null> {
  try {
    const staff = (await staffFromBearer(request)) ?? (await staffFromCookies(request));
    return staff && staffMayUse(staff, request) ? staff : null;
  } catch {
    return null;
  }
}

/** Praktikanter (rolle "intern") må kun kalde hurtig-optagelsens ruter. */
export function staffMayUse(staff: StaffIdentity, request: NextRequest | Request): boolean {
  if (staff.role !== INTERN_ROLE) return true;
  return internMayAccess(new URL(request.url).pathname, request.method);
}
