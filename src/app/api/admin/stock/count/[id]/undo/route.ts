import { NextResponse } from "next/server";
import { z } from "zod";
import { requireStaffScope, unauthorizedResponse } from "@/lib/auth/store-scope-server";
import { undoCount } from "@/lib/stock/count";
import { transferErrorResponse } from "@/lib/transfers/route-helpers";

/** POST /api/admin/stock/count/:id/undo — fortryd en optælling (egen butik; ejeren alle). */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireStaffScope(request);
  if (!ctx) return unauthorizedResponse();
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Optællingen findes ikke" }, { status: 404 });
  }
  try {
    return NextResponse.json(await undoCount(ctx.staff, id));
  } catch (err) {
    return transferErrorResponse(err, "Optællingen kunne ikke fortrydes");
  }
}
