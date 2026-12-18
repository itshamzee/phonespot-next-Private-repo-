import type { CSSProperties } from "react";
import { chunkSheets, formatTagPrice, modelFontSize, type PriceTagData } from "@/lib/price-tags/tag-data";

/**
 * Prisskiltet i fysisk størrelse: A6 liggende, 148 x 105 mm. Blæklet med vilje
 * (butiksprinteren er svag): hvid bund, grøn tekst, ingen farvede flader, ingen fotos.
 * Ren præsentation uden hooks, så det kan renderes i både admin og udskrift.
 */

export const TAG_GREEN = "#5A8C6F";
export const TAG_DARK = "#1A3D2E";
/** Grå-grøn til små etiketter over værdierne. */
const TAG_MUTED = "#6F8A7B";
const TAG_RULE = "#BFD0C5";

const FONT = 'var(--font-body), "DM Sans", system-ui, sans-serif';

const tagStyle: CSSProperties = {
  boxSizing: "border-box",
  width: "148mm",
  height: "105mm",
  padding: "9mm 10mm 7.5mm",
  display: "flex",
  flexDirection: "column",
  background: "#fff",
  color: TAG_DARK,
  fontFamily: FONT,
  overflow: "hidden",
  position: "relative",
};

export function PriceTag({ tag }: { tag: PriceTagData }) {
  const specs = tag.specs.filter((s) => s.label.trim() && s.value.trim());
  const price = formatTagPrice(tag.priceKr);
  const newPrice = formatTagPrice(tag.newPriceKr);
  const footer = tag.footer.trim();
  const showBattery = tag.battery != null && tag.battery > 0;

  return (
    <div style={tagStyle} data-price-tag>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "6mm" }}>
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "1.8mm",
            color: TAG_GREEN,
            fontSize: "8.5pt",
            fontWeight: 600,
            letterSpacing: "-0.01em",
            whiteSpace: "nowrap",
          }}
        >
          {tag.label.trim() && (
            <>
              <span
                aria-hidden
                style={{
                  width: "1.6mm",
                  height: "1.6mm",
                  borderRadius: "50%",
                  background: TAG_GREEN,
                  flex: "none",
                  printColorAdjust: "exact",
                  WebkitPrintColorAdjust: "exact",
                }}
              />
              {tag.label.trim()}
            </>
          )}
        </span>
        {/* eslint-disable-next-line @next/next/no-img-element -- statisk vektorlogo, skal også printes */}
        <img src="/brand/logos/phonespot-wordmark-green.svg" alt="PhoneSpot" style={{ height: "4mm", width: "auto", flex: "none" }} />
      </div>

      <div
        style={{
          marginTop: "6.5mm",
          fontSize: `${modelFontSize(tag.model)}pt`,
          fontWeight: 800,
          letterSpacing: "-0.05em",
          lineHeight: 1.02,
          color: TAG_DARK,
          display: "-webkit-box",
          WebkitLineClamp: 2,
          WebkitBoxOrient: "vertical",
          overflow: "hidden",
          paddingBottom: "0.4mm",
        }}
      >
        {tag.model.trim() || "\u00a0"}
      </div>

      {specs.length > 0 && (
        <div style={{ marginTop: "5mm", display: "flex", gap: "7mm", minWidth: 0 }}>
          {specs.map((s, i) => (
            <div key={`${s.label}-${i}`} style={{ minWidth: 0, flex: "0 1 auto" }}>
              <div style={{ fontSize: "7pt", fontWeight: 500, color: TAG_MUTED, letterSpacing: "0.01em" }}>{s.label}</div>
              <div
                style={{
                  marginTop: "0.8mm",
                  fontSize: "11pt",
                  fontWeight: 600,
                  letterSpacing: "-0.02em",
                  lineHeight: 1.15,
                  color: TAG_DARK,
                }}
              >
                {s.value}
              </div>
            </div>
          ))}
        </div>
      )}

      <div style={{ marginTop: "auto", display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: "6mm" }}>
        <div
          style={{
            fontSize: "36pt",
            fontWeight: 800,
            letterSpacing: "-0.05em",
            lineHeight: 0.9,
            color: TAG_GREEN,
            whiteSpace: "nowrap",
          }}
        >
          {price || "\u00a0"}
        </div>
        {newPrice && (
          <div style={{ textAlign: "right", paddingBottom: "0.6mm" }}>
            <div style={{ fontSize: "6.5pt", fontWeight: 500, color: TAG_MUTED }}>Nypris</div>
            <div style={{ marginTop: "0.6mm", fontSize: "11pt", fontWeight: 600, letterSpacing: "-0.02em", color: TAG_DARK, whiteSpace: "nowrap" }}>
              {newPrice}
            </div>
          </div>
        )}
      </div>

      {(footer || showBattery) && (
        <div
          style={{
            marginTop: "4mm",
            paddingTop: "2.4mm",
            borderTop: `0.25mm solid ${TAG_RULE}`,
            display: "flex",
            justifyContent: "space-between",
            gap: "4mm",
            fontSize: "7.5pt",
            fontWeight: 500,
            color: TAG_DARK,
          }}
        >
          <span>{footer}</span>
          {showBattery && <span style={{ whiteSpace: "nowrap" }}>Batteri {tag.battery} %</span>}
        </div>
      )}
    </div>
  );
}

const CUT = "0.2mm dashed #A9BDB0";

/**
 * Ét A4-ark (liggende, 297 x 210 mm) med op til fire A6-skilte i 2 x 2 og
 * stiplede skærelinjer mellem dem. Fire liggende A6 fylder præcis et liggende A4.
 */
export function PriceTagSheet({ tags }: { tags: PriceTagData[] }) {
  return (
    <div
      className="ps-tag-sheet"
      style={{
        width: "297mm",
        height: "210mm",
        position: "relative",
        background: "#fff",
        overflow: "hidden",
        boxSizing: "border-box",
      }}
    >
      <div style={{ display: "grid", gridTemplateColumns: "148mm 148mm", gridTemplateRows: "105mm 105mm" }}>
        {tags.map((t) => (
          <PriceTag key={t.key} tag={t} />
        ))}
      </div>
      <div aria-hidden style={{ position: "absolute", top: 0, bottom: 0, left: "148mm", borderLeft: CUT }} />
      <div aria-hidden style={{ position: "absolute", left: 0, right: 0, top: "105mm", borderTop: CUT }} />
    </div>
  );
}

/** Alle ark til udskrift. Bruges af admin-siden (i en portal) og af forhåndsvisningen. */
export function PriceTagSheets({ tags }: { tags: PriceTagData[] }) {
  return (
    <>
      {chunkSheets(tags).map((sheet, i) => (
        <PriceTagSheet key={i} tags={sheet} />
      ))}
    </>
  );
}

/** Print-CSS: kun arkene udskrives, i fysisk størrelse, uden sidemargen. */
export const PRINT_CSS = `
@media screen { #ps-prisskilte-print { display: none; } }
@media print {
  @page { size: A4 landscape; margin: 0; }
  html, body { margin: 0 !important; padding: 0 !important; background: #fff !important; min-height: 0 !important; }
  body > *:not(#ps-prisskilte-print) { display: none !important; }
  #ps-prisskilte-print { display: block !important; }
  #ps-prisskilte-print .ps-tag-sheet { break-after: page; page-break-after: always; }
  #ps-prisskilte-print .ps-tag-sheet:last-child { break-after: auto; page-break-after: auto; }
}
`;
