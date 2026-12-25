"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CountLocation } from "@/lib/stock/count";
import { partLabel, type CountPart, type CountPartsResult } from "@/lib/stock/count-parts";
import type { CountStoreSlug } from "@/lib/stock/rules";
import { Button, Chip, Notice } from "@/components/admin/ui";
import { fetchParts, saveCount } from "./api";

type Mode = "count" | "stock";
/** Hvad der vises: modelvælgeren, én model, eller én type på tværs af mærkets modeller. */
type View = { kind: "pick" } | { kind: "model"; model: string } | { kind: "type" };

const ALL = "Alle";
const SAVE_PARALLEL = 4;
/** Typerne i den rækkefølge, man tæller en model igennem. */
const TYPE_ORDER = [
  "Skærm",
  "Batteri",
  "Bagglas og bagcover",
  "Kamera",
  "Kameralinse",
  "Ladestik",
  "Bundhøjttaler",
  "Ørehøjttaler",
  "Flex-kabel",
  "SIM-kortholder",
];
function typeRank(name: string): number {
  const at = TYPE_ORDER.indexOf(name);
  return at === -1 ? TYPE_ORDER.length : at;
}
const SHORT: Partial<Record<CountStoreSlug, string>> = {
  "vejle-kontor": "Kontor",
  "vejle-gaagade": "Gågade",
  esbjerg: "Esbjerg",
  slagelse: "Slagelse",
};

const rowScroll = "-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0";
const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-light";

function normalize(text: string): string {
  return text.toLowerCase().replace(/\s+/g, " ").trim();
}

/**
 * Reservedele pr. model. Først vælges model (søgning eller mærke), derefter tælles
 * modellens dele på én skærm og gemmes samlet. "Se lager" viser egen butik ved
 * siden af de andre butikker.
 */
export function PartsCount({ location }: { location: CountLocation }) {
  const store = location.slug as CountStoreSlug;
  const [data, setData] = useState<CountPartsResult | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [mode, setMode] = useState<Mode>("count");
  const [brand, setBrand] = useState<string | null>(null);
  const [view, setView] = useState<View>({ kind: "pick" });
  const [category, setCategory] = useState<string>(ALL);
  const [query, setQuery] = useState("");
  const [onlyInStock, setOnlyInStock] = useState(false);
  /** Indtastede, endnu ikke gemte antal pr. vare. */
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<number | null>(null);
  const topRef = useRef<HTMLDivElement>(null);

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

  // Hvert skærmbillede er et trin i browserens historik, så Tilbage går fra en model
  // til modeloversigten i stedet for helt ud af optællingen.
  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      const state = e.state as { partsView?: View } | null;
      setView(state?.partsView ?? { kind: "pick" });
      setSaved(null);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const go = useCallback((next: View) => {
    const current = (window.history.state as { partsView?: View } | null)?.partsView;
    if (next.kind === "pick" && current) {
      // Tilbage-linket på siden gør det samme som browserens Tilbage.
      window.history.back();
      return;
    }
    if (next.kind !== "pick") window.history.pushState({ partsView: next }, "");
    setView(next);
    setSaved(null);
    topRef.current?.scrollIntoView({ block: "start" });
  }, []);

  const searching = query.trim().length > 0;

  /** Tal pr. model: dele, talte dele og samlet antal på tværs af butikker. */
  const modelStats = useMemo(() => {
    const stats = new Map<string, { brand: string; total: number; counted: number; stock: number }>();
    for (const p of data?.parts ?? []) {
      const s = stats.get(p.model) ?? { brand: p.brand, total: 0, counted: 0, stock: 0 };
      s.total += 1;
      if (p.counted) s.counted += 1;
      s.stock += p.qty + Object.values(p.elsewhere).reduce((a, b) => a + (b ?? 0), 0);
      stats.set(p.model, s);
    }
    return stats;
  }, [data]);

  /** Modeller i vælgeren: søgning går på tværs af mærker, ellers det valgte mærke. */
  const models = useMemo(() => {
    if (!data) return [];
    const q = normalize(query);
    const words = q.split(" ").filter(Boolean);
    return data.brands
      .filter((b) => searching || b.name === brand)
      .flatMap((b) => b.models)
      .filter((m) => {
        const name = normalize(m);
        return words.every((w) => name.includes(w));
      });
  }, [data, brand, query, searching]);

  const brandModels = useMemo(() => data?.brands.find((b) => b.name === brand)?.models ?? [], [data, brand]);

  /** Typer der findes i det viste udsnit, mest brugte først. */
  const categories = useMemo(() => {
    if (!data) return [];
    const scope = view.kind === "model" ? data.parts.filter((p) => p.model === view.model) : data.parts.filter((p) => p.brand === brand);
    const present = new Set(scope.map((p) => p.category));
    return data.categories.filter((c) => present.has(c)).sort((a, b) => typeRank(a) - typeRank(b));
  }, [data, brand, view]);

  /** Viste dele, grupperet: pr. type i en model, pr. model i en type. */
  const groups = useMemo(() => {
    if (!data || view.kind === "pick") return [];
    const out = new Map<string, CountPart[]>();
    for (const p of data.parts) {
      if (view.kind === "model" ? p.model !== view.model : p.brand !== brand || p.category !== category) continue;
      if (view.kind === "model" && category !== ALL && p.category !== category) continue;
      if (mode === "stock" && onlyInStock && p.qty === 0 && Object.keys(p.elsewhere).length === 0) continue;
      const key = view.kind === "model" ? p.category : p.model;
      if (!out.has(key)) out.set(key, []);
      out.get(key)!.push(p);
    }
    const entries = [...out.entries()];
    return view.kind === "model" ? entries.sort(([a], [b]) => typeRank(a) - typeRank(b)) : entries;
  }, [data, view, brand, category, mode, onlyInStock]);

  const shown = groups.flatMap(([, parts]) => parts);
  const untouched = shown.filter((p) => !p.counted && (drafts[p.id] ?? "") === "");
  const dirty = Object.entries(drafts).filter(([, v]) => v !== "");
  const total = data?.parts.length ?? 0;
  const countedTotal = data?.parts.filter((p) => p.counted).length ?? 0;

  /** Næste model i mærket, der ikke er talt færdig. */
  const nextModel = useMemo(() => {
    if (view.kind !== "model") return null;
    const at = brandModels.indexOf(view.model);
    const rest = [...brandModels.slice(at + 1), ...brandModels.slice(0, Math.max(at, 0))];
    return rest.find((m) => {
      const s = modelStats.get(m);
      return s && s.counted < s.total;
    });
  }, [view, brandModels, modelStats]);

  function setDraft(id: string, value: string) {
    setSaved(null);
    setDrafts((d) => ({ ...d, [id]: value.replace(/\D/g, "").slice(0, 5) }));
  }

  function step(p: CountPart, by: number) {
    const current = (drafts[p.id] ?? "") !== "" ? Number(drafts[p.id]) : p.qty;
    setDraft(p.id, String(Math.max(0, current + by)));
  }

  function fillZero() {
    setSaved(null);
    setDrafts((d) => {
      const next = { ...d };
      for (const p of untouched) next[p.id] = "0";
      return next;
    });
  }

  async function saveAll() {
    if (saving || dirty.length === 0) return;
    setSaving(true);
    setErrors({});
    let ok = 0;
    const queue = [...dirty];
    async function worker() {
      for (let job = queue.shift(); job; job = queue.shift()) {
        const [id, value] = job;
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
    }
    await Promise.all(Array.from({ length: SAVE_PARALLEL }, worker));
    setSaving(false);
    setSaved(ok);
  }

  if (failed) {
    return (
      <Notice
        tone="danger"
        action={
          <Button
            onClick={() => {
              setFailed(false);
              setAttempt((n) => n + 1);
            }}
          >
            Prøv igen
          </Button>
        }
      >
        Reservedelene kunne ikke hentes.
      </Notice>
    );
  }
  if (!data) {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-col gap-3" role="status" aria-label="Henter reservedele">
        <div className="h-7 w-2/3 animate-pulse rounded-lg bg-sand" />
        <div className="h-12 animate-pulse rounded-xl bg-sand" />
        <div className="grid grid-cols-2 gap-2">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="h-[68px] animate-pulse rounded-xl bg-sand" />
          ))}
        </div>
      </div>
    );
  }

  const modeToggle = (
    <div className="grid grid-cols-2 rounded-xl bg-sand/60 p-1 text-[14px] font-medium">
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
          className={`h-10 rounded-lg transition-colors ${focusRing} ${mode === id ? "bg-white text-charcoal shadow-sm" : "text-gray"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );

  const bottomBar = mode === "count" && view.kind !== "pick" && (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-sand bg-white/95 px-4 py-2 backdrop-blur [padding-bottom:max(0.5rem,env(safe-area-inset-bottom))]">
      <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
        <p role="status" className="min-w-0 truncate text-[14px] text-gray">
          {dirty.length > 0
            ? `${dirty.length} ${dirty.length === 1 ? "del" : "dele"} ikke gemt`
            : saved !== null
              ? `${saved} ${saved === 1 ? "del" : "dele"} gemt`
              : "Tast antal, og gem samlet"}
        </p>
        {dirty.length > 0 ? (
          <Button variant="primary" className="h-11 shrink-0 px-6" disabled={saving} onClick={() => void saveAll()}>
            {saving ? "Gemmer" : `Gem ${dirty.length}`}
          </Button>
        ) : nextModel ? (
          <Button variant="primary" className="h-11 min-w-0 shrink px-4" onClick={() => go({ kind: "model", model: nextModel })}>
            <span className="truncate">Næste: {nextModel}</span>
          </Button>
        ) : null}
      </div>
    </div>
  );

  /* ---------------------------- modelvælger ---------------------------- */

  if (view.kind === "pick") {
    return (
      <div ref={topRef} className="mx-auto flex w-full max-w-xl scroll-mt-20 flex-col gap-4 pb-10 text-charcoal">
        <header className="flex flex-col gap-2">
          <div>
            <h1 className="text-[22px] font-semibold leading-tight">Reservedele · {location.label}</h1>
            <p className="text-[14px] text-gray">
              {countedTotal} af {total} dele talt
            </p>
          </div>
          <Progress value={countedTotal} max={total} />
        </header>

        {modeToggle}

        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Søg model, fx 13 pro eller S23"
          aria-label="Søg model"
          className="h-12 w-full rounded-xl border border-sand bg-white px-4 text-[16px] outline-none focus:border-green-eco"
        />

        {!searching && (
          <div className={rowScroll}>
            {data.brands.map((b) => (
              <span key={b.name} className="shrink-0">
                <Chip size="lg" selected={brand === b.name} onToggle={() => setBrand(b.name)}>
                  {b.name}
                </Chip>
              </span>
            ))}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          {models.map((m) => {
            const s = modelStats.get(m)!;
            const done = s.counted === s.total;
            return (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setBrand(s.brand);
                  setCategory(ALL);
                  setQuery("");
                  go({ kind: "model", model: m });
                }}
                className={`m-press flex min-h-[68px] flex-col justify-between gap-2 rounded-xl border bg-white p-3 text-left ${focusRing} ${
                  done ? "border-green-eco/50" : "border-sand"
                }`}
              >
                <span className="text-[15px] font-semibold leading-tight">{m}</span>
                {mode === "count" ? (
                  <span className="flex items-center gap-2">
                    <Progress value={s.counted} max={s.total} />
                    <span className={`shrink-0 text-[12px] tabular-nums ${done ? "font-medium text-green-eco" : "text-gray"}`}>
                      {done ? "Talt" : `${s.counted}/${s.total}`}
                    </span>
                  </span>
                ) : (
                  <span className={`text-[13px] tabular-nums ${s.stock > 0 ? "font-medium text-green-eco" : "text-gray"}`}>
                    {s.stock} stk. på lager
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {models.length === 0 && <p className="text-[14px] text-gray">Ingen modeller passer til søgningen.</p>}

        {!searching && brand && (
          <section className="flex flex-col gap-2 border-t border-sand pt-4">
            <h2 className="text-[13px] font-medium text-gray">Eller én type på tværs af alle {brand}-modeller</h2>
            <div className="flex flex-wrap gap-2">
              {categories.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    setCategory(c);
                    go({ kind: "type" });
                  }}
                  className={`m-press min-h-11 rounded-full border border-sand bg-white px-4 text-[14px] ${focusRing}`}
                >
                  {c}
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  /* ---------------------------- delene ---------------------------- */

  const stats = view.kind === "model" ? modelStats.get(view.model) : null;
  const title = view.kind === "model" ? view.model : `${brand} · ${category}`;

  return (
    <div ref={topRef} className="mx-auto flex w-full max-w-xl scroll-mt-20 flex-col gap-3 pb-24 text-charcoal">
      <div className="sticky top-0 z-30 -mx-4 flex flex-col gap-2 border-b border-sand bg-[#F4F4F1] px-4 pb-2 pt-1 before:absolute before:inset-x-0 before:bottom-full before:h-6 before:bg-[#F4F4F1] sm:mx-0 sm:px-0">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setCategory(ALL);
              go({ kind: "pick" });
            }}
            className={`m-press flex h-11 shrink-0 items-center gap-1 rounded-lg pr-3 text-[14px] font-medium text-green-eco ${focusRing}`}
          >
            <span aria-hidden className="text-[18px] leading-none">
              ‹
            </span>
            Modeller
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[17px] font-semibold leading-tight">{title}</h1>
            <p className="text-[12px] text-gray">
              {stats ? `${stats.counted} af ${stats.total} talt · ${location.label}` : `${shown.length} dele · ${location.label}`}
            </p>
          </div>
        </div>
        {stats && <Progress value={stats.counted} max={stats.total} />}
        {view.kind === "model" && (
          <div className={rowScroll}>
            {[ALL, ...categories].map((c) => (
              <span key={c} className="shrink-0">
                <Chip selected={category === c} onToggle={() => setCategory(c)}>
                  {c}
                </Chip>
              </span>
            ))}
          </div>
        )}
      </div>

      {modeToggle}

      {mode === "stock" && (
        <label className="flex min-h-11 items-center gap-3 text-[14px] font-medium">
          <input type="checkbox" className="h-5 w-5 accent-[#5A8C6F]" checked={onlyInStock} onChange={(e) => setOnlyInStock(e.target.checked)} />
          Vis kun dele, der er på lager et sted
        </label>
      )}

      {groups.length === 0 && <p className="text-[14px] text-gray">Ingen dele passer til valget.</p>}

      {groups.map(([name, parts]) => (
        <section key={name} className="flex flex-col gap-1.5">
          <h2 className="flex items-baseline justify-between px-1 text-[13px] font-semibold text-gray">
            {name}
            <span className="font-normal tabular-nums">
              {mode === "count" ? `${parts.filter((p) => p.counted).length}/${parts.length}` : `${parts.length} dele`}
            </span>
          </h2>
          <ul className="divide-y divide-sand overflow-hidden rounded-xl border border-sand bg-white">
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
      ))}

      {mode === "count" && untouched.length > 0 && (
        <button
          type="button"
          onClick={fillZero}
          disabled={saving}
          className={`m-press min-h-11 self-start rounded-lg px-1 text-left text-[14px] font-medium text-green-eco disabled:opacity-50 ${focusRing}`}
        >
          Sæt de {untouched.length} resterende til 0
        </button>
      )}

      {bottomBar}
    </div>
  );
}

function Progress({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <span className="block h-1.5 w-full overflow-hidden rounded-full bg-sand" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <span className="block h-full rounded-full bg-green-eco transition-[width] duration-300" style={{ width: `${pct}%` }} />
    </span>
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
      <span className="min-w-0">{partLabel(part.title, part.model)}</span>
    </p>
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
  const changed = draft !== "";
  const stepClass = `m-press h-11 w-11 shrink-0 rounded-full border border-sand bg-white text-[20px] leading-none disabled:opacity-50 ${focusRing}`;
  return (
    <li className={`relative px-3 py-2.5 ${changed ? "bg-[#FFF9E8]" : ""}`}>
      {changed && <span aria-hidden className="absolute inset-y-0 left-0 w-1 bg-[#E0A800]" />}
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <PartName part={part} />
          <p className={`mt-0.5 text-[13px] ${changed ? "text-[#8A6A00]" : part.counted ? "text-green-eco" : "text-gray"}`}>
            {changed ? `Ikke gemt · før ${part.qty}` : part.counted ? `Talt · ${part.qty} stk.` : "Ikke talt"}
          </p>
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
          className={`h-11 w-14 shrink-0 rounded-lg border bg-white text-center text-[17px] font-semibold tabular-nums outline-none focus:border-green-eco ${
            changed ? "border-[#E0A800]" : "border-sand"
          } ${part.counted ? "placeholder:text-charcoal" : "placeholder:text-gray/60"}`}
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
    <li className="px-3 py-2.5">
      <PartName part={part} />
      <dl className="mt-1.5 grid grid-cols-4 gap-1.5 text-center">
        <Cell label={here} qty={part.qty} own />
        {others.map((o) => (
          <Cell key={o.slug} label={SHORT[o.slug] ?? o.label} qty={part.elsewhere[o.slug] ?? 0} />
        ))}
      </dl>
    </li>
  );
}

function Cell({ label, qty, own = false }: { label: string; qty: number; own?: boolean }) {
  return (
    <div className={`rounded-lg px-1 py-1.5 ${own ? "bg-charcoal text-white" : qty > 0 ? "bg-green-eco/10" : "bg-cream"}`}>
      <dt className={`truncate text-[11px] ${own ? "text-white/70" : "text-gray"}`}>{own ? "Din butik" : label}</dt>
      <dd className={`text-[16px] font-semibold tabular-nums ${!own && qty === 0 ? "text-gray" : ""}`}>{qty}</dd>
    </div>
  );
}
