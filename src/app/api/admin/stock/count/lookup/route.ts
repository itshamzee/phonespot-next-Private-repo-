import { NextResponse } from "next/server";
import { requireStaffScope, unauthorizedResponse } from "@/lib/auth/store-scope-server";
import { lookupForCount, resolveCountLocation } from "@/lib/stock/count";
import { lookupQuerySchema } from "@/lib/stock/count-schemas";
import { badRequest, transferErrorResponse } from "@/lib/transfers/route-helpers";

/**
 * GET /api/admin/stock/count/lookup?code=… | ?q=… (&locationSlug= kun for ejeren)
 * Find varen der skal tælles. Alle medarbejdere (ikke praktikanter), egen butik.
 */
export async function GET(request: Request) {
  const ctx = await requireStaffScope(request);
  if (!ctx) return unauthorizedResponse();
  const params = new URL(request.url).searchParams;
  const parsed = lookupQuerySchema.safeParse({
    code: params.get("code") || undefined,
    q: params.get("q") || undefined,
    locationSlug: params.get("locationSlug") || undefined,
  });
  if (!parsed.success) return badRequest("Ugyldigt opslag", parsed.error.issues);
  try {
    const { code, q, locationSlug } = parsed.data;
    const result = await lookupForCount(ctx.staff, {
      code,
      query: q,
      locationSlug: resolveCountLocation(ctx.staff, locationSlug),
    });
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return transferErrorResponse(err, "Opslaget fejlede. Prøv igen.");
  }
}
