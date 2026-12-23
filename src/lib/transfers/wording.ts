import type { Transfer } from "./types";

/** Hurtigvalg når afsenderen ikke kan sende. */
export const DECLINE_REASONS = ["Ikke på hylden", "Skal selv bruge den", "Defekt"] as const;
/** Gemmes i cancel_reason, når den, der anmodede, selv fortryder. */
export const WITHDRAWN_REASON = "Fortrudt af anmoder";
/** Gemmes i cancel_reason, når afsenderen fortryder en afsendelse. */
export const UNDONE_REASON = "Fortrudt af afsender";

/** Hvorfor en overførsel er annulleret, set fra de to butikker. */
export type CancelKind = "withdrawn" | "undone" | "declined";

export function cancelKind(t: { cancelReason: string | null; cancelledByRequester: boolean }): CancelKind {
  if (t.cancelReason === UNDONE_REASON) return "undone";
  if (t.cancelReason === WITHDRAWN_REASON || t.cancelledByRequester) return "withdrawn";
  return "declined";
}

/** Linjen den anmodende butik får, når den anden butik siger nej. */
export function declinedText(fromName: string, t: { cancelReason: string | null; cancelledByRequester: boolean }): string {
  if (cancelKind(t) === "undone") return `${fromName} fortrød afsendelsen`;
  return t.cancelReason ? `${fromName} kan ikke sende: ${t.cancelReason}` : `${fromName} kan ikke sende`;
}

/** Søgning i varelisten efter samme vare (uden "· Grade A"). */
export function searchHref(t: Pick<Transfer, "lines">): string {
  const first = t.lines[0]?.description.split(" · ")[0] ?? "";
  return first ? `/admin/varer?q=${encodeURIComponent(first)}` : "/admin/varer";
}

/** "2× USB-C kabel 1 m"; uden antal, når der er én. */
export function lineText(description: string, qty: number): string {
  return qty > 1 ? `${qty}× ${description}` : description;
}
