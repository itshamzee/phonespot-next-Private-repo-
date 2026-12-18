"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { gradeTagLabel, deviceToTag, emptyTag, formatTagPrice, MAX_SPECS, oereToKr, parseKrInput, tagSheets } from "@/lib/price-tags/tag-data";
import type { PriceTagData, TagDeviceInput, TagTemplateInput } from "@/lib/price-tags/tag-data";
import { PriceTag, PriceTagSheets, PRINT_CSS } from "./price-tag";

export interface TagDeviceOption extends TagDeviceInput {
  barcode: string | null;
  locationSlug: string | null;
  template: TagTemplateInput;
}

const CATEGORIES: { value: string; label: string }[] = [
  { value: "laptop", label: "Computere" },
  { value: "iphone", label: "iPhones" },
  { value: "ipad", label: "iPads" },
  { value: "smartphone", label: "Smartphones" },
  { value: "tablet", label: "Tablets" },
  { value: "smartwatch", label: "Ure" },
  { value: "", label: "Alle" },
];

const LABEL_CHOICES = ["Fabriksny", "Refurbished · Stand P", "Refurbished · Stand A", "Refurbished · Stand B", "Refurbished · Stand C"];
const SPEC_LABELS = ["Processor", "Chip", "RAM", "SSD", "Lager", "Skærm", "Farve", "Batteri", "Grafik", "OS"];
const STORAGE_KEY = "ps-prisskilte-v1";
/** Forhåndsvisningen i listen vises i 55 % af fysisk størrelse. */
const PREVIEW_SCALE = 0.55;

const input =
  "h-9 w-full rounded-lg border border-[#D5DAD4] bg-white px-2.5 text-[14px] text-[#15211B] placeholder:text-[#9AA39D] focus:border-[#1A3D2E] focus:outline-none focus:ring-2 focus:ring-[#1A3D2E]/10";
const fieldLabel = "mb-1 block text-[12px] font-medium text-[#5E6A63]";

export function PriceTagStudio({
  devices,
  locations,
  defaultLocation,
  focusDeviceId = null,
}: {
  devices: TagDeviceOption[];
  locations: { slug: string; label: string }[];
  defaultLocation: string;
  /** Åbnet fra "Print prisskilt" på en enhed: læg den i listen og tilbyd at udskrive kun den. */
  focusDeviceId?: string | null;
}) {
  const [category, setCategory] = useState("laptop");
  const [location, setLocation] = useState(defaultLocation);
  const [query, setQuery] = useState("");
  const [tags, setTags] = useState<PriceTagData[]>([]);
  const [mounted, setMounted] = useState(false);
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const [printOnly, setPrintOnly] = useState<string | null>(null);

  // Udskriftslisten overlever en genindlæsning (kun i denne browser).
  useEffect(() => {
    let loaded: PriceTagData[] = [];
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? (JSON.parse(raw) as PriceTagData[]) : [];
      if (Array.isArray(parsed)) loaded = parsed.filter((t) => t && typeof t.key === "string");
    } catch {
      /* ødelagt gemt liste: start forfra */
    }
    // Kommer fra en enhed på lager: læg den øverst i listen (eller flyt den op, hvis den allerede er der).
    const focus = focusDeviceId ? devices.find((d) => d.id === focusDeviceId) : undefined;
    if (focus) {
      const tag = loaded.find((t) => t.deviceId === focus.id) ?? deviceToTag(focus, focus.template);
      loaded = [tag, ...loaded.filter((t) => t.key !== tag.key)];
      // Læses først efter mount, så server og klient renderer det samme første gang.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFocusKey(tag.key);
    }
    setTags(loaded);
    setMounted(true);
  }, [devices, focusDeviceId]);

  // Udskriv kun ét skilt: vis kun det på arket, mens printdialogen er åben.
  useEffect(() => {
    if (!printOnly) return;
    const done = () => setPrintOnly(null);
    window.addEventListener("afterprint", done);
    const t = window.setTimeout(() => window.print(), 50);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("afterprint", done);
    };
  }, [printOnly]);

  useEffect(() => {
    if (!mounted) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tags));
    } catch {
      /* fuld eller blokeret lagring: listen virker stadig i denne fane */
    }
  }, [tags, mounted]);

  const locationLabel = useMemo(() => new Map(locations.map((l) => [l.slug, l.label])), [locations]);

  const inLocation = useMemo(
    () => devices.filter((d) => location === "alle" || d.locationSlug === location),
    [devices, location],
  );

  const counts = useMemo(() => {
    const c: Record<string, number> = { "": inLocation.length };
    for (const d of inLocation) c[d.template.category] = (c[d.template.category] ?? 0) + 1;
    return c;
  }, [inLocation]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return inLocation.filter((d) => {
      if (category && d.template.category !== category) return false;
      if (!q) return true;
      return [d.template.display_name, d.template.brand, d.barcode, d.storage, d.color]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [inLocation, category, query]);

  const selectedIds = useMemo(() => new Set(tags.map((t) => t.deviceId).filter(Boolean)), [tags]);

  function toggleDevice(d: TagDeviceOption) {
    setTags((prev) =>
      prev.some((t) => t.deviceId === d.id) ? prev.filter((t) => t.deviceId !== d.id) : [...prev, deviceToTag(d, d.template)],
    );
  }

  function addAllVisible() {
    setTags((prev) => {
      const have = new Set(prev.map((t) => t.deviceId));
      return [...prev, ...visible.filter((d) => !have.has(d.id)).map((d) => deviceToTag(d, d.template))];
    });
  }

  function update(key: string, patch: Partial<PriceTagData>) {
    setTags((prev) => prev.map((t) => (t.key === key ? { ...t, ...patch } : t)));
  }

  function resetFromDevice(tag: PriceTagData) {
    const d = devices.find((x) => x.id === tag.deviceId);
    if (d) update(tag.key, { ...deviceToTag(d, d.template, tag.key) });
  }

  const sheetCount = tagSheets(tags).length;

  return (
    <div className="flex flex-col gap-5 text-[#15211B]">
      <style>{PRINT_CSS}</style>

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-bold tracking-[-0.03em]">Prisskilte</h1>
          <p className="mt-0.5 text-[14px] text-[#5E6A63]">
            Vælg enheder, ret teksten og udskriv. A6-skilte, fire pr. A4-ark.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTags((p) => [...p, emptyTag()])}
            className="h-10 rounded-lg border border-[#D5DAD4] bg-white px-4 text-[14px] font-medium text-[#1A3D2E] hover:border-[#1A3D2E]"
          >
            + Tomt skilt
          </button>
          {tags.length > 0 && (
            <button
              type="button"
              onClick={() => setTags([])}
              className="h-10 rounded-lg px-3 text-[14px] text-[#5E6A63] hover:text-[#B42318]"
            >
              Ryd listen
            </button>
          )}
          <button
            type="button"
            disabled={tags.length === 0}
            onClick={() => window.print()}
            className="h-10 rounded-lg bg-[#1A3D2E] px-5 text-[14px] font-semibold text-white hover:bg-[#24513D] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Udskriv {tags.length > 0 ? `${tags.length} ${tags.length === 1 ? "skilt" : "skilte"} (${sheetCount} ark)` : ""}
          </button>
        </div>
      </header>

      {focusKey && tags.some((t) => t.key === focusKey) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#1A3D2E]/25 bg-[#EEF4F0] px-4 py-3 text-[14px] text-[#1A3D2E]">
          <span>
            Skiltet til <strong>{tags.find((t) => t.key === focusKey)?.model || "enheden"}</strong> ligger øverst. Ret det, der mangler, og udskriv.
          </span>
          <button
            type="button"
            onClick={() => setPrintOnly(focusKey)}
            className="h-9 rounded-lg bg-[#1A3D2E] px-4 text-[14px] font-semibold text-white hover:bg-[#24513D]"
          >
            Udskriv kun dette skilt
          </button>
        </div>
      )}

      <p className="rounded-lg border border-[#E2E5E0] bg-white px-4 py-2.5 text-[13px] text-[#3D4842]">
        Udskriv i <strong>100 %</strong> (&quot;Faktisk størrelse&quot;, ikke &quot;Tilpas til side&quot;), A4 liggende, uden
        sidehoved og sidefod. Klip langs de stiplede linjer, så får du fire A6-skilte pr. ark (computere liggende, telefoner i højformat).
      </p>

      <div className="grid items-start gap-5 lg:grid-cols-[380px_minmax(0,1fr)]">
        {/* Vælg enheder */}
        <section className="rounded-xl border border-[#E2E5E0] bg-white">
          <div className="flex flex-col gap-3 border-b border-[#E2E5E0] p-4">
            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Kategori">
              {CATEGORIES.map((c) => {
                const active = c.value === category;
                const n = counts[c.value] ?? 0;
                if (!active && n === 0 && c.value !== "") return null;
                return (
                  <button
                    key={c.value || "alle"}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setCategory(c.value)}
                    className={`h-8 rounded-lg border px-3 text-[13px] ${
                      active
                        ? "border-[#1A3D2E] bg-[#1A3D2E] font-semibold text-white"
                        : "border-[#D5DAD4] text-[#3D4842] hover:border-[#1A3D2E]"
                    }`}
                  >
                    {c.label} <span className={active ? "text-white/70" : "text-[#8A948E]"}>{n}</span>
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Søg navn eller stregkode"
                aria-label="Søg navn eller stregkode"
                className={input}
              />
              <select
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                aria-label="Butik"
                className={`${input} w-auto pr-7`}
              >
                <option value="alle">Alle butikker</option>
                {locations.map((l) => (
                  <option key={l.slug} value={l.slug}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {visible.length === 0 ? (
            <p className="px-4 py-8 text-center text-[14px] text-[#5E6A63]">Ingen enheder til salg her.</p>
          ) : (
            <>
              <ul className="max-h-[62vh] divide-y divide-[#EEF0EC] overflow-y-auto">
                {visible.map((d) => {
                  const checked = selectedIds.has(d.id);
                  const price = formatTagPrice(oereToKr(d.selling_price));
                  return (
                    <li key={d.id}>
                      <label className="flex cursor-pointer items-start gap-3 px-4 py-3 hover:bg-[#F6F8F5]">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleDevice(d)}
                          className="mt-1 h-4 w-4 accent-[#1A3D2E]"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[14px] font-semibold">{d.template.display_name}</span>
                          <span className="block truncate text-[12px] text-[#5E6A63]">
                            {[gradeTagLabel(d.grade, d.condition_notes), d.storage, d.color, d.locationSlug ? locationLabel.get(d.locationSlug) : null]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                          {d.barcode && <span className="block text-[11px] text-[#8A948E]">{d.barcode}</span>}
                        </span>
                        <span className="whitespace-nowrap text-[14px] font-semibold tabular-nums">{price || "Ingen pris"}</span>
                      </label>
                    </li>
                  );
                })}
              </ul>
              <div className="border-t border-[#E2E5E0] px-4 py-2.5">
                <button type="button" onClick={addAllVisible} className="text-[13px] font-medium text-[#1A3D2E] hover:underline">
                  Tilføj alle {visible.length} viste
                </button>
              </div>
            </>
          )}
        </section>

        {/* Udskriftsliste */}
        <section className="flex min-w-0 flex-col gap-4">
          {tags.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#D5DAD4] bg-white px-6 py-14 text-center">
              <p className="text-[16px] font-semibold">Ingen skilte endnu</p>
              <p className="mx-auto mt-1 max-w-[46ch] text-[14px] text-[#5E6A63]">
                Sæt flueben ved en enhed til venstre, eller lav et tomt skilt og skriv det hele selv.
              </p>
            </div>
          ) : (
            tags.map((tag, i) => (
              <TagEditor
                key={tag.key}
                index={i}
                tag={tag}
                onChange={(patch) => update(tag.key, patch)}
                onRemove={() => setTags((p) => p.filter((t) => t.key !== tag.key))}
                onReset={tag.deviceId && devices.some((d) => d.id === tag.deviceId) ? () => resetFromDevice(tag) : undefined}
              />
            ))
          )}
        </section>
      </div>

      <datalist id="ps-spec-labels">
        {SPEC_LABELS.map((l) => (
          <option key={l} value={l} />
        ))}
      </datalist>

      {mounted &&
        createPortal(
          <div id="ps-prisskilte-print">
            <PriceTagSheets tags={printOnly ? tags.filter((t) => t.key === printOnly) : tags} />
          </div>,
          document.body,
        )}
    </div>
  );
}

function TagEditor({
  index,
  tag,
  onChange,
  onRemove,
  onReset,
}: {
  index: number;
  tag: PriceTagData;
  onChange: (patch: Partial<PriceTagData>) => void;
  onRemove: () => void;
  onReset?: () => void;
}) {
  const setSpec = (i: number, patch: Partial<{ label: string; value: string }>) =>
    onChange({ specs: tag.specs.map((s, j) => (j === i ? { ...s, ...patch } : s)) });
  const sheetNo = Math.floor(index / 4) + 1;

  return (
    <article className="rounded-xl border border-[#E2E5E0] bg-white p-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-[12px] font-medium text-[#5E6A63]">
          Skilt {index + 1} · ark {sheetNo}
        </p>
        <div className="flex items-center gap-3 text-[13px]">
          {onReset && (
            <button type="button" onClick={onReset} className="text-[#5E6A63] hover:text-[#1A3D2E]">
              Hent data igen
            </button>
          )}
          <button type="button" onClick={onRemove} className="text-[#5E6A63] hover:text-[#B42318]">
            Fjern
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-5 xl:flex-row">
        {/* Forhåndsvisning i 55 % af fysisk størrelse */}
        <div
          className="flex-none overflow-hidden rounded-[3px] border border-[#D5DAD4]"
          style={{
            width: `calc(${tag.portrait ? 105 : 148}mm * ${PREVIEW_SCALE})`,
            height: `calc(${tag.portrait ? 148 : 105}mm * ${PREVIEW_SCALE})`,
          }}
        >
          <div style={{ transform: `scale(${PREVIEW_SCALE})`, transformOrigin: "top left" }}>
            <PriceTag tag={tag} />
          </div>
        </div>

        <div className="grid min-w-0 flex-1 gap-3">
          <div>
            <span className={fieldLabel}>Format</span>
            <div className="flex gap-1.5">
              {[
                { v: false, l: "Liggende" },
                { v: true, l: "Højformat" },
              ].map((o) => (
                <button
                  key={o.l}
                  type="button"
                  onClick={() => onChange({ portrait: o.v })}
                  className={`h-8 rounded-lg border px-2.5 text-[13px] ${
                    !!tag.portrait === o.v ? "border-[#1A3D2E] bg-[#1A3D2E] text-white" : "border-[#D5DAD4] text-[#3D4842] hover:border-[#1A3D2E]"
                  }`}
                >
                  {o.l}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className={fieldLabel}>Etiket</span>
            <div className="flex flex-wrap gap-1.5">
              {LABEL_CHOICES.map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => onChange({ label: l })}
                  className={`h-8 rounded-lg border px-2.5 text-[13px] ${
                    tag.label === l ? "border-[#1A3D2E] bg-[#1A3D2E] text-white" : "border-[#D5DAD4] text-[#3D4842] hover:border-[#1A3D2E]"
                  }`}
                >
                  {l === "Fabriksny" ? l : `Stand ${l.slice(-1)}`}
                </button>
              ))}
              <input
                value={tag.label}
                onChange={(e) => onChange({ label: e.target.value })}
                aria-label="Etiket (fritekst)"
                className={`${input} h-8 w-[200px]`}
              />
            </div>
          </div>

          <label>
            <span className={fieldLabel}>Model</span>
            <input value={tag.model} onChange={(e) => onChange({ model: e.target.value })} placeholder='MacBook Air 13" M2' className={input} />
          </label>

          <div>
            <span className={fieldLabel}>Specifikationer (tomme felter vises ikke)</span>
            <div className="grid gap-1.5">
              {tag.specs.map((s, i) => (
                <div key={i} className="grid grid-cols-[120px_minmax(0,1fr)_auto] gap-1.5">
                  <input
                    value={s.label}
                    onChange={(e) => setSpec(i, { label: e.target.value })}
                    list="ps-spec-labels"
                    aria-label={`Navn på specifikation ${i + 1}`}
                    className={input}
                  />
                  <input
                    value={s.value}
                    onChange={(e) => setSpec(i, { value: e.target.value })}
                    aria-label={`${s.label || "Specifikation"}, værdi`}
                    placeholder="Mangler"
                    className={input}
                  />
                  <button
                    type="button"
                    onClick={() => onChange({ specs: tag.specs.filter((_, j) => j !== i) })}
                    aria-label={`Fjern ${s.label || "specifikation"}`}
                    className="h-9 px-2 text-[13px] text-[#8A948E] hover:text-[#B42318]"
                  >
                    Fjern
                  </button>
                </div>
              ))}
              {tag.specs.length < MAX_SPECS && (
                <button
                  type="button"
                  onClick={() => onChange({ specs: [...tag.specs, { label: "", value: "" }] })}
                  className="justify-self-start text-[13px] font-medium text-[#1A3D2E] hover:underline"
                >
                  + Tilføj felt
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <KrField label="Pris" value={tag.priceKr} onChange={(v) => onChange({ priceKr: v })} />
            <KrField label="Nypris (tom = vises ikke)" value={tag.newPriceKr} onChange={(v) => onChange({ newPriceKr: v })} />
            <label>
              <span className={fieldLabel}>Batteri %</span>
              <input
                inputMode="numeric"
                value={tag.battery ?? ""}
                onChange={(e) => {
                  const n = parseInt(e.target.value.replace(/\D/g, ""), 10);
                  onChange({ battery: Number.isFinite(n) && n > 0 ? Math.min(n, 100) : null });
                }}
                placeholder="Ikke målt"
                className={input}
              />
            </label>
          </div>

          <label>
            <span className={fieldLabel}>Bundlinje</span>
            <input value={tag.footer} onChange={(e) => onChange({ footer: e.target.value })} className={input} />
          </label>
        </div>
      </div>
    </article>
  );
}

function KrField({ label, value, onChange }: { label: string; value: number | null; onChange: (v: number | null) => void }) {
  return (
    <label>
      <span className={fieldLabel}>{label}</span>
      <div className="relative">
        <input
          inputMode="numeric"
          value={value ?? ""}
          onChange={(e) => onChange(parseKrInput(e.target.value))}
          className={`${input} pr-9 tabular-nums`}
        />
        <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[13px] text-[#8A948E]">kr.</span>
      </div>
    </label>
  );
}
