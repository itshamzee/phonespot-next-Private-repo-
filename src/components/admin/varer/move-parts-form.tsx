"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Dialog } from "@/components/admin/ui/dialog";
import type { MovablePart, PartCategory } from "@/lib/stock/move-parts";

type Store = { slug: string; label: string };

const selectClass = "h-10 rounded-lg border border-[#C9D0C7] bg-white px-3 text-[14px] text-[#15211B]";
const btnPrimary =
  "inline-flex h-10 items-center justify-center rounded-lg bg-[#1A3D2E] px-4 text-[14px] font-semibold text-white hover:bg-[#2D6B45] disabled:cursor-not-allowed disabled:opacity-50";
const btnSecondary =
  "inline-flex h-10 items-center justify-center rounded-lg border border-[#C9D0C7] bg-white px-3.5 text-[14px] font-medium text-[#15211B] hover:bg-[#F5F6F4] disabled:opacity-50";

const stk = (n: number) => `${n.toLocaleString("da-DK")} stk.`;

/**
 * Flyt reservedele direkte fra én butiks lager til en andens. Antal skrives pr.
 * del (eller "Vælg alle"); reserverede dele til åbne sager kan ikke flyttes.
 */
export function MovePartsForm({
  stores,
  from,
  to,
  categories,
  category,
  parts,
}: {
  stores: Store[];
  from: string;
  to: string;
  categories: PartCategory[];
  category: string | null;
  parts: MovablePart[];
}) {
  const router = useRouter();
  const [qty, setQty] = useState<Record<string, number>>({});
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  const label = (slug: string) => stores.find((s) => s.slug === slug)?.label ?? slug;
  const movable = parts.filter((p) => p.available > 0);
  const lines = useMemo(
    () => parts.map((p) => ({ productId: p.id, qty: Math.min(p.available, qty[p.id] ?? 0) })).filter((l) => l.qty > 0),
    [parts, qty],
  );
  const units = lines.reduce((a, l) => a + l.qty, 0);

  function go(next: { fra?: string; til?: string; kategori?: string | null }) {
    const p = new URLSearchParams();
    p.set("fra", next.fra ?? from);
    p.set("til", next.til ?? to);
    const k = next.kategori === undefined ? category : next.kategori;
    if (k) p.set("kategori", k);
    router.push(`/admin/varer/flyt?${p.toString()}`);
  }

  function setOne(id: string, raw: string, max: number) {
    const n = Math.max(0, Math.min(max, Math.floor(Number(raw) || 0)));
    setQty((cur) => ({ ...cur, [id]: n }));
    setDone("");
  }

  async function submit() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/stock/move", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fromSlug: from, toSlug: to, lines }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string; products?: number; units?: number };
      if (!res.ok) {
        setError(body.error || "Lageret kunne ikke flyttes. Prøv igen.");
        setBusy(false);
        return;
      }
      setConfirm(false);
      setQty({});
      setDone(`${stk(body.units ?? units)} flyttet fra ${label(from)} til ${label(to)}.`);
      router.refresh();
    } catch {
      setError("Lageret blev ikke flyttet, fordi forbindelsen fejlede. Tjek nettet, og prøv igen.");
    }
    setBusy(false);
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="m-0 text-[22px] font-semibold">Flyt lager mellem butikker</h1>
        <p className="m-0 mt-1 max-w-[62ch] text-[14px] text-[#5E6A63]">
          Skriv, hvor mange af hver del der nu ligger i den anden butik. Dele, der er reserveret til åbne sager, bliver liggende.
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-[13px] text-[#5E6A63]">
          Fra
          <select className={selectClass} value={from} onChange={(e) => go({ fra: e.target.value })}>
            {stores.map((s) => (
              <option key={s.slug} value={s.slug}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-[13px] text-[#5E6A63]">
          Til
          <select className={selectClass} value={to} onChange={(e) => go({ til: e.target.value })}>
            {stores
              .filter((s) => s.slug !== from)
              .map((s) => (
                <option key={s.slug} value={s.slug}>
                  {s.label}
                </option>
              ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-[13px] text-[#5E6A63]">
          Type
          <select className={selectClass} value={category ?? ""} onChange={(e) => go({ kategori: e.target.value })} disabled={categories.length === 0}>
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name} ({stk(c.units)})
              </option>
            ))}
          </select>
        </label>
      </div>

      {done && (
        <p role="status" className="m-0 rounded-lg bg-[#F1F8F3] p-3 text-[14px] font-medium text-[#1A3D2E]">
          {done}
        </p>
      )}

      {parts.length === 0 ? (
        <p className="m-0 rounded-xl border border-[#E2E5E0] bg-white p-6 text-[14px] text-[#5E6A63]">
          {label(from)} har ingen reservedele på lager at flytte.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#E2E5E0] bg-white">
          <table className="w-full border-collapse text-[14px]">
            <thead>
              <tr className="border-b border-[#E2E5E0] text-left text-[13px] text-[#5E6A63]">
                <th scope="col" className="px-4 py-3 font-medium">
                  Del
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  I {label(from)}
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  I {label(to)}
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  <span className="mr-3">Flyt</span>
                  <button
                    type="button"
                    className="text-[13px] font-semibold text-[#1A3D2E] underline"
                    onClick={() => {
                      setQty(units === movable.reduce((a, p) => a + p.available, 0) ? {} : Object.fromEntries(movable.map((p) => [p.id, p.available])));
                      setDone("");
                    }}
                  >
                    {units > 0 && units === movable.reduce((a, p) => a + p.available, 0) ? "Nulstil" : "Vælg alle"}
                  </button>
                </th>
              </tr>
            </thead>
            <tbody>
              {parts.map((p) => (
                <tr key={p.id} className="border-b border-[#EEF0EC] last:border-0">
                  <th scope="row" className="px-4 py-2.5 text-left font-normal">
                    {p.title}
                    {p.reserved > 0 && <span className="ml-2 text-[13px] text-[#7A4A06]">{p.reserved} reserveret til sager</span>}
                  </th>
                  <td className="px-4 py-2.5 text-right tabular-nums">{p.available}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-[#5E6A63]">{p.atDestination}</td>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center justify-end gap-2">
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={p.available}
                        disabled={p.available === 0}
                        aria-label={`Antal ${p.title}`}
                        value={qty[p.id] ? String(qty[p.id]) : ""}
                        placeholder="0"
                        onChange={(e) => setOne(p.id, e.target.value, p.available)}
                        className="h-9 w-20 rounded-lg border border-[#C9D0C7] bg-white px-2 text-right tabular-nums disabled:bg-[#F5F6F4]"
                      />
                      <button
                        type="button"
                        disabled={p.available === 0}
                        className="h-9 rounded-lg border border-[#C9D0C7] bg-white px-2.5 text-[13px] font-medium hover:bg-[#F5F6F4] disabled:opacity-50"
                        onClick={() => setOne(p.id, String(p.available), p.available)}
                      >
                        Alle
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E5E0] bg-[#FAFAF8] py-3">
        <span className="text-[14px] text-[#5E6A63]">{units > 0 ? `${lines.length} dele valgt, ${stk(units)}` : "Ingen dele valgt"}</span>
        <button type="button" className={btnPrimary} disabled={units === 0} onClick={() => (setError(""), setConfirm(true))}>
          Flyt til {label(to)}
        </button>
      </div>

      <Dialog
        open={confirm}
        onClose={() => !busy && setConfirm(false)}
        title={`Flyt ${stk(units)} til ${label(to)}?`}
        description={`${lines.length} dele trækkes fra lageret i ${label(from)} og lægges på lageret i ${label(to)}.`}
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" className={btnSecondary} disabled={busy} onClick={() => setConfirm(false)}>
              Annuller
            </button>
            <button type="button" className={btnPrimary} disabled={busy} onClick={submit}>
              {busy ? "Flytter..." : "Flyt lager"}
            </button>
          </div>
        }
      >
        {error ? (
          <p role="alert" className="m-0 rounded-lg bg-[#FDECEC] p-3 text-sm text-[#B42318]">
            {error}
          </p>
        ) : (
          <p className="m-0 text-[14px] text-[#5E6A63]">Flytningen står bagefter under Lagerbevægelser for begge butikker.</p>
        )}
      </Dialog>
    </div>
  );
}
