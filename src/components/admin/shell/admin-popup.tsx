"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

/**
 * Beskeden nederst til venstre (ordrebeskeder ligger til højre). Bruges til nye
 * reparationsanmodninger og til overførsler. Altid monteret (.m-toast med data-open),
 * så den toner ind og ud; teksten bliver stående, mens den toner ud.
 */

const VISIBLE_MS = 15_000;

export type Arrival = { createdAt: string };

function readSeen(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeSeen(key: string, iso: string) {
  try {
    window.localStorage.setItem(key, iso);
  } catch {
    /* privat vindue: beskeden kan komme igen ved genindlæsning, men intet går i stykker */
  }
}

/**
 * Holder styr på, hvad der er nyt. `latest` er den nyeste hændelse (undefined = ikke hentet
 * endnu). Første gang siden indlæses, huskes den uden besked, så man ikke får gamle ting vist
 * igen (medmindre den er under 10 minutter gammel); derefter giver hver nyere én besked.
 */
export function useNewArrival<T extends Arrival>(latest: T | null | undefined, storageKey: string) {
  const [shown, setShown] = useState<T | null>(null);
  const [open, setOpen] = useState(false);
  const initialized = useRef(false);

  useEffect(() => {
    if (latest === undefined) return;
    const seen = readSeen(storageKey);
    if (!initialized.current) {
      initialized.current = true;
      if (latest && (!seen || latest.createdAt > seen)) {
        if (Date.now() - Date.parse(latest.createdAt) < 10 * 60_000 && seen) {
          // eslint-disable-next-line react-hooks/set-state-in-effect
          setShown(latest);
          setOpen(true);
        }
        writeSeen(storageKey, latest.createdAt);
      }
      return;
    }
    if (latest && (!seen || latest.createdAt > seen)) {
      setShown(latest);
      setOpen(true);
      writeSeen(storageKey, latest.createdAt);
    }
  }, [latest, storageKey]);

  useEffect(() => {
    if (!shown) return;
    const t = setTimeout(() => setOpen(false), VISIBLE_MS);
    return () => clearTimeout(t);
  }, [shown]);

  return { shown, open, close: () => setOpen(false) };
}

export function AdminPopup({
  open,
  content,
  onClose,
}: {
  open: boolean;
  content: { title: string; body?: string; href: string } | null;
  onClose: () => void;
}) {
  return (
    <div role="status" data-open={open} className="m-toast">
      {content && (
        <div className="flex items-center gap-3 rounded-xl bg-[#15211B] px-4 py-2 text-white">
          <div className="min-w-0 flex-1 py-1 text-[14px]">
            <div className="font-semibold">{content.title}</div>
            {content.body && <div className="truncate text-[#C9D2CC]">{content.body}</div>}
          </div>
          <Link
            href={content.href}
            onClick={onClose}
            className="flex min-h-11 min-w-11 shrink-0 items-center justify-center text-[14px] font-semibold text-white underline underline-offset-2"
          >
            Se
          </Link>
          <button
            type="button"
            onClick={onClose}
            aria-label="Luk"
            className="m-press -mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-[#C9D2CC] hover:text-white"
          >
            <svg width="16" height="16" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
              <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
}

/** Fælles placering, så to beskeder stables i stedet for at dække hinanden. */
export function PopupStack({ children }: { children: React.ReactNode }) {
  return (
    <div className="pointer-events-none fixed bottom-4 left-4 right-4 z-[70] flex flex-col gap-2 sm:right-auto sm:w-[360px] lg:left-[248px]">
      {children}
    </div>
  );
}
