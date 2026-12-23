"use client";

import { useRef, useState } from "react";
import { Chip, Notice } from "@/components/admin/ui";
import { int, kr } from "@/components/admin/ui/format-number";
import type { LocationValuation, ValuationSummary } from "@/lib/stock/valuation-core";
import { exportHref, fetchSummary } from "./api";
import { SummaryTable } from "./summary-table";
import { ValueLists } from "./value-lists";

export function ValueScreen({ initial, initialStore }: { initial: ValuationSummary; initialStore: string }) {
  const [summary, setSummary] = useState(initial);
  const [store, setStore] = useState(initialStore);
  const [stale, setStale] = useState(false);
  const latest = useRef(0);

  /** Efter en gemt kostpris: hent tallene igen; kun det nyeste svar gælder. */
  async function refresh() {
    const n = ++latest.current;
    try {
      const next = await fetchSummary();
      if (n !== latest.current) return;
      setSummary(next);
      setStale(false);
    } catch {
      if (n === latest.current) setStale(true);
    }
  }

  const all = [...summary.locations, ...summary.other];
  const selected = store === "alle" ? null : (all.find((l) => l.slug === store) ?? null);
  const shown = selected ? [selected] : summary.locations;
  const total = !selected && summary.locations.length > 1 ? summary.total : null;
  const scope = selected ?? summary.total;
  const locationSlug = summary.isOwner ? (selected?.slug ?? null) : (summary.locations[0]?.slug ?? null);

  return (
    <div className="flex flex-col gap-6">
      {summary.isOwner && (
        <div role="group" aria-label="Butik" className="flex flex-wrap gap-2">
          <Chip size="lg" selected={!selected} onToggle={() => setStore("alle")}>
            Alle butikker
          </Chip>
          {all.map((l) => (
            <Chip key={l.slug} size="lg" selected={selected?.slug === l.slug} onToggle={() => setStore(l.slug)}>
              {l.label}
            </Chip>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-2">
        {stale && <Notice tone="warning">Tallene kunne ikke opdateres. Genindlæs siden.</Notice>}
        <SummaryTable locations={shown} total={total} />
        {!selected && summary.isOwner && (
          <a
            href={exportHref(null)}
            download
            className="inline-flex min-h-11 items-center self-start text-[14px] font-medium text-green-eco underline-offset-4 hover:underline"
          >
            Hent alle butikker som CSV
          </a>
        )}
        {scope.missingCost.products > 0 && (
          <p className="text-[13px] text-[#8A4B08]">Lagerværdien er for lav, så længe varer mangler kostpris.</p>
        )}
        <Footnotes summary={summary} scope={scope} shown={shown} showOther={!selected} />
      </div>

      <ValueLists locationSlug={locationSlug} onCostSaved={refresh} />
    </div>
  );
}

/** Det, der ikke er med i tallene, så ejeren kan se det. */
function Footnotes({
  summary,
  scope,
  shown,
  showOther,
}: {
  summary: ValuationSummary;
  scope: ValuationSummary["total"];
  shown: LocationValuation[];
  showOther: boolean;
}) {
  const { excluded } = scope;
  const devices = shown.filter((l) => l.devices.count > 0);
  return (
    <div className="flex flex-col gap-1 text-[13px] text-gray tabular-nums">
      <p>Varer undervejs mellem butikker er ikke med.</p>
      {excluded.alwaysInStockRows > 0 && (
        <p>
          Ikke med: {int(excluded.alwaysInStockRows)} lagerlinjer på &quot;altid på lager&quot;-varer med i alt{" "}
          {int(excluded.alwaysInStockUnits)} stk. (fyldtal).
        </p>
      )}
      {excluded.archivedRows > 0 && (
        <p>
          Ikke med: {int(excluded.archivedRows)} lagerlinjer på arkiveret tilbehør med i alt {int(excluded.archivedUnits)} stk.
        </p>
      )}
      {showOther && summary.other.length > 0 && (
        <p>
          Ikke med i totalen:{" "}
          {summary.other.map((l) => `${l.label} ${int(l.units)} stk., ${kr(l.costValueOere)}`).join("; ")}.
        </p>
      )}
      {devices.length > 0 && (
        <p>
          Enheder til salg (opgøres for sig, ikke i tallene ovenfor):{" "}
          {devices
            .map(
              (l) =>
                `${l.label} ${int(l.devices.count)} stk., indkøbt for ${kr(l.devices.purchaseValueOere)}${
                  l.devices.missingPurchasePrice > 0 ? ` (${int(l.devices.missingPurchasePrice)} uden indkøbspris)` : ""
                }`,
            )
            .join("; ")}
          .
        </p>
      )}
    </div>
  );
}
