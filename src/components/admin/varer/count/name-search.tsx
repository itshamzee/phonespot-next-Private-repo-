"use client";

import { useEffect, useState } from "react";
import type { CountCandidate } from "@/lib/stock/count";
import type { CountStoreSlug } from "@/lib/stock/rules";
import { Button, Input, Notice } from "@/components/admin/ui";
import { lookupByName } from "./api";
import { CandidateList } from "./candidate-list";

const DEBOUNCE_MS = 300;

type Result = { q: string; items: CountCandidate[]; truncated: boolean; error: string | null };

export function NameSearch({
  store,
  onPick,
  onClose,
}: {
  store: CountStoreSlug;
  onPick: (item: CountCandidate) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const q = query.trim();

  useEffect(() => {
    if (q.length < 2) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      const res = await lookupByName(q, store);
      // Et senere tastetryk har overhalet dette svar.
      if (cancelled) return;
      setResult(
        res.ok
          ? { q, items: res.data.candidates, truncated: res.data.truncated, error: null }
          : { q, items: [], truncated: false, error: res.error ?? "Søgningen fejlede. Tjek nettet." },
      );
    }, DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [q, store]);

  const current = q.length >= 2 && result?.q === q ? result : null;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        <Input
          type="search"
          aria-label="Søg på navn"
          placeholder="Skriv navnet på varen"
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="h-[52px]"
        />
        <Button className="h-[52px] shrink-0" onClick={onClose}>
          Luk
        </Button>
      </div>
      {q.length >= 2 && !current && <p className="text-[14px] text-gray">Søger</p>}
      {current?.error && <Notice tone="danger">{current.error}</Notice>}
      {current && !current.error && current.items.length === 0 && (
        <p className="text-[14px] text-gray">Ingen varer matcher. Prøv med færre ord.</p>
      )}
      {current && current.items.length > 0 && <CandidateList items={current.items} onPick={onPick} />}
      {current?.truncated && <p className="text-[13px] text-gray">Der er flere træf. Skriv mere af navnet.</p>}
    </div>
  );
}
