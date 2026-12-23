"use client";

import { useState } from "react";
import type { RecentCount } from "@/lib/stock/count";
import { formatWhen } from "@/lib/transfers/format";
import { Button } from "@/components/admin/ui";
import { firstName } from "./count-logic";

/** "Senest talt" — sammenklappet, til at rette en fejl bagefter. */
export function RecentList({
  rows,
  undoing,
  onUndo,
}: {
  rows: RecentCount[];
  undoing: string | null;
  onUndo: (countId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  if (rows.length === 0) return null;
  return (
    <section className="rounded-xl border border-sand bg-white">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-12 w-full items-center justify-between px-4 text-[15px] font-semibold text-charcoal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-green-light"
      >
        Senest talt
        <span className="text-[13px] font-normal text-gray">{open ? "Skjul" : "Vis"}</span>
      </button>
      {open && (
        <ul className="divide-y divide-sand border-t border-sand">
          {rows.map((r) => (
            <li key={r.countId} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className={`text-[14px] font-medium ${r.undoneAt ? "text-gray line-through" : "text-charcoal"}`}>{r.title}</p>
                <p className="text-[13px] tabular-nums text-gray">
                  {[`${r.previousQty} -> ${r.countedQty}`, firstName(r.staffName), formatWhen(r.createdAt)]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              {r.undoneAt ? (
                <span className="shrink-0 text-[13px] text-gray">Fortrudt</span>
              ) : (
                <Button
                  className="h-11 shrink-0"
                  loading={undoing === r.countId}
                  disabled={undoing !== null}
                  onClick={() => onUndo(r.countId)}
                >
                  Fortryd
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
