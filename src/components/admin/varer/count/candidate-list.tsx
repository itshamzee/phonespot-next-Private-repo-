"use client";

import type { CountCandidate } from "@/lib/stock/count";

const TYPE_LABEL = { accessory: "Tilbehør", part: "Reservedel" } as const;

/** Store trykbare rækker: titel, type og antal i butikken. */
export function CandidateList({ items, onPick }: { items: CountCandidate[]; onPick: (item: CountCandidate) => void }) {
  return (
    <ul className="flex flex-col divide-y divide-sand overflow-hidden rounded-xl border border-sand bg-white">
      {items.map((item) => (
        <li key={item.id}>
          <button
            type="button"
            onClick={() => onPick(item)}
            className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-left active:bg-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-green-light"
          >
            <span className="min-w-0">
              <span className="block text-[15px] font-medium text-charcoal">{item.title}</span>
              <span className="block text-[13px] text-gray">{TYPE_LABEL[item.itemType]}</span>
            </span>
            <span className="shrink-0 text-[14px] tabular-nums text-charcoal">Hos jer: {item.quantity}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
