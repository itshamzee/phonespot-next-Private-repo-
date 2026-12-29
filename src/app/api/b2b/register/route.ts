import { NextResponse } from "next/server";

/**
 * POST /api/b2b/register er lukket (29/12 2026).
 *
 * Den gamle rute oprettede et login uden at bekræfte e-mailen og koblede det
 * på en eksisterende kunde med samme e-mail. Dermed kunne enhver give sig selv
 * adgang til en andens ordrer. Siden /b2b/registrer viderestiller allerede til
 * /erhverv, så ruten bruges ikke. Ny erhvervstilmelding bygges med bekræftet
 * e-mail (se docs/superpowers/specs/2026-12-29-erhvervsaftale-design.md).
 */
export async function POST() {
  return NextResponse.json(
    { error: "Tilmelding til B2B er lukket. Skriv til os via phonespot.dk/erhverv." },
    { status: 410 },
  );
}
