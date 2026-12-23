import { NextResponse } from "next/server";
import { requireStaffScope, unauthorizedResponse } from "@/lib/auth/store-scope-server";
import { copenhagenDateString } from "@/lib/pos/copenhagen";
import { exportValuationCsv } from "@/lib/stock/valuation";
import { transferErrorResponse } from "@/lib/transfers/route-helpers";

/**
 * GET /api/admin/stock/valuation/export?locationSlug= — lageret som CSV til Excel.
 * Uden locationSlug får ejeren de fire optalte lagre; en manager får altid sin egen.
 */
export async function GET(request: Request) {
  const ctx = await requireStaffScope(request);
  if (!ctx) return unauthorizedResponse();
  try {
    const { csv, locationSlug } = await exportValuationCsv(ctx.staff, new URL(request.url).searchParams.get("locationSlug"));
    const filename = `lagervaerdi-${locationSlug ?? "alle-butikker"}-${copenhagenDateString(new Date())}.csv`;
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return transferErrorResponse(err, "Kunne ikke lave filen");
  }
}
