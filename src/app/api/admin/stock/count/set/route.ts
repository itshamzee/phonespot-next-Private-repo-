import { NextResponse } from "next/server";
import { requireStaffScope, unauthorizedResponse } from "@/lib/auth/store-scope-server";
import { resolveCountLocation, setCount } from "@/lib/stock/count";
import { setCountSchema } from "@/lib/stock/count-schemas";
import { badRequest, readJson, transferErrorResponse } from "@/lib/transfers/route-helpers";

/**
 * POST /api/admin/stock/count/set — sæt optalt antal.
 * Body: { productId, counted, note?, locationSlug? (kun ejeren; ignoreres for andre) }
 */
export async function POST(request: Request) {
  const ctx = await requireStaffScope(request);
  if (!ctx) return unauthorizedResponse();
  const parsed = setCountSchema.safeParse(await readJson(request));
  if (!parsed.success) return badRequest("Ugyldig optælling", parsed.error.issues);
  try {
    const { productId, counted, note, locationSlug } = parsed.data;
    const result = await setCount(ctx.staff, {
      productId,
      counted,
      note,
      locationSlug: resolveCountLocation(ctx.staff, locationSlug),
    });
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return transferErrorResponse(err, "Optællingen kunne ikke gemmes");
  }
}
