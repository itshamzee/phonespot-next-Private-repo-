import { int, kr } from "@/components/admin/ui/format-number";
import { formatWhen } from "@/lib/transfers/format";
import type { LocationValuation, ValuationFigures } from "@/lib/stock/valuation-core";
import { exportHref } from "./api";

type Row = { key: string; label: string; figures: ValuationFigures; location: LocationValuation | null };

const signed = (n: number, format: (n: number) => string) => (n > 0 ? `+${format(n)}` : format(n));

function counted(f: ValuationFigures): string {
  if (!f.count) return "Tælles ikke op";
  return `${int(f.count.countedProducts)} af ${int(f.count.countedProducts + f.count.neverCounted)} varer`;
}

function CountDetails({ figures }: { figures: ValuationFigures }) {
  const c = figures.count;
  if (!c) return null;
  return (
    <>
      <span className="block text-[12px] text-gray">
        {c.lastCountAt ? `Senest ${formatWhen(c.lastCountAt)}${c.lastCountBy ? ` af ${c.lastCountBy}` : ""}` : "Ikke begyndt"}
      </span>
      {(c.netUnits !== 0 || c.netCostOere !== 0) && (
        <span className="block text-[12px] text-gray">
          Forskel {signed(c.netUnits, int)} stk., {signed(c.netCostOere, kr)}
          {c.netUnitsWithoutCost > 0 && ` (${int(c.netUnitsWithoutCost)} stk. uden kostpris)`}
        </span>
      )}
    </>
  );
}

function Missing({ figures }: { figures: ValuationFigures }) {
  const { products, units } = figures.missingCost;
  if (products === 0) return <span className="text-gray">0</span>;
  return (
    <span className="inline-block rounded-md bg-[#FFF4E5] px-2 py-0.5 text-[13px] font-medium text-[#8A4B08]">
      {int(products)} {products === 1 ? "vare" : "varer"}, {int(units)} stk.
    </span>
  );
}

const split = (f: ValuationFigures) => `${int(f.accessories.units)} tilbehør, ${int(f.parts.units)} reservedele`;
const splitProducts = (f: ValuationFigures) => `${int(f.accessories.products)} tilbehør, ${int(f.parts.products)} reservedele`;

function CsvLink({ row }: { row: Row }) {
  return (
    <a
      href={exportHref(row.location?.slug ?? null)}
      download
      className="inline-flex min-h-11 items-center whitespace-nowrap text-[13px] font-medium text-green-eco underline-offset-4 hover:underline"
      aria-label={`Hent som CSV, ${row.label}`}
    >
      Hent som CSV
    </a>
  );
}

/** Én række pr. butik: tabel på computer, stablede rækker på telefon. */
export function SummaryTable({ locations, total }: { locations: LocationValuation[]; total: ValuationFigures | null }) {
  const rows: Row[] = locations.map((l) => ({ key: l.slug, label: l.label, figures: l, location: l }));
  if (total) rows.push({ key: "total", label: "I alt", figures: total, location: null });
  const isTotal = (r: Row) => r.location === null;

  return (
    <>
      <div className="hidden overflow-x-auto rounded-xl border border-sand bg-white lg:block">
        <table className="w-full text-[14px]">
          <thead>
            <tr className="border-b border-sand text-left text-[13px] text-gray">
              <th scope="col" className="px-3 py-2.5 font-medium">Butik</th>
              <th scope="col" className="px-3 py-2.5 text-right font-medium">Lagerværdi (kostpris)</th>
              <th scope="col" className="px-3 py-2.5 text-right font-medium">Antal</th>
              <th scope="col" className="px-3 py-2.5 text-right font-medium">Varer</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Talt</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Mangler kostpris</th>
              <th scope="col" className="px-3 py-2.5"><span className="sr-only">CSV</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sand">
            {rows.map((r) => (
              <tr key={r.key} className={`align-top ${isTotal(r) ? "bg-cream font-semibold" : ""}`}>
                <th scope="row" className="px-3 py-3 text-left font-semibold">{r.label}</th>
                <td className="px-3 py-3 text-right tabular-nums">
                  {kr(r.figures.costValueOere)}
                  <span className="block text-[12px] font-normal text-gray">
                    Tilbehør til salgspris {kr(r.figures.accessorySaleValueOere)}
                  </span>
                </td>
                <td className="px-3 py-3 text-right tabular-nums">
                  {int(r.figures.units)}
                  <span className="block text-[12px] font-normal text-gray">{split(r.figures)}</span>
                </td>
                <td className="px-3 py-3 text-right tabular-nums">
                  {int(r.figures.products)}
                  <span className="block text-[12px] font-normal text-gray">{splitProducts(r.figures)}</span>
                </td>
                <td className="px-3 py-3 font-normal tabular-nums">
                  {counted(r.figures)}
                  <CountDetails figures={r.figures} />
                </td>
                <td className="px-3 py-3 font-normal tabular-nums"><Missing figures={r.figures} /></td>
                <td className="px-3 py-1 text-right font-normal"><CsvLink row={r} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul aria-label="Lagerværdi pr. butik" className="divide-y divide-sand border-y border-sand bg-white lg:hidden">
        {rows.map((r) => (
          <li key={r.key} className={`px-3 py-3 ${isTotal(r) ? "bg-cream" : ""}`}>
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[16px] font-semibold">{r.label}</span>
              <span className="text-[16px] font-semibold tabular-nums">{kr(r.figures.costValueOere)}</span>
            </div>
            <p className="mt-1 text-[13px] text-gray tabular-nums">
              {int(r.figures.units)} stk. ({split(r.figures)}), {int(r.figures.products)} varer
            </p>
            <p className="text-[13px] text-gray tabular-nums">Tilbehør til salgspris {kr(r.figures.accessorySaleValueOere)}</p>
            <div className="mt-1 text-[13px] tabular-nums">
              {r.figures.count ? `Talt ${counted(r.figures)}` : counted(r.figures)}
              <CountDetails figures={r.figures} />
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[13px]">
                {r.figures.missingCost.products > 0 && (
                  <>
                    Mangler kostpris: <Missing figures={r.figures} />
                  </>
                )}
              </span>
              <CsvLink row={r} />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
