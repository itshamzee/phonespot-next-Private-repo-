"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button, Input, Notice, Skeleton } from "@/components/admin/ui";
import { int, kr } from "@/components/admin/ui/format-number";
import { formatWhen } from "@/lib/transfers/format";
import type { ListKind, ListPage, ListProduct, ListRows } from "@/lib/stock/valuation-core";
import { fetchList } from "./api";
import { CostInput } from "./cost-input";

const TABS: { id: ListKind; label: string; help: string; empty: string }[] = [
  {
    id: "missing-cost",
    label: "Mangler pris",
    help: "Skriv, hvad én koster at købe ind. Prisen gemmes, når du går videre, og gælder i alle butikker.",
    empty: "Alle varer på lager har en indkøbspris.",
  },
  { id: "not-counted", label: "Mangler at blive talt", help: "Varer, der står med lager, men ikke er talt endnu.", empty: "Alle varer med lager er talt." },
  { id: "drafts", label: "Nye varer", help: "Varer, der blev oprettet under optællingen og mangler at blive set igennem.", empty: "Ingen nye varer venter på gennemgang." },
  { id: "differences", label: "Tallet passede ikke", help: "Optællinger, hvor det talte antal var et andet end det, systemet troede.", empty: "Alle optællinger passede med systemet." },
];

const TYPES = [
  { id: null, label: "Alle" },
  { id: "part", label: "Reservedele" },
  { id: "accessory", label: "Tilbehør" },
] as const;
type TypeFilter = (typeof TYPES)[number]["id"];

const segment = (on: boolean) =>
  `inline-flex h-11 shrink-0 items-center gap-1.5 rounded-lg px-3 text-[14px] transition-[background-color,color,box-shadow,transform] duration-200 ease-out active:scale-[0.97] sm:h-9 ${
    on ? "bg-white font-semibold shadow-[0_1px_2px_rgba(21,33,27,0.12)]" : "text-[#3D4842] hover:text-[#15211B]"
  }`;

const meta = (row: ListProduct, ...rest: (string | null)[]) =>
  [row.type === "part" ? "Reservedel" : "Tilbehør", row.code, ...rest].filter(Boolean).join(" · ");

function Line({ title, details, aside }: { title: string; details: string; aside: ReactNode }) {
  return (
    <li className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
      <div className="min-w-0 py-1">
        <p className="break-words text-[14px] font-medium text-charcoal">{title}</p>
        <p className="mt-0.5 break-words text-[12px] text-gray">{details}</p>
      </div>
      {aside}
    </li>
  );
}

const amount = (main: string, sub?: string) => (
  <div className="shrink-0 py-1 tabular-nums sm:text-right">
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
            r.costPriceOere === null ? "Mangler indkøbspris" : `Indkøbspris ${kr(r.costPriceOere)}`,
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
            r.valueOere === null ? "Uden indkøbspris" : `${r.valueOere > 0 ? "+" : ""}${kr(r.valueOere)}`,
          )}
        />
      ));
  }
}

/**
 * De fire arbejdslister under tallene. `locationSlug` null = alle butikker (kun ejeren).
 * `initial` er første side af "mangler pris", som serveren allerede har regnet ud.
 */
export function ValueLists({
  locationSlug,
  kind,
  onKind,
  counts,
  initial,
  onCostSaved,
}: {
  locationSlug: string | null;
  kind: ListKind;
  onKind: (kind: ListKind) => void;
  counts: Partial<Record<ListKind, number>>;
  initial?: ListPage;
  onCostSaved: () => void;
}) {
  const [type, setType] = useState<TypeFilter>(null);
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const key = JSON.stringify([kind, locationSlug, type, search, page, attempt]);
  const [result, setResult] = useState<{ key: string; data: ListPage | null; error: string | null } | null>(
    initial && kind === initial.kind ? { key, data: initial, error: null } : null,
  );
  const seeded = useRef<string | null>(initial && kind === initial.kind ? key : null);
  // Priser gemt på den viste side. De varer falder ud af listen, når den hentes igen.
  const [saved, setSaved] = useState({ key, n: 0 });
  const savedHere = saved.key === key ? saved.n : 0;

  useEffect(() => {
    if (q.trim() === search) return;
    const timer = setTimeout(() => {
      setSearch(q.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [q, search]);

  // Ny liste: tilbage til side 1.
  const [shownKind, setShownKind] = useState(kind);
  if (shownKind !== kind) {
    setShownKind(kind);
    setPage(1);
  }

  // Ny butik: tilbage til side 1.
  const [shownSlug, setShownSlug] = useState(locationSlug);
  if (shownSlug !== locationSlug) {
    setShownSlug(locationSlug);
    setPage(1);
  }

  useEffect(() => {
    // Første visning kom med fra serveren.
    if (seeded.current === key) return;
    seeded.current = null;
    const controller = new AbortController();
    fetchList({ kind, locationSlug, type, q: search, page }, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setResult({ key, data, error: null });
      })
      .catch((err: Error) => {
        if (!controller.signal.aborted) setResult({ key, data: null, error: err.message });
      });
    return () => controller.abort();
  }, [key, kind, locationSlug, type, search, page]);

  const costSaved = () => {
    setSaved((s) => ({ key, n: (s.key === key ? s.n : 0) + 1 }));
    onCostSaved();
  };
  /**
   * "Næste" efter gemte priser: de gemte varer er ude af listen, så de næste varer er
   * rykket frem på samme sidetal. Ellers ville de blive sprunget over.
   */
  const next = () => {
    if (kind === "missing-cost" && savedHere > 0) setAttempt((n) => n + 1);
    else setPage((p) => p + 1);
  };

  const loading = result?.key !== key;
  const data = result?.data && result.data.kind === kind ? result.data : null;
  const tab = TABS.find((t) => t.id === kind)!;
  const pages = data ? Math.max(1, Math.ceil(data.total / data.perPage)) : 1;

  return (
    <section className="flex flex-col gap-3">
      <div>
        <h2 className="text-[17px] font-bold">Det skal du kigge på</h2>
        <p className="text-[14px] text-[#5E6A63]">{tab.help}</p>
      </div>

      <div role="tablist" aria-label="Lister" className="flex max-w-full gap-1 self-start overflow-x-auto rounded-xl bg-[#ECEFEA] p-1">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={t.id === kind} onClick={() => onKind(t.id)} className={segment(t.id === kind)}>
            {t.label}
            {(counts[t.id] ?? 0) > 0 && (
              <span className="rounded-full bg-[#FBEFD9] px-1.5 text-[12px] font-semibold text-[#8A4B08] tabular-nums">{int(counts[t.id]!)}</span>
            )}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Input
          type="search"
          aria-label="Søg i listen"
          placeholder="Søg på navn eller stregkode"
          className="min-h-11 sm:max-w-sm"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <div role="group" aria-label="Varetype" className="flex gap-1 rounded-xl bg-[#ECEFEA] p-1">
          {TYPES.map((t) => (
            <button
              key={t.label}
              type="button"
              aria-pressed={type === t.id}
              onClick={() => {
                setType(t.id);
                setPage(1);
              }}
              className={segment(type === t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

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
        <div
          role="tabpanel"
          aria-busy={loading || undefined}
          className={`rounded-2xl border border-[#E3E7E1] bg-white transition-opacity duration-200 ${loading ? "opacity-60" : ""}`}
        >
          {data.rows.length === 0 ? (
            <p className="px-4 py-10 text-center text-[14px] text-gray">{search || type ? "Ingen varer passer til søgningen." : tab.empty}</p>
          ) : (
            <ul className="divide-y divide-[#EEF1EC]">{rows(data, costSaved)}</ul>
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
              <Button className="min-h-11" disabled={data.page >= pages || loading} onClick={next}>
                Næste
              </Button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
