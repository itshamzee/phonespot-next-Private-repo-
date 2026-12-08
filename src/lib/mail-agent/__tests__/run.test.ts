import { describe, it, expect } from "vitest";
import { decideAutoSend } from "@/lib/mail-agent/run";
import type { Assessment } from "@/lib/mail-agent/types";

const a: Assessment = {
  category: "ordre",
  needs_human: false,
  reason: "",
  summary: "",
  confidence: 0.9,
  draft: { subject: "s", body: "b" },
};

describe("decideAutoSend", () => {
  const base = { enabled: true, minConfidence: 0.85, autoSendMailboxes: ["info@phonespot.dk"], ackMailboxes: [], sortOnlyMailboxes: [] };
  const ctx = { mailbox: "info@phonespot.dk", customerOnlyAmounts: [] as number[] };

  it("is false by default (no categories enabled)", () => {
    expect(decideAutoSend(a, { ...base, autoSendCategories: [] }, ctx)).toBe(false);
  });

  it("is true only when category enabled, not needs_human, confident, and a draft exists", () => {
    const s = { ...base, autoSendCategories: ["ordre" as const] };
    expect(decideAutoSend(a, s, ctx)).toBe(true);
    expect(decideAutoSend({ ...a, needs_human: true }, s, ctx)).toBe(false);
    expect(decideAutoSend({ ...a, confidence: 0.8 }, s, ctx)).toBe(false);
    expect(decideAutoSend({ ...a, draft: null }, s, ctx)).toBe(false);
    expect(decideAutoSend({ ...a, category: "reparation" }, s, ctx)).toBe(false);
    expect(decideAutoSend(a, { ...s, enabled: false }, ctx)).toBe(false);
  });

  it("sender kun fra postkasser, der er slået til", () => {
    const s = { ...base, autoSendCategories: ["ordre" as const] };
    expect(decideAutoSend(a, s, { ...ctx, mailbox: "ha@phonespot.dk" })).toBe(false);
    expect(decideAutoSend(a, s, { ...ctx, mailbox: "INFO@phonespot.dk" })).toBe(true);
    expect(decideAutoSend(a, { ...s, autoSendMailboxes: [] }, ctx)).toBe(false);
  });

  it("sender aldrig et beløb, som kun kunden selv har skrevet", () => {
    const s = { ...base, autoSendCategories: ["ordre" as const] };
    expect(decideAutoSend(a, s, { ...ctx, customerOnlyAmounts: [500] })).toBe(false);
  });
});
