import { NextResponse } from "next/server";
import { requireStaffScope, unauthorizedResponse } from "@/lib/auth/store-scope-server";
import { attachBarcode } from "@/lib/stock/count";
import { attachBarcodeSchema } from "@/lib/stock/count-schemas";
import { badRequest, readJson, transferErrorResponse } from "@/lib/transfers/route-helpers";

/** POST /api/admin/stock/count/barcode — gem en scannet kode som varens EAN. Body: { productId, code } */
export async function POST(request: Request) {
  const ctx = await requireStaffScope(request);
  if (!ctx) return unauthorizedResponse();
  const parsed = attachBarcodeSchema.safeParse(await readJson(request));
  if (!parsed.success) return badRequest("Koden kan ikke gemmes", parsed.error.issues);
  try {
    return NextResponse.json(await attachBarcode(parsed.data.productId, parsed.data.code));
  } catch (err) {
    return transferErrorResponse(err, "Koden kunne ikke gemmes");
  }
}
