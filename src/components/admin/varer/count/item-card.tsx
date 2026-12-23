"use client";

import type { CountLocation } from "@/lib/stock/count";
import { formatKr } from "@/lib/transfers/format";
import { Button, Panel } from "@/components/admin/ui";
import { countedToday, dayLabel, firstName, type Choice, type Entry } from "./count-logic";
import { Keypad } from "./keypad";
import type { ItemView } from "./use-count-session";

/** Varen der tælles: hvad der er registreret, og taltastaturet. */
export function ItemCard({
  view,
  location,
  busy,
  needChoice,
  onType,
  onChoose,
}: {
  view: ItemView;
  location: CountLocation;
  busy: boolean;
  needChoice: boolean;
  onType: (change: (entry: Entry) => Entry) => void;
  onChoose: (choice: Choice) => void;
}) {
  const { item, entry, choice } = view;
  const last = item.lastCount;
  const who = firstName(last?.staffName ?? null);
  const code = view.codes[0] ?? item.ean ?? item.barcode ?? item.productNumber;

  return (
    <Panel className="flex flex-col gap-4">
      <div className="flex gap-3">
        {item.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.image} alt="" className="h-20 w-20 shrink-0 rounded-lg border border-sand object-contain" />
        )}
        <div className="min-w-0">
          <h2 className="text-[17px] font-semibold leading-snug text-charcoal">{item.title}</h2>
          {code && <p className="mt-0.5 break-all text-[13px] tabular-nums text-gray">{code}</p>}
          {item.costPrice !== null && <p className="text-[13px] text-gray">Kostpris {formatKr(item.costPrice)}</p>}
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <p className="text-[16px] font-semibold text-charcoal">
          Registreret i {location.label}: <span className="tabular-nums">{item.quantity}</span>
        </p>
        {item.reserved > 0 && (
          <p className="text-[13px] text-[#8A4B08]">{item.reserved} stk. er reserveret til reparationssager</p>
        )}
        {last && (
          <p className="text-[13px] text-gray">
            Talt {dayLabel(last.createdAt)}
            {who ? ` af ${who}` : ""}: {last.countedQty}
          </p>
        )}
        <p className="text-[13px] text-gray">{item.others.map((o) => `${o.label} ${o.quantity}`).join(" · ")}</p>
      </div>

      {countedToday(last) && (
        <div
          className={`flex flex-col gap-2 rounded-lg border px-3 py-3 ${
            needChoice ? "border-[#F5D9B0] bg-[#FFF4E5]" : "border-sand"
          }`}
        >
          <p className="text-[15px] font-medium text-charcoal">Du har allerede talt den: {last!.countedQty} stk.</p>
          {needChoice && (
            <p role="alert" className="text-[13px] text-[#8A4B08]">
              Vælg Læg til eller Ret tallet for at gemme.
            </p>
          )}
          <div role="group" aria-label="Allerede talt" className="grid grid-cols-2 gap-2">
            {(
              [
                ["add", "Læg til"],
                ["replace", "Ret tallet"],
              ] as const
            ).map(([value, label]) => (
              <Button
                key={value}
                variant={choice === value ? "primary" : "secondary"}
                aria-pressed={choice === value}
                className="h-12 text-[15px]"
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => onChoose(value)}
              >
                {label}
              </Button>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <p id="optalt-spoergsmaal" className="text-[15px] font-medium text-charcoal">
          Hvor mange har du talt?
        </p>
        <output
          aria-labelledby="optalt-spoergsmaal"
          className="flex h-16 items-center justify-center rounded-lg border border-sand bg-cream text-[32px] font-semibold tabular-nums text-charcoal"
        >
          {entry.digits}
        </output>
        <Keypad onChange={onType} disabled={busy} />
      </div>
    </Panel>
  );
}
