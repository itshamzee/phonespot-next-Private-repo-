"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { CountLocation } from "@/lib/stock/count";
import type { CountStoreSlug } from "@/lib/stock/rules";
import { Button, Notice } from "@/components/admin/ui";
import { BarcodeCamera } from "./barcode-camera";
import { CandidateList } from "./candidate-list";
import { CountBar } from "./count-bar";
import { CountToast } from "./count-toast";
import { ItemCard } from "./item-card";
import { NameSearch } from "./name-search";
import { RecentList } from "./recent-list";
import { ScanField } from "./scan-field";
import { SupplierItem } from "./supplier-item";
import { CreateDraft, UnknownCode } from "./unknown-code";
import { useCountSession } from "./use-count-session";

const linkClass =
  "flex min-h-11 items-center px-2 text-[14px] font-medium text-green-eco underline-offset-4 hover:underline disabled:opacity-50";

/** Optællingsskærmen: scan, tast antal, gem, næste. */
export function CountScreen({ location, canSwitch }: { location: CountLocation; canSwitch: boolean }) {
  const store = location.slug as CountStoreSlug;
  const s = useCountSession(store);
  const scanRef = useRef<HTMLInputElement>(null);
  const [camera, setCamera] = useState(false);
  /** Navnesøgning; `code` er den ukendte stregkode, der skal kobles til den valgte vare. */
  const [search, setSearch] = useState<{ code: string | null } | null>(null);

  const { view, scan } = s;
  const overlay = camera || search !== null || view.kind === "create" || view.kind === "supplier";

  // Fokus tilbage i scanfeltet efter hver handling, så håndscanneren altid virker.
  useEffect(() => {
    if (!overlay) scanRef.current?.focus({ preventScroll: true });
  }, [overlay, view, s.confirm, s.busy, s.scanMode, s.message]);

  // Scanner man efter at have trykket ved siden af, lander tegnene alligevel i feltet.
  useEffect(() => {
    if (overlay) return;
    function onKey(e: KeyboardEvent) {
      if (e.key.length !== 1 || e.key === " " || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
      scanRef.current?.focus({ preventScroll: true });
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [overlay]);

  const onCameraCode = useCallback(
    (code: string) => {
      setCamera(false);
      setSearch(null);
      scan(code);
    },
    [scan],
  );

  const today = s.progress?.countedToday;

  return (
    <div className="mx-auto flex min-h-full max-w-xl flex-col gap-4 text-charcoal">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold leading-tight">Optælling · {location.label}</h1>
          <p className="text-[14px] text-gray" aria-live="polite">
            {today === undefined
              ? s.progressFailed
                ? "Dagens antal kunne ikke hentes"
                : " "
              : `${today} ${today === 1 ? "vare" : "varer"} talt i dag`}
          </p>
        </div>
        {canSwitch && (
          <Link href="/admin/varer/optaelling?butik=vaelg" className={`${linkClass} shrink-0`}>
            Skift butik
          </Link>
        )}
      </header>

      {search ? (
        <NameSearch
          store={store}
          onClose={() => setSearch(null)}
          onPick={(item) => {
            const code = search.code;
            setSearch(null);
            if (code) s.link(item, code);
            else s.pick(item);
          }}
        />
      ) : (
        <div>
          <ScanField ref={scanRef} onScan={scan} />
          <div className="mt-1 flex flex-wrap gap-x-4">
            <button type="button" className={linkClass} onClick={() => setCamera(true)}>
              Brug kamera
            </button>
            <button type="button" className={linkClass} onClick={() => setSearch({ code: null })}>
              Søg på navn
            </button>
            <Link href={`/admin/varer/optaelling/reservedele?butik=${store}`} className={linkClass}>
              Reservedele pr. model
            </Link>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={s.scanMode}
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => s.setScanMode(!s.scanMode)}
            className="flex min-h-11 w-full items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-light"
          >
            <span
              aria-hidden
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${s.scanMode ? "bg-green-eco" : "bg-sand"}`}
            >
              <span
                className={`absolute left-0 top-0.5 h-5 w-5 rounded-full bg-white transition-transform ${
                  s.scanMode ? "translate-x-[22px]" : "translate-x-0.5"
                }`}
              />
            </span>
            <span className="text-[14px] font-medium">Tæl ved at scanne</span>
          </button>
        </div>
      )}

      {camera && <BarcodeCamera onCode={onCameraCode} onClose={() => setCamera(false)} />}

      {s.busy === "lookup" && (
        <p role="status" className="text-[14px] text-gray">
          Slår op
        </p>
      )}

      {s.message?.kind === "lookup" && (
        <Notice
          tone="danger"
          action={
            <Button className="h-11 shrink-0" onClick={() => scan((s.message as { code: string }).code)}>
              Prøv igen
            </Button>
          }
        >
          {s.message.text}
        </Notice>
      )}
      {s.message?.kind === "info" && <Notice tone="warning">{s.message.text}</Notice>}

      {!search && (
        <>
          {view.kind === "idle" && (
            <p className="py-4 text-center text-[15px] text-gray">
              {today ? "Scan den næste vare" : "Scan en vare for at begynde"}
            </p>
          )}

          {view.kind === "item" && (
            <ItemCard
              view={view}
              location={location}
              busy={s.busy !== null}
              needChoice={s.needChoice}
              onType={s.type}
              onChoose={s.choose}
            />
          )}

          {view.kind === "candidates" && (
            <div className="flex flex-col gap-2">
              <p className="text-[15px] font-medium">Flere varer har den stregkode. Hvilken er det?</p>
              <CandidateList items={view.list} onPick={(item) => s.pick(item, view.code)} />
              {view.truncated && <p className="text-[13px] text-gray">Der er flere træf. Søg på navn.</p>}
            </div>
          )}

          {view.kind === "unknown" && (
            <UnknownCode
              code={view.code}
              onFind={() => setSearch({ code: view.code })}
              onCreate={() => s.startCreate(view.code)}
            />
          )}

          {view.kind === "supplier" && (
            <SupplierItem
              key={view.code}
              code={view.code}
              hit={view.hit}
              store={store}
              onClose={s.reset}
              onManual={() => s.startCreate(view.code)}
              onCreated={s.created}
            />
          )}

          {view.kind === "create" && <CreateDraft code={view.code} store={store} onClose={s.reset} onCreated={s.created} />}
        </>
      )}

      {s.progress && <RecentList rows={s.progress.recent} undoing={s.undoing} onUndo={s.undo} />}

      {!search && view.kind === "item" && (
        <CountBar
          view={view}
          confirm={s.confirm}
          message={s.message}
          saving={s.busy === "save"}
          onSkip={s.skip}
          onSave={s.save}
          onConfirm={s.confirmLarge}
          onCorrect={s.correct}
        />
      )}

      <CountToast toast={s.toast} onUndo={s.undo} onDismiss={s.dismissToast} />
    </div>
  );
}
