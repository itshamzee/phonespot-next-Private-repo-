"use client";

import { useState } from "react";
import { Button, Field, Input, Notice, Panel } from "@/components/admin/ui";
import type { SupplierPreview } from "@/lib/stock/count-supplier";
import type { CountStoreSlug } from "@/lib/stock/rules";
import { formatKr } from "@/lib/transfers/format";
import { createFromSupplier } from "./api";

const PRICES = [79, 99, 149, 199, 249, 299];

/**
 * En stregkode vi ikke kendte, men som leverandøren gør. Navn, billeder, tekst og
 * modeller er hentet; personalet vælger kun salgspris og antal. Varen kommer på webshoppen.
 */
export function SupplierItem({
  code,
  hit,
  store,
  onClose,
  onManual,
  onCreated,
}: {
  code: string;
  hit: SupplierPreview;
  store: CountStoreSlug;
  onClose: () => void;
  onManual: () => void;
  onCreated: (result: { countId: string; countedQty: number; title: string }) => void;
}) {
  const [price, setPrice] = useState(hit.suggestedPrice ? String(Math.round(hit.suggestedPrice / 100)) : "");
  const [qty, setQty] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ready = Number(price) > 0 && qty !== "" && !saving;
  const chips = [...new Set([...PRICES, Number(price) || 0])].filter((p) => p > 0).sort((a, b) => a - b);

  async function submit() {
    if (!ready) return;
    setSaving(true);
    setError(null);
    const res = await createFromSupplier({ code, price: Number(price) * 100, counted: Number(qty) }, store);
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
        <div className="flex gap-3">
          {hit.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={hit.image} alt="" className="h-24 w-24 shrink-0 rounded-lg border border-sand object-contain" />
          )}
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-green-eco">Ny vare · fundet hos {hit.supplier}</p>
            <h2 className="text-[17px] font-semibold leading-snug text-charcoal">{hit.title}</h2>
            <p className="mt-0.5 break-all text-[13px] tabular-nums text-gray">{code}</p>
            {hit.costPrice !== null && <p className="text-[13px] text-gray">Indkøbspris {formatKr(hit.costPrice)} ekskl. moms</p>}
          </div>
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-[15px] font-medium text-charcoal">Salgspris</legend>
          <div className="flex flex-wrap gap-2">
            {chips.map((p) => (
              <Button
                key={p}
                variant={Number(price) === p ? "primary" : "secondary"}
                aria-pressed={Number(price) === p}
                className="h-11 tabular-nums"
                onClick={() => setPrice(String(p))}
              >
                {p} kr.
              </Button>
            ))}
          </div>
          <Field label="Anden pris i kr." id="leverandoer-pris">
            <Input
              id="leverandoer-pris"
              inputMode="numeric"
              value={price}
              onChange={(e) => setPrice(e.target.value.replace(/\D/g, "").slice(0, 5))}
              className="h-12"
            />
          </Field>
        </fieldset>

        <Field label="Hvor mange har du talt?" id="leverandoer-antal">
          <Input
            id="leverandoer-antal"
            inputMode="numeric"
            autoFocus
            value={qty}
            onChange={(e) => {
              const digits = e.target.value.replace(/\D/g, "");
              // En håndscanner skriver hele stregkoden i feltet: det er ikke et antal.
              if (digits.length > 4) {
                setQty("");
                setError("Gem denne vare, før du scanner den næste.");
                return;
              }
              setError(null);
              setQty(digits);
            }}
            className="h-12"
          />
        </Field>

        <p className="text-[13px] text-gray">Varen oprettes på webshoppen med billeder og tekst fra leverandøren.</p>
        {hit.unknownModels.length > 0 && (
          <p className="text-[13px] text-gray">Modellen kendes ikke hos os endnu: {hit.unknownModels.join(", ")}</p>
        )}
        {error && <Notice tone="warning">{error}</Notice>}

        <div className="grid grid-cols-[1fr_2fr] gap-2">
          <Button className="h-12" onClick={onClose}>
            Luk
          </Button>
          <Button type="submit" variant="primary" className="h-12" disabled={!ready}>
            {saving ? "Opretter" : qty === "" ? "Gem" : `Gem ${Number(qty)}`}
          </Button>
        </div>
        <button type="button" className="min-h-11 text-left text-[14px] font-medium text-green-eco underline-offset-4 hover:underline" onClick={onManual}>
          Det er ikke den vare. Opret i hånden
        </button>
      </form>
    </Panel>
  );
}
