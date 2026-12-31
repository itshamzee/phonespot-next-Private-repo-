import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireStaffScope, unauthorizedResponse } from "@/lib/auth/store-scope-server";
import { resolveCountLocation } from "@/lib/stock/count";
import { supplierCountSchema } from "@/lib/stock/count-schemas";
import { createFromSupplierForCount, previewSupplierForCount } from "@/lib/stock/count-supplier";
import { badRequest, readJson, transferErrorResponse } from "@/lib/transfers/route-helpers";

/**
 * POST /api/admin/stock/count/supplier — en stregkode vi ikke kender, slås op hos leverandørerne.
 *   { action: "preview", code }                              → varen som leverandøren beskriver den, eller { found: false }
 *   { action: "create", code, price, counted, locationSlug? } → opretter varen på webshoppen og tæller den op
 * Alle medarbejdere (ikke praktikanter), egen butik.
 */
export const maxDuration = 60;

export async function POST(request: Request) {
  const ctx = await requireStaffScope(request);
  if (!ctx) return unauthorizedResponse();
  const parsed = supplierCountSchema.safeParse(await readJson(request));
  if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? "Ugyldigt opslag", parsed.error.issues);
  const input = parsed.data;
  try {
    if (input.action === "preview") {
      return NextResponse.json(await previewSupplierForCount(ctx.staff, input.code), { headers: { "Cache-Control": "no-store" } });
    }
    const result = await createFromSupplierForCount(ctx.staff, {
      code: input.code,
      price: input.price,
      counted: input.counted,
      locationSlug: resolveCountLocation(ctx.staff, input.locationSlug),
    });
    revalidatePath("/tilbehoer", "layout");
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return transferErrorResponse(err, "Varen kunne ikke oprettes");
  }
}
