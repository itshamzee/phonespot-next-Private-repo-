"use client";

import { useState } from "react";
import { Button, Field, Input, Notice, Panel } from "@/components/admin/ui";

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

const KINDS = ["Cover", "Glas", "Oplader", "Kabel", "Skærm", "Batteri", "Andet"];

/**
 * Kort formular til en ny vare. Den opretter ikke noget endnu: opret-API'et
 * kræver en salgspris, og den må ikke findes på her.
 */
export function CreateDraft({ code, onClose }: { code: string; onClose: () => void }) {
  const [kind, setKind] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [qty, setQty] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const ready = kind !== null && name.trim() !== "" && qty !== "";

  return (
    <Panel>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (ready) setSubmitted(true);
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
                key={k}
                variant={kind === k ? "primary" : "secondary"}
                aria-pressed={kind === k}
                className="h-11"
                onClick={() => setKind(k)}
              >
                {k}
              </Button>
            ))}
          </div>
        </fieldset>
        <Field label="Navn" id="ny-vare-navn">
          <Input id="ny-vare-navn" value={name} onChange={(e) => setName(e.target.value)} className="h-12" />
        </Field>
        <Field label="Antal" id="ny-vare-antal">
          <Input
            id="ny-vare-antal"
            inputMode="numeric"
            value={qty}
            onChange={(e) => setQty(e.target.value.replace(/\D/g, "").slice(0, 5))}
            className="h-12"
          />
        </Field>
        {submitted && (
          <Notice tone="warning">
            Oprettelse af nye varer kommer i næste trin. Varen er ikke gemt, så skriv den ned.
          </Notice>
        )}
        <div className="grid grid-cols-[1fr_2fr] gap-2">
          <Button className="h-12" onClick={onClose}>
            Luk
          </Button>
          <Button type="submit" variant="primary" className="h-12" disabled={!ready}>
            Gem
          </Button>
        </div>
      </form>
    </Panel>
  );
}
