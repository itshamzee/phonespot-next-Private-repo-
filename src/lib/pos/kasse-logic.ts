/**
 * Client-safe logic behind the Kasse screen (src/app/(admin)/admin/kasse): cart
 * model, totals, repair-case preload, deposit deduction, payment resolution and
 * the payload for /api/pos/sale. No React, no server imports, so it is unit
 * tested directly.
 *
 * Amounts are integer oere, VAT-inclusive. The database function
 * pos_create_sale re-checks everything that matters (deposit balance, case
 * unpaid, payment sum, stock); this file only drives what the cashier sees.
 */
import { computeSaleTotals, validatePayments, type PaymentLineInput, type PaymentValidation } from "./calc";
import { planDepositApplication, type DepositApplication } from "./deposit-math";
import { isIntegratedTerminal, type PaymentTerminalKind, type PaymentType } from "./constants";
import type { SaleItem } from "./schemas";
import type { CaseLine } from "@/lib/repairs/case-money";
import { threeForTwo, type ThreeForTwoLine, type ThreeForTwoResult } from "@/lib/lagersalg/three-for-two";

export const DEFAULT_DEPOSIT_SUGGESTION_OERE = 50_000;

export type CartLine =
  | {
      key: string;
      type: "device";
      deviceId: string;
      name: string;
      detail?: string;
      price: number;
      vatScheme: "brugtmoms" | "regular";
      repairTicketItemId?: string;
      /** IMEI or serial number typed at the till (only for a unit without one on file). */
      imei?: string;
      /** Brugtmoms unit from a repair case without IMEI/serial number: the till asks before charging. */
      needsIdentifier?: boolean;
      /** No purchase document (indkøbsbilag) on file: warned about, never blocks the sale. */
      missingPurchaseDocument?: boolean;
      /** The unit's own price, set when the cashier changed the price on this line. */
      listPrice?: number;
    }
  | {
      key: string;
      type: "sku_product";
      skuProductId: string;
      name: string;
      price: number;
      quantity: number;
      repairTicketItemId?: string;
      /** Lagersalgsvare (udsalg "Ja", not glass): takes part in 3 for 2. The server re-checks it. */
      lagersalg?: boolean;
      /** The product's own price, set when the cashier changed the price on this line. */
      listPrice?: number;
    }
  | { key: string; type: "free_text"; name: string; price: number; quantity: number }
  | { key: string; type: "deposit"; ticketId: string; ticketNumber: string; name: string; price: number }
  | { key: string; type: "repair_service"; ticketId: string; ticketNumber: string; name: string; detail?: string; price: number };

/** What the Kasse needs to know about a loaded repair case (mirrors PosCase from the API). */
export type CaseContext = {
  id: string;
  ticketNumber: string;
  paid: boolean;
  customer: { id: string | null; name: string; phone: string | null; email: string | null };
  deviceLabel: string;
  totalOere: number;
  /** Case lines (items first). Product/device lines are sold as real lines, the rest as one repair line. */
  lines?: CaseLine[];
  description: string;
  deposits: Array<{ id: string; amount_oere: number; paid_at: string; remaining_oere: number }>;
  depositsOk: boolean;
};

/** A deposit deduction line derived from the case; not stored in the cart. */
export type AppliedDepositLine = {
  key: string;
  type: "deposit_applied";
  depositItemId: string;
  ticketId: string;
  name: string;
  /** Positive amount that is taken off. */
  price: number;
  paidAt: string;
};

export type CartView = {
  lines: CartLine[];
  applied: AppliedDepositLine[];
};

/**
 * Adds one unit of a scanned/tapped product. An existing (non-case) line for the
 * same product gets +1 AND the scanned product's current price and lagersalg flag,
 * so re-scanning after a bundle_mismatch ("Opdater kurven og prøv igen") refreshes
 * the line instead of keeping the stale values.
 */
export function mergeSkuLine(
  lines: CartLine[],
  sku: { id: string; title: string; priceOere: number; lagersalg: boolean },
  newKey: string,
): CartLine[] {
  const existing = lines.find((l) => l.type === "sku_product" && l.skuProductId === sku.id && !l.repairTicketItemId);
  if (existing) {
    return lines.map((l) =>
      l === existing && l.type === "sku_product"
        ? l.listPrice != null
          ? // A price set by hand stays; only the product's own price is refreshed.
            { ...l, quantity: l.quantity + 1, listPrice: sku.priceOere, lagersalg: sku.lagersalg }
          : { ...l, quantity: l.quantity + 1, price: sku.priceOere, lagersalg: sku.lagersalg }
        : l,
    );
  }
  return [
    ...lines,
    { key: newKey, type: "sku_product", skuProductId: sku.id, name: sku.title, price: sku.priceOere, quantity: 1, lagersalg: sku.lagersalg },
  ];
}

export function lineTotal(l: CartLine): number {
  switch (l.type) {
    case "sku_product":
    case "free_text":
      return l.price * l.quantity;
    default:
      return l.price;
  }
}

/**
 * May the cashier change the price on this line? Everything except deposits and goods from a
 * repair case (their price is agreed, and changed, on the case).
 */
export function canChangePrice(l: CartLine): boolean {
  if (l.type === "deposit") return false;
  return !((l.type === "device" || l.type === "sku_product") && l.repairTicketItemId);
}

/** New unit price on a line. Goods remember their own price; setting that price again clears the change. */
export function withPrice(l: CartLine, oere: number): CartLine {
  if (!canChangePrice(l) || oere <= 0) return l;
  if (l.type !== "device" && l.type !== "sku_product") return { ...l, price: oere };
  const list = l.listPrice ?? l.price;
  return { ...l, price: oere, listPrice: oere === list ? undefined : list };
}

export function lineIsLocked(l: CartLine): boolean {
  if ((l.type === "device" || l.type === "sku_product") && l.repairTicketItemId) return true;
  return l.type === "deposit" || l.type === "repair_service";
}

/** Sum of the repair-case lines in the cart (what a deposit may be deducted from). */
export function repairTotal(lines: CartLine[]): number {
  return lines.filter((l) => l.type === "repair_service").reduce((s, l) => s + lineTotal(l), 0);
}

export function activeCaseTicketId(lines: CartLine[]): string | null {
  const l = lines.find((x) => x.type === "repair_service");
  return l && l.type === "repair_service" ? l.ticketId : null;
}

/**
 * Lagersalg 3 for 2 over the cart's sku lines, keyed by line.key. A product sold from a repair
 * case keeps the price agreed on the case and never takes part.
 */
export function bundleForLines(lines: CartLine[]): ThreeForTwoResult {
  const input: ThreeForTwoLine[] = [];
  for (const l of lines) {
    if (l.type !== "sku_product") continue;
    input.push({
      key: l.key,
      unitPriceOere: l.price,
      quantity: l.quantity,
      // A price set by hand is the final price: no 3 for 2 on top (same rule on the server).
      lagersalg: l.lagersalg === true && !l.repairTicketItemId && l.listPrice == null,
    });
  }
  return threeForTwo(input);
}

/**
 * Discount cap: deposit lines are not discountable, and the manual discount is taken from what is
 * left after 3 for 2 (same rule as the database function).
 */
export function discountableBase(lines: CartLine[]): number {
  const gross = lines.filter((l) => l.type !== "deposit").reduce((s, l) => s + lineTotal(l), 0);
  return gross - bundleForLines(lines).totalOere;
}

/**
 * Which deposits are deducted. Oldest first, each up to its remaining balance,
 * never more than the repair price and never so much that the total (after
 * discount) goes below zero. Empty when the cart has no repair line.
 */
export function planAppliedDeposits(
  lines: CartLine[],
  c: CaseContext | null,
  discountOere: number,
): AppliedDepositLine[] {
  if (!c || !c.depositsOk) return [];
  const ticketId = activeCaseTicketId(lines);
  if (!ticketId || ticketId !== c.id) return [];
  const repair = repairTotal(lines);
  // Other lines count after 3 for 2, so the deduction never pushes the total below zero.
  const others =
    lines.filter((l) => l.type !== "repair_service").reduce((s, l) => s + lineTotal(l), 0) - bundleForLines(lines).totalOere;
  const due = Math.min(repair, Math.max(0, repair + others - Math.max(0, discountOere)));
  const plan: DepositApplication[] = planDepositApplication(
    c.deposits.map((d) => ({ id: d.id, remainingOere: d.remaining_oere, paidAt: d.paid_at })),
    due,
  );
  return plan.map((p) => {
    const d = c.deposits.find((x) => x.id === p.depositItemId)!;
    return {
      key: `dep-${p.depositItemId}`,
      type: "deposit_applied" as const,
      depositItemId: p.depositItemId,
      ticketId: c.id,
      name: "Depositum modregnet",
      price: p.amountOere,
      paidAt: d.paid_at,
    };
  });
}

export type CartTotals = {
  subtotal: number;
  /** Manual discount. */
  discount: number;
  /** Lagersalg 3 for 2. */
  bundleDiscount: number;
  /** 1 or 2 when that many more lagersalgsvarer make the cheapest free, else null. */
  bundleUnitsToNextFree: number | null;
  total: number;
  /** Standard 25 % VAT contained in regular lines (a negative applied deposit reduces it). */
  vat: number;
  appliedTotal: number;
  itemCount: number;
};

export function cartTotals(lines: CartLine[], applied: AppliedDepositLine[], discountOere: number): CartTotals {
  const bundle = bundleForLines(lines);
  const all = [
    ...lines.map((l) => ({
      kind: l.type,
      unitPrice: l.price,
      quantity: l.type === "sku_product" || l.type === "free_text" ? l.quantity : 1,
      costPrice: null,
      vatScheme: (l.type === "device" ? l.vatScheme : "regular") as "brugtmoms" | "regular",
      bundleDiscount: l.type === "sku_product" ? (bundle.byKey[l.key]?.discountOere ?? 0) : 0,
    })),
    ...applied.map((a) => ({
      kind: "deposit_applied" as const,
      unitPrice: -a.price,
      quantity: 1,
      costPrice: null,
      vatScheme: "regular" as const,
    })),
  ];
  const t = computeSaleTotals(all, Math.max(0, discountOere));
  return {
    subtotal: t.subtotal,
    discount: t.discount,
    bundleDiscount: t.bundleDiscount,
    bundleUnitsToNextFree: bundle.unitsToNextFree,
    total: t.total,
    vat: t.vatTotal,
    appliedTotal: applied.reduce((s, a) => s + a.price, 0),
    itemCount: lines.reduce((s, l) => s + (l.type === "sku_product" || l.type === "free_text" ? l.quantity : 1), 0),
  };
}

/**
 * Body items for POST /api/pos/sale. Applied deposits become deposit_applied lines.
 * Units made free by 3 for 2 are sent as their own sku line carrying the whole
 * bundleDiscountOere, so a later partial return refunds the paid and the free
 * units correctly. The server recomputes the discount and rejects a mismatch.
 */
export function toSaleItems(lines: CartLine[], applied: AppliedDepositLine[]): SaleItem[] {
  const bundle = bundleForLines(lines);
  const items: SaleItem[] = lines.flatMap((l): SaleItem[] => {
    switch (l.type) {
      case "device":
        return [
          {
            type: "device",
            deviceId: l.deviceId,
            ...(l.repairTicketItemId ? { repairTicketItemId: l.repairTicketItemId } : {}),
            ...(l.imei ? { imei: l.imei } : {}),
            ...(l.listPrice != null ? { unitPriceOere: l.price } : {}),
          },
        ];
      case "sku_product": {
        const free = bundle.byKey[l.key];
        if (free && free.freeUnits > 0 && !l.repairTicketItemId) {
          const freeLine: SaleItem = {
            type: "sku_product",
            skuProductId: l.skuProductId,
            quantity: free.freeUnits,
            bundleDiscountOere: free.discountOere,
          };
          if (free.freeUnits >= l.quantity) return [freeLine];
          return [{ type: "sku_product", skuProductId: l.skuProductId, quantity: l.quantity - free.freeUnits }, freeLine];
        }
        return [
          {
            type: "sku_product",
            skuProductId: l.skuProductId,
            quantity: l.quantity,
            ...(l.repairTicketItemId ? { repairTicketItemId: l.repairTicketItemId } : {}),
            ...(l.listPrice != null ? { unitPriceOere: l.price } : {}),
          },
        ];
      }
      case "free_text":
        return [{ type: "free_text", description: l.name.slice(0, 200), unitPriceOere: l.price, quantity: l.quantity }];
      case "deposit":
        return [{ type: "deposit", repairTicketId: l.ticketId, description: l.name.slice(0, 200), unitPriceOere: l.price }];
      case "repair_service":
        return [
          {
            type: "repair_service",
            repairTicketId: l.ticketId,
            description: l.name.slice(0, 200),
            unitPriceOere: l.price,
          },
        ];
    }
  });
  for (const a of applied) items.push({ type: "deposit_applied", depositItemId: a.depositItemId, amountOere: a.price });
  return items;
}

/**
 * Cart lines for "Hent sag til betaling" (?sag=<id>). Repair, free text and the old case lines
 * stay ONE repair line for the case total. A device or product the customer bought with the case
 * becomes a real device/sku_product line (stock, warranty and brugtmoms are then handled
 * correctly: a device is never folded into the repair line). Items already sold are left out.
 * The deposit deductions are derived from the case (planAppliedDeposits).
 */
export function casePaymentLines(c: CaseContext, key = `case-${c.id}`): CartLine[] {
  const own = (c.lines ?? []).filter((l) => (l.kind === "device" || l.kind === "product") && !l.sold && l.item_id);
  const ownSum = own.reduce((s, l) => s + l.total_oere, 0);
  const repairPrice = Math.max(0, c.totalOere - ownSum);
  const out: CartLine[] = [];
  if (repairPrice > 0 || own.length === 0) {
    out.push({
      key,
      type: "repair_service",
      ticketId: c.id,
      ticketNumber: c.ticketNumber,
      name: c.description.slice(0, 200) || `Sag ${c.ticketNumber}`,
      detail: c.description.replace(/^Sag\s+\S+\s*·\s*/, "") || c.deviceLabel,
      price: repairPrice,
    });
  }
  for (const l of own) {
    if (l.kind === "device" && l.device_id) {
      out.push({
        key: `item-${l.item_id}`,
        type: "device",
        deviceId: l.device_id,
        name: l.name,
        price: l.unit_oere,
        vatScheme: l.vat_scheme ?? "brugtmoms",
        repairTicketItemId: l.item_id,
        ...((l.vat_scheme ?? "brugtmoms") === "brugtmoms" && l.has_identifier === false ? { needsIdentifier: true } : {}),
      });
    } else if (l.kind === "product" && l.sku_product_id) {
      out.push({
        key: `item-${l.item_id}`,
        type: "sku_product",
        skuProductId: l.sku_product_id,
        name: l.name,
        price: l.unit_oere,
        quantity: l.qty,
        repairTicketItemId: l.item_id,
      });
    }
  }
  return out;
}

const STOCK_LABELS: Record<string, string> = {
  reserved: "Reserveret",
  backorder: "Skal bestilles",
  planned: "Planlagt",
  consumed: "Brugt",
  sold: "Solgt",
  none: "Ingen reservation",
};

export type CaseStockRow = { key: string; name: string; status: string; label: string };

export type CaseStockSummary = {
  rows: CaseStockRow[];
  hasBackorder: boolean;
  /** Calm hint: a part must be ordered and no deposit has been taken yet. */
  suggestDeposit: boolean;
};

/**
 * Per-line stock status for a loaded case (from repair_ticket_items). Only lines that carry stock
 * (part, product, device) are listed; repair and free-text lines have no stock of their own.
 */
export function caseStockSummary(c: CaseContext): CaseStockSummary {
  const rows = (c.lines ?? [])
    .filter((l) => l.item_id && (l.kind === "part" || l.kind === "product" || l.kind === "device") && !l.sold)
    .map((l) => {
      const status = l.stock_status ?? "none";
      return { key: l.item_id as string, name: l.name, status, label: STOCK_LABELS[status] ?? status };
    });
  const hasBackorder = (c.lines ?? []).some((l) => l.item_id && !l.sold && l.stock_status === "backorder");
  return { rows, hasBackorder, suggestDeposit: hasBackorder && !c.paid && c.deposits.length === 0 };
}

/** Why a case cannot be charged / taken a deposit on, or null. */
export function caseBlockedReason(c: CaseContext, mode: "payment" | "deposit"): string | null {
  if (c.paid) return `Sag ${c.ticketNumber} er allerede betalt`;
  if (mode === "payment" && !c.depositsOk) {
    return "Depositum kunne ikke hentes. Kør kasse-migrationerne eller prøv igen, så et depositum ikke bliver glemt.";
  }
  return null;
}

/** Deposit dialog validation. A deposit above the case price is allowed (warned), not blocked. */
export function validateDeposit(amountOere: number | null, c: CaseContext): { ok: boolean; message: string | null; warning: string | null } {
  if (amountOere == null || amountOere <= 0) return { ok: false, message: "Skriv et beløb over 0", warning: null };
  const blocked = caseBlockedReason(c, "deposit");
  if (blocked) return { ok: false, message: blocked, warning: null };
  const warning =
    c.totalOere > 0 && amountOere + c.deposits.reduce((s, d) => s + Math.max(0, d.remaining_oere), 0) > c.totalOere
      ? "Depositummet er større end sagens pris"
      : null;
  return { ok: true, message: null, warning };
}

export type PaymentChoice =
  | { kind: "single"; type: PaymentType }
  | { kind: "split"; lines: PaymentLineInput[] };

/** Payment lines to send for a total. A zero total takes no payment. */
export function resolvePayments(choice: PaymentChoice, total: number): PaymentLineInput[] {
  if (total <= 0) return [];
  if (choice.kind === "single") return [{ type: choice.type, amountOere: total }];
  return choice.lines;
}

export function checkPayments(choice: PaymentChoice, total: number): PaymentValidation {
  return validatePayments(resolvePayments(choice, total), total);
}

/** Does the payment include the stand-alone card terminal (needs the manual "Kortet er godkendt")? */
export function usesCardTerminal(payments: PaymentLineInput[]): boolean {
  return payments.some((p) => p.type === "kort_terminal");
}

/**
 * Extra body fields for /api/pos/sale and /api/pos/return when an integrated
 * card terminal takes the card lines: a correlation key so a pending charge can
 * be cancelled. With the manual terminal nothing is added, so the request body
 * is exactly what it was before the terminal integration existed.
 */
export function terminalBodyExtras(
  kind: PaymentTerminalKind,
  payments: PaymentLineInput[],
  reference: string,
): { terminalReference?: string } {
  return isIntegratedTerminal(kind) && usesCardTerminal(payments) ? { terminalReference: reference } : {};
}

export function paymentsNeedCustomer(payments: PaymentLineInput[]): boolean {
  return payments.some((p) => p.type === "faktura");
}

/**
 * Reads ?sag, ?depositum and ?afslut from the Kasse URL. Only a plausible id is
 * accepted so a malformed link never triggers a lookup. afslut=1 ("Betal og
 * færdigmeld" on the case) closes the case once the payment has gone through.
 */
export function parseKasseParams(params: { get(name: string): string | null }): {
  caseId: string | null;
  openDeposit: boolean;
  finishAfter: boolean;
} {
  const raw = params.get("sag");
  const caseId = raw && /^[0-9a-z-]{3,40}$/i.test(raw.trim()) ? raw.trim() : null;
  const dep = params.get("depositum");
  const openDeposit = !!caseId && (dep === "1" || dep === "true");
  return { caseId, openDeposit, finishAfter: !!caseId && !openDeposit && params.get("afslut") === "1" };
}

/* ------------------------------------------------------------------ */
/*  Opkøb: IMEI on the receipt and offsetting a slutseddel              */
/* ------------------------------------------------------------------ */

/** A brugtmoms unit must carry an IMEI or serial number on the receipt; ask for it when none is on file. */
export function deviceNeedsIdentifier(d: { vatScheme: string | null; hasIdentifier: boolean }): boolean {
  return d.vatScheme === "brugtmoms" && !d.hasIdentifier;
}

/** The first device line that still needs an IMEI/serial number before the sale can be charged. */
export function lineNeedingIdentifier(lines: CartLine[]): Extract<CartLine, { type: "device" }> | null {
  for (const l of lines) if (l.type === "device" && l.needsIdentifier && !l.imei) return l;
  return null;
}

/** Slutseddel numbers are upper case (SS-2026-0001); typed or scanned input is matched without case. */
export function normalizeReceiptNumber(raw: string): string {
  return raw.trim().toUpperCase();
}

/** GET /api/trade-in/receipts?number= (one row, only in the actor's stores). */
export type TradeInLookup = {
  id: string;
  receipt_number: string;
  status: string;
  total_amount: number;
  offset_amount: number | null;
  location_id: string | null;
  attestation: string | null;
  seller_type: string;
  has_signed_scan: boolean;
  has_invoice: boolean;
  /** Reg.nr. and account on the slip: needed when only part of it is offset (the rest goes to bank). */
  has_bank_account?: boolean;
  suspected?: boolean;
};

export const REMAINDER_NO_ACCOUNT_MESSAGE =
  "Opkøbet er større end købet, og slutsedlen mangler konto til restbeløbet. Lav en ny slutseddel med konto.";

/** An offset below the slip's total leaves a remainder that is paid by bank, so the slip needs an account. */
export function tradeInRemainderProblem(r: TradeInLookup, amountOere: number): string | null {
  return amountOere < r.total_amount && !r.has_bank_account ? REMAINDER_NO_ACCOUNT_MESSAGE : null;
}

/**
 * Why a slutseddel cannot be offset in a sale at this store, or null when it can.
 * Mirrors the check in pos_create_sale (which decides).
 */
export function tradeInOffsetProblem(r: TradeInLookup, locationId: string): string | null {
  if (r.suspected) return "Slutsedlen er spærret ved mistanke";
  if (r.status === "voided") return "Slutsedlen er annulleret";
  if (r.status === "draft") return "Slutsedlen er ikke bekræftet endnu";
  if (r.status !== "confirmed" || r.offset_amount != null) return "Slutsedlen er allerede udbetalt eller modregnet";
  if (r.location_id !== locationId) return "Slutsedlen hører til en anden butik";
  if (r.seller_type === "business") {
    if (!r.has_invoice) return "Læg firmaets faktura op, før den kan modregnes";
  } else if (r.attestation !== "online_accept" && !r.has_signed_scan) {
    return "Læg den underskrevne slutseddel op, før den kan modregnes";
  }
  return null;
}
