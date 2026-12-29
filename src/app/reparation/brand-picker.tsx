"use client";

import { useState, useMemo, useRef, useEffect, useId } from "react";
import Link from "next/link";
import Image from "next/image";
import { flushSync } from "react-dom";
import styles from "@/components/repair/repair.module.css";
import { matchedModelNumber } from "@/lib/repairs/model-numbers";
import { PARENT_BRAND_MAP, PARENT_BRAND_META, PARENT_BRAND_ORDER } from "@/lib/repairs/parent-brands";
import type {
  DeviceType,
  RepairBrand,
  RepairModel,
} from "@/lib/supabase/types";

type ModelWithBrand = RepairModel & { brand_slug: string; brand_name: string };

// ---------------------------------------------------------------------------
// Parent brand groupings
// ---------------------------------------------------------------------------

const DEVICE_TYPE_LABELS: Record<DeviceType, string> = {
  smartphone: "Telefon",
  tablet: "Tablet",
  laptop: "Bærbar",
  watch: "Smartwatch",
  console: "Konsol",
  appliance: "Husholdningsapparat",
};

const DEVICE_TYPE_ICONS: Record<DeviceType, React.ReactNode> = {
  smartphone: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      className="h-6 w-6"
    >
      <rect x="5" y="2" width="14" height="20" rx="2" />
      <line x1="12" y1="18" x2="12.01" y2="18" />
    </svg>
  ),
  tablet: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      className="h-6 w-6"
    >
      <rect x="4" y="2" width="16" height="20" rx="2" />
      <line x1="12" y1="18" x2="12.01" y2="18" />
    </svg>
  ),
  laptop: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      className="h-6 w-6"
    >
      <path d="M4 5h16a1 1 0 011 1v10H3V6a1 1 0 011-1z" />
      <path d="M2 17h20l-1 3H3l-1-3z" />
    </svg>
  ),
  watch: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      className="h-6 w-6"
    >
      <circle cx="12" cy="12" r="6" />
      <path d="M9 2h6M9 22h6M12 6v6l3 3" />
    </svg>
  ),
  console: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      className="h-6 w-6"
    >
      <rect x="2" y="6" width="20" height="12" rx="2" />
      <circle cx="8" cy="12" r="2" />
      <circle cx="16" cy="12" r="1" />
      <circle cx="18" cy="10" r="1" />
    </svg>
  ),
  appliance: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      className="h-6 w-6"
    >
      <rect x="6" y="2" width="12" height="20" rx="2" />
      <line x1="9" y1="6" x2="15" y2="6" />
      <circle cx="12" cy="14" r="3" />
    </svg>
  ),
};

const DESKTOP_ICON = (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.5}
    className="h-6 w-6"
  >
    <rect x="3" y="4" width="18" height="12" rx="1.5" />
    <path d="M9 20h6M12 16v4" />
  </svg>
);

const iconFor = (brand: RepairBrand) =>
  brand.slug === "stationaer-pc" ? DESKTOP_ICON : DEVICE_TYPE_ICONS[brand.device_type];

// Mærkerne deles op efter, hvad kunden står med i hånden. Et mærke med flere
// enhedstyper (Apple) ligger under telefoner, og dets enheder af en anden type
// (MacBook) får også en direkte flise i den kategori, de hører til.
const SECTIONS: { id: string; title: string; types: DeviceType[] }[] = [
  { id: "telefon", title: "Telefon, tablet og ur", types: ["smartphone", "tablet", "watch"] },
  { id: "computer", title: "Computer", types: ["laptop"] },
  { id: "konsol", title: "Spillekonsol", types: ["console"] },
  { id: "apparat", title: "Husholdningsapparater", types: ["appliance"] },
];

const sectionOf = (type: DeviceType) =>
  SECTIONS.find((section) => section.types.includes(type))?.id ?? SECTIONS[0].id;

type Tile =
  | { kind: "parent"; key: string; collections: RepairBrand[] }
  | { kind: "brand"; key: string; brand: RepairBrand };

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function BrandPicker({
  brands,
  models = [],
  basePath = "/reparation",
}: {
  brands: RepairBrand[];
  models?: ModelWithBrand[];
  basePath?: string;
}) {
  const [selectedParent, setSelectedParent] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const brandRefs = useRef(new Map<string, HTMLButtonElement>());
  const id = useId();
  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (!searchRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  useEffect(() => {
    if (selectedParent) backRef.current?.focus({ preventScroll: true });
  }, [selectedParent]);
  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    // Navnetræf først, derefter træf på Apples modelnummer (fx A2338).
    const byName = models.filter((m) => m.name.toLowerCase().includes(q));
    const byNumber = models.filter(
      (m) => !byName.includes(m) && matchedModelNumber(m.brand_slug, m.slug, q),
    );
    return [...byName, ...byNumber].slice(0, 8).map((m) => ({
      ...m,
      modelNumber: matchedModelNumber(m.brand_slug, m.slug, q),
    }));
  }, [query, models]);
  const showResults = isOpen && query.trim().length >= 2;
  const parentGroups = new Map<string, RepairBrand[]>();
  for (const brand of brands) {
    const key = PARENT_BRAND_MAP[brand.slug] ?? brand.slug;
    parentGroups.set(key, [...(parentGroups.get(key) ?? []), brand]);
  }
  const orderedParents = [
    ...PARENT_BRAND_ORDER.filter((key) => parentGroups.has(key)),
    ...Array.from(parentGroups.keys()).filter(
      (key) => !PARENT_BRAND_ORDER.includes(key),
    ),
  ];
  const tilesBySection = new Map<string, Tile[]>();
  const addTile = (section: string, tile: Tile) =>
    tilesBySection.set(section, [...(tilesBySection.get(section) ?? []), tile]);
  for (const key of orderedParents) {
    const collections = parentGroups.get(key)!;
    const home = sectionOf(
      (collections.find((c) => c.device_type === "smartphone") ?? collections[0]).device_type,
    );
    addTile(home, { kind: "parent", key, collections });
    if (collections.length > 1)
      for (const brand of collections)
        if (sectionOf(brand.device_type) !== home)
          addTile(sectionOf(brand.device_type), { kind: "brand", key: brand.slug, brand });
  }
  // Direkte fliser (MacBook) står først i deres kategori.
  const sections = SECTIONS.map((section) => ({
    ...section,
    tiles: [...(tilesBySection.get(section.id) ?? [])].sort(
      (a, b) => Number(b.kind === "brand") - Number(a.kind === "brand"),
    ),
  })).filter((section) => section.tiles.length > 0);
  const renderTile = (tile: Tile) => {
    if (tile.kind === "brand")
      return (
        <Link
          key={tile.key}
          href={basePath + "/" + tile.brand.slug}
          className={styles.brandCell}
        >
          <span className={styles.deviceIcon}>{iconFor(tile.brand)}</span>
          <strong>{tile.brand.name}</strong>
          <span aria-hidden="true">→</span>
        </Link>
      );
    const { key, collections } = tile;
    const meta = PARENT_BRAND_META[key];
    const content = (
      <>
        {meta?.logo ? (
          <Image src={meta.logo} alt="" width={40} height={40} />
        ) : (
          <span className={styles.deviceIcon}>{iconFor(collections[0])}</span>
        )}
        <strong>{meta?.name ?? collections[0].name}</strong>
        <span aria-hidden="true">→</span>
      </>
    );
    return collections.length === 1 ? (
      <Link
        key={key}
        href={basePath + "/" + collections[0].slug}
        className={styles.brandCell}
      >
        {content}
      </Link>
    ) : (
      <button
        key={key}
        ref={(node) => {
          if (node) brandRefs.current.set(key, node);
          else brandRefs.current.delete(key);
        }}
        type="button"
        className={styles.brandCell}
        onClick={() => setSelectedParent(key)}
      >
        {content}
      </button>
    );
  };
  const closeSearch = () => {
    inputRef.current?.focus({ preventScroll: true });
    setIsOpen(false);
  };
  return (
    <div className={styles.picker}>
      <div
        ref={searchRef}
        className={styles.search}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget))
            setIsOpen(false);
        }}
      >
        <label htmlFor={id}>Søg efter model eller modelnummer</label>
        <div className={styles.searchField}>
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          >
            <circle cx="10.5" cy="10.5" r="7.5" />
            <path d="m16 16 5 5" />
          </svg>
          <input
            id={id}
            ref={inputRef}
            type="text"
            autoComplete="off"
            value={query}
            placeholder="Fx iPhone 15 Pro, Galaxy S24 eller A2338"
            aria-controls={showResults ? id + "-results" : undefined}
            aria-describedby={id + "-hint"}
            onChange={(e) => {
              setQuery(e.target.value);
              setIsOpen(true);
            }}
            onFocus={() => setIsOpen(true)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                closeSearch();
              }
              if (e.key === "ArrowDown") {
                e.preventDefault();
                if (showResults)
                  resultsRef.current
                    ?.querySelector<HTMLAnchorElement>("a")
                    ?.focus({ preventScroll: true });
                else setIsOpen(true);
              }
            }}
          />
          {query && (
            <button
              type="button"
              aria-label="Ryd søgning"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus({ preventScroll: true });
                setIsOpen(false);
              }}
            >
              ×
            </button>
          )}
        </div>
        <p id={id + "-hint"} className={styles.hint}>
          Skriv mindst 2 tegn, eller vælg et mærke nedenfor. På iPad og MacBook kan du søge på modelnummeret, der står på bagsiden, fx A2338.
        </p>
        {showResults && (
          <nav
            id={id + "-results"}
            ref={resultsRef}
            aria-label="Søgeresultater"
            className={styles.searchResults}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                closeSearch();
              }
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                const links = Array.from(
                  e.currentTarget.querySelectorAll<HTMLAnchorElement>("a"),
                );
                const index = links.indexOf(
                  document.activeElement as HTMLAnchorElement,
                );
                if (e.key === "ArrowUp" && index === 0)
                  inputRef.current?.focus({ preventScroll: true });
                else
                  links[
                    Math.min(
                      links.length - 1,
                      Math.max(0, index + (e.key === "ArrowDown" ? 1 : -1)),
                    )
                  ]?.focus({ preventScroll: true });
              }
            }}
          >
            {searchResults.length === 0 ? (
              <div className={styles.empty}>
                <p role="status">
                  Ingen modeller fundet for &ldquo;{query}&rdquo;.
                </p>
                <Link href="/kontakt">Få hjælp til din model</Link>
              </div>
            ) : (
              searchResults.map((model) => (
                <Link
                  key={model.id}
                  href={basePath + "/" + model.brand_slug + "/" + model.slug}
                  onClick={() => setIsOpen(false)}
                >
                  <span>
                    <strong>{model.name}</strong>{" "}
                    <small>
                      {model.brand_name}
                      {model.modelNumber && ` · Modelnummer ${model.modelNumber}`}
                    </small>
                  </span>
                  <span aria-hidden="true">→</span>
                </Link>
              ))
            )}
          </nav>
        )}
      </div>
      {brands.length === 0 && (
        <div className={styles.empty}>
          <p>Vi kan ikke vise mærker lige nu.</p>
          <Link href="/kontakt">Få hjælp til din reparation</Link>
        </div>
      )}
      {selectedParent ? (
        <div>
          <button
            ref={backRef}
            type="button"
            className={styles.back}
            onClick={() => {
              const key = selectedParent;
              flushSync(() => setSelectedParent(null));
              brandRefs.current.get(key)?.focus({ preventScroll: true });
            }}
          >
            Alle mærker
          </button>
          <h3 className={styles.pickerTitle}>
            Vælg din {PARENT_BRAND_META[selectedParent]?.name ?? "enhed"}
          </h3>
          <div className={styles.brandGrid}>
            {(parentGroups.get(selectedParent) ?? []).map((brand) => (
              <Link
                className={styles.brandCell}
                key={brand.id}
                href={basePath + "/" + brand.slug}
              >
                <span className={styles.deviceIcon}>
                  {iconFor(brand)}
                </span>
                <span>
                  <strong>{brand.name}</strong>
                  <small>{DEVICE_TYPE_LABELS[brand.device_type]}</small>
                </span>
                <span aria-hidden="true">→</span>
              </Link>
            ))}
          </div>
        </div>
      ) : sections.length <= 1 ? (
        <div className={styles.brandGrid}>
          {sections.flatMap((section) => section.tiles).map(renderTile)}
        </div>
      ) : (
        <>
          <nav aria-label="Kategorier" className={styles.brandJump}>
            {sections.map((section) => (
              <a key={section.id} href={"#maerker-" + section.id}>
                {section.title}
              </a>
            ))}
          </nav>
          {sections.map((section) => (
            <section
              key={section.id}
              id={"maerker-" + section.id}
              className={styles.brandSection}
              aria-labelledby={"maerker-" + section.id + "-titel"}
            >
              <h3 id={"maerker-" + section.id + "-titel"}>{section.title}</h3>
              <div className={styles.brandGrid}>{section.tiles.map(renderTile)}</div>
            </section>
          ))}
        </>
      )}
    </div>
  );
}
