import { NextResponse } from "next/server";
import { requireStaffScope, unauthorizedResponse } from "@/lib/auth/store-scope-server";
import { moveParts, movePartsSchema } from "@/lib/stock/move-parts";
import { badRequest, readJson, transferErrorResponse } from "@/lib/transfers/route-helpers";

/**
 * POST /api/admin/stock/move — flyt reservedele fra én butiks lager til en andens.
 * Body: { fromSlug, toSlug, lines: [{ productId, qty }] }. Kun ejeren.
 */
export async function POST(request: Request) {
  const ctx = await requireStaffScope(request);
  if (!ctx) return unauthorizedResponse();
  const parsed = movePartsSchema.safeParse(await readJson(request));
  if (!parsed.success) return badRequest("Ugyldig flytning", parsed.error.issues);
  try {
    return NextResponse.json(await moveParts(ctx.staff, parsed.data));
  } catch (err) {
    return transferErrorResponse(err, "Lageret kunne ikke flyttes");
  }
}
