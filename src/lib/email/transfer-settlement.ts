/**
 * Månedsrapport til ejere og butiksledere: hvad butikkerne har flyttet mellem sig,
 * og hvem der skylder hvem (mellemregning). Bygger på loadSettlement.
 */
import { escapeHtml } from "@/lib/email/escape";
import { formatKr } from "@/lib/transfers/format";
import { monthLabel, type Settlement } from "@/lib/transfers/settlement";

const PAGE_URL = `${process.env.NEXT_PUBLIC_SITE_URL || "https://phonespot.dk"}/admin/varer/overforsler/mellemregning`;

export function buildSettlementMail(data: Settlement): { subject: string; text: string; html: string } {
  const month = monthLabel(data.month);
  const subject = `Mellemregning for ${month}`;
  const link = `${PAGE_URL}?maaned=${data.month}`;

  if (data.lines.length === 0) {
    const body = `Der er ikke flyttet varer mellem butikkerne i ${month}, så ingen skylder noget.`;
    return {
      subject,
      text: [body, "", `Se siden: ${link}`].join("\n"),
      html: `<p>${escapeHtml(body)}</p><p><a href="${escapeHtml(link)}">Åbn mellemregningen</a></p>`,
    };
  }

  const net = data.net.map((n) => `${n.debtor} skylder ${n.creditor} ${formatKr(n.amountOere)}`);
  const pairs = data.pairs.map(
    (p) =>
      `${p.from} til ${p.to}: ${p.units} stk., ${formatKr(p.valueOere)}` +
      (p.missingCostUnits > 0 ? ` (${p.missingCostUnits} stk. uden indkøbspris er ikke regnet med)` : ""),
  );
  const intro = `Her er flytningerne mellem butikkerne i ${month}, opgjort i indkøbspris uden moms.`;
  const netTitle = "Hvem skylder hvem";
  const netLines = net.length > 0 ? net : ["Det går lige op."];
  const pairTitle = "Flyttet pr. retning";
  const list = (items: string[]) => `<ul>${items.map((i) => `<li>${escapeHtml(i)}</li>`).join("")}</ul>`;

  return {
    subject,
    text: [intro, "", netTitle, ...netLines.map((l) => `- ${l}`), "", pairTitle, ...pairs.map((l) => `- ${l}`), "", `Alle varer: ${link}`].join(
      "\n",
    ),
    html: [
      `<p>${escapeHtml(intro)}</p>`,
      `<h3>${netTitle}</h3>`,
      list(netLines),
      `<h3>${pairTitle}</h3>`,
      list(pairs),
      `<p><a href="${escapeHtml(link)}">Se alle varer i mellemregningen</a></p>`,
    ].join(""),
  };
}
