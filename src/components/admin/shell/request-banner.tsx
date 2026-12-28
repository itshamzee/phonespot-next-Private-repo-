"use client";

import Link from "next/link";
import type { TransferNotices } from "@/lib/transfers/notices";

const BOARD = "/admin/varer/overforsler";

/** "lige nu", "12 min.", "3 timer", "2 dage". */
export function waitedFor(iso: string, now: number): string {
  const min = Math.max(0, Math.floor((now - Date.parse(iso)) / 60_000));
  if (min < 2) return "lige nu";
  if (min < 60) return `${min} min.`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? "time" : "timer"}`;
  const days = Math.floor(hours / 24);
  return `${days} ${days === 1 ? "dag" : "dage"}`;
}

/**
 * Fast bjælke øverst, så længe en anden butik venter på varer herfra. Den kan ikke lukkes:
 * den forsvinder først, når anmodningen er sendt eller afvist. På selve overførselssiden er
 * den skjult, for dér står anmodningerne i forvejen.
 */
export function RequestBanner({
  notices,
  pathname,
  now = Date.now,
}: {
  notices: TransferNotices | undefined;
  pathname: string;
  now?: () => number;
}) {
  const requests = notices?.requests ?? [];
  if (requests.length === 0 || pathname.startsWith(BOARD)) return null;
  const oldest = requests[0];
  const total = notices?.toSend ?? requests.length;
  const waited = waitedFor(oldest.requestedAt, now());
  return (
    <div role="alert" data-request-banner className="flex shrink-0 items-center gap-3 border-b border-[#E8B463] bg-[#FFE9C7] px-4 py-2 text-[#5A3200] h-[76px] sm:h-[60px] sm:px-6">
      <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#C2410C] motion-safe:animate-pulse" />
      <div className="min-w-0 flex-1 text-[14px] leading-snug sm:text-[15px]">
        <b className="line-clamp-2">
          {total === 1 ? `${oldest.to} beder ${oldest.from} om ${oldest.summary}` : `${total} anmodninger om varer venter på svar`}
        </b>
        <span className="block text-[13px]">
          {total === 1 ? "" : `Den ældste er fra ${oldest.to}. `}
          {waited === "lige nu" ? "Kom lige nu" : `Har ventet i ${waited}`}
        </span>
      </div>
      <Link
        href={BOARD}
        className="m-press inline-flex h-11 shrink-0 items-center rounded-lg bg-[#1A3D2E] px-4 text-[14px] font-semibold text-white hover:bg-[#2D6B45]"
      >
        Se og svar
      </Link>
    </div>
  );
}
