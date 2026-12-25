import { createServerClient } from "@/lib/supabase/client";

/**
 * Mellemregning mellem butikkerne: hvad hver butik har modtaget fra de andre i en måned,
 * opgjort i indkøbspris. Bygger på modtagne overførsler (modtaget minus returneret).
 * Indkøbsprisen er varens nuværende kostpris, ikke prisen på overførselsdagen.
 */

type Db = ReturnType<typeof createServerClient>;

export type SettlementLine = {
  transferNumber: number;
  receivedAt: string;
  from: string;
  to: string;
  name: string;
  qty: number;
  /** øre pr. stk.; null når varen mangler indkøbspris. */
  unitCostOere: number | null;
};

export type PairTotal = { from: string; to: string; units: number; valueOere: number; missingCostUnits: number };
export type NetBalance = { debtor: string; creditor: string; amountOere: number };
export type Settlement = { month: string; lines: SettlementLine[]; pairs: PairTotal[]; net: NetBalance[] };

const MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/;

/** "2026-12" for en dato, set i dansk tid. */
export function monthOf(date: Date): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Copenhagen", year: "numeric", month: "2-digit" }).format(date);
}

export function shiftMonth(month: string, by: number): string {
  const m = MONTH.exec(month);
  if (!m) return month;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1 + by, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function isMonth(value: string | undefined): value is string {
  return !!value && MONTH.test(value);
}

export function monthLabel(month: string): string {
  const m = MONTH.exec(month);
  if (!m) return month;
  return new Intl.DateTimeFormat("da-DK", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1)),
  );
}

/** Tidspunktet (UTC) hvor måneden begynder i dansk tid; tager højde for sommertid. */
export function monthStart(month: string): Date {
  const m = MONTH.exec(month)!;
  for (const offset of [1, 2]) {
    const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1, -offset));
    const local = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Copenhagen", dateStyle: "short", timeStyle: "short" }).format(d);
    if (local.endsWith("00:00") && local.startsWith(`${m[1]}-${m[2]}-01`)) return d;
  }
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1, -1));
}

/** Summer pr. retning og nettobeløbet mellem hvert par butikker. */
export function summarize(lines: SettlementLine[]): { pairs: PairTotal[]; net: NetBalance[] } {
  const pairs = new Map<string, PairTotal>();
  for (const l of lines) {
    const key = `${l.from}→${l.to}`;
    const p = pairs.get(key) ?? { from: l.from, to: l.to, units: 0, valueOere: 0, missingCostUnits: 0 };
    p.units += l.qty;
    if (l.unitCostOere === null) p.missingCostUnits += l.qty;
    else p.valueOere += l.qty * l.unitCostOere;
    pairs.set(key, p);
  }
  const list = [...pairs.values()].sort((a, b) => b.valueOere - a.valueOere || a.from.localeCompare(b.from, "da"));

  // Modtageren skylder afsenderen varens værdi; modsatrettede beløb modregnes.
  const net: NetBalance[] = [];
  const seen = new Set<string>();
  for (const p of list) {
    const id = [p.from, p.to].sort().join("|");
    if (seen.has(id)) continue;
    seen.add(id);
    const back = pairs.get(`${p.to}→${p.from}`)?.valueOere ?? 0;
    const diff = p.valueOere - back;
    if (diff > 0) net.push({ debtor: p.to, creditor: p.from, amountOere: diff });
    else if (diff < 0) net.push({ debtor: p.from, creditor: p.to, amountOere: -diff });
  }
  net.sort((a, b) => b.amountOere - a.amountOere);
  return { pairs: list, net };
}

export async function loadSettlement(month: string, db: Db = createServerClient()): Promise<Settlement> {
  const start = monthStart(month);
  const end = monthStart(shiftMonth(month, 1));

  const { data: transfers, error } = await db
    .from("stock_transfers")
    .select("id, number, received_at, from_location_id, to_location_id")
    .gte("received_at", start.toISOString())
    .lt("received_at", end.toISOString())
    .order("received_at", { ascending: true })
    .limit(2000);
  if (error) throw new Error(`settlement transfers failed: ${error.message}`);
  const list = (transfers ?? []) as {
    id: string;
    number: number;
    received_at: string;
    from_location_id: string;
    to_location_id: string;
  }[];
  if (list.length === 0) return { month, lines: [], pairs: [], net: [] };

  const [{ data: rawLines, error: lineError }, { data: locations }] = await Promise.all([
    db
      .from("stock_transfer_lines")
      .select("transfer_id, sku_product_id, device_id, description, received_qty, returned_qty")
      .in(
        "transfer_id",
        list.map((t) => t.id),
      )
      .limit(10000),
    db.from("locations").select("id, name"),
  ]);
  if (lineError) throw new Error(`settlement lines failed: ${lineError.message}`);
  const rows = (rawLines ?? []) as {
    transfer_id: string;
    sku_product_id: string | null;
    device_id: string | null;
    description: string | null;
    received_qty: number;
    returned_qty: number;
  }[];

  const skuIds = [...new Set(rows.map((r) => r.sku_product_id).filter((v): v is string => !!v))];
  const deviceIds = [...new Set(rows.map((r) => r.device_id).filter((v): v is string => !!v))];
  const [skus, devices] = await Promise.all([
    skuIds.length ? db.from("sku_products").select("id, title, cost_price").in("id", skuIds) : Promise.resolve({ data: [] }),
    deviceIds.length ? db.from("devices").select("id, purchase_price").in("id", deviceIds) : Promise.resolve({ data: [] }),
  ]);
  const sku = new Map(((skus.data ?? []) as { id: string; title: string; cost_price: number | null }[]).map((s) => [s.id, s]));
  const device = new Map(((devices.data ?? []) as { id: string; purchase_price: number | null }[]).map((d) => [d.id, d]));
  const locationName = new Map(((locations ?? []) as { id: string; name: string }[]).map((l) => [l.id, l.name]));
  const transfer = new Map(list.map((t) => [t.id, t]));

  const lines: SettlementLine[] = [];
  for (const r of rows) {
    const qty = (r.received_qty ?? 0) - (r.returned_qty ?? 0);
    const t = transfer.get(r.transfer_id);
    if (!t || qty <= 0) continue;
    const product = r.sku_product_id ? sku.get(r.sku_product_id) : undefined;
    const cost = product ? product.cost_price : r.device_id ? (device.get(r.device_id)?.purchase_price ?? null) : null;
    lines.push({
      transferNumber: t.number,
      receivedAt: t.received_at,
      from: locationName.get(t.from_location_id) ?? "Ukendt",
      to: locationName.get(t.to_location_id) ?? "Ukendt",
      name: product?.title ?? r.description ?? "Vare",
      qty,
      unitCostOere: cost && cost > 0 ? cost : null,
    });
  }
  return { month, lines, ...summarize(lines) };
}
