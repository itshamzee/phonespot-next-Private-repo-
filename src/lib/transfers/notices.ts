import { createServerClient } from "@/lib/supabase/client";
import type { StaffIdentity } from "@/lib/auth/require-staff";
import { slugForLocationId, type StoreScope } from "@/lib/auth/store-scope";
import { loadLocationIndex } from "@/lib/auth/store-scope-server";
import { STOCK_LABELS } from "@/lib/stock/rules";
import { visibleLocationId } from "./service";
import { summarizeLines } from "./format";
import { cancelKind, declinedText } from "./wording";

/**
 * Det menuen, klokken og beskeden nederst til venstre viser om overførsler.
 * Afsenderbutikken: anmodninger der venter på at blive sendt. Modtagerbutikken:
 * pakker på vej, og svar på egne anmodninger. Ejeren på "alle" ser alle butikker.
 */

export type StoreCount = { name: string; count: number };
export type LatestTransferNotice = { id: string; createdAt: string; title: string };

/** En anmodning, der venter på, at afsenderbutikken sender eller afviser. */
export type OpenRequest = { id: string; from: string; to: string; summary: string; requestedAt: string };

export type TransferNotices = {
  toSend: number;
  toReceive: number;
  /** Butikker der beder om varer. */
  requestFrom: StoreCount[];
  /** Butikker der har sendt noget, som ikke er modtaget. */
  incomingFrom: StoreCount[];
  /** De anmodninger, der har ventet længst (højst 5); vises fast øverst, til de er besvaret. */
  requests: OpenRequest[];
  /** Nyeste hændelse, medarbejderen ikke selv har lavet. */
  latest: LatestTransferNotice | null;
};

export const EMPTY_NOTICES: TransferNotices = { toSend: 0, toReceive: 0, requestFrom: [], incomingFrom: [], requests: [], latest: null };

/** Afslag vises som besked i højst et døgn. */
const DECLINED_WINDOW_MS = 24 * 60 * 60_000;

type Header = {
  id: string;
  status: "requested" | "sent" | "cancelled";
  from_location_id: string;
  to_location_id: string;
  requested_by: string | null;
  requested_at: string;
  sent_by: string | null;
  sent_at: string | null;
  cancelled_by: string | null;
  cancelled_at: string | null;
  cancel_reason: string | null;
};

const COLUMNS =
  "id, status, from_location_id, to_location_id, requested_by, requested_at, sent_by, sent_at, cancelled_by, cancelled_at, cancel_reason";

export async function getTransferNotices(
  staff: StaffIdentity,
  scope: StoreScope,
  db: ReturnType<typeof createServerClient> = createServerClient(),
  now: Date = new Date(),
): Promise<TransferNotices> {
  const index = await loadLocationIndex();
  const mine = visibleLocationId(staff, scope, index);
  if (mine === "none") return EMPTY_NOTICES;

  let openQuery = db.from("stock_transfers").select(COLUMNS).in("status", ["requested", "sent"]);
  if (mine) openQuery = openQuery.or(`from_location_id.eq.${mine},to_location_id.eq.${mine}`);
  let declinedQuery = db
    .from("stock_transfers")
    .select(COLUMNS)
    .eq("status", "cancelled")
    .gte("cancelled_at", new Date(now.getTime() - DECLINED_WINDOW_MS).toISOString());
  if (mine) declinedQuery = declinedQuery.eq("to_location_id", mine);

  const [open, declined] = await Promise.all([openQuery.limit(200), declinedQuery.limit(20)]);
  if (open.error) throw new Error(`transfer notices failed: ${open.error.message}`);
  const headers = (open.data ?? []) as Header[];

  const toSend = headers.filter((h) => h.status === "requested" && (!mine || h.from_location_id === mine));
  const toReceive = headers.filter((h) => h.status === "sent" && (!mine || h.to_location_id === mine));

  const name = (id: string) => {
    const slug = slugForLocationId(index, id);
    return slug ? STOCK_LABELS[slug] : "Ukendt butik";
  };
  const perStore = (rows: Header[], side: "from_location_id" | "to_location_id"): StoreCount[] => {
    const counts = new Map<string, number>();
    for (const h of rows) counts.set(name(h[side]), (counts.get(name(h[side])) ?? 0) + 1);
    return [...counts].map(([store, count]) => ({ name: store, count }));
  };

  // Egne handlinger skal man ikke have besked om (ejeren handler for alle butikker).
  type Event = { header: Header; at: string; kind: "request" | "sent" | "declined" };
  const events: Event[] = [
    ...toSend.filter((h) => h.requested_by !== staff.id).map((h) => ({ header: h, at: h.requested_at, kind: "request" as const })),
    ...toReceive
      .filter((h) => h.sent_by !== staff.id && h.sent_at)
      .map((h) => ({ header: h, at: h.sent_at as string, kind: "sent" as const })),
    ...((declined.error ? [] : (declined.data ?? [])) as Header[])
      .filter((h) => h.cancelled_by !== staff.id && h.cancelled_at)
      .map((h) => ({ header: h, at: h.cancelled_at as string, kind: "declined" as const })),
  ].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));

  return {
    toSend: toSend.length,
    toReceive: toReceive.length,
    requestFrom: perStore(toSend, "to_location_id"),
    incomingFrom: perStore(toReceive, "from_location_id"),
    requests: await openRequests(db, toSend, name),
    latest: await latestNotice(db, events, name),
  };
}

async function openRequests(
  db: ReturnType<typeof createServerClient>,
  toSend: Header[],
  name: (locationId: string) => string,
): Promise<OpenRequest[]> {
  const oldest = [...toSend].sort((a, b) => Date.parse(a.requested_at) - Date.parse(b.requested_at)).slice(0, 5);
  if (oldest.length === 0) return [];
  const { data } = await db
    .from("stock_transfer_lines")
    .select("transfer_id, description, qty")
    .in("transfer_id", oldest.map((h) => h.id));
  const lines = (data ?? []) as { transfer_id: string; description: string; qty: number }[];
  return oldest.map((h) => ({
    id: h.id,
    from: name(h.from_location_id),
    to: name(h.to_location_id),
    summary: summarizeLines(lines.filter((l) => l.transfer_id === h.id).map((l) => ({ description: l.description, qty: l.qty, sentQty: 0 }))),
    requestedAt: h.requested_at,
  }));
}

/** Tekst til den nyeste hændelse; et afslag, der i virkeligheden er en fortrydelse, springes over. */
async function latestNotice(
  db: ReturnType<typeof createServerClient>,
  events: { header: Header; at: string; kind: "request" | "sent" | "declined" }[],
  name: (locationId: string) => string,
): Promise<LatestTransferNotice | null> {
  for (const { header: h, at, kind } of events) {
    if (kind === "declined") {
      let byRequester = false;
      if (h.cancelled_by) {
        const { data } = await db.from("staff").select("location_id").eq("id", h.cancelled_by).maybeSingle();
        byRequester = (data as { location_id: string | null } | null)?.location_id === h.to_location_id;
      }
      const state = { cancelReason: h.cancel_reason, cancelledByRequester: byRequester };
      if (cancelKind(state) === "withdrawn") continue;
      return { id: `declined:${h.id}`, createdAt: at, title: declinedText(name(h.from_location_id), state) };
    }
    const { data } = await db.from("stock_transfer_lines").select("description, qty, sent_qty").eq("transfer_id", h.id);
    const summary = summarizeLines(
      ((data ?? []) as { description: string; qty: number; sent_qty: number }[]).map((l) => ({
        description: l.description,
        qty: l.qty,
        sentQty: l.sent_qty,
      })),
    );
    return {
      id: `${kind}:${h.id}`,
      createdAt: at,
      title:
        kind === "request"
          ? `${name(h.to_location_id)} beder om ${summary}`
          : `${name(h.from_location_id)} har sendt ${summary}`,
    };
  }
  return null;
}
