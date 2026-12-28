"use client";

import { useState } from "react";
import { parseKr } from "@/lib/pos/money";
import type { PaymentTerminalKind, PaymentType } from "@/lib/pos/constants";
import { PAYMENT_LABELS, isIntegratedTerminal } from "@/lib/pos/constants";
import type { AppliedDepositLine, CartLine, CartTotals, CaseStockSummary, PaymentChoice } from "@/lib/pos/kasse-logic";
import { canChangePrice, lineTotal } from "@/lib/pos/kasse-logic";
import { THREE_FOR_TWO_LABEL } from "@/lib/lagersalg/three-for-two";
import type { CustomerPick } from "./dialogs";
import { Spinner } from "@/components/admin/ui/spinner";
import { fmt, fmtKr, shortDate } from "./format";

/**
 * Antalsknap: berøringsfladen er mindst 32 px med mus og 44 px på touch (.m-tap),
 * mens den synlige 24 px-boks er uændret.
 */
const qtyButton = "m-press m-tap group inline-flex min-h-8 min-w-8 items-center justify-center";
const qtyGlyph =
  "flex h-6 w-6 items-center justify-center rounded-md border border-[#C9D0C7] leading-none group-hover:bg-[#F5F6F4]";

const QUICK_METHODS: Array<{ type: PaymentType; label: string }> = [
  { type: "kontant", label: "Kontant" },
  { type: "kort_terminal", label: "Kort" },
  { type: "mobilepay", label: "MobilePay" },
];

type Props = {
  lines: CartLine[];
  applied: AppliedDepositLine[];
  totals: CartTotals;
  customer: CustomerPick | null;
  discountOere: number;
  discountReason: string;
  payChoice: PaymentChoice;
  /** Card terminal integration; "manual" (default) = today's "Kortet er godkendt" flow. */
  terminalKind?: PaymentTerminalKind;
  canCharge: boolean;
  processing: boolean;
  blockReason: string | null;
  error: string;
  hasOpenSession: boolean;
  /** Stock status per case line + deposit hint (null when no case is loaded). */
  caseStock?: CaseStockSummary | null;
  onTakeDeposit?: () => void;
  onQty: (key: string, delta: number) => void;
  onRemove: (key: string) => void;
  onPrice: (key: string, oere: number) => void;
  onCustomer: () => void;
  onClearCustomer: () => void;
  onDiscount: () => void;
  onMethod: (type: PaymentType) => void;
  onSplit: () => void;
  /** Opens the split payment with a "Modregnet opkøb" line (slutseddel number). */
  onOffset?: () => void;
  onCharge: () => void;
};

export function CartPanel(p: Props) {
  const [cashGiven, setCashGiven] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");

  const single = p.payChoice.kind === "single" ? p.payChoice.type : null;
  const split = p.payChoice.kind === "split" ? p.payChoice.lines : null;
  const given = parseKr(cashGiven);
  const change = single === "kontant" && given != null ? given - p.totals.total : null;
  const zero = p.totals.total <= 0 && p.lines.length > 0;

  const hint =
    single === "kort_terminal" || (split && split.some((l) => l.type === "kort_terminal"))
      ? isIntegratedTerminal(p.terminalKind)
        ? "Beløbet sendes til terminalen, når du trykker opkræv"
        : "Slå beløbet ind på kortterminalen, og tryk når kortet er godkendt"
      : single === "kontant"
        ? "Indtast det modtagne beløb for at se byttepenge"
        : single === "mobilepay"
          ? "Bekræft, når kunden har betalt med MobilePay"
          : "";

  return (
    <aside id="kurv" aria-label="Kurv" className="flex flex-none flex-col lg:min-h-0 border-t border-[#E2E5E0] bg-white lg:w-[400px] lg:shrink-0 lg:border-l lg:border-t-0">
      <div className="flex items-center justify-between border-b border-[#E2E5E0] px-5 py-4">
        <b className="text-base">Kurv</b>
        {p.customer ? (
          <span className="flex items-center gap-2 text-sm">
            <span className="max-w-[180px] truncate font-semibold">{p.customer.company_name || p.customer.name}</span>
            <button type="button" onClick={p.onClearCustomer} className="text-[#5E6A63] hover:text-[#15211B]" aria-label="Fjern kunde">
              Fjern
            </button>
          </span>
        ) : (
          <button type="button" onClick={p.onCustomer} className="text-sm font-medium text-[#1A3D2E] hover:text-[#2D6B45]">
            + Tilføj kunde
          </button>
        )}
      </div>

      {p.caseStock && p.caseStock.rows.length > 0 && (
        <div data-testid="case-stock" className="border-b border-[#E2E5E0] px-5 py-3 text-sm">
          <div className="mb-1 text-xs font-semibold text-[#5E6A63]">Lagerstatus på sagen</div>
          <ul className="space-y-1">
            {p.caseStock.rows.map((r) => (
              <li key={r.key} className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate">{r.name}</span>
                <span className={r.status === "backorder" ? "shrink-0 font-semibold text-[#8A5A00]" : "shrink-0 text-[#5E6A63]"}>
                  {r.label}
                </span>
              </li>
            ))}
          </ul>
          {p.caseStock.suggestDeposit && (
            <div role="status" className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-[#E8D3A0] bg-[#FBF4E2] px-3 py-2 text-[#6B4A00]">
              <span>Del skal bestilles — overvej depositum</span>
              {p.onTakeDeposit && (
                <button
                  type="button"
                  onClick={p.onTakeDeposit}
                  className="shrink-0 rounded-md border border-[#C9A24D] bg-white px-3 py-1 text-xs font-semibold text-[#6B4A00] hover:bg-[#FFF9EA]"
                >
                  Tag depositum
                </button>
              )}
            </div>
          )}
        </div>
      )}

      <div className="flex min-h-[120px] flex-1 flex-col overflow-y-auto px-5 py-2 text-sm">
        {p.lines.length === 0 && p.applied.length === 0 && (
          <p className="py-6 text-center text-[#5E6A63]">Kurven er tom. Scan en vare, eller vælg et felt.</p>
        )}
        {p.lines.map((l) => (
          <div key={l.key} className="m-row-in flex items-start justify-between gap-3 border-b border-[#EEF0EC] py-3">
            <div className="min-w-0">
              <b className="break-words">
                {l.type === "repair_service" ? `Sag ${l.ticketNumber}` : l.name}
              </b>
              <div className="text-[#5E6A63]">
                {l.type === "repair_service" && l.detail}
                {l.type === "device" && l.detail}
                {l.type === "device" && l.imei && <span className="block tabular-nums">IMEI/serienr. {l.imei}</span>}
                {l.type === "device" && l.needsIdentifier && !l.imei && (
                  <span className="block font-semibold text-[#8A5A00]">Mangler IMEI eller serienummer</span>
                )}
                {l.type === "device" && l.missingPurchaseDocument && (
                  <span className="block font-semibold text-[#8A5A00]">Mangler indkøbsbilag</span>
                )}
                {(l.type === "sku_product" || l.type === "free_text") && (
                  <span className="-mx-1 inline-flex items-center gap-1">
                    <button type="button" aria-label="Færre" onClick={() => p.onQty(l.key, -1)} className={qtyButton}>
                      <span aria-hidden="true" className={qtyGlyph}>
                        −
                      </span>
                    </button>
                    <span className="tabular-nums">{l.quantity} stk.</span>
                    <button type="button" aria-label="Flere" onClick={() => p.onQty(l.key, 1)} className={qtyButton}>
                      <span aria-hidden="true" className={qtyGlyph}>
                        +
                      </span>
                    </button>
                  </span>
                )}
              </div>
              <div className="mt-1 flex items-center gap-4 text-[13px]">
                {canChangePrice(l) && (
                  <button
                    type="button"
                    aria-label={`Ret pris på ${l.name}`}
                    aria-expanded={editing === l.key}
                    className="m-tap inline-flex min-h-8 items-center font-medium text-[#1A3D2E] hover:text-[#2D6B45]"
                    onClick={() => {
                      setEditing(editing === l.key ? null : l.key);
                      setEditValue(fmt(l.price).replace(/\./g, ""));
                    }}
                  >
                    Ret pris
                  </button>
                )}
                <button type="button" className="m-tap inline-flex min-h-8 items-center text-[#5E6A63] hover:text-red-600" onClick={() => p.onRemove(l.key)}>
                  {l.type === "repair_service" ? "Fjern sag" : "Fjern"}
                </button>
              </div>
              {editing === l.key && (
                <form
                  className="mt-2 flex flex-wrap items-center gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const v = parseKr(editValue);
                    if (v == null || v <= 0) return;
                    p.onPrice(l.key, v);
                    setEditing(null);
                  }}
                >
                  <input
                    autoFocus
                    inputMode="decimal"
                    value={editValue}
                    onFocus={(e) => e.currentTarget.select()}
                    onChange={(e) => setEditValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") {
                        e.stopPropagation();
                        setEditing(null);
                      }
                    }}
                    aria-label="Ny pris i kroner"
                    className="h-11 w-28 rounded-lg border border-[#C9D0C7] px-2 text-right text-base tabular-nums"
                  />
                  <button type="submit" className="m-press h-11 rounded-lg bg-[#1A3D2E] px-4 text-sm font-semibold text-white hover:bg-[#2D6B45]">
                    Gem pris
                  </button>
                  {l.type === "sku_product" && l.quantity > 1 && <span className="text-xs text-[#5E6A63]">pr. stk.</span>}
                </form>
              )}
            </div>
            <span className="shrink-0 text-right tabular-nums">
              {fmt(lineTotal(l))}
              {(l.type === "device" || l.type === "sku_product") && l.listPrice != null && (
                <button
                  type="button"
                  onClick={() => p.onPrice(l.key, l.listPrice!)}
                  title="Sæt tilbage til varens egen pris"
                  className="m-tap block text-xs text-[#5E6A63] underline-offset-2 hover:underline"
                >
                  Før {fmt(l.listPrice * (l.type === "sku_product" ? l.quantity : 1))}
                </button>
              )}
            </span>
          </div>
        ))}
        {p.applied.map((a) => (
          <div key={a.key} className="flex justify-between gap-3 border-b border-[#EEF0EC] py-3 text-[#23703F]">
            <span>Depositum betalt {shortDate(a.paidAt)}</span>
            <span className="tabular-nums">{fmt(-a.price)}</span>
          </div>
        ))}
        <div className="flex-1" />
        <div className="flex items-center justify-between py-1.5 text-[#5E6A63]">
          <span>Rabat</span>
          {p.discountOere > 0 ? (
            <span className="flex items-center gap-2">
              <span className="tabular-nums">{fmt(-p.totals.discount)}</span>
              <button type="button" onClick={p.onDiscount} className="text-[#1A3D2E]">
                Ret
              </button>
            </span>
          ) : (
            <button type="button" onClick={p.onDiscount} className="text-[#1A3D2E] hover:text-[#2D6B45]">
              Tilføj
            </button>
          )}
        </div>
        {p.discountOere > 0 && p.discountReason && <div className="-mt-1 text-xs text-[#5E6A63]">Årsag: {p.discountReason}</div>}
        {p.totals.bundleDiscount > 0 && (
          <div className="flex justify-between py-1.5 text-[#5E6A63]">
            <span>{THREE_FOR_TWO_LABEL}</span>
            <span className="tabular-nums">{fmt(-p.totals.bundleDiscount)}</span>
          </div>
        )}
        {(p.totals.bundleUnitsToNextFree === 1 || p.totals.bundleUnitsToNextFree === 2) && (
          <div className="-mt-1 text-xs text-[#5E6A63]">
            {p.totals.bundleUnitsToNextFree} {p.totals.bundleUnitsToNextFree === 1 ? "lagersalgsvare" : "lagersalgsvarer"} mere, så er den billigste gratis
          </div>
        )}
        <div className="flex justify-between py-1.5 text-[#5E6A63]">
          <span>Heraf moms</span>
          <span className="tabular-nums">{fmt(p.totals.vat)}</span>
        </div>
      </div>

      <div className="flex flex-col gap-2.5 border-t border-[#E2E5E0] px-5 py-4">
        {!zero && (
          <div className="grid grid-cols-3 gap-2">
            {QUICK_METHODS.map((m) => {
              const active = single === m.type;
              return (
                <button
                  key={m.type}
                  type="button"
                  aria-pressed={active}
                  onClick={() => p.onMethod(m.type)}
                  className={`m-press h-11 rounded-[10px] text-sm font-semibold ${
                    active ? "border-2 border-[#1A3D2E] bg-[#E7EFE9]" : "border border-[#C9D0C7] bg-white hover:bg-[#F5F6F4]"
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
        )}

        {split ? (
          <p className="text-center text-[13px] text-[#15211B]">
            Delt betaling: {split.map((l) => `${PAYMENT_LABELS[l.type as PaymentType]} ${fmt(l.amountOere)}`).join(" + ")} ·{" "}
            <button type="button" onClick={p.onSplit} className="text-[#1A3D2E] underline">
              Ændr
            </button>
          </p>
        ) : (
          !zero && (
            <button type="button" onClick={p.onSplit} className="text-center text-[13px] text-[#1A3D2E] hover:text-[#2D6B45]">
              Del betaling · Faktura · Klarna · Tilgodebevis
            </button>
          )
        )}
        {!zero && p.onOffset && (
          <button type="button" onClick={p.onOffset} className="text-center text-[13px] text-[#1A3D2E] hover:text-[#2D6B45]">
            Modregn opkøb
          </button>
        )}

        {single === "kontant" && !zero && (
          <div className="flex items-center gap-2 rounded-[10px] bg-[#F5F6F4] px-3 py-2 text-sm">
            <span className="text-[#5E6A63]">Modtaget</span>
            <input
              inputMode="decimal"
              value={cashGiven}
              onChange={(e) => setCashGiven(e.target.value)}
              aria-label="Modtaget kontant"
              className="ml-auto h-8 w-24 rounded-lg border border-[#C9D0C7] bg-white px-2 text-right tabular-nums"
            />
            <span className="w-28 text-right font-semibold tabular-nums">{change != null && change >= 0 ? `Retur ${fmt(change)}` : ""}</span>
          </div>
        )}

        {p.error && (
          <p role="alert" className="rounded-[10px] border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            {p.error}
          </p>
        )}
        {p.blockReason && <p className="text-center text-[13px] text-amber-800">{p.blockReason}</p>}

        <button
          type="button"
          disabled={!p.canCharge}
          onClick={p.onCharge}
          aria-busy={p.processing || undefined}
          className="m-press inline-flex h-[60px] items-center justify-center gap-2.5 rounded-xl bg-[#1A3D2E] text-[19px] font-bold text-white transition-colors hover:bg-[#2D6B45] disabled:cursor-not-allowed disabled:opacity-40"
        >
          {p.processing && <Spinner className="h-4 w-4" />}
          {p.processing ? "Behandler..." : zero ? "Afslut salget" : `Opkræv ${fmtKr(p.totals.total)}`}
        </button>
        {hint && <span className="text-center text-xs text-[#5E6A63]">{hint}</span>}
      </div>
    </aside>
  );
}
