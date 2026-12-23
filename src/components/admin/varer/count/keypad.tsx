"use client";

import { pressDelete, pressDigit, pressPlusOne, type Entry } from "./count-logic";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "Slet", "0", "+1"] as const;

/** Eget taltastatur, så telefonens aldrig åbner. Trykket flytter ikke fokus fra scanfeltet. */
export function Keypad({ onChange, disabled }: { onChange: (change: (entry: Entry) => Entry) => void; disabled?: boolean }) {
  return (
    <div role="group" aria-label="Taltastatur" className="grid grid-cols-3 gap-2">
      {KEYS.map((key) => (
        <button
          key={key}
          type="button"
          disabled={disabled}
          onPointerDown={(e) => e.preventDefault()}
          onClick={() =>
            onChange((entry) =>
              key === "Slet" ? pressDelete(entry) : key === "+1" ? pressPlusOne(entry) : pressDigit(entry, key),
            )
          }
          className={`m-press h-14 touch-manipulation select-none rounded-lg border border-sand bg-white font-medium tabular-nums text-charcoal active:bg-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-light disabled:opacity-50 ${
            key === "Slet" ? "text-[16px]" : "text-[22px]"
          }`}
        >
          {key}
        </button>
      ))}
    </div>
  );
}
