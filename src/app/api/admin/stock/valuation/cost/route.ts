import { NextResponse } from "next/server";
import { z } from "zod";
import { requireStaffScope, unauthorizedResponse } from "@/lib/auth/store-scope-server";
import { setCostPrice } from "@/lib/stock/valuation";
import { badRequest, readJson, transferErrorResponse } from "@/lib/transfers/route-helpers";

const schema = z.object({
  productId: z.string().uuid(),
  costPriceOere: z.number().int().min(0).max(100_000_000),
});

/**
 * PATCH /api/admin/stock/valuation/cost { productId, costPriceOere }
 * Ejer eller manager (manager kun varer i egen butik).
 */
export async function PATCH(request: Request) {
  const ctx = await requireStaffScope(request);
  if (!ctx) return unauthorizedResponse();
  const parsed = schema.safeParse(await readJson(request));
  if (!parsed.success) return badRequest("Ugyldig kostpris", parsed.error.issues);
  try {
    return NextResponse.json(await setCostPrice(ctx.staff, parsed.data));
  } catch (err) {
    return transferErrorResponse(err, "Kostprisen kunne ikke gemmes");
  }
}
