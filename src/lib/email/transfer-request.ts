/**
 * Kort intern mail til afsenderbutikkens postkasse, når en anden butik beder om varer.
 * Må aldrig kunne vælte anmodningen: alle fejl fanges og logges.
 */
import { createServerClient } from "@/lib/supabase/client";
import { slugForLocationId, physicalStoreFor } from "@/lib/auth/store-scope";
import { loadLocationIndex } from "@/lib/auth/store-scope-server";
import { getStaffRecipients } from "@/lib/email/staff-routing";
import { escapeHtml } from "@/lib/email/escape";
import { STOCK_LABELS } from "@/lib/stock/rules";
import { lineText } from "@/lib/transfers/wording";

const BOARD_URL = `${process.env.NEXT_PUBLIC_SITE_URL || "https://phonespot.dk"}/admin/varer/overforsler`;

export async function notifyTransferRequested(
  transferId: string,
  db: ReturnType<typeof createServerClient> = createServerClient(),
): Promise<void> {
  try {
    const [header, lineRows, index] = await Promise.all([
      db.from("stock_transfers").select("from_location_id, to_location_id, note").eq("id", transferId).maybeSingle(),
      db.from("stock_transfer_lines").select("description, qty").eq("transfer_id", transferId),
      loadLocationIndex(),
    ]);
    const row = header.data as { from_location_id: string; to_location_id: string; note: string | null } | null;
    if (!row) return;
    const from = slugForLocationId(index, row.from_location_id);
    const to = slugForLocationId(index, row.to_location_id);
    // Begge Vejle-butikker deler postkasse; webshoppen har ingen egen og får derfor ingen mail.
    const store = physicalStoreFor(from);
    if (!from || !to || !store) return;

    const subject = `${STOCK_LABELS[to]} beder om varer`;
    const lines = ((lineRows.data ?? []) as { description: string; qty: number }[]).map((l) => lineText(l.description, l.qty));
    const intro = `${STOCK_LABELS[to]} beder ${STOCK_LABELS[from]} om:`;

    const { resend } = await import("@/lib/email/resend");
    const { error } = await resend.emails.send({
      from: "PhoneSpot <noreply@phonespot.dk>",
      to: getStaffRecipients(store).to,
      subject,
      text: [intro, ...lines, ...(row.note ? [`Besked: ${row.note}`] : []), "", `Åbn overførsler: ${BOARD_URL}`].join("\n"),
      html: [
        `<p>${escapeHtml(intro)}</p>`,
        `<ul>${lines.map((l) => `<li>${escapeHtml(l)}</li>`).join("")}</ul>`,
        row.note ? `<p>Besked: ${escapeHtml(row.note)}</p>` : "",
        `<p><a href="${escapeHtml(BOARD_URL)}">Åbn overførsler</a></p>`,
      ].join(""),
    });
    if (error) console.error("[transfers] mail til butik fejlede", error);
  } catch (err) {
    console.error("[transfers] mail til butik fejlede", err);
  }
}
