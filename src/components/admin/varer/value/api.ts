import type { ListKind, ListPage, ValuationSummary } from "@/lib/stock/valuation-core";

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { cache: "no-store", ...init });
  const body = await res.json().catch(() => null);
  if (!res.ok || !body) throw new Error(body?.error ?? "Der skete en fejl. Prøv igen.");
  return body as T;
}

const BASE = "/api/admin/stock/valuation";

export const fetchSummary = () => call<ValuationSummary>(BASE);

export function fetchList<K extends ListKind>(
  input: { kind: K; locationSlug: string | null; type?: "accessory" | "part" | null; q: string; page: number },
  signal?: AbortSignal,
) {
  const params = new URLSearchParams({ kind: input.kind, page: String(input.page) });
  if (input.locationSlug) params.set("locationSlug", input.locationSlug);
  if (input.type) params.set("type", input.type);
  if (input.q) params.set("q", input.q);
  return call<ListPage<K>>(`${BASE}/list?${params}`, { signal });
}

export const saveCost = (productId: string, costPriceOere: number) =>
  call<{ productId: string; costPriceOere: number }>(`${BASE}/cost`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ productId, costPriceOere }),
  });

export const exportHref = (locationSlug: string | null) =>
  locationSlug ? `${BASE}/export?locationSlug=${locationSlug}` : `${BASE}/export`;
