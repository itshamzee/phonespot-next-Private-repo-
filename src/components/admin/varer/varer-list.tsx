"use client";

import { Fragment, useEffect, useRef, useState } from "react";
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
import {
  CATEGORY_LABELS,
  PART_GROUPS,
  isLeftoverPart,
  partColor,
  partGroup,
  partLabel,
  type PartGroup,
} from "@/lib/stock/part-display";
import type { PartFilterOptions } from "@/lib/stock/filter-options";
import { formatKr } from "@/lib/transfers/format";
import { RequestDialog } from "./request-dialog";

type Filters = {
  type: OverviewRow["itemType"] | "";
  brand: string;
  model: string;
  category: string;
  inStock: boolean;
};

const TYPE_OPTIONS: { id: Filters["type"]; label: string }[] = [
  { id: "", label: "Alle varer" },
  { id: "reservedel", label: "Reservedele" },
  { id: "tilbehoer", label: "Tilbehør" },
  { id: "serievare", label: "Enheder" },
];

type ListData = {
  rows: OverviewRow[];
  total: number;
  page: number;
  perPage: number;
  options?: PartFilterOptions | null;
};

function fetchList(qs: string): Promise<ListData> {
  return fetch(`/api/admin/stock/overview${qs ? `?${qs}` : ""}`, {
    cache: "no-store",
  }).then((r) =>
    r.ok
      ? (r.json() as Promise<ListData>)
      : Promise.reject(new Error(String(r.status))),
  );
}

/** Rækker glider 6 px op og toner ind; slået fra for dem, der har bedt om mindre bevægelse. */
const MOTION_CSS = `
@keyframes varer-row-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
.varer-row-in { animation: varer-row-in 220ms cubic-bezier(0.23, 1, 0.32, 1) both; }
@media (prefers-reduced-motion: reduce) { .varer-row-in { animation: none; } }
`;
const rowDelay = (i: number) => ({
  animationDelay: `${Math.min(i, 10) * 18}ms`,
});

const segmentClass = (on: boolean) =>
  `h-11 shrink-0 rounded-lg px-3 text-[14px] transition-[background-color,color,box-shadow,transform] duration-200 ease-out active:scale-[0.97] min-[720px]:h-8 ${
    on
      ? "bg-white font-semibold shadow-[0_1px_2px_rgba(21,33,27,0.12)]"
      : "text-[#3D4842] hover:text-[#15211B]"
  }`;

const selectClass =
  "h-11 min-w-0 flex-1 rounded-lg border border-[#C9D0C7] bg-white px-3 text-[14px] text-[#15211B] outline-none focus:border-[#1A3D2E] min-[720px]:h-9 min-[720px]:flex-none";

const TYPE_LABEL = {
  serievare: "Serievare",
  reservedel: "Reservedel",
  tilbehoer: "Tilbehør",
} as const;

function priceLabel(row: OverviewRow): string {
  if (!row.price || row.price <= 0) return "–";
  if (row.priceMax && row.priceMax > row.price)
    return `fra ${formatKr(row.price)}`;
  return formatKr(row.price);
}

/** Antal i en butik som en lille pille: egen butik mørk, andre butikker grønne, 0 dæmpet. */
function QtyPill({
  value,
  own,
  low,
  title,
}: {
  value: string | number;
  own: boolean;
  low: boolean;
  title?: string;
}) {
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
      <span
        className={`inline-flex h-7 min-w-9 items-center justify-center rounded-full px-2 text-[14px] font-semibold tabular-nums ${tone}`}
      >
        {value}
      </span>
    </span>
  );
}

/**
 * Varens navn. Er en model valgt, står modellen allerede i filteret, så her vises kun delen
 * ("Skærm") og dens variant ("Soft OLED (Premium)") i en roligere skrift. Farvede dele får en prik.
 */
function ItemName({ row, model, className }: { row: OverviewRow; model?: string; className: string }) {
  const part = row.itemType === "reservedel";
  const color = part ? partColor(row.name) : null;
  const label = part && model ? partLabel(row.name, model) : row.name;
  const cut = part && model ? label.indexOf(" — ") : -1;
  const main = cut > 0 ? label.slice(0, cut) : label;
  const variant = cut > 0 ? label.slice(cut + 3) : "";
  return (
    <span className={`flex min-w-0 items-center gap-2.5 ${className}`} title={row.name}>
      {color && (
        <span
          aria-hidden
          className="h-[18px] w-[18px] shrink-0 rounded-full border border-black/20 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.35)]"
          style={{ backgroundColor: color.hex }}
        />
      )}
      <span className="min-w-0 truncate">
        <b className="font-bold">{main}</b>
        {variant && <span className="ml-2 text-[#5E6A63]">{variant}</span>}
      </span>
    </span>
  );
}

/** Overskrift for en gruppe dele, når en model er valgt. */
function GroupHeading({ group, count }: { group: PartGroup; count: number }) {
  return (
    <div className="varer-row-in flex items-baseline gap-2 px-2 pb-1.5 pt-5 first:pt-2">
      <h3 className="text-[15px] font-bold text-[#15211B]">{group}</h3>
      <span className="text-[13px] tabular-nums text-[#5E6A63]">{count}</span>
    </div>
  );
}

function subtitle(row: OverviewRow, mine: ScopeSlug | null, grouped = false): string {
  // Under en gruppeoverskrift ville deltypen bare gentage overskriften.
  if (grouped) {
    const extra: string[] = [];
    const m = mine ? row.min[mine] : null;
    if (m && m > 0) extra.push(`min. ${m}`);
    if (row.inTransit > 0) extra.push(`${row.inTransit} på vej`);
    return extra.join(" · ");
  }
  const parts: string[] = [
    row.itemType === "reservedel" && row.category
      ? (CATEGORY_LABELS[row.category] ?? row.category)
      : TYPE_LABEL[row.itemType],
  ];
  if (row.itemType !== "reservedel")
    parts.push(row.vatScheme === "brugtmoms" ? "brugtmoms" : "25 % moms");
  const min = mine ? row.min[mine] : null;
  if (min && min > 0) parts.push(`min. ${min}`);
  if (row.inTransit > 0) parts.push(`${row.inTransit} på vej`);
  return parts.join(" · ");
}

/** Butikken med mest lager (samme valg som Anmod-dialogen starter på). */
function bestSource(row: OverviewRow, mine: ScopeSlug): ScopeSlug | undefined {
  return [...requestSources(row, mine)].sort(
    (a, b) => row.qty[b] - row.qty[a],
  )[0];
}

/** Telefonens kort: eget lager fremhævet, de andre butikkers lager i én stille linje. */
function RowCard({
  row,
  mine,
  cost,
  slugs,
  onRequest,
  index,
  model,
}: {
  index: number;
  /** Den valgte model, når listen er delt op i grupper. */
  model?: string;
  row: OverviewRow;
  mine: ScopeSlug | null;
  cost: boolean;
  slugs: ScopeSlug[];
  onRequest: () => void;
}) {
  const source =
    mine && canRequestRow(row, mine) ? bestSource(row, mine) : undefined;
  const elsewhere = slugs.filter((s) => s !== mine && row.qty[s] > 0);
  return (
    <li
      className="varer-row-in flex flex-col gap-1.5 py-3.5"
      style={rowDelay(index)}
    >
      <ItemName row={row} model={model} className="text-[15px]" />
      {subtitle(row, mine, !!model) && (
        <span className="text-[13px] text-[#5E6A63]">{subtitle(row, mine, !!model)}</span>
      )}
      <span className="text-[13px] tabular-nums text-[#5E6A63]">
        {cost ? `Kostpris ${formatKr(row.costPrice)} · ` : ""}Pris{" "}
        {priceLabel(row)}
      </span>
      {row.alwaysInStock ? (
        <span className="text-[15px] font-semibold">Altid på lager</span>
      ) : (
        <>
          {mine && (
            <span
              className={`text-[16px] font-semibold tabular-nums ${isLow(row, mine) ? "text-[#9A5B0A]" : ""}`}
            >
              Hos jer: {row.qty[mine]}
            </span>
          )}
          {elsewhere.length > 0 ? (
            <span className="flex flex-wrap gap-1.5">
              {elsewhere.map((s) => (
                <span
                  key={s}
                  className="rounded-full bg-[#E7EFE9] px-2.5 py-1 text-[13px] font-medium tabular-nums text-[#1A3D2E]"
                >
                  {STOCK_LABELS[s]} {row.qty[s]}
                </span>
              ))}
            </span>
          ) : (
            <span className="text-[13px] text-[#5E6A63]">
              {mine ? "Ingen i de andre butikker" : "Ikke på lager"}
            </span>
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
  // Tæller op, hver gang listen får nyt indhold, så rækkerne glider blødt ind.
  const [stamp, setStamp] = useState(0);
  if (seenRows !== props.rows) {
    setSeenRows(props.rows);
    setView(fromProps());
    setStamp((n) => n + 1);
  }
  const { total, page, perPage, q, kun, filters, options } = view;
  // Med en valgt model deles delene op i grupper (skærme, batterier, bagsider ...).
  const grouped = filters.type === "reservedel" && !!filters.model;
  const groupOf = (r: OverviewRow) =>
    PART_GROUPS.indexOf(partGroup(r.category));
  // Kvaliteter fra en gammel import, som ingen reparation bruger, vises kun hvis der ligger noget på dem.
  const inUse = (r: OverviewRow) => {
    const tier = r.name.includes(" — ") ? r.name.slice(r.name.lastIndexOf(" — ") + 3) : null;
    return !isLeftoverPart(r.name, tier) || Object.values(r.qty).some((n) => n > 0);
  };
  const rows = grouped
    ? view.rows.filter(inUse).sort((a, b) => groupOf(a) - groupOf(b))
    : view.rows;
  const groupStart = (i: number): PartGroup | null => {
    if (!grouped) return null;
    const g = partGroup(rows[i].category);
    return i === 0 || partGroup(rows[i - 1].category) !== g ? g : null;
  };
  const groupCount = (g: PartGroup) =>
    rows.filter((r) => partGroup(r.category) === g).length;
  const [search, setSearch] = useState(props.q);
  const [showCost, setShowCost] = useState(true);
  const [requesting, setRequesting] = useState<OverviewRow | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const first = useRef(true);
  const request = useRef(0);
  const synced = useRef(false);
  // Svar, der allerede er hentet, så et skift tilbage til en fane er øjeblikkeligt.
  const cache = useRef(new Map<string, ListData>());

  function queryString(
    nq: string,
    nk: boolean,
    f: Filters,
    np: number,
  ): string {
    const params = new URLSearchParams();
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
    return params.toString();
  }

  // Hent de andre faner i baggrunden, én ad gangen, så første klik også er hurtigt
  // uden at belaste databasen med mange forespørgsler på én gang.
  useEffect(() => {
    const store = cache.current;
    store.clear();
    let cancelled = false;
    const none = { brand: "", model: "", category: "", inStock: false };
    const queue = TYPE_OPTIONS.filter((o) => o.id !== props.filters.type).map((o) =>
      queryString("", props.kun, { ...none, type: o.id }, 1),
    );
    const timer = setTimeout(async () => {
      for (const qs of queue) {
        if (cancelled) return;
        try {
          store.set(qs, await fetchList(qs));
        } catch {
          return;
        }
      }
    }, 600);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.rows]);

  /**
   * Et filtervalg bliver et trin i browserens historik, så Tilbage fører til det forrige valg.
   * Søgning erstatter trinnet, mens man skriver, så hvert bogstav ikke bliver et trin.
   */
  function go(
    next: { q?: string; kun?: boolean; page?: number; filters?: Partial<Filters> },
    history: "push" | "replace" | "none" = "push",
  ) {
    const nq = next.q ?? q;
    const nk = next.kun ?? kun;
    const np = next.page ?? 1;
    const f = { ...filters, ...next.filters };
    const qs = queryString(nq, nk, f, np);
    const url = qs ? `${pathname}?${qs}` : pathname;
    if (history === "push" && url !== window.location.pathname + window.location.search) window.history.pushState(null, "", url);
    else if (history === "replace") window.history.replaceState(null, "", url);

    const id = ++request.current;
    const apply = (d: ListData) => {
      setView((v) => ({
        ...v,
        rows: d.rows,
        total: d.total,
        page: d.page,
        perPage: d.perPage,
        options: d.options ?? v.options,
      }));
      setStamp((n) => n + 1);
    };
    setView((v) => ({ ...v, q: nq, kun: nk, filters: f, page: np }));
    setFailed(false);
    const hit = cache.current.get(qs);
    if (hit) apply(hit);
    setLoading(!hit);
    fetchList(qs)
      .then((d) => {
        cache.current.set(qs, d);
        if (id !== request.current) return;
        // Var svaret husket, opdateres tallene stille uden ny animation.
        if (hit)
          setView((v) => ({
            ...v,
            rows: d.rows,
            total: d.total,
            options: d.options ?? v.options,
          }));
        else apply(d);
        setLoading(false);
      })
      .catch(() => {
        if (id !== request.current) return;
        setLoading(false);
        if (!hit) setFailed(true);
      });
  }

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (search === q) return;
    const t = setTimeout(() => go({ q: search, page: 1 }, "replace"), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  // Tilbage/Frem i browseren: læs valget ud af adressen og vis det igen.
  useEffect(() => {
    const onPop = () => {
      const sp = new URLSearchParams(window.location.search);
      if (window.location.pathname !== pathname || sp.get("fane")) return;
      const type = sp.get("type") ?? "";
      const nq = sp.get("q") ?? "";
      setSearch(nq);
      go(
        {
          q: nq,
          kun: sp.get("kun") === "1",
          page: Math.max(1, Number(sp.get("side")) || 1),
          filters: {
            type: TYPE_OPTIONS.some((o) => o.id === type) ? (type as Filters["type"]) : "",
            brand: sp.get("maerke") ?? "",
            model: sp.get("model") ?? "",
            category: sp.get("del") ?? "",
            inStock: sp.get("lager") === "1",
          },
        },
        "none",
      );
    };
    // Kommer man tilbage fra en anden side, kan siden blive vist fra hukommelsen med et
    // ældre valg end det, adressen siger. Så gælder adressen.
    if (!synced.current) {
      synced.current = true;
      const shown = queryString(q, kun, filters, page);
      if (new URLSearchParams(window.location.search).toString() !== new URLSearchParams(shown).toString()) onPop();
    }
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, view]);

  const cost = canSeeCost && showCost;
  // De fire optællingsbutikker og webshoppen. Den gamle Vejle-profil vises ikke: den er afløst af Kontor og Gågade.
  const slugs: ScopeSlug[] = [...COUNT_STORE_SLUGS, "webshop"];
  const columns = `minmax(180px,1fr) ${cost ? "90px " : ""}90px repeat(${slugs.length}, 72px) 90px`;
  const emptyText = q
    ? "Ingen varer matcher søgningen."
    : kun
      ? "Ingen varer på lager i din butik endnu."
      : "Ingen varer endnu.";
  const pages = Math.max(1, Math.ceil(total / perPage));

  return (
    <section className="flex flex-col gap-3.5 rounded-xl border border-[#E2E5E0] bg-white px-5 py-[18px]">
      <style>{MOTION_CSS}</style>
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
          <div
            role="group"
            aria-label="Vis lager"
            className="flex gap-1 rounded-[10px] bg-[#E9ECE7] p-1"
          >
            {[
              { id: true, label: `Kun ${SCOPE_LABELS[mine]}` },
              { id: false, label: "Alle butikker" },
            ].map((o) => (
              <button
                key={String(o.id)}
                type="button"
                aria-pressed={kun === o.id}
                onClick={() => go({ kun: o.id, page: 1 })}
                className={segmentClass(kun === o.id)}
              >
                {o.label}
              </button>
            ))}
          </div>
        )}
        {canSeeCost && (
          <label className="flex min-h-11 items-center gap-2 text-[14px]">
            <input
              type="checkbox"
              checked={showCost}
              onChange={(e) => setShowCost(e.target.checked)}
            />
            Vis kostpris
          </label>
        )}
      </div>

      <div className="flex flex-col gap-2.5">
        <div
          role="group"
          aria-label="Varetype"
          className="flex gap-1 self-start overflow-x-auto rounded-[10px] bg-[#E9ECE7] p-1"
        >
          {TYPE_OPTIONS.map((o) => (
            <button
              key={o.id || "alle"}
              type="button"
              aria-pressed={filters.type === o.id}
              onClick={() =>
                go({
                  filters: { type: o.id, brand: "", model: "", category: "" },
                  page: 1,
                })
              }
              className={segmentClass(filters.type === o.id)}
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
                onChange={(e) =>
                  go({ filters: { brand: e.target.value, model: "" }, page: 1 })
                }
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
                onChange={(e) =>
                  go({ filters: { model: e.target.value }, page: 1 })
                }
                className={`${selectClass} disabled:opacity-50`}
              >
                <option value="">
                  {filters.brand ? "Alle modeller" : "Vælg mærke først"}
                </option>
                {(
                  options.brands.find((b) => b.name === filters.brand)
                    ?.models ?? []
                ).map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <select
                aria-label="Deltype"
                value={filters.category}
                onChange={(e) =>
                  go({ filters: { category: e.target.value }, page: 1 })
                }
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
            <input
              type="checkbox"
              checked={filters.inStock}
              onChange={(e) =>
                go({ filters: { inStock: e.target.checked }, page: 1 })
              }
            />
            Vis kun det, der er på lager
          </label>
          {(filters.type || filters.inStock) && (
            <button
              type="button"
              onClick={() =>
                go({
                  filters: {
                    type: "",
                    brand: "",
                    model: "",
                    category: "",
                    inStock: false,
                  },
                  page: 1,
                })
              }
              className="min-h-11 px-1 text-[14px] font-medium text-[#1A3D2E] underline-offset-4 hover:underline min-[720px]:min-h-9"
            >
              Ryd valg
            </button>
          )}
        </div>
      </div>

      {failed && (
        <p
          role="alert"
          className="rounded-lg bg-[#FBEFD9] px-3 py-2.5 text-[14px] text-[#7A4708]"
        >
          Listen kunne ikke hentes. Prøv igen om lidt.
        </p>
      )}

      <ul
        className={`flex flex-col divide-y divide-[#EEF0EC] transition-opacity duration-200 min-[720px]:hidden ${loading ? "opacity-50" : ""}`}
        aria-label="Varer"
        aria-busy={loading}
      >
        {rows.length === 0 && (
          <li className="py-10 text-center text-[14px] text-[#5E6A63]">
            {emptyText}
          </li>
        )}
        {rows.map((row, i) => (
          <Fragment key={`${stamp}:${row.rowKey}`}>
            {groupStart(i) && (
              <li className="list-none border-0">
                <GroupHeading
                  group={groupStart(i)!}
                  count={groupCount(groupStart(i)!)}
                />
              </li>
            )}
            <RowCard
              row={row}
              mine={mine}
              cost={cost}
              slugs={slugs}
              index={i}
            model={grouped ? filters.model : undefined}
              onRequest={() => setRequesting(row)}
            />
          </Fragment>
        ))}
      </ul>

      <div
        className={`hidden overflow-x-auto transition-opacity duration-200 min-[720px]:block ${loading ? "opacity-50" : ""}`}
        aria-busy={loading}
      >
        <div className="min-w-[960px] text-[14px]">
          <div
            className="sticky top-0 z-10 grid items-end gap-3 border-b border-[#E2E5E0] bg-white p-2 text-[13px] font-semibold text-[#5E6A63]"
            style={{ gridTemplateColumns: columns }}
          >
            <span>Vare</span>
            {cost && <span className="text-right">Kostpris</span>}
            <span className="text-right">Pris</span>
            {slugs.map((s) => (
              <span
                key={s}
                className={`text-center leading-tight ${s === mine ? "text-[#15211B]" : ""}`}
              >
                {STOCK_LABELS[s]}
                {s === mine && (
                  <span className="block text-[11px] font-medium text-[#5E6A63]">
                    Din butik
                  </span>
                )}
              </span>
            ))}
            <span />
          </div>

          {rows.length === 0 && (
            <p className="px-2 py-10 text-center text-[#5E6A63]">{emptyText}</p>
          )}

          {rows.map((row, i) => {
            const requestable = canRequestRow(row, mine);
            return (
              <Fragment key={`${stamp}:${row.rowKey}`}>
                {groupStart(i) && (
                  <GroupHeading
                    group={groupStart(i)!}
                    count={groupCount(groupStart(i)!)}
                  />
                )}
                <div
                  className="varer-row-in grid items-center gap-3 rounded-lg border-b border-[#EEF0EC] px-2 py-2.5 transition-colors duration-150 hover:bg-[#F7F8F6]"
                  style={{ gridTemplateColumns: columns, ...rowDelay(i) }}
                >
                  <span className="min-w-0">
                    <ItemName row={row} model={grouped ? filters.model : undefined} className="" />
                    {subtitle(row, mine, grouped) && (
                      <span className="text-[13px] text-[#5E6A63]">{subtitle(row, mine, grouped)}</span>
                    )}
                  </span>
                  {cost && (
                    <span className="text-right tabular-nums">
                      {formatKr(row.costPrice)}
                    </span>
                  )}
                  <span className="text-right tabular-nums">
                    {priceLabel(row)}
                  </span>
                  {slugs.map((s) => {
                    const empty =
                      row.kind === "sku" &&
                      row.qty[s] === 0 &&
                      row.min[s] === null;
                    return (
                      <QtyPill
                        key={s}
                        value={
                          row.alwaysInStock
                            ? "Altid"
                            : empty && row.itemType !== "reservedel"
                              ? "–"
                              : row.qty[s]
                        }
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
                      className="flex h-[34px] items-center justify-center rounded-lg bg-[#1A3D2E] font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-[#245240] active:scale-[0.97]"
                    >
                      Anmod
                    </button>
                  ) : (
                    <span />
                  )}
                </div>
              </Fragment>
            );
          })}
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 text-[13px] text-[#5E6A63]">
        <span>
          {loading ? "Henter… " : ""}
          {total === 0
            ? "Ingen varer"
            : `${(page - 1) * perPage + 1}–${Math.min(total, page * perPage)} af ${total}`}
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

      {mine && requesting && (
        <RequestDialog
          row={requesting}
          mine={mine}
          onClose={() => setRequesting(null)}
        />
      )}
    </section>
  );
}
