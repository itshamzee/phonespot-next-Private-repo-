"use client";

import { useState } from "react";
import { Button, Field, Input, Notice, Panel } from "@/components/admin/ui";
import type { DraftKind } from "@/lib/stock/count-schemas";
import type { CountStoreSlug } from "@/lib/stock/rules";
import { createDraft } from "./api";

export function UnknownCode({ code, onFind, onCreate }: { code: string; onFind: () => void; onCreate: () => void }) {
  return (
    <Panel className="flex flex-col gap-3">
      <div role="alert">
        <h2 className="text-[17px] font-semibold text-charcoal">Stregkoden kendes ikke</h2>
        <p className="break-all text-[13px] tabular-nums text-gray">{code}</p>
      </div>
      <Button variant="primary" className="h-12 w-full text-[15px]" onClick={onFind}>
        Find varen på navn
      </Button>
      <Button className="h-12 w-full text-[15px]" onClick={onCreate}>
        Opret ny vare
      </Button>
    </Panel>
  );
}

const KINDS: { value: DraftKind; label: string; hint: string }[] = [
  { value: "cover", label: "Cover", hint: "Silikonecover til iPhone 14, sort" },
  { value: "glas", label: "Glas", hint: "Beskyttelsesglas til iPhone 15" },
  { value: "oplader", label: "Oplader", hint: "20W USB-C oplader" },
  { value: "kabel", label: "Kabel", hint: "USB-C til Lightning kabel, 1 m" },
  { value: "skaerm", label: "Skærm", hint: "iPhone 13 skærm, OEM" },
  { value: "batteri", label: "Batteri", hint: "iPhone 12 batteri" },
  { value: "andet", label: "Andet", hint: "Hvad står der på pakken?" },
];

/**
 * Kort formular til en vare, systemet ikke kender. Den gemmes som kladde (ingen pris,
 * ikke på webshoppen) og tælles op med det samme. Ejeren sætter pris og kostpris bagefter.
 */
export function CreateDraft({
  code,
  store,
  onClose,
  onCreated,
}: {
  code: string;
  store: CountStoreSlug;
  onClose: () => void;
  onCreated: (result: { countId: string; countedQty: number; title: string }) => void;
}) {
  const [kind, setKind] = useState<DraftKind | null>(null);
  const [name, setName] = useState("");
  const [qty, setQty] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ready = kind !== null && name.trim().length >= 3 && qty !== "" && !saving;

  async function submit() {
    if (!ready || kind === null) return;
    setSaving(true);
    setError(null);
    const res = await createDraft({ kind, title: name.trim(), code, counted: Number(qty) }, store);
    setSaving(false);
    if (!res.ok) {
      setError(res.status === 0 || !res.error ? "Ikke gemt. Tjek nettet." : res.error);
      return;
    }
    onCreated(res.data);
  }

  return (
    <Panel>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <div>
          <h2 className="text-[17px] font-semibold text-charcoal">Opret ny vare</h2>
          <p className="break-all text-[13px] tabular-nums text-gray">{code}</p>
        </div>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-[14px] font-medium text-charcoal">Hvad er det?</legend>
          <div className="flex flex-wrap gap-2">
            {KINDS.map((k) => (
              <Button
                key={k.value}
                variant={kind === k.value ? "primary" : "secondary"}
                aria-pressed={kind === k.value}
                className="h-11"
                onClick={() => setKind(k.value)}
              >
                {k.label}
              </Button>
            ))}
          </div>
        </fieldset>
        <Field label="Navn, som det står på pakken" id="ny-vare-navn">
          <Input
            id="ny-vare-navn"
            value={name}
            placeholder={KINDS.find((k) => k.value === kind)?.hint ?? ""}
            onChange={(e) => setName(e.target.value)}
            className="h-12"
          />
        </Field>
        <Field label="Hvor mange har du talt?" id="ny-vare-antal">
          <Input
            id="ny-vare-antal"
            inputMode="numeric"
            value={qty}
            onChange={(e) => setQty(e.target.value.replace(/\D/g, "").slice(0, 5))}
            className="h-12"
          />
        </Field>
        <p className="text-[13px] text-gray">Varen gemmes som kladde uden pris. Den kommer ikke på webshoppen.</p>
        {error && <Notice tone="warning">{error}</Notice>}
        <div className="grid grid-cols-[1fr_2fr] gap-2">
          <Button className="h-12" onClick={onClose}>
            Luk
          </Button>
          <Button type="submit" variant="primary" className="h-12" disabled={!ready}>
            {saving ? "Gemmer" : qty === "" ? "Gem" : `Gem ${Number(qty)}`}
          </Button>
        </div>
      </form>
    </Panel>
  );
}
