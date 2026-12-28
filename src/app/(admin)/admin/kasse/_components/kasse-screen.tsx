"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useStoreScope } from "@/components/admin/shell/store-scope-context";
import { posFetch, posJson } from "@/lib/pos/client";
import { parseCaseReference } from "@/lib/pos/case-lookup";
import { oereToInput, parseKr } from "@/lib/pos/money";
import { PAYMENT_TERMINAL_KINDS, isIntegratedTerminal, type DiscountReason, type PaymentTerminalKind, type PaymentType } from "@/lib/pos/constants";
import type { RegisterInfo } from "@/lib/pos/sessions";
import type { QuickTile, DeviceTile, TileCategory } from "@/lib/pos/quick-tiles";
import {
  cartTotals,
  caseBlockedReason,
  caseStockSummary,
  casePaymentLines,
  checkPayments,
  deviceNeedsIdentifier,
  discountableBase,
  lineNeedingIdentifier,
  mergeSkuLine,
  paymentsNeedCustomer,
  parseKasseParams,
  planAppliedDeposits,
  resolvePayments,
  terminalBodyExtras,
  toSaleItems,
  usesCardTerminal,
  withPrice,
  type CartLine,
  type CaseContext,
  type PaymentChoice,
} from "@/lib/pos/kasse-logic";
import { withTerminalReceipt } from "@/lib/pos/terminal-receipt";
import { CartPanel } from "./cart-panel";
import { OperatorSwitch } from "./operator-switch";
import { exactSlugMatch, fallbackLocation } from "./default-location";
import {
  CardDialog,
  CaseDialog,
  CustomerDialog,
  DepositDialog,
  DiscountDialog,
  DoneDialog,
  FreeTextDialog,
  IdentifierDialog,
  SplitDialog,
  btnPrimary,
  fieldClass,
  type CustomerPick,
  type DoneSale,
} from "./dialogs";
import { scrollInAdmin } from "@/lib/reveal";
import { clock, fmt, fmtKr } from "./format";
import { newPaymentLine, paymentLinesToInput } from "./payment-lines";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

type Loc = { id: string; name: string; slug: string | null };

type LookupDevice = {
  id: string;
  barcode: string | null;
  imei: string | null;
  serial_number: string | null;
  blocked: boolean;
  has_purchase_document: boolean;
  grade: string | null;
  storage: string | null;
  color: string | null;
  selling_price: number;
  vat_scheme: string | null;
  product_templates: { display_name: string } | null;
};
type LookupSku = {
  id: string;
  title: string;
  ean: string | null;
  selling_price: number;
  sale_price: number | null;
  category: string | null;
  lagersalg: boolean;
  barcode?: string | null;
  /** Antal i butikken; null når den ikke er talt op her. */
  in_store?: number | null;
};
type Lookup = { devices: LookupDevice[]; skuProducts: LookupSku[] };

type SaleResponse = {
  orderId: string;
  orderNumber: string;
  receiptNumber: string;
  total: number;
  receiptPdf: string | null;
  warnings: string[];
};

type Dialog =
  | null
  | "case-payment"
  | "case-deposit"
  | "deposit"
  | "freetext"
  | "discount"
  | "customer"
  | "split"
  | "card"
  | "identifier";

/** A unit on its way into the cart (from a scan, the search list or a device tile). */
type DeviceToAdd = {
  id: string;
  name: string;
  grade: string | null;
  storage: string | null;
  priceOere: number;
  vatScheme: string | null;
  hasIdentifier: boolean;
  hasPurchaseDocument: boolean;
  blocked?: boolean;
};

function fromLookup(d: LookupDevice): DeviceToAdd {
  return {
    id: d.id,
    name: d.product_templates?.display_name ?? "Enhed",
    grade: d.grade,
    storage: d.storage,
    priceOere: d.selling_price,
    vatScheme: d.vat_scheme,
    hasIdentifier: !!(d.imei?.trim() || d.serial_number?.trim()),
    hasPurchaseDocument: d.has_purchase_document !== false,
    blocked: d.blocked === true,
  };
}

const CHIP_QUICK = "__quick";
const CHIP_DEVICES = "__devices";

const tileClass =
  "m-press flex min-h-[108px] flex-col justify-between rounded-xl border border-[#E2E5E0] bg-white p-3.5 text-left transition-colors hover:border-[#1A3D2E]/40 hover:bg-[#FBFCFB] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1A3D2E]";

function effectiveSkuPrice(s: { selling_price: number; sale_price: number | null }) {
  return s.sale_price != null && s.sale_price < s.selling_price ? s.sale_price : s.selling_price;
}

function shortStoreName(name: string) {
  return name.replace(/^phonespot\s*/i, "").trim() || name;
}

/* ------------------------------------------------------------------ */
/*  Screen                                                             */
/* ------------------------------------------------------------------ */

export function KasseScreen() {
  // Butikkens kortflow; hentes sammen med kasserne, når butikken vælges.
  const [terminalKind, setTerminalKind] = useState<PaymentTerminalKind>("manual");
  const integratedTerminal = isIntegratedTerminal(terminalKind);
  const router = useRouter();
  const params = useSearchParams();
  const { scope, ownSlug } = useStoreScope();

  // Location + register + session
  const [locations, setLocations] = useState<Loc[]>([]);
  const [locationId, setLocationId] = useState("");
  const [registers, setRegisters] = useState<RegisterInfo[]>([]);
  const [registerId, setRegisterId] = useState("");
  const [registersLoaded, setRegistersLoaded] = useState(false);
  const [openingFloat, setOpeningFloat] = useState("");
  const [openError, setOpenError] = useState("");

  // Cart
  const [lines, setLines] = useState<CartLine[]>([]);
  const [caseCtx, setCaseCtx] = useState<CaseContext | null>(null);
  const [customer, setCustomer] = useState<CustomerPick | null>(null);
  const [discountKr, setDiscountKr] = useState("");
  const [discountReason, setDiscountReason] = useState<DiscountReason | "">("");
  const [payChoice, setPayChoice] = useState<PaymentChoice>({ kind: "single", type: "kort_terminal" });

  // Scan / search
  const [query, setQuery] = useState("");
  const [lookup, setLookup] = useState<Lookup | null>(null);
  const [caseHit, setCaseHit] = useState<CaseContext | null>(null);
  const [caseHitError, setCaseHitError] = useState("");
  const [searching, setSearching] = useState(false);
  const scanRef = useRef<HTMLInputElement>(null);
  const searchSeq = useRef(0);

  // Tiles
  const [topTiles, setTopTiles] = useState<QuickTile[]>([]);
  const [categories, setCategories] = useState<TileCategory[]>([]);
  const [chip, setChip] = useState(CHIP_QUICK);
  const [chipTiles, setChipTiles] = useState<QuickTile[]>([]);
  const [chipDevices, setChipDevices] = useState<DeviceTile[]>([]);

  // Dialogs / flow
  const [dialog, setDialog] = useState<Dialog>(null);
  const [dialogError, setDialogError] = useState("");
  const [dialogBusy, setDialogBusy] = useState(false);
  const [depositCase, setDepositCase] = useState<CaseContext | null>(null);
  // A brugtmoms unit without IMEI/serial number waits here while the cashier scans it:
  // a unit about to be added, or a device line already in the cart (from a repair case).
  const [identifierFor, setIdentifierFor] = useState<
    { kind: "new"; device: DeviceToAdd } | { kind: "line"; key: string; name: string } | null
  >(null);
  // Case lines whose prompt the cashier closed: not reopened by itself, only when charging.
  const [identifierDismissed, setIdentifierDismissed] = useState<string[]>([]);
  const [splitInitial, setSplitInitial] = useState<ReturnType<typeof newPaymentLine>[]>([]);
  const [processing, setProcessing] = useState(false);
  // Integrated terminal only: the key of the charge that is waiting on the terminal.
  const terminalRef = useRef<string | null>(null);
  const [cancellingTerminal, setCancellingTerminal] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<DoneSale | null>(null);
  // "Betal og færdigmeld" fra sagen (?afslut=1): sagen afsluttes, når betalingen er gennemført.
  const [finishCaseId, setFinishCaseId] = useState<string | null>(null);

  const register = registers.find((r) => r.id === registerId) ?? null;
  const location = locations.find((l) => l.id === locationId) ?? null;
  const openSession = register?.openSession ?? null;

  /* ----- Location, registers ----- */

  const loadLocations = useCallback(async () => {
    try {
      const data = await posJson<{ locations: Array<{ id: string; name: string; slug: string | null }> }>("/api/pos/locations");
      setLocations([...data.locations].sort((a, b) => a.name.localeCompare(b.name, "da")));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kunne ikke hente butikker");
    }
  }, []);

  useEffect(() => {
    void loadLocations();
  }, [loadLocations]);

  useEffect(() => {
    if (locations.length === 0) return;
    const wanted = scope !== "alle" && scope !== "ingen" ? scope : ownSlug;
    const match = exactSlugMatch(locations, wanted);
    if (match) {
      setLocationId((cur) => (cur !== match.id ? match.id : cur));
      return;
    }
    if (locationId && locations.some((l) => l.id === locationId)) return;
    // Ejer med "alle": foretræk en butik med åben kasse, ellers Vejle, ellers den første.
    let cancelled = false;
    (async () => {
      const open = new Set<string>();
      await Promise.all(
        locations.map(async (l) => {
          try {
            const data = await posJson<{ registers: RegisterInfo[] }>(`/api/pos/session?location_id=${l.id}`);
            if (data.registers.some((r) => r.openSession)) open.add(l.id);
          } catch {
            // Butikken springes over.
          }
        }),
      );
      if (!cancelled) setLocationId((cur) => (locations.some((l) => l.id === cur) ? cur : fallbackLocation(locations, open).id));
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- locationId læses kun som startværdi
  }, [locations, scope, ownSlug]);

  const loadRegisters = useCallback(async () => {
    if (!locationId) return;
    try {
      const data = await posJson<{ registers: RegisterInfo[]; terminalKind?: PaymentTerminalKind }>(
        `/api/pos/session?location_id=${locationId}`,
      );
      setRegisters(data.registers);
      setTerminalKind(
        data.terminalKind && (PAYMENT_TERMINAL_KINDS as readonly string[]).includes(data.terminalKind) ? data.terminalKind : "manual",
      );
      setRegisterId((cur) => (data.registers.some((r) => r.id === cur) ? cur : (data.registers[0]?.id ?? "")));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kunne ikke hente kasser");
    }
    setRegistersLoaded(true);
  }, [locationId]);

  useEffect(() => {
    void loadRegisters();
  }, [loadRegisters]);

  // Ekspedienten er skiftet: tilladte butikker og kasser kan have ændret sig.
  const onOperatorChanged = useCallback(async () => {
    await Promise.all([loadLocations(), loadRegisters()]);
  }, [loadLocations, loadRegisters]);

  async function openRegister() {
    if (!register) return;
    const amount = parseKr(openingFloat);
    if (amount == null) {
      setOpenError("Skriv startbeholdningen (0 hvis kassen er tom)");
      return;
    }
    setOpenError("");
    try {
      await posJson("/api/pos/session", { method: "POST", body: JSON.stringify({ action: "open", registerId: register.id, openingFloat: amount }) });
      setOpeningFloat("");
      await loadRegisters();
    } catch (err) {
      setOpenError(err instanceof Error ? err.message : "Kunne ikke åbne kassen");
    }
  }

  /* ----- Tiles ----- */

  useEffect(() => {
    if (!locationId) return;
    let cancelled = false;
    (async () => {
      try {
        const data = await posJson<{ tiles: QuickTile[]; categories: TileCategory[] }>(`/api/pos/quick-tiles?location_id=${locationId}`);
        if (!cancelled) {
          setTopTiles(data.tiles);
          setCategories(data.categories);
        }
      } catch {
        if (!cancelled) {
          setTopTiles([]);
          setCategories([]);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [locationId]);

  useEffect(() => {
    if (!locationId || chip === CHIP_QUICK) return;
    let cancelled = false;
    (async () => {
      try {
        if (chip === CHIP_DEVICES) {
          const d = await posJson<{ devices: DeviceTile[] }>(`/api/pos/quick-tiles?location_id=${locationId}&kind=devices`);
          if (!cancelled) setChipDevices(d.devices);
        } else {
          const d = await posJson<{ tiles: QuickTile[] }>(
            `/api/pos/quick-tiles?location_id=${locationId}&category=${encodeURIComponent(chip)}`,
          );
          if (!cancelled) setChipTiles(d.tiles);
        }
      } catch {
        if (!cancelled) {
          setChipTiles([]);
          setChipDevices([]);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [chip, locationId]);

  /* ----- Totals ----- */

  const base = discountableBase(lines);
  const rawDiscount = parseKr(discountKr) ?? 0;
  const discountInvalid = rawDiscount > base || (rawDiscount > 0 && !discountReason);
  const discount = discountInvalid ? Math.min(rawDiscount, base) : rawDiscount;
  const applied = useMemo(() => planAppliedDeposits(lines, caseCtx, discount), [lines, caseCtx, discount]);
  const totals = useMemo(() => cartTotals(lines, applied, discount), [lines, applied, discount]);
  const payments = resolvePayments(payChoice, totals.total);
  const paymentCheck = checkPayments(payChoice, totals.total);
  const needsCustomer = paymentsNeedCustomer(payments) && !customer;
  const caseBlocked = caseCtx && lines.some((l) => l.type === "repair_service") ? caseBlockedReason(caseCtx, "payment") : null;

  const blockReason = !openSession
    ? null
    : caseBlocked
      ? caseBlocked
      : discountInvalid
        ? "Ret rabatten: vælg en årsag, og hold den under varernes værdi"
        : needsCustomer
          ? "Vælg en kunde for at betale med faktura"
          : lines.length > 0 && !paymentCheck.ok && payChoice.kind === "split"
            ? "Den delte betaling matcher ikke totalen. Ret den."
            : null;

  const canCharge = lines.length > 0 && !!register && !!openSession && !processing && !blockReason && paymentCheck.ok;

  /* ----- Case ----- */

  async function fetchCase(q: string): Promise<CaseContext> {
    const res = await posJson<{ case: CaseContext | null; candidates: Array<{ id: string; ticketNumber: string }> }>(
      `/api/pos/case?q=${encodeURIComponent(q)}`,
    );
    if (res.case) return res.case;
    if (res.candidates.length > 1) {
      throw new Error(`Flere sager passer: ${res.candidates.map((c) => c.ticketNumber).join(", ")}. Skriv hele sagsnummeret.`);
    }
    throw new Error("Sagen blev ikke fundet");
  }

  function loadCaseForPayment(c: CaseContext): string | null {
    const blocked = caseBlockedReason(c, "payment");
    if (blocked) return blocked;
    setLines((prev) => [...prev.filter((l) => l.type !== "repair_service" && l.type !== "deposit" && !("repairTicketItemId" in l && l.repairTicketItemId)), ...casePaymentLines(c)]);
    setCaseCtx(c);
    setCustomer((cur) => cur ?? (c.customer.id ? { id: c.customer.id, name: c.customer.name, phone: c.customer.phone, email: c.customer.email } : null));
    setPayChoice((cur) => (cur.kind === "split" ? { kind: "single", type: "kort_terminal" } : cur));
    return null;
  }

  function openDepositFor(c: CaseContext): string | null {
    const blocked = caseBlockedReason(c, "deposit");
    if (blocked) return blocked;
    setDepositCase(c);
    setDialogError("");
    setDialog("deposit");
    return null;
  }

  // ?sag=<id> (and &depositum=1) from the case pages.
  const initialParams = useRef(false);
  useEffect(() => {
    if (initialParams.current) return;
    const { caseId, openDeposit, finishAfter } = parseKasseParams(params);
    if (!caseId) return;
    initialParams.current = true;
    (async () => {
      try {
        const c = await fetchCase(caseId);
        const problem = openDeposit ? openDepositFor(c) : loadCaseForPayment(c);
        if (problem) setError(problem);
        else if (finishAfter) setFinishCaseId(c.id);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Sagen kunne ikke hentes");
      }
    })();
  }, [params]);

  async function submitCaseDialog(q: string, mode: "payment" | "deposit") {
    setDialogBusy(true);
    setDialogError("");
    try {
      const c = await fetchCase(q);
      const problem = mode === "payment" ? loadCaseForPayment(c) : openDepositFor(c);
      if (problem) setDialogError(problem);
      else if (mode === "payment") setDialog(null);
    } catch (err) {
      setDialogError(err instanceof Error ? err.message : "Sagen kunne ikke hentes");
    }
    setDialogBusy(false);
  }

  /* ----- Cart editing ----- */

  function addSku(s: { id: string; title: string; priceOere: number; lagersalg: boolean }) {
    // Re-scan refreshes price + lagersalg on an existing line (fix after bundle_mismatch).
    setLines((prev) => mergeSkuLine(prev, s, crypto.randomUUID()));
    clearScan();
  }

  /**
   * A blocked unit is refused. A brugtmoms unit without IMEI/serial number asks for it first
   * (the receipt must carry it); units that have one go straight in, with no extra round trip.
   */
  function addDevice(d: DeviceToAdd, imei?: string) {
    if (d.blocked) {
      setError("Enheden er spærret og kan ikke sælges");
      clearScan();
      return;
    }
    if (!imei && deviceNeedsIdentifier(d) && !lines.some((l) => l.type === "device" && l.deviceId === d.id)) {
      setIdentifierFor({ kind: "new", device: d });
      setDialog("identifier");
      clearScan();
      return;
    }
    setLines((prev) =>
      prev.some((l) => l.type === "device" && l.deviceId === d.id)
        ? prev
        : [
            ...prev,
            {
              key: crypto.randomUUID(),
              type: "device",
              deviceId: d.id,
              name: d.name,
              detail: [d.storage, d.grade ? `Grade ${d.grade}` : null].filter(Boolean).join(" · "),
              price: d.priceOere,
              vatScheme: d.vatScheme === "brugtmoms" ? "brugtmoms" : "regular",
              ...(imei ? { imei } : {}),
              ...(d.hasPurchaseDocument ? {} : { missingPurchaseDocument: true }),
            },
          ],
    );
    clearScan();
  }

  function addFreeText(name: string, priceOere: number) {
    setLines((prev) => [...prev, { key: crypto.randomUUID(), type: "free_text", name, price: priceOere, quantity: 1 }]);
    setDialog(null);
  }

  function changeQty(key: string, delta: number) {
    setLines((prev) =>
      prev.flatMap((l) => {
        if (l.key !== key || (l.type !== "sku_product" && l.type !== "free_text")) return [l];
        const q = l.quantity + delta;
        return q < 1 ? [] : [{ ...l, quantity: q }];
      }),
    );
  }

  function removeLine(key: string) {
    setLines((prev) => {
      const gone = prev.find((l) => l.key === key);
      const next = prev.filter((l) => l.key !== key);
      if (gone?.type === "repair_service") setCaseCtx(null);
      return next;
    });
  }

  function setPrice(key: string, oere: number) {
    setLines((prev) => prev.map((l) => (l.key === key ? withPrice(l, oere) : l)));
  }

  /* ----- Scan / search ----- */

  function clearScan() {
    setQuery("");
    setLookup(null);
    setCaseHit(null);
    setCaseHitError("");
    searchSeq.current += 1;
    scanRef.current?.focus();
  }

  async function runLookup(value: string): Promise<Lookup | null> {
    const res = await posFetch(`/api/pos/lookup?q=${encodeURIComponent(value)}&location_id=${locationId}`);
    return res.ok ? ((await res.json()) as Lookup) : null;
  }

  useEffect(() => {
    const value = query.trim();
    const mine = ++searchSeq.current;
    if (value.length < 2) {
      setLookup(null);
      setCaseHit(null);
      setCaseHitError("");
      return;
    }
    const t = setTimeout(async () => {
      setSearching(true);
      try {
        if (parseCaseReference(value)) {
          try {
            const c = await fetchCase(value);
            if (mine === searchSeq.current) {
              setCaseHit(c);
              setCaseHitError("");
              setLookup(null);
            }
          } catch (err) {
            if (mine === searchSeq.current) {
              setCaseHit(null);
              setCaseHitError(err instanceof Error ? err.message : "Sagen blev ikke fundet");
            }
          }
        } else {
          const data = await runLookup(value);
          if (mine === searchSeq.current) {
            setLookup(data);
            setCaseHit(null);
            setCaseHitError("");
          }
        }
      } finally {
        if (mine === searchSeq.current) setSearching(false);
      }
    }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, locationId]);

  async function onScanEnter() {
    const value = query.trim();
    if (!value) return;
    setError("");
    setSearching(true);
    try {
      if (parseCaseReference(value)) {
        const c = caseHit ?? (await fetchCase(value));
        const problem = loadCaseForPayment(c);
        if (problem) setError(problem);
        else clearScan();
        return;
      }
      const data = lookup ?? (await runLookup(value));
      if (!data) return;
      const devs = data.devices;
      const skus = data.skuProducts;
      // An exact barcode/IMEI/EAN hit is added straight away; anything ambiguous stays on screen.
      const exactDevice = devs.length === 1 && skus.length === 0 ? devs[0] : null;
      const exactSku = skus.length === 1 && devs.length === 0 ? skus[0] : null;
      if (exactDevice) {
        addDevice(fromLookup(exactDevice));
      } else if (exactSku) {
        addSku({ id: exactSku.id, title: exactSku.title, priceOere: effectiveSkuPrice(exactSku), lagersalg: exactSku.lagersalg === true });
      } else {
        setLookup(data);
        if (devs.length === 0 && skus.length === 0) setCaseHitError("Ingen varer fundet");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Søgningen fejlede");
    } finally {
      setSearching(false);
    }
  }

  // A repair case brought a brugtmoms unit without IMEI/serial number into the cart: ask for it.
  useEffect(() => {
    if (dialog || done) return;
    const missing = lineNeedingIdentifier(lines);
    if (missing && !identifierDismissed.includes(missing.key)) {
      setIdentifierFor({ kind: "line", key: missing.key, name: missing.name });
      setDialog("identifier");
    }
  }, [lines, dialog, done, identifierDismissed]);

  // Keyboard: F2 focuses the scan field, Esc clears it when no dialog is open.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "F2") {
        e.preventDefault();
        scanRef.current?.focus();
        scanRef.current?.select();
      } else if (e.key === "Escape" && !document.querySelector("[data-kasse-dialog]")) {
        setQuery("");
        setLookup(null);
        setCaseHit(null);
        setCaseHitError("");
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!dialog && !done && openSession) scanRef.current?.focus();
  }, [dialog, done, openSession, lines.length]);

  // Ekspedientskiftet er sin egen dialog (ikke `dialog`): samme regel, når den lukker.
  const focusScanAfterOperator = useCallback(() => {
    if (!dialog && !done && openSession) scanRef.current?.focus();
  }, [dialog, done, openSession]);

  /* ----- Payment + sale ----- */

  function pickMethod(type: PaymentType) {
    setPayChoice({ kind: "single", type });
  }

  function openSplit(preset?: PaymentType) {
    const lines0 =
      payChoice.kind === "split" && !preset
        ? payChoice.lines.map((l) => ({ ...newPaymentLine(l.type as PaymentType, l.amountOere), reference: l.reference ?? "" }))
        : [newPaymentLine(preset ?? (payChoice.kind === "single" ? payChoice.type : "kontant"), Math.max(0, totals.total))];
    setSplitInitial(lines0);
    setDialog("split");
  }

  function requestCharge() {
    if (!canCharge) return;
    setError("");
    // A brugtmoms unit from a repair case without IMEI/serial number: ask before charging.
    const missing = lineNeedingIdentifier(lines);
    if (missing) {
      setIdentifierFor({ kind: "line", key: missing.key, name: missing.name });
      setDialog("identifier");
      return;
    }
    if (usesCardTerminal(payments)) {
      setDialogError("");
      setDialog("card");
      // Integrated terminal: the amount goes to the terminal straight away.
      if (integratedTerminal) void submitSale({ card: true });
    } else {
      void submitSale();
    }
  }

  /** Integrated terminal: ask the terminal to abort the pending charge. The sale request then answers. */
  async function cancelTerminal() {
    const reference = terminalRef.current;
    if (!reference || cancellingTerminal) return;
    setCancellingTerminal(true);
    try {
      await posJson("/api/pos/terminal/cancel", { method: "POST", body: JSON.stringify({ reference, locationId }) });
    } catch (err) {
      setDialogError(err instanceof Error ? err.message : "Betalingen kunne ikke annulleres");
    }
    setCancellingTerminal(false);
  }

  async function submitSale(opts: { card?: boolean; terminalReceipt?: string } = {}) {
    if (!register || !canCharge) return;
    const inCardDialog = opts.card ?? dialog === "card";
    const reference = crypto.randomUUID();
    terminalRef.current = integratedTerminal ? reference : null;
    setProcessing(true);
    setDialogError("");
    setError("");
    try {
      const result = await posJson<SaleResponse>("/api/pos/sale", {
        method: "POST",
        body: JSON.stringify({
          items: toSaleItems(lines, applied),
          payments: withTerminalReceipt(payments, opts.terminalReceipt),
          locationId,
          registerId: register.id,
          customerId: customer?.id ?? undefined,
          discountAmount: discount > 0 ? discount : undefined,
          discountReason: discount > 0 ? discountReason : undefined,
          ...terminalBodyExtras(terminalKind, payments, reference),
        }),
      });
      // Betalingen er gemt. Afslutningen af sagen er et ekstra trin: fejler det,
      // står salget ved magt, og personalet får besked om at afslutte sagen selv.
      const paidCaseId = caseCtx && lines.some((l) => l.type === "repair_service") ? caseCtx.id : null;
      let caseFinished = false;
      const warnings = [...result.warnings];
      if (paidCaseId && finishCaseId === paidCaseId) {
        try {
          const r = await posJson<{ warning?: string }>(`/api/repairs/${paidCaseId}/status`, {
            method: "PATCH",
            body: JSON.stringify({ status: "afhentet" }),
          });
          caseFinished = true;
          if (r?.warning) warnings.push(r.warning);
        } catch {
          warnings.push("Betalingen er gemt, men sagen blev ikke afsluttet. Åbn sagen, og afslut den der.");
        }
      }
      setDialog(null);
      setDone({
        orderId: result.orderId,
        receiptNumber: result.receiptNumber,
        total: result.total,
        receiptPdf: result.receiptPdf,
        warnings,
        kind: "sale",
        caseId: paidCaseId,
        caseFinished,
        caseNumber: caseCtx?.ticketNumber ?? null,
        customerEmail: customer?.email ?? caseCtx?.customer.email ?? null,
        customerPhone: customer?.phone ?? caseCtx?.customer.phone ?? null,
      });
      void loadRegisters();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Fejl ved salg";
      if (inCardDialog) setDialogError(msg);
      else setError(msg);
    }
    terminalRef.current = null;
    setProcessing(false);
  }

  async function submitDeposit(amountOere: number, method: PaymentType, terminalReceipt?: string) {
    if (!register || !depositCase) return;
    const depositPayments = withTerminalReceipt([{ type: method, amountOere }], terminalReceipt);
    const reference = crypto.randomUUID();
    terminalRef.current = integratedTerminal ? reference : null;
    setDialogBusy(true);
    setDialogError("");
    try {
      const result = await posJson<SaleResponse>("/api/pos/sale", {
        method: "POST",
        body: JSON.stringify({
          items: [
            {
              type: "deposit",
              repairTicketId: depositCase.id,
              description: `Depositum · sag ${depositCase.ticketNumber}`,
              unitPriceOere: amountOere,
            },
          ],
          payments: depositPayments,
          locationId,
          registerId: register.id,
          customerId: depositCase.customer.id ?? undefined,
          ...terminalBodyExtras(terminalKind, depositPayments, reference),
        }),
      });
      setDialog(null);
      setDone({
        orderId: result.orderId,
        receiptNumber: result.receiptNumber,
        total: result.total,
        receiptPdf: result.receiptPdf,
        warnings: result.warnings,
        kind: "deposit",
        caseNumber: depositCase.ticketNumber,
        customerEmail: depositCase.customer.email,
        customerPhone: depositCase.customer.phone,
      });
      void loadRegisters();
    } catch (err) {
      setDialogError(err instanceof Error ? err.message : "Depositum kunne ikke gemmes");
    }
    terminalRef.current = null;
    setDialogBusy(false);
  }

  function newCustomer() {
    setDone(null);
    setLines([]);
    setCaseCtx(null);
    setFinishCaseId(null);
    setDepositCase(null);
    setCustomer(null);
    setDiscountKr("");
    setDiscountReason("");
    setPayChoice({ kind: "single", type: "kort_terminal" });
    setError("");
    clearScan();
    if (params.get("sag")) router.replace("/admin/kasse");
  }

  /* ----- Render ----- */

  const sessionQs = `location_id=${locationId}${registerId ? `&register_id=${registerId}` : ""}`;
  const showResults = !!caseHit || !!caseHitError || (lookup && (lookup.devices.length > 0 || lookup.skuProducts.length > 0));

  return (
    <div className="-m-4 flex min-h-[calc(100dvh-3.5rem-var(--banner-h,0px))] flex-col bg-[#F5F6F4] text-[#15211B] sm:-m-5 lg:-m-8 lg:h-[calc(100dvh-3.5rem-var(--banner-h,0px))]">
      {/* Header */}
      <header className="flex min-h-14 flex-wrap items-center gap-x-5 gap-y-2 border-b border-[#E2E5E0] bg-white px-5 py-2">
        <span className="flex h-9 items-center gap-2 rounded-lg border border-[#E2E5E0] bg-[#F5F6F4] px-3 text-sm font-semibold">
          <span className={`h-2 w-2 rounded-full ${openSession ? "bg-[#2F8F55]" : "bg-[#C9D0C7]"}`} aria-hidden />
          {locations.length > 1 ? (
            <select
              aria-label="Butik"
              value={locationId}
              onChange={(e) => setLocationId(e.target.value)}
              className="bg-transparent font-semibold outline-none"
            >
              {locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {shortStoreName(l.name)}
                </option>
              ))}
            </select>
          ) : (
            <span>{location ? shortStoreName(location.name) : "Butik"}</span>
          )}
          <span aria-hidden>·</span>
          {registers.length > 1 ? (
            <select aria-label="Kasse" value={registerId} onChange={(e) => setRegisterId(e.target.value)} className="bg-transparent font-semibold outline-none">
              {registers.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          ) : (
            <span>{register?.name ?? "Kasse"}</span>
          )}
        </span>
        {openSession && (
          <span className="hidden sm:inline text-[13px] text-[#5E6A63]">
            Åbnet {clock(openSession.openedAt)}
            {openSession.openedByName ? ` af ${openSession.openedByName}` : ""} · startbeholdning {fmtKr(openSession.openingFloat)}
          </span>
        )}
        <OperatorSwitch locationId={locationId} onChanged={() => void onOperatorChanged()} onClosed={focusScanAfterOperator} />
        <div className="flex-1" />
        {locationId && (
          <Link
            href={`/admin/opkoeb/slutsedler/ny?location=${locationId}`}
            className="inline-flex h-9 items-center rounded-lg border border-[#E2E5E0] bg-white px-3 text-sm font-semibold text-[#1A3D2E] hover:bg-[#F5F6F4]"
          >
            Nyt opkøb
          </Link>
        )}
        <Link href="/admin/kasse/salg" className="text-sm text-[#1A3D2E] hover:text-[#2D6B45]">
          Salgshistorik
        </Link>
        <Link href={`/admin/platform/pos/retur?${sessionQs}`} className="text-sm text-[#1A3D2E] hover:text-[#2D6B45]">
          Retur
        </Link>
        <Link href={`/admin/platform/pos/session?${sessionQs}`} className="text-sm font-semibold text-[#1A3D2E] hover:text-[#2D6B45]">
          Luk kassen
        </Link>
      </header>

      {/* Closed till */}
      {registersLoaded && register && !openSession ? (
        <div className="flex flex-1 items-center justify-center p-6">
          <div className="w-full max-w-sm rounded-2xl border border-[#E2E5E0] bg-white p-6">
            <h1 className="text-lg font-bold">Åbn kassen</h1>
            <p className="mt-1 text-sm text-[#5E6A63]">
              {location ? shortStoreName(location.name) : ""} · {register.name}. Tæl kontanterne i skuffen, og skriv startbeholdningen.
            </p>
            <label className="mb-1 mt-4 block text-sm text-[#5E6A63]" htmlFor="kasse-float">
              Startbeholdning (kr.)
            </label>
            <input
              id="kasse-float"
              autoFocus
              inputMode="decimal"
              value={openingFloat}
              onChange={(e) => setOpeningFloat(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void openRegister()}
              className={`${fieldClass} text-right tabular-nums`}
            />
            {openError && <p role="alert" className="mt-2 text-sm text-red-700">{openError}</p>}
            <button type="button" onClick={openRegister} className={`${btnPrimary} mt-4 w-full`}>
              Åbn kassen
            </button>
          </div>
        </div>
      ) : registersLoaded && !register ? (
        <div className="flex flex-1 items-center justify-center p-6 text-sm text-[#5E6A63]">Der er ingen kasse på denne butik.</div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          <main className="flex min-w-0 flex-none flex-col gap-4 p-4 lg:flex-1 lg:overflow-y-auto lg:p-5">
            {/* Scan / search */}
            <div className="relative">
              <label className="flex h-12 items-center gap-2 rounded-[10px] border-2 border-[#1A3D2E] bg-white px-3.5">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1A3D2E" strokeWidth="2" aria-hidden>
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </svg>
                <input
                  ref={scanRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void onScanEnter();
                    }
                  }}
                  aria-label="Scan eller søg"
                  placeholder="Scan stregkode / IMEI, eller søg vare eller sagsnr."
                  className="flex-1 border-0 bg-transparent text-base outline-none"
                  autoComplete="off"
                  spellCheck={false}
                />
                {searching && <span className="text-xs text-[#5E6A63]">Søger</span>}
                <kbd className="hidden rounded border border-[#C9D0C7] px-1.5 text-[11px] text-[#5E6A63] sm:block">F2</kbd>
              </label>

              {showResults && (
                <div className="absolute inset-x-0 top-[52px] z-20 max-h-[360px] overflow-y-auto rounded-xl border border-[#E2E5E0] bg-white shadow-lg">
                  {caseHit && (
                    <div className="m-row-in flex flex-wrap items-center justify-between gap-3 border-b border-[#EEF0EC] px-4 py-3">
                      <div className="min-w-0 text-sm">
                        <b>Sag {caseHit.ticketNumber}</b>
                        <div className="truncate text-[#5E6A63]">
                          {caseHit.customer.name}
                          {caseHit.deviceLabel ? ` · ${caseHit.deviceLabel}` : ""}
                          {caseHit.totalOere > 0 ? ` · ${fmtKr(caseHit.totalOere)}` : ""}
                          {caseHit.paid ? " · betalt" : ""}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          className="h-9 rounded-lg bg-[#1A3D2E] px-3 text-sm font-semibold text-white hover:bg-[#2D6B45]"
                          onClick={() => {
                            const p = loadCaseForPayment(caseHit);
                            if (p) setError(p);
                            else clearScan();
                          }}
                        >
                          Hent sag til betaling
                        </button>
                        <button
                          type="button"
                          className="h-9 rounded-lg border border-[#C9D0C7] px-3 text-sm font-semibold hover:bg-[#F5F6F4]"
                          onClick={() => {
                            const p = openDepositFor(caseHit);
                            if (p) setError(p);
                            else clearScan();
                          }}
                        >
                          Depositum
                        </button>
                      </div>
                    </div>
                  )}
                  {caseHitError && !caseHit && <p className="m-row-in px-4 py-3 text-sm text-[#5E6A63]">{caseHitError}</p>}
                  {lookup?.devices.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      className="m-row-in flex w-full items-center justify-between gap-3 border-b border-[#EEF0EC] px-4 py-3 text-left text-sm hover:bg-[#F5F6F4]"
                      onClick={() => addDevice(fromLookup(d))}
                    >
                      <span>
                        <b>{d.product_templates?.display_name ?? "Enhed"}</b>
                        <span className="block text-[#5E6A63]">{[d.storage, d.color, d.grade ? `Grade ${d.grade}` : null, d.barcode].filter(Boolean).join(" · ")}</span>
                        {d.blocked && <span className="block font-semibold text-red-700">Spærret</span>}
                      </span>
                      <span className="tabular-nums">{fmt(d.selling_price)}</span>
                    </button>
                  ))}
                  {lookup?.skuProducts.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      className="m-row-in flex w-full items-center justify-between gap-3 border-b border-[#EEF0EC] px-4 py-3 text-left text-sm hover:bg-[#F5F6F4]"
                      onClick={() => addSku({ id: s.id, title: s.title, priceOere: effectiveSkuPrice(s), lagersalg: s.lagersalg === true })}
                    >
                      <span className="min-w-0">
                        <b>{s.title}</b>
                        <span className="block text-[#5E6A63]">
                          {[s.in_store != null ? `${s.in_store} i butikken` : "Ikke talt op her", s.barcode || s.ean].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                      <span className="tabular-nums">{fmt(effectiveSkuPrice(s))}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Category chips */}
            <div role="tablist" aria-label="Kategorier" className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
              {[
                { id: CHIP_QUICK, label: "Hurtigvalg" },
                ...categories.map((c) => ({ id: c.name, label: c.label })),
                { id: CHIP_DEVICES, label: "Enheder" },
              ].map((c) => (
                <button
                  key={c.id}
                  type="button"
                  role="tab"
                  aria-selected={chip === c.id}
                  onClick={() => setChip(c.id)}
                  className={`m-press m-tap h-[42px] shrink-0 whitespace-nowrap rounded-full sm:h-[38px] px-4 text-sm ${
                    chip === c.id ? "bg-[#1A3D2E] font-semibold text-white" : "border border-[#C9D0C7] bg-white hover:bg-[#FBFCFB]"
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            {/* Tiles */}
            <div className="grid grid-cols-2 sm:grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-3">
              {chip === CHIP_QUICK && (
                <>
                  <button
                    type="button"
                    className={tileClass}
                    onClick={() => {
                      setDialogError("");
                      setDialog("case-payment");
                    }}
                  >
                    <b className="text-[15px]">Hent sag til betaling</b>
                    <span className="text-[13px] text-[#5E6A63]">Scan sagsnr.</span>
                  </button>
                  <button
                    type="button"
                    className={tileClass}
                    onClick={() => {
                      setDialogError("");
                      setDialog("case-deposit");
                    }}
                  >
                    <b className="text-[15px]">Depositum på sag</b>
                    <span className="text-[13px] text-[#5E6A63]">Forudbetaling</span>
                  </button>
                  <button type="button" className={tileClass} onClick={() => setDialog("freetext")}>
                    <b className="text-[15px]">Diverse salg</b>
                    <span className="text-[13px] text-[#5E6A63]">Fri tekst og pris</span>
                  </button>
                  {topTiles.map((t) => (
                    <button key={t.id} type="button" className={tileClass} onClick={() => addSku(t)}>
                      <b className="text-[15px]">{t.title}</b>
                      <span className="text-sm font-semibold text-[#1A3D2E]">{fmtKr(t.priceOere).replace(",00", "")}</span>
                    </button>
                  ))}
                  <button
                    type="button"
                    className={tileClass}
                    onClick={() => (totals.total > 0 ? openSplit("gavekort") : setError("Læg varer i kurven, før et gavekort kan indløses"))}
                  >
                    <b className="text-[15px]">Gavekort</b>
                    <span className="text-[13px] text-[#5E6A63]">Indløs som betaling</span>
                  </button>
                </>
              )}
              {chip !== CHIP_QUICK &&
                chip !== CHIP_DEVICES &&
                chipTiles.map((t) => (
                  <button key={t.id} type="button" className={tileClass} onClick={() => addSku(t)}>
                    <b className="text-[15px]">{t.title}</b>
                    <span className="text-sm font-semibold text-[#1A3D2E]">{fmtKr(t.priceOere).replace(",00", "")}</span>
                  </button>
                ))}
              {chip === CHIP_DEVICES &&
                chipDevices.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    className={tileClass}
                    onClick={() =>
                      addDevice({
                        id: d.id,
                        name: d.name,
                        grade: d.grade,
                        storage: d.storage,
                        priceOere: d.priceOere,
                        vatScheme: d.vatScheme,
                        hasIdentifier: d.hasIdentifier,
                        hasPurchaseDocument: d.hasPurchaseDocument,
                      })
                    }
                  >
                    <span>
                      <b className="text-[15px]">{d.name}</b>
                      <span className="block text-[13px] text-[#5E6A63]">{[d.storage, d.grade ? `Grade ${d.grade}` : null].filter(Boolean).join(" · ")}</span>
                    </span>
                    <span className="text-sm font-semibold text-[#1A3D2E]">{fmtKr(d.priceOere).replace(",00", "")}</span>
                  </button>
                ))}
            </div>
            {chip === CHIP_DEVICES && chipDevices.length === 0 && (
              <p className="text-sm text-[#5E6A63]">Ingen enheder til salg i denne butik. Scan stregkode eller IMEI på enheden.</p>
            )}
            {chip !== CHIP_QUICK && chip !== CHIP_DEVICES && chipTiles.length === 0 && (
              <p className="text-sm text-[#5E6A63]">Ingen varer på lager i denne kategori.</p>
            )}
          </main>

          {/* Telefon: kurven ligger under varerne, så beløbet står fast nederst og hopper ned til den. */}
          {lines.length > 0 && (
            <button
              type="button"
              onClick={() => scrollInAdmin(document.getElementById("kurv"))}
              className="sticky -bottom-4 z-10 flex h-14 w-full shrink-0 items-center justify-between bg-[#1A3D2E] px-5 text-[15px] font-semibold text-white lg:hidden"
            >
              <span>Gå til kurv ({lines.reduce((n, l) => n + ("quantity" in l ? l.quantity : 1), 0)})</span>
              <span className="tabular-nums">{fmtKr(totals.total)}</span>
            </button>
          )}

          <CartPanel
            lines={lines}
            applied={applied}
            totals={totals}
            customer={customer}
            discountOere={discount}
            discountReason={discountReason}
            payChoice={payChoice}
            terminalKind={terminalKind}
            canCharge={canCharge}
            processing={processing}
            blockReason={blockReason}
            error={error}
            hasOpenSession={!!openSession}
            caseStock={caseCtx ? caseStockSummary(caseCtx) : null}
            onTakeDeposit={() => {
              if (caseCtx) {
                const problem = openDepositFor(caseCtx);
                if (problem) setError(problem);
              }
            }}
            onQty={changeQty}
            onRemove={removeLine}
            onPrice={setPrice}
            onCustomer={() => setDialog("customer")}
            onClearCustomer={() => setCustomer(null)}
            onDiscount={() => setDialog("discount")}
            onMethod={pickMethod}
            onSplit={() => openSplit()}
            onOffset={() => openSplit("opkoeb")}
            onCharge={requestCharge}
          />
        </div>
      )}

      {/* Dialogs */}
      {dialog === "case-payment" && (
        <CaseDialog mode="payment" busy={dialogBusy} error={dialogError} onClose={() => setDialog(null)} onFind={(q) => void submitCaseDialog(q, "payment")} />
      )}
      {dialog === "case-deposit" && (
        <CaseDialog mode="deposit" busy={dialogBusy} error={dialogError} onClose={() => setDialog(null)} onFind={(q) => void submitCaseDialog(q, "deposit")} />
      )}
      {dialog === "deposit" && depositCase && (
        <DepositDialog
          c={depositCase}
          busy={dialogBusy}
          error={dialogError}
          terminalKind={terminalKind}
          cancelling={cancellingTerminal}
          onCancelTerminal={() => void cancelTerminal()}
          onClose={() => setDialog(null)}
          onSubmit={(a, m, r) => void submitDeposit(a, m, r)}
        />
      )}
      {dialog === "freetext" && <FreeTextDialog onAdd={addFreeText} onClose={() => setDialog(null)} />}
      {dialog === "discount" && (
        <DiscountDialog
          maxOere={base}
          initialKr={discountKr}
          initialReason={discountReason}
          onClose={() => setDialog(null)}
          onSave={(kr, reason) => {
            setDiscountKr(kr ? oereToInput(parseKr(kr) ?? 0) : "");
            setDiscountReason(reason);
            setDialog(null);
          }}
        />
      )}
      {dialog === "customer" && (
        <CustomerDialog
          onClose={() => setDialog(null)}
          onPick={(c) => {
            setCustomer(c);
            setDialog(null);
          }}
        />
      )}
      {dialog === "split" && (
        <SplitDialog
          total={totals.total}
          hasCustomer={!!customer}
          locationId={locationId}
          initialLines={splitInitial}
          onClose={() => setDialog(null)}
          onConfirm={(ls) => {
            setPayChoice({ kind: "split", lines: paymentLinesToInput(ls) });
            setDialog(null);
          }}
        />
      )}
      {dialog === "card" && (
        <CardDialog
          amountOere={payments.filter((p) => p.type === "kort_terminal").reduce((s, p) => s + p.amountOere, 0)}
          busy={processing}
          error={dialogError}
          terminalKind={terminalKind}
          cancelling={cancellingTerminal}
          onCancelTerminal={() => void cancelTerminal()}
          onClose={() => setDialog(null)}
          onApproved={(r) => void submitSale({ card: true, terminalReceipt: r })}
        />
      )}
      {dialog === "identifier" && identifierFor && (
        <IdentifierDialog
          deviceName={identifierFor.kind === "new" ? identifierFor.device.name : identifierFor.name}
          onClose={() => {
            if (identifierFor.kind === "line") {
              const key = identifierFor.key;
              setIdentifierDismissed((ks) => (ks.includes(key) ? ks : [...ks, key]));
            }
            setIdentifierFor(null);
            setDialog(null);
          }}
          onConfirm={(imei) => {
            const target = identifierFor;
            setIdentifierFor(null);
            setDialog(null);
            if (target.kind === "new") addDevice(target.device, imei);
            else setLines((prev) => prev.map((l) => (l.key === target.key && l.type === "device" ? { ...l, imei } : l)));
          }}
        />
      )}
      {done && <DoneDialog sale={done} onNew={newCustomer} />}
    </div>
  );
}
