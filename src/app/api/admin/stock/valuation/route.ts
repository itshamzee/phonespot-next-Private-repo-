import { NextResponse } from "next/server";
import { requireStaffScope, unauthorizedResponse } from "@/lib/auth/store-scope-server";
import { loadValuation } from "@/lib/stock/valuation";
import { transferErrorResponse } from "@/lib/transfers/route-helpers";

/**
 * GET /api/admin/stock/valuation — lagerværdi og optællingsstatus pr. butik.
 * Ejer: alle butikker. Manager: kun egen. Alle andre: 403.
 */
export async function GET(request: Request) {
  const ctx = await requireStaffScope(request);
  if (!ctx) return unauthorizedResponse();
  try {
    return NextResponse.json(await loadValuation(ctx.staff), { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return transferErrorResponse(err, "Lagerværdien kunne ikke hentes");
  }
}
