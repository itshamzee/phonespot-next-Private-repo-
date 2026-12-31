"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CountCandidate, CountProgress } from "@/lib/stock/count";
import type { CountStoreSlug } from "@/lib/stock/rules";
import type { SupplierPreview } from "@/lib/stock/count-supplier";
import { attachBarcode, fetchProgress, lookupByCode, saveCount, supplierPreview, undoCount } from "./api";
import {
  countedToday,
  isLargeDifference,
  matchesCode,
  totalToSave,
  type Choice,
  type Entry,
} from "./count-logic";

export type ItemView = {
  kind: "item";
  item: CountCandidate;
  /** Scannede koder der har åbnet varen. */
  codes: string[];
  entry: Entry;
  /** Kun når varen allerede er talt i dag. */
  choice: Choice | null;
};

export type View =
  | { kind: "idle" }
  | ItemView
  | { kind: "candidates"; code: string; list: CountCandidate[]; truncated: boolean }
  | { kind: "unknown"; code: string }
  /** Ukendt hos os, men fundet hos en leverandør: vælg pris og antal. */
  | { kind: "supplier"; code: string; hit: SupplierPreview }
  | { kind: "create"; code: string };

/** Det der skal ske, når den nuværende vare er gemt. */
type Next = { type: "none" } | { type: "scan"; code: string } | { type: "open"; item: CountCandidate; code: string | null };

export type CountMessage =
  | { kind: "save"; text: string; retry: boolean }
  | { kind: "lookup"; text: string; code: string }
  | { kind: "info"; text: string };

export type Toast = { key: number; text: string; countId: string | null; tone: "neutral" | "error" };

function vibrate(ms: number) {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") navigator.vibrate(ms);
}

const NOTHING: Next = { type: "none" };

/**
 * Hele forløbet på optællingsskærmen. Scanninger og gem køres i kø, så en hurtig
 * håndscanner ikke kan overhale et gem. Alt asynkront læser fra refs.
 */
export function useCountSession(store: CountStoreSlug) {
  const [view, setViewState] = useState<View>({ kind: "idle" });
  const [confirm, setConfirmState] = useState<number | null>(null);
  const [message, setMessage] = useState<CountMessage | null>(null);
  const [needChoice, setNeedChoice] = useState(false);
  const [busy, setBusy] = useState<"lookup" | "save" | null>(null);
  const [scanMode, setScanModeState] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const [progress, setProgress] = useState<CountProgress | null>(null);
  const [progressFailed, setProgressFailed] = useState(false);
  const [undoing, setUndoing] = useState<string | null>(null);

  const viewRef = useRef<View>(view);
  const pendingRef = useRef<Next>(NOTHING);
  const scanModeRef = useRef(false);
  const chain = useRef<Promise<void>>(Promise.resolve());
  const toastKey = useRef(0);

  const setView = useCallback((next: View) => {
    viewRef.current = next;
    setViewState(next);
  }, []);

  const enqueue = useCallback((task: () => Promise<void>) => {
    chain.current = chain.current.then(task).catch((e) => {
      console.error("[optaelling]", e);
      setBusy(null);
    });
    return chain.current;
  }, []);

  const showToast = useCallback((text: string, countId: string | null = null, tone: Toast["tone"] = "neutral") => {
    toastKey.current += 1;
    setToast({ key: toastKey.current, text, countId, tone });
  }, []);

  const loadProgress = useCallback(async () => {
    const res = await fetchProgress(store);
    if (res.ok) setProgress(res.data);
    setProgressFailed(!res.ok);
  }, [store]);

  useEffect(() => {
    let cancelled = false;
    void fetchProgress(store).then((res) => {
      if (cancelled) return;
      if (res.ok) setProgress(res.data);
      setProgressFailed(!res.ok);
    });
    return () => {
      cancelled = true;
    };
  }, [store]);

  /** Spørgsmål og fejl hører til den vare, der er fremme. */
  const clearPrompts = useCallback(() => {
    pendingRef.current = NOTHING;
    setConfirmState(null);
    setNeedChoice(false);
    setMessage(null);
  }, []);

  const openItem = useCallback(
    (item: CountCandidate, code: string | null) => {
      clearPrompts();
      const digits = scanModeRef.current && code ? "1" : "";
      setView({ kind: "item", item, codes: code ? [code] : [], entry: { digits, replace: digits !== "" }, choice: null });
    },
    [clearPrompts, setView],
  );

  const lookup = useCallback(
    async (code: string) => {
      setBusy("lookup");
      clearPrompts();
      const res = await lookupByCode(code, store);
      // Kender vi ikke koden, spørger vi leverandørerne, før personalet bliver bedt om at taste.
      const supplier =
        res.ok && res.data.candidates.length === 0 && /^\d{8,14}$/.test(code) ? await supplierPreview(code) : null;
      setBusy(null);
      if (!res.ok) {
        setView({ kind: "idle" });
        const text = res.status === 0 || res.status >= 500 || !res.error ? "Stregkoden blev ikke slået op. Tjek nettet." : res.error;
        setMessage({ kind: "lookup", text, code });
        return;
      }
      const { candidates, truncated } = res.data;
      if (candidates.length === 0 && supplier?.ok && supplier.data.found) {
        vibrate(40);
        setView({ kind: "supplier", code, hit: supplier.data });
      } else if (candidates.length === 0) {
        vibrate(200);
        setView({ kind: "unknown", code });
      } else if (candidates.length === 1) {
        openItem(candidates[0]!, code);
      } else {
        setView({ kind: "candidates", code, list: candidates, truncated });
      }
    },
    [clearPrompts, openItem, setView, store],
  );

  const run = useCallback(
    async (next: Next) => {
      if (next.type === "scan") await lookup(next.code);
      else if (next.type === "open") openItem(next.item, next.code);
    },
    [lookup, openItem],
  );

  /**
   * Gem den nuværende vare og fortsæt med `next`. Stopper og husker `next`, hvis
   * der skal svares på noget, eller hvis gemningen fejler.
   */
  const commit = useCallback(
    async (next: Next, confirmed = false) => {
      const v = viewRef.current;
      if (v.kind !== "item" || v.entry.digits === "") {
        await run(next);
        return;
      }
      pendingRef.current = next;
      const today = countedToday(v.item.lastCount);
      if (today && !v.choice) {
        setNeedChoice(true);
        return;
      }
      const total = totalToSave(Number(v.entry.digits), v.item.quantity, today ? v.choice : null);
      if (!confirmed && isLargeDifference(v.item.quantity, total)) {
        setMessage(null);
        setConfirmState(total);
        return;
      }
      setConfirmState(null);
      setMessage(null);
      setBusy("save");
      const res = await saveCount(v.item.id, total, store);
      setBusy(null);
      if (!res.ok) {
        const network = res.status === 0 || res.status >= 500 || !res.error;
        // Serverens egne afvisninger (fx reserverede varer eller 403) vises ordret.
        setMessage({ kind: "save", text: network ? "Ikke gemt. Tjek nettet." : res.error!, retry: network });
        return;
      }
      vibrate(60);
      showToast(`Gemt: ${res.data.countedQty} stk. ${v.item.title}`, res.data.countId);
      pendingRef.current = NOTHING;
      setView({ kind: "idle" });
      void loadProgress();
      await run(next);
    },
    [loadProgress, run, setView, showToast, store],
  );

  const scan = useCallback(
    (raw: string) => {
      const code = raw.trim();
      if (!code) return;
      void enqueue(async () => {
        const v = viewRef.current;
        if (v.kind === "item" && matchesCode(v.item, v.codes, code)) {
          if (scanModeRef.current) {
            clearPrompts();
            vibrate(40);
            const digits = String(Number(v.entry.digits || "0") + 1);
            setView({ ...v, entry: { digits, replace: true } });
          } else {
            setMessage({ kind: "info", text: "Det er den samme vare. Tast antallet, eller slå Tæl ved at scanne til." });
          }
          return;
        }
        await commit({ type: "scan", code });
      });
    },
    [clearPrompts, commit, enqueue, setView],
  );

  /** Vare valgt fra en liste eller søgning. */
  const pick = useCallback(
    (item: CountCandidate, code: string | null = null) => {
      void enqueue(() => commit({ type: "open", item, code }));
    },
    [commit, enqueue],
  );

  /** Ukendt stregkode koblet til en vare fundet på navn. */
  const link = useCallback(
    (item: CountCandidate, code: string) => {
      void enqueue(async () => {
        setBusy("lookup");
        const res = await attachBarcode(item.id, code);
        setBusy(null);
        openItem(res.ok ? { ...item, ean: res.data.ean } : item, code);
        if (!res.ok) {
          const reason = res.status === 0 || !res.error ? "Tjek nettet." : res.error;
          setMessage({ kind: "info", text: `Stregkoden blev ikke gemt. ${reason}` });
        }
      });
    },
    [enqueue, openItem],
  );

  const save = useCallback(() => void enqueue(() => commit(pendingRef.current)), [commit, enqueue]);
  const confirmLarge = useCallback(() => void enqueue(() => commit(pendingRef.current, true)), [commit, enqueue]);

  /** "Ret": tilbage til tastaturet; næste ciffer erstatter tallet. En ventende scanning huskes. */
  const correct = useCallback(() => {
    setConfirmState(null);
    const v = viewRef.current;
    if (v.kind === "item") setView({ ...v, entry: { ...v.entry, replace: true } });
  }, [setView]);

  const choose = useCallback(
    (choice: Choice) => {
      const v = viewRef.current;
      if (v.kind !== "item") return;
      setView({ ...v, choice });
      setNeedChoice(false);
      setConfirmState(null);
      // Ventede en scanning på svaret, gemmes der med det samme.
      if (pendingRef.current.type !== "none") void enqueue(() => commit(pendingRef.current));
    },
    [commit, enqueue, setView],
  );

  const type = useCallback(
    (change: (entry: Entry) => Entry) => {
      const v = viewRef.current;
      if (v.kind !== "item") return;
      setConfirmState(null);
      setMessage(null);
      setView({ ...v, entry: change(v.entry) });
    },
    [setView],
  );

  const skip = useCallback(() => {
    const next = pendingRef.current;
    clearPrompts();
    setView({ kind: "idle" });
    // En ventende scanning går ikke tabt, fordi den forrige vare springes over.
    if (next.type !== "none") void enqueue(() => run(next));
  }, [clearPrompts, enqueue, run, setView]);

  const setScanMode = useCallback((on: boolean) => {
    scanModeRef.current = on;
    setScanModeState(on);
  }, []);

  const startCreate = useCallback((code: string) => setView({ kind: "create", code }), [setView]);
  const reset = useCallback(() => {
    clearPrompts();
    setView({ kind: "idle" });
  }, [clearPrompts, setView]);

  /** En ny vare er oprettet og talt: vis kvittering med Fortryd, og gør klar til næste scan. */
  const created = useCallback(
    (result: { countId: string; countedQty: number; title: string }) => {
      vibrate(40);
      reset();
      showToast(`Gemt: ${result.countedQty} stk. ${result.title}`, result.countId);
      void loadProgress();
    },
    [loadProgress, reset, showToast],
  );

  const undo = useCallback(
    (countId: string) => {
      void enqueue(async () => {
        setUndoing(countId);
        const res = await undoCount(countId);
        setUndoing(null);
        if (!res.ok) {
          showToast(res.error && res.status !== 0 ? res.error : "Ikke fortrudt. Tjek nettet.", null, "error");
          return;
        }
        showToast("Optællingen er fortrudt");
        // Står varen fremme, er det viste antal forældet.
        const productId = progress?.recent.find((r) => r.countId === countId)?.productId;
        const v = viewRef.current;
        if (v.kind === "item" && v.item.id === productId) {
          reset();
          setMessage({ kind: "info", text: "Scan varen igen for at se det nye antal." });
        }
        await loadProgress();
      });
    },
    [enqueue, loadProgress, progress, reset, showToast],
  );

  const dismissToast = useCallback(() => setToast(null), []);

  return {
    view,
    confirm,
    message,
    needChoice,
    busy,
    scanMode,
    toast,
    progress,
    progressFailed,
    undoing,
    scan,
    pick,
    link,
    save,
    confirmLarge,
    correct,
    choose,
    type,
    skip,
    setScanMode,
    startCreate,
    created,
    reset,
    undo,
    dismissToast,
    reloadProgress: loadProgress,
  };
}
