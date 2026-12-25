import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/client";
import { buildSettlementMail } from "@/lib/email/transfer-settlement";
import { isMonth, loadSettlement, monthOf, shiftMonth } from "@/lib/transfers/settlement";

/**
 * GET /api/cron/transfer-settlement — den 1. i måneden: mellemregningen for forrige
 * måned til alle aktive ejere og butiksledere. `?maaned=2026-12` vælger en anden måned,
 * `?test=1` viser mailen uden at sende. Auth: Bearer CRON_SECRET.
 */
export async function GET(req: NextRequest) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const url = new URL(req.url);
  const asked = url.searchParams.get("maaned") ?? undefined;
  const month = isMonth(asked) ? asked : shiftMonth(monthOf(new Date()), -1);

  const db = createServerClient();
  const [data, staff] = await Promise.all([
    loadSettlement(month, db),
    db.from("staff").select("email").eq("is_active", true).in("role", ["owner", "manager"]),
  ]);
  if (staff.error) {
    console.error("[transfer-settlement] staff", staff.error);
    return NextResponse.json({ error: "staff lookup failed" }, { status: 500 });
  }
  const to = [...new Set(((staff.data ?? []) as { email: string | null }[]).map((s) => s.email?.trim().toLowerCase()).filter((e): e is string => !!e))];
  const mail = buildSettlementMail(data);

  if (url.searchParams.get("test") === "1") {
    return NextResponse.json({ month, recipients: to.length, subject: mail.subject, text: mail.text });
  }
  if (to.length === 0) return NextResponse.json({ skipped: "no recipients" });

  const { resend } = await import("@/lib/email/resend");
  // Én mail pr. modtager, så ingen ser de andres adresser, og én fejl ikke stopper resten.
  const results = await Promise.all(
    to.map((address) =>
      resend.emails
        .send({ from: "PhoneSpot <noreply@phonespot.dk>", to: address, subject: mail.subject, text: mail.text, html: mail.html })
        .then((r) => !r.error)
        .catch(() => false),
    ),
  );
  const sent = results.filter(Boolean).length;
  if (sent < to.length) console.error(`[transfer-settlement] ${to.length - sent} af ${to.length} mails fejlede`);
  return NextResponse.json({ month, sent, failed: to.length - sent });
}
