import { NextResponse } from "next/server";
import { requireStaffScope, unauthorizedResponse } from "@/lib/auth/store-scope-server";
import { createDraftForCount, resolveCountLocation } from "@/lib/stock/count";
import { createDraftSchema } from "@/lib/stock/count-schemas";
import { badRequest, readJson, transferErrorResponse } from "@/lib/transfers/route-helpers";

/**
 * POST /api/admin/stock/count/create — opret en ukendt vare som kladde og tæl den op.
 * Body: { kind, title, code?, counted, locationSlug? (kun ejeren; ignoreres for andre) }
 * Varen udgives ikke og får ingen pris; ejeren gennemgår den bagefter.
 */
export async function POST(request: Request) {
  const ctx = await requireStaffScope(request);
  if (!ctx) return unauthorizedResponse();
  const parsed = createDraftSchema.safeParse(await readJson(request));
  if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? "Varen kan ikke oprettes", parsed.error.issues);
  try {
    const { kind, title, code, counted, locationSlug } = parsed.data;
    const result = await createDraftForCount(ctx.staff, {
      kind,
      title,
      code,
      counted,
      locationSlug: resolveCountLocation(ctx.staff, locationSlug),
    });
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return transferErrorResponse(err, "Varen kunne ikke oprettes");
  }
}
