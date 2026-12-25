import { describe, expect, it } from "vitest";
import { monthStart, shiftMonth, summarize, type SettlementLine } from "../settlement";

const line = (from: string, to: string, qty: number, unitCostOere: number | null): SettlementLine => ({
  transferNumber: 1,
  receivedAt: "2026-12-10T10:00:00Z",
  from,
  to,
  name: "Del",
  qty,
  unitCostOere,
});

describe("mellemregning", () => {
  it("summerer pr. retning og modregner begge veje", () => {
    const { pairs, net } = summarize([
      line("Vejle Kontor", "Slagelse", 2, 10000),
      line("Vejle Kontor", "Slagelse", 1, 5000),
      line("Slagelse", "Vejle Kontor", 1, 4000),
    ]);
    expect(pairs[0]).toEqual({ from: "Vejle Kontor", to: "Slagelse", units: 3, valueOere: 25000, missingCostUnits: 0 });
    expect(net).toEqual([{ debtor: "Slagelse", creditor: "Vejle Kontor", amountOere: 21000 }]);
  });

  it("tæller varer uden indkøbspris for sig og lader dem ude af beløbet", () => {
    const { pairs, net } = summarize([line("Esbjerg", "Slagelse", 3, null), line("Esbjerg", "Slagelse", 1, 2000)]);
    expect(pairs[0]).toMatchObject({ units: 4, valueOere: 2000, missingCostUnits: 3 });
    expect(net[0].amountOere).toBe(2000);
  });

  it("måneden begynder ved dansk midnat, også i sommertid", () => {
    expect(monthStart("2026-12").toISOString()).toBe("2026-11-30T23:00:00.000Z");
    expect(monthStart("2026-07").toISOString()).toBe("2026-06-30T22:00:00.000Z");
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
  });
});

describe("månedsmailen", () => {
  it("siger hvem der skylder hvem og nævner varer uden indkøbspris", async () => {
    const { buildSettlementMail } = await import("@/lib/email/transfer-settlement");
    const lines = [line("Vejle Kontor", "Slagelse", 2, 10000), line("Vejle Kontor", "Slagelse", 1, null)];
    const mail = buildSettlementMail({ month: "2026-12", lines, ...summarize(lines) });
    expect(mail.subject).toBe("Mellemregning for december 2026");
    expect(mail.text).toContain("Slagelse skylder Vejle Kontor 200 kr.");
    expect(mail.text).toContain("1 stk. uden indkøbspris");
  });

  it("en måned uden flytninger giver en kort besked", async () => {
    const { buildSettlementMail } = await import("@/lib/email/transfer-settlement");
    const mail = buildSettlementMail({ month: "2026-11", lines: [], pairs: [], net: [] });
    expect(mail.text).toContain("ikke flyttet varer");
  });
});
