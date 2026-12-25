"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { SCOPE_LABELS, type ScopeSlug } from "@/lib/auth/store-scope";
import {
  COUNT_STORE_SLUGS,
  STOCK_LABELS,
  canRequestRow,
  isLow,
  requestSources,
  type OverviewRow,
} from "@/lib/stock/rules";
import { CATEGORY_LABELS } from "@/lib/stock/count-parts";
import type { PartFilterOptions } from "@/lib/stock/filter-options";
import { formatKr } from "@/lib/transfers/format";
import { RequestDialog } from "./request-dialog";

type Filters = { type: OverviewRow["itemType"] | ""; brand: string; model: string; category: string; inStock: boolean };

const TYPE_OPTIONS: { id: Filters["type"]; label: string }[] = [
  { id: "", label: "Alle varer" },
  { id: "reservedel", label: "Reservedele" },
  { id: "tilbehoer", label: "Tilbehør" },
  { id: "serievare", label: "Enheder" },
];

const selectClass =
  "h-11 min-w-0 flex-1 rounded-lg border border-[#C9D0C7] bg-white px-3 text-[14px] text-[#15211B] outline-none focus:border-[#1A3D2E] min-[720px]:h-9 min-[720px]:flex-none";

const TYPE_LABEL = { serievare: "Serievare", reservedel: "Reservedel", tilbehoer: "Tilbehør" } as const;

function priceLabel(row: OverviewRow): string {
  if (!row.price || row.price <= 0) return "–";
  if (row.priceMax && row.priceMax > row.price) return `fra ${formatKr(row.price)}`;
  return formatKr(row.price);
}

/** Antal i en butik som en lille pille: egen butik mørk, andre butikker grønne, 0 dæmpet. */
function QtyPill({ value, own, low, title }: { value: string | number; own: boolean; low: boolean; title?: string }) {
  const has = typeof value === "string" ? value !== "–" : value > 0;
  const tone = low
    ? "bg-[#FBEFD9] text-[#9A5B0A]"
    : !has
      ? "text-[#A3ABA5]"
      : own
        ? "bg-[#1A3D2E] text-white"
        : "bg-[#E7EFE9] text-[#1A3D2E]";
  return (
    <span className="flex justify-center" title={title}>
      <span className={`inline-flex h-7 min-w-9 items-center justify-center rounded-full px-2 text-[14px] font-semibold tabular-nums ${tone}`}>
        {value}
      </span>
    </span>
  );
}

function subtitle(row: OverviewRow, mine: ScopeSlug | null): string {
  const parts: string[] = [TYPE_LABEL[row.itemType]];
  if (row.itemType !== "reservedel") parts.push(row.vatScheme === "brugtmoms" ? "brugtmoms" : "25 % moms");
  const min = mine ? row.min[mine] : null;
  if (min && min > 0) parts.push(`min. ${min}`);
  if (row.inTransit > 0) parts.push(`${row.inTransit} på vej`);
  return parts.join(" · ");
}

/** Butikken med mest lager (samme valg som Anmod-dialogen starter på). */
function bestSource(row: OverviewRow, mine: ScopeSlug): ScopeSlug | undefined {
  return [...requestSources(row, mine)].sort((a, b) => row.qty[b] - row.qty[a])[0];
}

/** Telefonens kort: eget lager fremhævet, de andre butikkers lager i én stille linje. */
function RowCard({
  row,
  mine,
  cost,
  slugs,
  onRequest,
}: {
  row: OverviewRow;
  mine: ScopeSlug | null;
  cost: boolean;
  slugs: ScopeSlug[];
  onRequest: () => void;
}) {
  const source = mine && canRequestRow(row, mine) ? bestSource(row, mine) : undefined;
  const elsewhere = slugs.filter((s) => s !== mine && row.qty[s] > 0);
  return (
    <li className="flex flex-col gap-1.5 py-3.5">
      <b className="text-[15px] font-bold">{row.name}</b>
      <span className="text-[13px] text-[#5E6A63]">{subtitle(row, mine)}</span>
      <span className="text-[13px] tabular-nums text-[#5E6A63]">
        {cost ? `Kostpris ${formatKr(row.costPrice)} · ` : ""}Pris {priceLabel(row)}
      </span>
      {row.alwaysInStock ? (
        <span className="text-[15px] font-semibold">Altid på lager</span>
      ) : (
        <>
          {mine && (
            <span className={`text-[16px] font-semibold tabular-nums ${isLow(row, mine) ? "text-[#9A5B0A]" : ""}`}>
              Hos jer: {row.qty[mine]}
            </span>
          )}
          {elsewhere.length > 0 ? (
            <span className="flex flex-wrap gap-1.5">
              {elsewhere.map((s) => (
                <span key={s} className="rounded-full bg-[#E7EFE9] px-2.5 py-1 text-[13px] font-medium tabular-nums text-[#1A3D2E]">
                  {STOCK_LABELS[s]} {row.qty[s]}
                </span>
              ))}
            </span>
          ) : (
            <span className="text-[13px] text-[#5E6A63]">{mine ? "Ingen i de andre butikker" : "Ikke på lager"}</span>
          )}
        </>
      )}
      {source && (
        <button
          type="button"
          onClick={onRequest}
          className="mt-1 flex h-11 w-full items-center justify-center rounded-lg border border-[#1A3D2E] text-[14px] font-semibold text-[#1A3D2E] active:bg-[#E7EFE9]"
        >
          Hent fra {STOCK_LABELS[source]}
        </button>
      )}
    </li>
  );
}

/** Vareliste med søgning, butiksfilter, kostpris-toggle og Anmod. Data kommer server-side paginerede. */
export function VarerList(props: {
  filters: Filters;
  /** Mærker, modeller og deltyper; kun hentet, når der filtreres på reservedele. */
  options: PartFilterOptions | null;
  rows: OverviewRow[];
  total: number;
  page: number;
  perPage: number;
  q: string;
  kun: boolean;
  mine: ScopeSlug | null;
  canSeeCost: boolean;
}) {
  const { mine, canSeeCost } = props;
  const pathname = usePathname();
  const fromProps = () => ({
    rows: props.rows,
    total: props.total,
    page: props.page,
    perPage: props.perPage,
    q: props.q,
    kun: props.kun,
    filters: props.filters,
    options: props.options,
  });
  // Listen ejes af klienten: et klik skifter med det samme og henter rækkerne fra API'et.
  // Kommer der nye data fra serveren (fx efter en anmodning), overtager de.
  const [view, setView] = useState(fromProps);
  const [seenRows, setSeenRows] = useState(props.rows);
  if (seenRows !== props.rows) {
    setSeenRows(props.rows);
    setView(fromProps());
  }
  const { rows, total, page, perPage, q, kun, filters, options } = view;
  const [search, setSearch] = useState(props.q);
  const [showCost, setShowCost] = useState(true);
  const [requesting, setRequesting] = useState<OverviewRow | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const first = useRef(true);
  const request = useRef(0);

  function go(next: { q?: string; kun?: boolean; page?: number; filters?: Partial<Filters> }) {
    const params = new URLSearchParams();
    const nq = next.q ?? q;
    const nk = next.kun ?? kun;
    const np = next.page ?? 1;
    const f = { ...filters, ...next.filters };
    if (nq) params.set("q", nq);
    if (nk) params.set("kun", "1");
    if (f.type) params.set("type", f.type);
    if (f.type === "reservedel") {
      if (f.brand) params.set("maerke", f.brand);
      if (f.model) params.set("model", f.model);
      if (f.category) params.set("del", f.category);
    }
    if (f.inStock) params.set("lager", "1");
    if (np > 1) params.set("side", String(np));
    const qs = params.toString();
    window.history.replaceState(null, "", qs ? `${pathname}?${qs}` : pathname);

    const id = ++request.current;
    setView((v) => ({ ...v, q: nq, kun: nk, filters: f, page: np }));
    setLoading(true);
    setFailed(false);
    fetch(`/api/admin/stock/overview${qs ? `?${qs}` : ""}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { rows: OverviewRow[]; total: number; page: number; perPage: number; options?: PartFilterOptions | null }) => {
        if (id !== request.current) return;
        setView((v) => ({ ...v, rows: d.rows, total: d.total, page: d.page, perPage: d.perPage, options: d.options ?? v.options }));
        setLoading(false);
      })
      .catch(() => {
        if (id !== request.current) return;
        setLoading(false);
        setFailed(true);
      });
  }

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (search === q) return;
    const t = setTimeout(() => go({ q: search, page: 1 }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const cost = canSeeCost && showCost;
  // De fire optællingsbutikker og webshoppen. Den gamle Vejle-profil vises ikke: den er afløst af Kontor og Gågade.
  const slugs: ScopeSlug[] = [
    ...COUNT_STORE_SLUGS,
    "webshop",
  ];
  const columns = `minmax(180px,1fr) ${cost ? "90px " : ""}90px repeat(${slugs.length}, 72px) 90px`;
  const emptyText = q ? "Ingen varer matcher søgningen." : kun ? "Ingen varer på lager i din butik endnu." : "Ingen varer endnu.";
  const pages = Math.max(1, Math.ceil(total / perPage));

  return (
    <section className="flex flex-col gap-3.5 rounded-xl border border-[#E2E5E0] bg-white px-5 py-[18px]">
      <div className="flex flex-wrap items-center gap-2.5">
        <label className="flex h-11 min-w-[260px] flex-[1_1_300px] items-center rounded-lg border border-[#C9D0C7] px-3">
          <input
            type="search"
            aria-label="Søg i varer"
            placeholder="Søg på navn, EAN, IMEI"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1 border-0 bg-transparent text-[14px] outline-none"
          />
        </label>
        {mine && (
          <div role="group" aria-label="Vis lager" className="flex gap-1 rounded-[10px] bg-[#E9ECE7] p-1">
            {[
              { id: true, label: `Kun ${SCOPE_LABELS[mine]}` },
              { id: false, label: "Alle butikker" },
            ].map((o) => (
              <button
                key={String(o.id)}
                type="button"
                aria-pressed={kun === o.id}
                onClick={() => go({ kun: o.id, page: 1 })}
                className={`h-11 rounded-lg px-3 text-[14px] min-[720px]:h-8 ${kun === o.id ? "bg-white font-semibold" : "text-[#3D4842]"}`}
              >
                {o.label}
              </button>
            ))}
          </div>
        )}
        {canSeeCost && (
          <label className="flex min-h-11 items-center gap-2 text-[14px]">
            <input type="checkbox" checked={showCost} onChange={(e) => setShowCost(e.target.checked)} />
            Vis kostpris
          </label>
        )}
      </div>

      <div className="flex flex-col gap-2.5">
        <div role="group" aria-label="Varetype" className="flex gap-1 self-start overflow-x-auto rounded-[10px] bg-[#E9ECE7] p-1">
          {TYPE_OPTIONS.map((o) => (
            <button
              key={o.id || "alle"}
              type="button"
              aria-pressed={filters.type === o.id}
              onClick={() => go({ filters: { type: o.id, brand: "", model: "", category: "" }, page: 1 })}
              className={`h-11 shrink-0 rounded-lg px-3 text-[14px] min-[720px]:h-8 ${
                filters.type === o.id ? "bg-white font-semibold" : "text-[#3D4842]"
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {filters.type === "reservedel" && options && (
            <>
              <select
                aria-label="Mærke"
                value={filters.brand}
                onChange={(e) => go({ filters: { brand: e.target.value, model: "" }, page: 1 })}
                className={selectClass}
              >
                <option value="">Alle mærker</option>
                {options.brands.map((b) => (
                  <option key={b.name} value={b.name}>
                    {b.name}
                  </option>
                ))}
              </select>
              <select
                aria-label="Model"
                value={filters.model}
                disabled={!filters.brand}
                onChange={(e) => go({ filters: { model: e.target.value }, page: 1 })}
                className={`${selectClass} disabled:opacity-50`}
              >
                <option value="">{filters.brand ? "Alle modeller" : "Vælg mærke først"}</option>
                {(options.brands.find((b) => b.name === filters.brand)?.models ?? []).map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <select
                aria-label="Deltype"
                value={filters.category}
                onChange={(e) => go({ filters: { category: e.target.value }, page: 1 })}
                className={selectClass}
              >
                <option value="">Alle deltyper</option>
                {options.categories.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABELS[c] ?? c}
                  </option>
                ))}
              </select>
            </>
          )}
          <label className="flex min-h-11 items-center gap-2 text-[14px] min-[720px]:min-h-9">
            <input type="checkbox" checked={filters.inStock} onChange={(e) => go({ filters: { inStock: e.target.checked }, page: 1 })} />
            Kun på lager i en butik
          </label>
          {(filters.type || filters.inStock) && (
            <button
              type="button"
              onClick={() => go({ filters: { type: "", brand: "", model: "", category: "", inStock: false }, page: 1 })}
              className="min-h-11 px-1 text-[14px] font-medium text-[#1A3D2E] underline-offset-4 hover:underline min-[720px]:min-h-9"
            >
              Nulstil filtre
            </button>
          )}
        </div>
      </div>

      {failed && (
        <p role="alert" className="rounded-lg bg-[#FBEFD9] px-3 py-2.5 text-[14px] text-[#7A4708]">
          Listen kunne ikke hentes. Prøv igen om lidt.
        </p>
      )}

      <ul
        className={`flex flex-col divide-y divide-[#EEF0EC] transition-opacity min-[720px]:hidden ${loading ? "opacity-50" : ""}`}
        aria-label="Varer"
        aria-busy={loading}
      >
        {rows.length === 0 && <li className="py-10 text-center text-[14px] text-[#5E6A63]">{emptyText}</li>}
        {rows.map((row) => (
          <RowCard key={row.rowKey} row={row} mine={mine} cost={cost} slugs={slugs} onRequest={() => setRequesting(row)} />
        ))}
      </ul>

      <div className={`hidden overflow-x-auto transition-opacity min-[720px]:block ${loading ? "opacity-50" : ""}`} aria-busy={loading}>
        <div className="min-w-[960px] text-[14px]">
          <div
            className="sticky top-0 z-10 grid items-end gap-3 border-b border-[#E2E5E0] bg-white p-2 text-[13px] font-semibold text-[#5E6A63]"
            style={{ gridTemplateColumns: columns }}
          >
            <span>Vare</span>
            {cost && <span className="text-right">Kostpris</span>}
            <span className="text-right">Pris</span>
            {slugs.map((s) => (
              <span key={s} className={`text-center leading-tight ${s === mine ? "text-[#15211B]" : ""}`}>
                {STOCK_LABELS[s]}
                {s === mine && <span className="block text-[11px] font-medium text-[#5E6A63]">Din butik</span>}
              </span>
            ))}
            <span />
          </div>

          {rows.length === 0 && (
            <p className="px-2 py-10 text-center text-[#5E6A63]">{emptyText}</p>
          )}

          {rows.map((row) => {
            const requestable = canRequestRow(row, mine);
            return (
              <div
                key={row.rowKey}
                className="grid items-center gap-3 rounded-lg border-b border-[#EEF0EC] px-2 py-2.5 hover:bg-[#F7F8F6]"
                style={{ gridTemplateColumns: columns }}
              >
                <span className="min-w-0">
                  <b className="block truncate font-bold" title={row.name}>
                    {row.name}
                  </b>
                  <span className="text-[13px] text-[#5E6A63]">{subtitle(row, mine)}</span>
                </span>
                {cost && <span className="text-right tabular-nums">{formatKr(row.costPrice)}</span>}
                <span className="text-right tabular-nums">{priceLabel(row)}</span>
                {slugs.map((s) => {
                  const empty = row.kind === "sku" && row.qty[s] === 0 && row.min[s] === null;
                  return (
                    <QtyPill
                      key={s}
                      value={row.alwaysInStock ? "Altid" : empty && row.itemType !== "reservedel" ? "–" : row.qty[s]}
                      own={s === mine}
                      low={isLow(row, s)}
                      title={isLow(row, s) ? "Under minimum" : undefined}
                    />
                  );
                })}
                {requestable ? (
                  <button
                    type="button"
                    onClick={() => setRequesting(row)}
                    className="flex h-[34px] items-center justify-center rounded-lg bg-[#1A3D2E] font-semibold text-white hover:bg-[#245240]"
                  >
                    Anmod
                  </button>
                ) : (
                  <span />
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 text-[13px] text-[#5E6A63]">
        <span>
          {loading ? "Henter… " : ""}
          {total === 0 ? "Ingen varer" : `${(page - 1) * perPage + 1}–${Math.min(total, page * perPage)} af ${total}`}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => go({ page: page - 1 })}
            className="h-11 rounded-lg border border-[#C9D0C7] px-3 text-[#15211B] disabled:opacity-40 min-[720px]:h-8"
          >
            Forrige
          </button>
          <span className="px-2 tabular-nums">
            {page} / {pages}
          </span>
          <button
            type="button"
            disabled={page >= pages}
            onClick={() => go({ page: page + 1 })}
            className="h-11 rounded-lg border border-[#C9D0C7] px-3 text-[#15211B] disabled:opacity-40 min-[720px]:h-8"
          >
            Næste
          </button>
        </div>
      </div>

      {mine && requesting && <RequestDialog row={requesting} mine={mine} onClose={() => setRequesting(null)} />}
    </section>
  );
}
