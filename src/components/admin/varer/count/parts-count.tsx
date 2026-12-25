"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { CountLocation } from "@/lib/stock/count";
import { partLabel, type CountPart, type CountPartsResult } from "@/lib/stock/count-parts";
import type { CountStoreSlug } from "@/lib/stock/rules";
import { Button, Chip, Notice } from "@/components/admin/ui";
import { fetchParts, saveCount } from "./api";

type Mode = "count" | "stock";

const ALL = "Alle";
const SHORT: Partial<Record<CountStoreSlug, string>> = {
  "vejle-kontor": "Kontor",
  "vejle-gaagade": "Gågade",
  esbjerg: "Esbjerg",
  slagelse: "Slagelse",
};

const rowScroll = "-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0";

/**
 * Reservedele pr. model. "Tæl op": vælg mærke og model, tast antal på flere dele
 * og gem dem samlet. "Se lager": egen butik ved siden af de andre butikker.
 */
export function PartsCount({ location }: { location: CountLocation }) {
  const store = location.slug as CountStoreSlug;
  const [data, setData] = useState<CountPartsResult | null>(null);
  const [failed, setFailed] = useState(false);
  const [mode, setMode] = useState<Mode>("count");
  const [brand, setBrand] = useState<string | null>(null);
  const [model, setModel] = useState<string | null>(null);
  const [category, setCategory] = useState<string>(ALL);
  const [query, setQuery] = useState("");
  const [onlyInStock, setOnlyInStock] = useState(false);
  /** Indtastede, endnu ikke gemte antal pr. vare. */
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<number | null>(null);

  const [attempt, setAttempt] = useState(0);
  const load = useCallback(() => {
    setFailed(false);
    setAttempt((n) => n + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void fetchParts(store).then((res) => {
      if (cancelled) return;
      if (!res.ok) return setFailed(true);
      setData(res.data);
      setBrand((b) => b ?? res.data.brands[0]?.name ?? null);
    });
    return () => {
      cancelled = true;
    };
  }, [store, attempt]);

  const inBrand = useMemo(() => (data ? data.parts.filter((p) => p.brand === brand) : []), [data, brand]);

  const modelStats = useMemo(() => {
    const stats = new Map<string, { total: number; counted: number; stock: number }>();
    for (const p of inBrand) {
      if (category !== ALL && p.category !== category) continue;
      const s = stats.get(p.model) ?? { total: 0, counted: 0, stock: 0 };
      s.total += 1;
      if (p.counted) s.counted += 1;
      s.stock += p.qty + Object.values(p.elsewhere).reduce((a, b) => a + (b ?? 0), 0);
      stats.set(p.model, s);
    }
    return stats;
  }, [inBrand, category]);

  const models = useMemo(() => {
    const list = data?.brands.find((b) => b.name === brand)?.models ?? [];
    const q = query.trim().toLowerCase();
    return list.filter((m) => modelStats.has(m) && (!q || m.toLowerCase().includes(q)));
  }, [data, brand, query, modelStats]);

  const categories = useMemo(() => {
    const present = new Set(inBrand.map((p) => p.category));
    return (data?.categories ?? []).filter((c) => present.has(c));
  }, [data, inBrand]);

  /** Viste dele: valgt model, eller alle modeller når en type er valgt. */
  const groups = useMemo(() => {
    if (!model && category === ALL) return [];
    const out = new Map<string, CountPart[]>();
    for (const p of inBrand) {
      if (model ? p.model !== model : !models.includes(p.model)) continue;
      if (category !== ALL && p.category !== category) continue;
      if (mode === "stock" && onlyInStock && p.qty === 0 && Object.keys(p.elsewhere).length === 0) continue;
      if (!out.has(p.model)) out.set(p.model, []);
      out.get(p.model)!.push(p);
    }
    return [...out.entries()];
  }, [inBrand, model, models, category, mode, onlyInStock]);

  const dirty = Object.entries(drafts).filter(([, v]) => v !== "");
  const total = data?.parts.length ?? 0;
  const countedTotal = data?.parts.filter((p) => p.counted).length ?? 0;

  function setDraft(id: string, value: string) {
    setSaved(null);
    setDrafts((d) => ({ ...d, [id]: value.replace(/\D/g, "").slice(0, 5) }));
  }

  function step(p: CountPart, by: number) {
    const current = drafts[p.id] !== undefined && drafts[p.id] !== "" ? Number(drafts[p.id]) : p.qty;
    setDraft(p.id, String(Math.max(0, current + by)));
  }

  async function saveAll() {
    if (saving || dirty.length === 0) return;
    setSaving(true);
    setErrors({});
    let ok = 0;
    for (const [id, value] of dirty) {
      const counted = Number(value);
      const res = await saveCount(id, counted, store);
      if (res.ok) {
        ok += 1;
        setData((d) => (d ? { ...d, parts: d.parts.map((p) => (p.id === id ? { ...p, qty: counted, counted: true } : p)) } : d));
        setDrafts((d) => {
          const next = { ...d };
          delete next[id];
          return next;
        });
      } else {
        setErrors((e) => ({ ...e, [id]: res.error ?? (res.status === 0 ? "Ingen forbindelse. Prøv igen." : "Kunne ikke gemmes") }));
      }
    }
    setSaving(false);
    setSaved(ok);
  }

  if (failed) {
    return (
      <Notice tone="danger" action={<Button onClick={load}>Prøv igen</Button>}>
        Reservedelene kunne ikke hentes.
      </Notice>
    );
  }
  if (!data) {
    return (
      <p role="status" className="text-[14px] text-gray">
        Henter reservedele
      </p>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 pb-24 text-charcoal">
      <header>
        <h1 className="text-[22px] font-semibold leading-tight">Reservedele · {location.label}</h1>
        <p className="text-[14px] text-gray">
          {countedTotal} af {total} dele talt
        </p>
      </header>

      <div className="grid grid-cols-2 rounded-xl border border-sand bg-white p-1 text-[15px] font-medium">
        {(
          [
            ["count", "Tæl op"],
            ["stock", "Se lager"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={mode === id}
            onClick={() => setMode(id)}
            className={`h-11 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-light ${
              mode === id ? "bg-charcoal text-white" : "text-charcoal"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-[13px] font-medium text-gray">Mærke</p>
        <div className={rowScroll}>
          {data.brands.map((b) => (
            <span key={b.name} className="shrink-0">
              <Chip
                size="lg"
                selected={brand === b.name}
                onToggle={() => {
                  setBrand(b.name);
                  setModel(null);
                  setQuery("");
                }}
              >
                {b.name}
              </Chip>
            </span>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-[13px] font-medium text-gray">Type</p>
        <div className={rowScroll}>
          {[ALL, ...categories].map((c) => (
            <span key={c} className="shrink-0">
              <Chip size="lg" selected={category === c} onToggle={() => setCategory(c)}>
                {c}
              </Chip>
            </span>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[13px] font-medium text-gray">Model</p>
          {model && (
            <button type="button" className="min-h-11 px-2 text-[14px] font-medium text-green-eco" onClick={() => setModel(null)}>
              Vis alle modeller
            </button>
          )}
        </div>
        {!model && (
          <>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Søg model, fx ${data.brands.find((b) => b.name === brand)?.models[0] ?? "iPhone 13"}`}
              className="h-12 w-full rounded-xl border border-sand bg-white px-4 text-[16px] outline-none focus:border-green-eco"
            />
            <div className="flex flex-wrap gap-2">
              {models.map((m) => {
                const s = modelStats.get(m)!;
                const done = s.counted === s.total;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setModel(m)}
                    className={`m-press flex min-h-11 items-center gap-2 rounded-xl border px-3 text-[14px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-light ${
                      done ? "border-green-eco/40 bg-green-eco/10" : "border-sand bg-white"
                    }`}
                  >
                    {m}
                    <span className="text-[12px] font-normal text-gray">
                      {mode === "count" ? `${s.counted}/${s.total}` : `${s.stock} stk.`}
                    </span>
                  </button>
                );
              })}
              {models.length === 0 && <p className="text-[14px] text-gray">Ingen modeller passer.</p>}
            </div>
          </>
        )}
      </div>

      {mode === "stock" && (
        <label className="flex min-h-11 items-center gap-3 text-[14px] font-medium">
          <input type="checkbox" className="h-5 w-5 accent-[#5A8C6F]" checked={onlyInStock} onChange={(e) => setOnlyInStock(e.target.checked)} />
          Vis kun dele, der er på lager et sted
        </label>
      )}

      {!model && category === ALL ? (
        <p className="text-[14px] text-gray">Vælg en model for at se dens dele, eller vælg en type for at se den på tværs af modeller.</p>
      ) : groups.length === 0 ? (
        <p className="text-[14px] text-gray">Ingen dele passer til valget.</p>
      ) : (
        groups.map(([name, parts]) => (
          <section key={name} className="overflow-hidden rounded-xl border border-sand bg-white">
            <h2 className="border-b border-sand bg-cream px-4 py-2.5 text-[15px] font-semibold">{name}</h2>
            <ul className="divide-y divide-sand">
              {parts.map((p) =>
                mode === "count" ? (
                  <CountRow
                    key={p.id}
                    part={p}
                    draft={drafts[p.id] ?? ""}
                    error={errors[p.id]}
                    disabled={saving}
                    onChange={(v) => setDraft(p.id, v)}
                    onStep={(by) => step(p, by)}
                  />
                ) : (
                  <StockRow key={p.id} part={p} here={location.label} others={data.others} />
                ),
              )}
            </ul>
          </section>
        ))
      )}

      {mode === "count" && (dirty.length > 0 || saved !== null) && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-sand bg-white/95 px-4 py-2 backdrop-blur [padding-bottom:max(0.5rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
            <p role="status" className="text-[14px] text-gray">
              {dirty.length > 0
                ? `${dirty.length} ${dirty.length === 1 ? "del" : "dele"} ikke gemt`
                : `${saved} ${saved === 1 ? "del" : "dele"} gemt i ${location.label}`}
            </p>
            {dirty.length > 0 && (
              <Button className="h-11 shrink-0 px-6" disabled={saving} onClick={() => void saveAll()}>
                {saving ? "Gemmer" : `Gem ${dirty.length}`}
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function CountRow({
  part,
  draft,
  error,
  disabled,
  onChange,
  onStep,
}: {
  part: CountPart;
  draft: string;
  error?: string;
  disabled: boolean;
  onChange: (value: string) => void;
  onStep: (by: number) => void;
}) {
  const stepClass =
    "m-press h-11 w-11 shrink-0 rounded-lg border border-sand bg-white text-[20px] leading-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-light";
  return (
    <li className={`px-4 py-2.5 ${draft !== "" ? "bg-[#FFF9E8]" : ""}`}>
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <PartName part={part} />
          <p className="text-[13px] text-gray">{part.counted ? `Talt: ${part.qty} stk.` : `Ikke talt · registreret ${part.qty}`}</p>
        </div>
        <button type="button" aria-label="En færre" className={stepClass} disabled={disabled} onClick={() => onStep(-1)}>
          −
        </button>
        <input
          inputMode="numeric"
          pattern="[0-9]*"
          aria-label={`Antal ${part.title}`}
          value={draft}
          placeholder={String(part.qty)}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          onFocus={(e) => e.target.select()}
          className="h-11 w-14 shrink-0 rounded-lg border border-sand bg-white text-center text-[17px] font-semibold tabular-nums outline-none focus:border-green-eco"
        />
        <button type="button" aria-label="En mere" className={stepClass} disabled={disabled} onClick={() => onStep(1)}>
          +
        </button>
      </div>
      {error && <p className="mt-1 text-[13px] text-[#B42318]">{error}</p>}
    </li>
  );
}

function StockRow({ part, here, others }: { part: CountPart; here: string; others: CountPartsResult["others"] }) {
  return (
    <li className="px-4 py-2.5">
      <PartName part={part} />
      <dl className="mt-1.5 grid grid-cols-4 gap-1.5 text-center">
        <Cell label={SHORT_LABEL(here)} qty={part.qty} own />
        {others.map((o) => (
          <Cell key={o.slug} label={SHORT[o.slug] ?? o.label} qty={part.elsewhere[o.slug] ?? 0} />
        ))}
      </dl>
    </li>
  );
}

/** Delens navn, med en tydelig farveprik når delen findes i flere farver. */
function PartName({ part }: { part: CountPart }) {
  return (
    <p className="flex items-center gap-2.5 text-[15px] font-medium leading-snug">
      {part.color && (
        <span
          aria-hidden
          className="h-6 w-6 shrink-0 rounded-full border border-black/20 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.35)]"
          style={{ backgroundColor: part.color.hex }}
        />
      )}
      <span>{partLabel(part.title, part.model)}</span>
    </p>
  );
}

function SHORT_LABEL(label: string): string {
  return label.replace(/^Vejle /, "").replace(/ Storcenter$/, "");
}

function Cell({ label, qty, own = false }: { label: string; qty: number; own?: boolean }) {
  return (
    <div className={`rounded-lg px-1 py-1.5 ${own ? "bg-charcoal text-white" : qty > 0 ? "bg-green-eco/10" : "bg-cream"}`}>
      <dt className={`truncate text-[11px] ${own ? "text-white/70" : "text-gray"}`}>{own ? "Din butik" : label}</dt>
      <dd className={`text-[16px] font-semibold tabular-nums ${!own && qty === 0 ? "text-gray" : ""}`}>{qty}</dd>
    </div>
  );
}
