"use client";

import { useRef, useState } from "react";
import { Input } from "@/components/admin/ui";
import { parseKrToOere } from "@/components/admin/products/create/money";
import { saveCost } from "./api";

type State = { status: "idle" | "saving" | "saved" } | { status: "error"; message: string };

/** Indkøbspris i kroner direkte i listen. Gemmer når feltet forlades eller ved Enter. */
export function CostInput({ productId, title, onSaved }: { productId: string; title: string; onSaved: () => void }) {
  const [value, setValue] = useState("");
  const [state, setState] = useState<State>({ status: "idle" });
  const saved = useRef<number | null>(null);

  async function save() {
    if (!value.trim()) return;
    const oere = parseKrToOere(value);
    if (oere === null || oere <= 0 || oere > 100_000_000) {
      setState({ status: "error", message: "Skriv en indkøbspris i kroner, fx 24,50" });
      return;
    }
    if (oere === saved.current) return;
    saved.current = oere;
    setState({ status: "saving" });
    try {
      await saveCost(productId, oere);
      setState({ status: "saved" });
      onSaved();
    } catch (err) {
      saved.current = null;
      setState({ status: "error", message: err instanceof Error ? err.message : "Prisen kunne ikke gemmes" });
    }
  }

  return (
    <div className="w-full shrink-0 sm:w-32">
      <Input
        aria-label={`Indkøbspris for ${title}`}
        inputMode="decimal"
        enterKeyHint="done"
        suffix="kr"
        placeholder="0,00"
        className="min-h-11 text-right tabular-nums"
        invalid={state.status === "error"}
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          if (state.status !== "idle") setState({ status: "idle" });
        }}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
      />
      <p
        aria-live="polite"
        className={`mt-1 min-h-4 text-right text-[12px] ${state.status === "error" ? "text-[#B42318]" : "text-gray"}`}
      >
        {state.status === "saving" ? "Gemmer" : state.status === "saved" ? "Gemt" : state.status === "error" ? state.message : ""}
      </p>
    </div>
  );
}
