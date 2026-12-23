import { NextResponse } from "next/server";
import { z } from "zod";
import { requireStaffScope, unauthorizedResponse } from "@/lib/auth/store-scope-server";
import { loadValuationList } from "@/lib/stock/valuation";
import { LIST_KINDS } from "@/lib/stock/valuation-core";
import { badRequest, transferErrorResponse } from "@/lib/transfers/route-helpers";

const schema = z.object({
  kind: z.enum(LIST_KINDS),
  locationSlug: z.string().max(40).optional(),
  type: z.enum(["accessory", "part"]).optional(),
  q: z.string().max(100).optional(),
  page: z.coerce.number().int().min(1).max(10_000).optional(),
});

/**
 * GET /api/admin/stock/valuation/list?kind=missing-cost|not-counted|drafts|differences
 *   &locationSlug=&type=accessory|part&q=&page=
 * Ejer kan vælge butik; en manager får altid sin egen. Alle andre: 403.
 */
export async function GET(request: Request) {
  const ctx = await requireStaffScope(request);
  if (!ctx) return unauthorizedResponse();
  const params = Object.fromEntries([...new URL(request.url).searchParams].filter(([, v]) => v !== ""));
  const parsed = schema.safeParse(params);
  if (!parsed.success) return badRequest("Ugyldig forespørgsel", parsed.error.issues);
  try {
    return NextResponse.json(await loadValuationList(ctx.staff, parsed.data), { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return transferErrorResponse(err, "Listen kunne ikke hentes");
  }
}
