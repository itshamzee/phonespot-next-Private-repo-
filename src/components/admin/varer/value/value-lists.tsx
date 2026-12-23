"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Button, Input, Notice, Skeleton } from "@/components/admin/ui";
import { int, kr } from "@/components/admin/ui/format-number";
import { formatWhen } from "@/lib/transfers/format";
import type { ListKind, ListPage, ListProduct, ListRows } from "@/lib/stock/valuation-core";
import { fetchList } from "./api";
import { CostInput } from "./cost-input";

const TABS: { id: ListKind; label: string; empty: string }[] = [
  { id: "missing-cost", label: "Mangler kostpris", empty: "Alle varer på lager har en kostpris." },
  { id: "not-counted", label: "Ikke talt endnu", empty: "Alle varer med lager er talt." },
  { id: "drafts", label: "Nye varer fra optællingen", empty: "Ingen nye varer venter på gennemgang." },
  { id: "differences", label: "Forskelle", empty: "Optællingerne har ikke givet forskelle." },
];

const meta = (row: ListProduct, ...rest: (string | null)[]) =>
  [row.type === "part" ? "Reservedel" : "Tilbehør", row.code, ...rest].filter(Boolean).join(" · ");

function Line({ title, details, aside }: { title: string; details: string; aside: ReactNode }) {
  return (
    <li className="flex items-start justify-between gap-3 px-3 py-2.5">
      <div className="min-w-0 py-1">
        <p className="break-words text-[14px] font-medium text-charcoal">{title}</p>
        <p className="mt-0.5 break-words text-[12px] text-gray">{details}</p>
      </div>
      {aside}
    </li>
  );
}

const amount = (main: string, sub?: string) => (
  <div className="shrink-0 py-1 text-right tabular-nums">
    <p className="text-[14px] font-medium">{main}</p>
    {sub && <p className="text-[12px] text-gray">{sub}</p>}
  </div>
);

function rows(page: ListPage, onSaved: () => void): ReactNode {
  switch (page.kind) {
    case "missing-cost":
      return (page.rows as ListRows["missing-cost"][]).map((r) => (
        <Line
          key={r.productId}
          title={r.title}
          details={meta(r, r.locations.map((l) => `${l.label} ${int(l.quantity)} stk.`).join(", "))}
          aside={<CostInput productId={r.productId} title={r.title} onSaved={onSaved} />}
        />
      ));
    case "not-counted":
      return (page.rows as ListRows["not-counted"][]).map((r) => (
        <Line key={`${r.productId}-${r.slug}`} title={r.title} details={meta(r, r.label)} aside={amount(`${int(r.quantity)} stk.`, "på lager")} />
      ));
    case "drafts":
      return (page.rows as ListRows["drafts"][]).map((r) => (
        <Line
          key={r.productId}
          title={r.title}
          details={meta(
            r,
            r.locations.map((l) => `${l.label}: talt ${l.countedQty === null ? "ikke" : int(l.countedQty)}`).join(", ") || "Ikke talt",
          )}
          aside={amount(
            r.sellingPriceOere === null ? "Mangler salgspris" : kr(r.sellingPriceOere),
            r.costPriceOere === null ? "Mangler kostpris" : `Kostpris ${kr(r.costPriceOere)}`,
          )}
        />
      ));
    case "differences":
      return (page.rows as ListRows["differences"][]).map((r) => (
        <Line
          key={r.countId}
          title={r.title}
          details={meta(r, r.label, `${int(r.previousQty)} før, ${int(r.countedQty)} talt`, formatWhen(r.createdAt), r.staffName)}
          aside={amount(
            `${r.delta > 0 ? "+" : ""}${int(r.delta)} stk.`,
            r.valueOere === null ? "Uden kostpris" : `${r.valueOere > 0 ? "+" : ""}${kr(r.valueOere)}`,
          )}
        />
      ));
  }
}

/** De fire arbejdslister under tallene. `locationSlug` null = alle butikker (kun ejeren). */
export function ValueLists({ locationSlug, onCostSaved }: { locationSlug: string | null; onCostSaved: () => void }) {
  const [kind, setKind] = useState<ListKind>("missing-cost");
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<{ key: string; data: ListPage | null; error: string | null } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const key = JSON.stringify([kind, locationSlug, search, page, attempt]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(q.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [q]);

  // Ny butik: tilbage til side 1.
  const [shownSlug, setShownSlug] = useState(locationSlug);
  if (shownSlug !== locationSlug) {
    setShownSlug(locationSlug);
    setPage(1);
  }

  useEffect(() => {
    const controller = new AbortController();
    fetchList({ kind, locationSlug, q: search, page }, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setResult({ key, data, error: null });
      })
      .catch((err: Error) => {
        if (!controller.signal.aborted) setResult({ key, data: null, error: err.message });
      });
    return () => controller.abort();
  }, [key, kind, locationSlug, search, page]);

  const loading = result?.key !== key;
  const data = result?.data && result.data.kind === kind ? result.data : null;
  const tab = TABS.find((t) => t.id === kind)!;
  const pages = data ? Math.max(1, Math.ceil(data.total / data.perPage)) : 1;

  return (
    <section className="flex flex-col gap-3">
      <div role="tablist" aria-label="Lister" className="flex flex-wrap gap-x-1 border-b border-sand">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={t.id === kind}
            onClick={() => {
              setKind(t.id);
              setPage(1);
            }}
            className={`-mb-px min-h-11 border-b-2 px-3 text-[14px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-light ${
              t.id === kind ? "border-green-eco font-semibold text-green-eco" : "border-transparent text-gray hover:text-charcoal"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <Input
        type="search"
        aria-label="Søg i listen"
        placeholder="Søg på navn eller stregkode"
        className="min-h-11 sm:max-w-sm"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />

      {!loading && result?.error ? (
        <Notice tone="danger" action={<Button className="min-h-11" onClick={() => setAttempt((n) => n + 1)}>Prøv igen</Button>}>
          {result.error}
        </Notice>
      ) : !data ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-12 rounded-lg" />
          ))}
        </div>
      ) : (
        <div role="tabpanel" aria-busy={loading || undefined} className="rounded-xl border border-sand bg-white">
          {data.rows.length === 0 ? (
            <p className="px-4 py-10 text-center text-[14px] text-gray">{search ? "Ingen varer matcher søgningen." : tab.empty}</p>
          ) : (
            <ul className="divide-y divide-sand">{rows(data, onCostSaved)}</ul>
          )}
        </div>
      )}

      {data && data.total > 0 && (
        <div className="flex items-center justify-between gap-3 text-[13px] text-gray tabular-nums">
          <span>
            {int((data.page - 1) * data.perPage + 1)}–{int(Math.min(data.total, data.page * data.perPage))} af {int(data.total)}
          </span>
          {pages > 1 && (
            <div className="flex items-center gap-2">
              <Button className="min-h-11" disabled={data.page <= 1 || loading} onClick={() => setPage(data.page - 1)}>
                Forrige
              </Button>
              <Button className="min-h-11" disabled={data.page >= pages || loading} onClick={() => setPage(data.page + 1)}>
                Næste
              </Button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
