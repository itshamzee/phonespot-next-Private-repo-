import { NextResponse } from "next/server";
import { requireStaffScope, unauthorizedResponse } from "@/lib/auth/store-scope-server";
import { resolveCountLocation } from "@/lib/stock/count";
import { partsForCount } from "@/lib/stock/count-parts";
import { transferErrorResponse } from "@/lib/transfers/route-helpers";

/** GET /api/admin/stock/count/parts (?locationSlug= kun for ejeren) — alle reservedele med butikkens antal. */
export async function GET(request: Request) {
  const ctx = await requireStaffScope(request);
  if (!ctx) return unauthorizedResponse();
  try {
    const requested = new URL(request.url).searchParams.get("locationSlug");
    const result = await partsForCount(resolveCountLocation(ctx.staff, requested));
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return transferErrorResponse(err, "Reservedelene kunne ikke hentes");
  }
}
