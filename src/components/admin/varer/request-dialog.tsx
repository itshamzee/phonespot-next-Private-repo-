"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ScopeSlug } from "@/lib/auth/store-scope";
import { STOCK_LABELS, requestSources, type OverviewRow } from "@/lib/stock/rules";
import { postJson, refreshCounts } from "@/lib/transfers/client";
import { Button } from "@/components/admin/ui/button";
import { Chip } from "@/components/admin/ui/chip";
import { Input, Textarea } from "@/components/admin/ui/input";
import { Modal } from "./modal";

const QUICK_QTY = [1, 2, 3, 5];

/** Anmod om en vare fra en anden butik. Lager flytter først når modtageren har modtaget den. */
export function RequestDialog({
  row,
  mine,
  onClose,
}: {
  row: OverviewRow;
  mine: ScopeSlug;
  onClose: () => void;
}) {
  const router = useRouter();
  // Butikken med flest står først og er valgt på forhånd.
  const sources = useMemo(() => [...requestSources(row, mine)].sort((a, b) => row.qty[b] - row.qty[a]), [row, mine]);
  const [from, setFrom] = useState<ScopeSlug | "">(() => sources[0] ?? "");
  const [qtyText, setQtyText] = useState("1");
  const [note, setNote] = useState("");
  const [showNote, setShowNote] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const max = from ? Math.max(1, row.qty[from]) : 1;
  const qty = Math.max(1, Math.min(max, Math.floor(Number(qtyText) || 1)));

  async function submit() {
    if (!from) return;
    setBusy(true);
    setError(null);
    const line =
      row.kind === "sku"
        ? { skuProductId: row.skuProductId, qty }
        : { templateId: row.templateId, storage: row.storage, grade: row.grade, qty };
    const res = await postJson("/api/admin/transfers", { fromSlug: from, toSlug: mine, note: note.trim() || null, lines: [line] });
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setDone(true);
    refreshCounts();
    router.refresh();
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Anmod om vare"
      width={460}
      footer={
        done ? (
          <>
            <Link
              href="/admin/varer/overforsler"
              className="flex min-h-11 items-center rounded-lg border border-sand px-4 text-[14px] font-semibold text-charcoal hover:bg-cream"
            >
              Se overførsler
            </Link>
            <Button variant="primary" className="min-h-11" onClick={onClose}>
              Luk
            </Button>
          </>
        ) : (
          <>
            <Button variant="quiet" className="min-h-11" onClick={onClose}>
              Annuller
            </Button>
            <Button variant="primary" className="min-h-11" loading={busy} disabled={!from} onClick={submit}>
              Send anmodning
            </Button>
          </>
        )
      }
    >
      {done ? (
        <p className="text-[15px]">Sendt til {from ? STOCK_LABELS[from] : "afsenderen"}. I får besked, når den er på vej.</p>
      ) : (
        <div className="flex flex-col gap-4 text-[14px]">
          <div>
            <p className="text-[16px] font-semibold">{row.name}</p>
            <p className="text-[#5E6A63]">Til {STOCK_LABELS[mine]}</p>
          </div>
          <div role="group" aria-label="Fra" className="flex flex-col gap-1.5">
            <span className="font-medium">Fra</span>
            <div className="flex flex-wrap gap-2">
              {sources.map((s) => (
                <Chip key={s} size="lg" selected={from === s} onToggle={() => setFrom(s)}>
                  {STOCK_LABELS[s]} · {row.qty[s]}
                </Chip>
              ))}
            </div>
          </div>
          <div role="group" aria-label="Hvor mange?" className="flex flex-col gap-1.5">
            <span className="font-medium">Hvor mange?</span>
            <div className="flex flex-wrap items-center gap-2">
              {QUICK_QTY.filter((n) => n <= max).map((n) => (
                <Chip key={n} size="lg" selected={qty === n} onToggle={() => setQtyText(String(n))}>
                  {n}
                </Chip>
              ))}
              <div className="w-24">
                <Input
                  aria-label="Antal"
                  inputMode="numeric"
                  value={qtyText}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => setQtyText(e.target.value.replace(/\D/g, ""))}
                  onBlur={() => setQtyText(String(qty))}
                  className="min-h-11"
                />
              </div>
            </div>
          </div>
          {showNote ? (
            <label className="flex flex-col gap-1.5">
              <span className="font-medium">Besked</span>
              <Textarea autoFocus value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500} />
            </label>
          ) : (
            <button
              type="button"
              onClick={() => setShowNote(true)}
              className="min-h-11 self-start text-[14px] text-[#1A3D2E] underline underline-offset-2"
            >
              Tilføj besked
            </button>
          )}
          {error && (
            <p role="alert" className="rounded-lg bg-[#FDECEC] px-3 py-2 text-[#B42318]">
              {error}
            </p>
          )}
        </div>
      )}
    </Modal>
  );
}
