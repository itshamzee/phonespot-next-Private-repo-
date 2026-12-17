/**
 * Julestemning på webshoppen 2026 (ejerønske 17/12-2026): stille snefald og nissehue på logoet.
 * Slukker af sig selv 27/12-2026 00:00 dansk tid. Ingen pris- eller tilbudsregler her.
 */
export const JUL = {
  endsAt: Date.parse("2026-12-27T00:00:00+01:00"),
} as const;

export function isJul(now: number = Date.now()): boolean {
  return now < JUL.endsAt;
}
