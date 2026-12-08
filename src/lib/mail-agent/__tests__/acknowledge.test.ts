import { describe, expect, it } from "vitest";
import { ACK_STAFF_NAME, acknowledgementBody, serviceWindow, shouldAcknowledge, type AckDecisionInput } from "@/lib/mail-agent/acknowledge";
import { buildInboxRows } from "@/lib/inquiries/inbox";

const hours = { weekdays: "10:00 – 17:30", saturday: "10:00 – 15:00", sunday: "10:00 – 15:00" };

// December = vintertid: dansk tid er UTC+1.
const at = (iso: string) => new Date(iso);

describe("serviceWindow", () => {
  it("er åben midt på en hverdag", () => {
    expect(serviceWindow(hours, at("2026-12-08T11:00:00Z"))).toEqual({ open: true, next: null });
  });

  it("før åbningstid: svarer i dag", () => {
    expect(serviceWindow(hours, at("2026-12-08T06:30:00Z"))).toEqual({ open: false, next: "i dag fra kl. 10.00" });
  });

  it("efter lukketid: svarer i morgen", () => {
    expect(serviceWindow(hours, at("2026-12-08T17:00:00Z"))).toEqual({ open: false, next: "i morgen fra kl. 10.00" });
  });

  it("lukker kl. 15 i weekenden", () => {
    expect(serviceWindow(hours, at("2026-12-12T14:30:00Z")).open).toBe(false);
    expect(serviceWindow(hours, at("2026-12-12T13:30:00Z")).open).toBe(true);
  });

  it("springer en lukket dag over", () => {
    const closedSunday = { weekdays: "10:00 – 17:30", saturday: "10:00 – 15:00", sunday: "Lukket" };
    expect(serviceWindow(closedSunday, at("2026-12-12T16:00:00Z"))).toEqual({ open: false, next: "på mandag fra kl. 10.00" });
  });
});

describe("acknowledgementBody", () => {
  it("lover svar inden for åbningstiden, typisk 2 timer, når der er åbent", () => {
    const body = acknowledgementBody({ hours, phone: "+45 61 10 00 48", now: at("2026-12-08T11:00:00Z") });
    expect(body).toContain("inden for åbningstiden, typisk inden for 2 timer");
    expect(body).toContain("61 10 00 48");
    expect(body).not.toContain("+45");
  });

  it("siger hvornår vi svarer, når der er lukket", () => {
    const body = acknowledgementBody({ hours, phone: "+45 61 10 00 48", now: at("2026-12-08T20:00:00Z") });
    expect(body).toContain("svarer i morgen fra kl. 10.00");
    expect(body).not.toContain("2 timer");
  });

  it("har ingen hilsen: den lægger skabelonen på", () => {
    const body = acknowledgementBody({ hours, phone: "+45 61 10 00 48", now: at("2026-12-08T11:00:00Z") });
    expect(body.startsWith("Tak for din henvendelse.")).toBe(true);
    expect(body).not.toMatch(/^Hej/);
  });
});

describe("shouldAcknowledge", () => {
  const settings = {
    enabled: true,
    autoSendCategories: [],
    minConfidence: 0.85,
    autoSendMailboxes: [],
    ackMailboxes: ["info@phonespot.dk"],
    sortOnlyMailboxes: [],
  };
  const base: AckDecisionInput = {
    settings,
    mailbox: "info@phonespot.dk",
    category: "reparation",
    newThread: true,
    autoSent: false,
    fromEmail: "kunde@gmail.com",
    subject: "Skærm i stykker",
    listUnsubscribe: false,
  };

  it("kvitterer for en ny kundehenvendelse i en postkasse, der er slået til", () => {
    expect(shouldAcknowledge(base)).toBe(true);
  });

  it("er slået fra som standard og i andre postkasser", () => {
    expect(shouldAcknowledge({ ...base, settings: { ...settings, ackMailboxes: [] } })).toBe(false);
    expect(shouldAcknowledge({ ...base, mailbox: "ha@phonespot.dk" })).toBe(false);
    expect(shouldAcknowledge({ ...base, settings: { ...settings, enabled: false } })).toBe(false);
  });

  it("kvitterer ikke, når assistenten selv har svaret, eller tråden er i gang", () => {
    expect(shouldAcknowledge({ ...base, autoSent: true })).toBe(false);
    expect(shouldAcknowledge({ ...base, newThread: false })).toBe(false);
  });

  it("kvitterer ikke til leverandører, nyhedsbreve, maskiner og autosvar", () => {
    expect(shouldAcknowledge({ ...base, category: "leverandoer_b2b" })).toBe(false);
    expect(shouldAcknowledge({ ...base, category: "nyhedsbrev_spam" })).toBe(false);
    expect(shouldAcknowledge({ ...base, listUnsubscribe: true })).toBe(false);
    expect(shouldAcknowledge({ ...base, fromEmail: "no-reply@postnord.dk" })).toBe(false);
    expect(shouldAcknowledge({ ...base, fromEmail: "mailer-daemon@one.com" })).toBe(false);
    expect(shouldAcknowledge({ ...base, subject: "Automatic reply: Skærm" })).toBe(false);
    expect(shouldAcknowledge({ ...base, subject: "Autosvar: ferie" })).toBe(false);
    expect(shouldAcknowledge({ ...base, fromEmail: "vejle@phonespot.dk" })).toBe(false);
  });
});

describe("kvitteringen i kundecenteret", () => {
  it("skjuler ikke kundens besked og gør ikke tråden besvaret", () => {
    const rows = buildInboxRows(
      [{ id: "q1", name: "Kunde", subject: "Skærm", message: null, status: "ny", channel: "email" } as never],
      [
        { inquiry_id: "q1", sender: "staff", staff_name: ACK_STAFF_NAME, body: "Tak for din henvendelse.", created_at: "2026-12-08T10:01:00Z" },
        { inquiry_id: "q1", sender: "customer", body: "Min skærm er gået i stykker", created_at: "2026-12-08T10:00:00Z" },
      ],
      [],
    );
    expect(rows[0].preview).toContain("Min skærm");
    expect(rows[0].customerLast).toBe(true);
    expect(rows[0].status).toBe("ny");
  });
});
