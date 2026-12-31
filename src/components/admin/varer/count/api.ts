import type { AttachBarcodeResult, CountChange, CountProgress, CreateDraftResult, LookupResult, SetCountResult } from "@/lib/stock/count";
import type { CountPartsResult } from "@/lib/stock/count-parts";
import type { CreateFromSupplierResult, SupplierLookup } from "@/lib/stock/count-supplier";
import type { DraftKind } from "@/lib/stock/count-schemas";
import type { CountStoreSlug } from "@/lib/stock/rules";

/** Kald til /api/admin/stock/count/*. `status` 0 betyder, at serveren ikke kunne nås. */

export type ApiResult<T> = { ok: true; data: T } | { ok: false; status: number; error: string | null; code: string | null };

async function call<T>(url: string, body?: unknown): Promise<ApiResult<T>> {
  try {
    const res = await fetch(
      url,
      body === undefined
        ? { cache: "no-store" }
        : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) },
    );
    const json = (await res.json().catch(() => null)) as (T & { error?: string; code?: string }) | null;
    if (!res.ok || !json) {
      return { ok: false, status: res.status, error: json?.error ?? null, code: json?.code ?? null };
    }
    return { ok: true, data: json };
  } catch {
    return { ok: false, status: 0, error: null, code: null };
  }
}

const BASE = "/api/admin/stock/count";

export function lookupByCode(code: string, store: CountStoreSlug) {
  return call<LookupResult>(`${BASE}/lookup?code=${encodeURIComponent(code)}&locationSlug=${store}`);
}

export function lookupByName(q: string, store: CountStoreSlug) {
  return call<LookupResult>(`${BASE}/lookup?q=${encodeURIComponent(q)}&locationSlug=${store}`);
}

export function saveCount(productId: string, counted: number, store: CountStoreSlug) {
  return call<SetCountResult>(`${BASE}/set`, { productId, counted, locationSlug: store });
}

export function undoCount(countId: string) {
  return call<CountChange>(`${BASE}/${countId}/undo`, {});
}

export function attachBarcode(productId: string, code: string) {
  return call<AttachBarcodeResult>(`${BASE}/barcode`, { productId, code });
}

export function fetchProgress(store: CountStoreSlug) {
  return call<CountProgress>(`${BASE}/progress?locationSlug=${store}`);
}

export function createDraft(input: { kind: DraftKind; title: string; code: string; counted: number }, store: CountStoreSlug) {
  return call<CreateDraftResult>(`${BASE}/create`, { ...input, locationSlug: store });
}

export function fetchParts(store: CountStoreSlug) {
  return call<CountPartsResult>(`${BASE}/parts?locationSlug=${store}`);
}

export function supplierPreview(code: string) {
  return call<SupplierLookup>(`${BASE}/supplier`, { action: "preview", code });
}

export function createFromSupplier(input: { code: string; price: number; counted: number }, store: CountStoreSlug) {
  return call<CreateFromSupplierResult>(`${BASE}/supplier`, { action: "create", ...input, locationSlug: store });
}
