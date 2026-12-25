import Link from "next/link";
import { staffScopeForPage } from "@/lib/auth/store-scope-page";
import { isOwner } from "@/lib/auth/store-scope";
import { canSeeCost } from "@/lib/stock/rules";
import { formatKr, formatWhen } from "@/lib/transfers/format";
import { isMonth, loadSettlement, monthLabel, monthOf, shiftMonth, type Settlement } from "@/lib/transfers/settlement";
import { VarerTabs } from "@/components/admin/varer/varer-tabs";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * Mellemregning pr. måned: hvad butikkerne har modtaget fra hinanden, i indkøbspris.
 * Kun ejer og manager (siden viser kostpriser).
 */
export default async function MellemregningPage({ searchParams }: { searchParams: SearchParams }) {
  const auth = await staffScopeForPage();
  if (!auth) return <p className="text-[15px] text-[#5E6A63]">Log ind som personale for at se mellemregningen.</p>;
  const { staff } = auth;
  if (!canSeeCost(staff)) {
    return <p className="text-[15px] text-[#5E6A63]">Mellemregningen kan kun ses af ejeren og butikkens manager.</p>;
  }

  const raw = (await searchParams).maaned;
  const asked = Array.isArray(raw) ? raw[0] : raw;
  const current = monthOf(new Date());
  const month = isMonth(asked) ? asked : current;

  let data: Settlement | null = null;
  try {
    data = await loadSettlement(month);
  } catch (err) {
    console.error("[transfers] settlement page", err);
  }

  const href = (m: string) => `/admin/varer/overforsler/mellemregning${m === current ? "" : `?maaned=${m}`}`;
  const step = "flex h-9 items-center rounded-lg border border-[#C9D0C7] px-3 text-[14px] text-[#15211B] hover:bg-[#F7F8F6]";
  const title = monthLabel(month);

  return (
    <div className="flex flex-col gap-5 text-[#15211B]">
      <VarerTabs active="overforsler" canManageRepairs canMoveStock={isOwner(staff)} />

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/admin/varer/overforsler" className="text-[13px] text-[#5E6A63] hover:text-[#1A3D2E]">
            ‹ Overførsler
          </Link>
          <h1 className="mt-1 text-[24px] font-bold leading-tight">Mellemregning, {title}</h1>
          <p className="mt-1 max-w-[70ch] text-[14px] text-[#5E6A63]">
            Varer, butikkerne har modtaget fra hinanden i måneden, opgjort i indkøbspris uden moms. Modtageren skylder afsenderen
            beløbet.
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <Link href={href(shiftMonth(month, -1))} className={step}>
            ‹ {monthLabel(shiftMonth(month, -1))}
          </Link>
          {month < current && (
            <Link href={href(shiftMonth(month, 1))} className={step}>
              {monthLabel(shiftMonth(month, 1))} ›
            </Link>
          )}
        </div>
      </div>

      {!data && (
        <p role="alert" className="rounded-lg bg-[#FBEFD9] px-3 py-2.5 text-[14px] text-[#7A4708]">
          Mellemregningen kunne ikke hentes. Prøv igen om lidt.
        </p>
      )}

      {data && data.lines.length === 0 && (
        <section className="rounded-xl border border-[#E2E5E0] bg-white px-6 py-12 text-center">
          <p className="text-[16px] font-semibold">Ingen modtagne overførsler i {title}</p>
          <p className="mx-auto mt-1 max-w-[52ch] text-[14px] text-[#5E6A63]">
            Når en butik anmoder om varer fra en anden og kvitterer for modtagelsen, kommer de med her.
          </p>
        </section>
      )}

      {data && data.lines.length > 0 && (
        <>
          <section className="rounded-xl border border-[#E2E5E0] bg-white px-5 py-[18px]">
            <h2 className="text-[16px] font-bold">Hvem skylder hvem</h2>
            {data.net.length === 0 ? (
              <p className="mt-2 text-[14px] text-[#5E6A63]">Det går lige op i denne måned.</p>
            ) : (
              <ul className="mt-2 flex flex-col divide-y divide-[#EEF0EC]">
                {data.net.map((n) => (
                  <li key={`${n.debtor}-${n.creditor}`} className="flex items-baseline justify-between gap-3 py-2.5 text-[15px]">
                    <span>
                      <b className="font-bold">{n.debtor}</b> skylder <b className="font-bold">{n.creditor}</b>
                    </span>
                    <span className="text-[17px] font-bold tabular-nums">{formatKr(n.amountOere)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-xl border border-[#E2E5E0] bg-white px-5 py-[18px]">
            <h2 className="text-[16px] font-bold">Pr. retning</h2>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[520px] text-[14px]">
                <thead>
                  <tr className="border-b border-[#E2E5E0] text-left text-[13px] text-[#5E6A63]">
                    <th className="p-2 font-semibold">Fra</th>
                    <th className="p-2 font-semibold">Til</th>
                    <th className="p-2 text-right font-semibold">Antal</th>
                    <th className="p-2 text-right font-semibold">Indkøbsværdi</th>
                  </tr>
                </thead>
                <tbody>
                  {data.pairs.map((p) => (
                    <tr key={`${p.from}-${p.to}`} className="border-b border-[#EEF0EC]">
                      <td className="p-2">{p.from}</td>
                      <td className="p-2 font-semibold">{p.to}</td>
                      <td className="p-2 text-right tabular-nums">{p.units}</td>
                      <td className="p-2 text-right tabular-nums">
                        {formatKr(p.valueOere)}
                        {p.missingCostUnits > 0 && (
                          <span className="block text-[12px] text-[#9A5B0A]">{p.missingCostUnits} stk. uden indkøbspris</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-xl border border-[#E2E5E0] bg-white px-5 py-[18px]">
            <h2 className="text-[16px] font-bold">Alle varer</h2>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[760px] text-[14px]">
                <thead>
                  <tr className="border-b border-[#E2E5E0] text-left text-[13px] text-[#5E6A63]">
                    <th className="p-2 font-semibold">Modtaget</th>
                    <th className="p-2 font-semibold">Nr.</th>
                    <th className="p-2 font-semibold">Fra</th>
                    <th className="p-2 font-semibold">Til</th>
                    <th className="p-2 font-semibold">Vare</th>
                    <th className="p-2 text-right font-semibold">Antal</th>
                    <th className="p-2 text-right font-semibold">Stk.</th>
                    <th className="p-2 text-right font-semibold">I alt</th>
                  </tr>
                </thead>
                <tbody>
                  {data.lines.map((l, i) => (
                    <tr key={i} className="border-b border-[#EEF0EC]">
                      <td className="p-2 text-[#5E6A63]">{formatWhen(l.receivedAt)}</td>
                      <td className="p-2 tabular-nums">{l.transferNumber}</td>
                      <td className="p-2">{l.from}</td>
                      <td className="p-2">{l.to}</td>
                      <td className="p-2">{l.name}</td>
                      <td className="p-2 text-right tabular-nums">{l.qty}</td>
                      <td className="p-2 text-right tabular-nums">{formatKr(l.unitCostOere)}</td>
                      <td className="p-2 text-right tabular-nums">
                        {l.unitCostOere === null ? "–" : formatKr(l.unitCostOere * l.qty)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
