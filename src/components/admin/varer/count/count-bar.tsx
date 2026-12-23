"use client";

import { Button, Notice } from "@/components/admin/ui";
import { countedToday, totalToSave } from "./count-logic";
import type { CountMessage, ItemView } from "./use-count-session";

/** Lav bjælke i bunden: Spring over og Gem, eller spørgsmålet ved en stor forskel. */
export function CountBar({
  view,
  confirm,
  message,
  saving,
  onSkip,
  onSave,
  onConfirm,
  onCorrect,
}: {
  view: ItemView;
  confirm: number | null;
  message: CountMessage | null;
  saving: boolean;
  onSkip: () => void;
  onSave: () => void;
  onConfirm: () => void;
  onCorrect: () => void;
}) {
  const { item, entry, choice } = view;
  const total =
    entry.digits === ""
      ? null
      : totalToSave(Number(entry.digits), item.quantity, countedToday(item.lastCount) ? choice : null);
  const keepFocus = (e: { preventDefault: () => void }) => e.preventDefault();
  const error = message?.kind === "save" ? message : null;

  return (
    <div className="sticky -bottom-4 z-20 mt-auto -mx-4 flex flex-col gap-2 border-t border-sand bg-white px-4 py-3 sm:-bottom-6 sm:-mx-6 sm:px-6 lg:-bottom-7 lg:mx-0 lg:rounded-xl lg:border">
      {error && (
        <Notice
          tone="danger"
          action={
            error.retry ? (
              <Button className="h-11 shrink-0" onPointerDown={keepFocus} onClick={onSave}>
                Prøv igen
              </Button>
            ) : undefined
          }
        >
          {error.text}
        </Notice>
      )}
      {confirm !== null ? (
        <div role="alertdialog" aria-labelledby="stor-forskel" className="flex flex-col gap-2">
          <p id="stor-forskel" className="text-[15px] font-medium text-charcoal">
            Der stod {item.quantity}, du har talt {confirm}. Er det rigtigt?
          </p>
          <div className="grid grid-cols-[1fr_2fr] gap-2">
            <Button className="h-12 text-[15px]" onPointerDown={keepFocus} onClick={onCorrect}>
              Ret
            </Button>
            <Button variant="primary" className="h-12 text-[15px]" loading={saving} onPointerDown={keepFocus} onClick={onConfirm}>
              Ja, gem {confirm}
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-[1fr_2fr] gap-2">
          <Button className="h-12 text-[15px]" disabled={saving} onPointerDown={keepFocus} onClick={onSkip}>
            Spring over
          </Button>
          <Button
            variant="primary"
            className="h-12 text-[15px] tabular-nums"
            disabled={total === null}
            loading={saving}
            onPointerDown={keepFocus}
            onClick={onSave}
          >
            {total === null ? "Gem" : total === 0 ? "Gem 0 (ingen på lager)" : `Gem ${total}`}
          </Button>
        </div>
      )}
    </div>
  );
}
