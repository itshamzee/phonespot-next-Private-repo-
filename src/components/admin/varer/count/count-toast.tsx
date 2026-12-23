"use client";

import { useEffect } from "react";
import { Button } from "@/components/admin/ui";
import type { Toast } from "./use-count-session";

const VISIBLE_MS = 10_000;

/**
 * "Gemt ... Fortryd" efter hvert gem. Samme udtryk som Kundecenterets UndoToast,
 * men øverst, så den ikke dækker taltastaturet og Gem-knappen til næste vare.
 */
export function CountToast({
  toast,
  onUndo,
  onDismiss,
}: {
  toast: Toast | null;
  onUndo: (countId: string) => void;
  onDismiss: () => void;
}) {
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(onDismiss, VISIBLE_MS);
    return () => clearTimeout(t);
  }, [toast, onDismiss]);

  const error = toast?.tone === "error";
  return (
    <div className="pointer-events-none fixed inset-x-0 top-16 z-[65] flex justify-center px-4">
      <div
        data-open={Boolean(toast)}
        aria-hidden={toast ? undefined : true}
        className={`m-toast flex max-w-[min(480px,100%)] items-center gap-3 rounded-[10px] py-2 pl-4 pr-2 text-[14px] ${
          error ? "border border-[#F3C6C2] bg-[#FDECEC] text-[#B42318]" : "bg-[#15211B] text-white"
        }`}
      >
        <span role="status" aria-live="polite" className="py-1">
          {toast?.text ?? ""}
        </span>
        {toast?.countId && (
          <Button
            className="h-11 shrink-0"
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => {
              onUndo(toast.countId!);
              onDismiss();
            }}
          >
            Fortryd
          </Button>
        )}
      </div>
    </div>
  );
}
