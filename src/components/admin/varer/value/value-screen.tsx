"use client";

import { useEffect, useRef, useState } from "react";
import { Notice } from "@/components/admin/ui";
import { int, kr } from "@/components/admin/ui/format-number";
import { formatWhen } from "@/lib/transfers/format";
import type { ListKind, ListPage, LocationValuation, ValuationFigures, ValuationSummary } from "@/lib/stock/valuation-core";
import { exportHref, fetchSummary } from "./api";
import { ValueLists } from "./value-lists";

/** Hele lagerets værdi til indkøbspris: varer plus telefoner og andre enheder til salg. */
const worth = (f: ValuationFigures) => f.costValueOere + f.devices.purchaseValueOere;

const plural = (n: number, one: string, many: string) => `${int(n)} ${n === 1 ? one : many}`;

function storeFromUrl(): string | null {
  if (typeof window === "undefined") return null;
  return new URLSearchParams(window.location.search).get("butik");
}

export function ValueScreen({
  initial,
  initialStore,
  initialList,
}: {
  initial: ValuationSummary;
  initialStore: string;
  initialList?: ListPage;
}) {
  const [summary, setSummary] = useState(initial);
  const [store, setStore] = useState(initialStore);
  const [kind, setKind] = useState<ListKind>("missing-cost");
  const [stale, setStale] = useState(false);
  const latest = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const listsRef = useRef<HTMLDivElement>(null);

  /**
   * Efter en gemt pris hentes tallene igen. Der ventes et øjeblik, så ti priser
   * tastet i træk giver én opdatering og ikke ti. Kun det nyeste svar gælder.
   */
  function refreshSoon() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      const n = ++latest.current;
      try {
        const next = await fetchSummary();
        if (n !== latest.current) return;
        setSummary(next);
        setStale(false);
      } catch {
        if (n === latest.current) setStale(true);
      }
    }, 1200);
  }
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  // Butiksvalget er et trin i browserens historik, så Tilbage fører til det forrige valg.
  useEffect(() => {
    const onPop = () => setStore(storeFromUrl() ?? initialStore);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [initialStore]);

  function pick(slug: string) {
    if (slug === store) return;
    window.history.pushState(null, "", `${window.location.pathname}?butik=${slug}`);
    setStore(slug);
  }

  const all = [...summary.locations, ...summary.other];
  const selected = store === "alle" ? null : (all.find((l) => l.slug === store) ?? null);
  const scope: ValuationFigures = selected ?? summary.total;
  const locationSlug = summary.isOwner ? (selected?.slug ?? null) : (summary.locations[0]?.slug ?? null);
  const seededList = store === initialStore ? initialList : undefined;

  function showMissing() {
    setKind("missing-cost");
    listsRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }

  const heading = selected
    ? `Lageret i ${selected.label} er værd`
    : summary.isOwner
      ? "Dit lager er værd"
      : "Butikkens lager er værd";

  return (
    <div className="flex flex-col gap-8 text-[#15211B]">
      {stale && <Notice tone="warning">Tallene kunne ikke opdateres. Genindlæs siden.</Notice>}

      <section aria-label="Lagerværdi" className="rounded-2xl border border-[#E3E7E1] bg-white p-5 sm:p-7">
        <p className="text-[15px] text-[#5E6A63]">{heading}</p>
        <p className="mt-1 text-[40px] font-extrabold leading-none tracking-tight tabular-nums sm:text-[52px]">{kr(worth(scope))}</p>
        <p className="mt-3 max-w-[60ch] text-[14px] text-[#5E6A63]">
          Opgjort til indkøbspris.
          {scope.missingCost.products > 0 && (
            <>
              {" "}
              <button
                type="button"
                onClick={showMissing}
                className="rounded-md bg-[#FBEFD9] px-2 py-0.5 font-semibold text-[#8A4B08] underline-offset-4 hover:underline"
              >
                {plural(scope.missingCost.products, "vare mangler pris", "varer mangler pris")}
              </button>{" "}
              ({int(scope.missingCost.units)} stk.), så det rigtige tal er højere.
            </>
          )}
        </p>

        <dl className="mt-6 grid gap-3 sm:grid-cols-3">
          <Part label="Reservedele" value={scope.valueByType.part} detail={`${int(scope.parts.units)} stk.`} />
          <Part label="Tilbehør" value={scope.valueByType.accessory} detail={`${int(scope.accessories.units)} stk.`} />
          <Part
            label="Enheder"
            value={scope.devices.purchaseValueOere}
            detail={`${int(scope.devices.count)} stk.${
              scope.devices.missingPurchasePrice > 0 ? `, ${int(scope.devices.missingPurchasePrice)} uden pris` : ""
            }`}
          />
        </dl>
      </section>

      {summary.isOwner && all.length > 1 && (
        <section className="flex flex-col gap-2">
          <div>
            <h2 className="text-[17px] font-bold">Butikkerne</h2>
            <p className="text-[14px] text-[#5E6A63]">Tryk på en butik for at se dens tal og varer.</p>
          </div>
          <div role="group" aria-label="Butik" className="overflow-hidden rounded-2xl border border-[#E3E7E1] bg-white">
            <StoreRow label="Alle butikker" figures={summary.total} on={!selected} onPick={() => pick("alle")} />
            {summary.locations.map((l) => (
              <StoreRow key={l.slug} label={l.label} figures={l} on={selected?.slug === l.slug} onPick={() => pick(l.slug)} />
            ))}
            {summary.other.map((l) => (
              <StoreRow key={l.slug} label={l.label} figures={l} on={selected?.slug === l.slug} onPick={() => pick(l.slug)} note="Ikke med i totalen" />
            ))}
          </div>
        </section>
      )}

      {!summary.isOwner && <CountLine figures={scope} className="text-[14px] text-[#5E6A63]" />}

      <div ref={listsRef} className="scroll-mt-4">
        <ValueLists
          locationSlug={locationSlug}
          kind={kind}
          onKind={setKind}
          counts={{ "missing-cost": scope.missingCost.products, "not-counted": scope.count?.neverCounted ?? 0 }}
          initial={seededList}
          onCostSaved={refreshSoon}
        />
      </div>

      <Left summary={summary} scope={scope} selected={selected} />
    </div>
  );
}

function Part({ label, value, detail }: { label: string; value: number; detail: string }) {
  return (
    <div className="rounded-xl bg-[#F4F6F2] px-4 py-3">
      <dt className="text-[13px] text-[#5E6A63]">{label}</dt>
      <dd className="text-[20px] font-bold tabular-nums">{kr(value)}</dd>
      <dd className="text-[13px] text-[#5E6A63] tabular-nums">{detail}</dd>
    </div>
  );
}

/** Hvor langt optællingen er. Lagre der ikke tælles op (webshop) har ingen linje. */
function CountLine({ figures, className }: { figures: ValuationFigures; className: string }) {
  const c = figures.count;
  if (!c) return null;
  if (c.countedProducts === 0 && c.neverCounted === 0) return <p className={className}>Optællingen er ikke begyndt.</p>;
  return (
    <p className={`${className} tabular-nums`}>
      {plural(c.countedProducts, "vare talt", "varer talt")}
      {c.neverCounted > 0 && `, ${int(c.neverCounted)} mangler`}
      {c.lastCountAt && ` · senest ${formatWhen(c.lastCountAt)}${c.lastCountBy ? ` af ${c.lastCountBy}` : ""}`}
    </p>
  );
}

function StoreRow({
  label,
  figures,
  on,
  onPick,
  note,
}: {
  label: string;
  figures: ValuationFigures;
  on: boolean;
  onPick: () => void;
  note?: string;
}) {
  const missing = figures.missingCost.products;
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onPick}
      className={`flex w-full flex-wrap items-center gap-x-4 gap-y-1 border-b border-[#EEF1EC] px-4 py-3.5 text-left transition-colors duration-150 last:border-b-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1A3D2E] ${
        on ? "bg-[#EEF4EF]" : "hover:bg-[#F7F9F6]"
      }`}
    >
      <span className="flex min-w-0 flex-1 basis-56 flex-col">
        <span className="flex items-center gap-2 text-[15px] font-bold">
          <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${on ? "bg-[#1A3D2E]" : "bg-transparent"}`} />
          {label}
        </span>
        {note ? (
          <span className="pl-4 text-[13px] text-[#5E6A63]">{note}</span>
        ) : (
          <CountLine figures={figures} className="pl-4 text-[13px] text-[#5E6A63]" />
        )}
      </span>
      {missing > 0 && (
        <span className="rounded-md bg-[#FBEFD9] px-2 py-0.5 text-[13px] font-medium text-[#8A4B08] tabular-nums">
          {plural(missing, "vare mangler pris", "varer mangler pris")}
        </span>
      )}
      <span className="ml-auto text-[17px] font-bold tabular-nums">{kr(worth(figures))}</span>
    </button>
  );
}

/** Det, der ikke er med i tallet, og udtræk til regneark. Foldet sammen, så det ikke fylder. */
function Left({
  summary,
  scope,
  selected,
}: {
  summary: ValuationSummary;
  scope: ValuationFigures;
  selected: LocationValuation | null;
}) {
  const { excluded, count } = scope;
  const other = !selected ? summary.other : [];
  const diff = count && (count.netUnits !== 0 || count.netCostOere !== 0) ? count : null;
  const signed = (n: number, f: (n: number) => string) => (n > 0 ? `+${f(n)}` : f(n));
  return (
    <details className="rounded-2xl border border-[#E3E7E1] bg-white px-4 py-3 text-[14px]">
      <summary className="cursor-pointer select-none font-semibold">Hvad er ikke talt med?</summary>
      <ul className="mt-3 flex list-disc flex-col gap-1.5 pl-5 text-[#3D4842] tabular-nums">
        <li>Varer, der er på vej mellem to butikker.</li>
        <li>Enheder, der ikke er sat til salg endnu, og enheder, der sendes direkte fra leverandøren.</li>
        {excluded.alwaysInStockUnits > 0 && (
          <li>Varer, der står som altid på lager. Deres antal er ikke et rigtigt tal ({plural(excluded.alwaysInStockRows, "vare", "varer")}).</li>
        )}
        {excluded.archivedUnits > 0 && <li>Udgået tilbehør: {int(excluded.archivedUnits)} stk.</li>}
        {other.map((l) => (
          <li key={l.slug}>
            {l.label}: {int(l.units)} stk. varer til {kr(l.costValueOere)}
            {l.devices.count > 0 && ` og ${plural(l.devices.count, "enhed", "enheder")} til ${kr(l.devices.purchaseValueOere)}`}.
          </li>
        ))}
        {scope.accessories.units > 0 && <li>Til sammenligning: tilbehøret kan sælges for {kr(scope.accessorySaleValueOere)}.</li>}
        {diff && (
          <li>
            Optællingen har ændret lageret med {signed(diff.netUnits, int)} stk. ({signed(diff.netCostOere, kr)}).
          </li>
        )}
      </ul>
      <a
        href={exportHref(summary.isOwner ? (selected?.slug ?? null) : null)}
        download
        className="mt-3 inline-flex min-h-11 items-center font-medium text-[#1A3D2E] underline-offset-4 hover:underline"
      >
        Hent {selected ? selected.label : summary.isOwner ? "alle butikker" : "listen"} til Excel
      </a>
    </details>
  );
}
