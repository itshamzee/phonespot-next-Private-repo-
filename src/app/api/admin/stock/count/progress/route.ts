import { NextResponse } from "next/server";
import { requireStaffScope, unauthorizedResponse } from "@/lib/auth/store-scope-server";
import { countProgress, resolveCountLocation } from "@/lib/stock/count";
import { transferErrorResponse } from "@/lib/transfers/route-helpers";

/** GET /api/admin/stock/count/progress (?locationSlug= kun for ejeren) — talt i dag, i alt og de seneste 20. */
export async function GET(request: Request) {
  const ctx = await requireStaffScope(request);
  if (!ctx) return unauthorizedResponse();
  try {
    const requested = new URL(request.url).searchParams.get("locationSlug");
    const result = await countProgress(resolveCountLocation(ctx.staff, requested));
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return transferErrorResponse(err, "Fremdriften kunne ikke hentes");
  }
}
