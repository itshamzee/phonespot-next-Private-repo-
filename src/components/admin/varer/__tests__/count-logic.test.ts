import { describe, expect, it } from "vitest";
import type { CountCandidate } from "@/lib/stock/count";
import {
  EMPTY_ENTRY,
  countedToday,
  dayLabel,
  isLargeDifference,
  matchesCode,
  pressDelete,
  pressDigit,
  pressPlusOne,
  totalToSave,
} from "../count/count-logic";

const typeKeys = (...digits: string[]) => digits.reduce(pressDigit, EMPTY_ENTRY);

describe("taltastaturet", () => {
  it("skriver cifre uden foranstillet nul", () => {
    expect(typeKeys("2", "7").digits).toBe("27");
    expect(typeKeys("0", "3").digits).toBe("3");
    expect(typeKeys("0").digits).toBe("0");
  });

  it("sletter og lægger én til", () => {
    expect(pressDelete(typeKeys("1", "2")).digits).toBe("1");
    expect(pressDelete(EMPTY_ENTRY).digits).toBe("");
    expect(pressPlusOne(EMPTY_ENTRY).digits).toBe("1");
    expect(pressPlusOne(typeKeys("9")).digits).toBe("10");
  });

  it("lader et ciffer erstatte et tal fra +1 eller scanning", () => {
    expect(pressDigit(pressPlusOne(typeKeys("4")), "8").digits).toBe("8");
    expect(pressDigit({ digits: "3", replace: true }, "1").digits).toBe("1");
  });

  it("går ikke over 100.000", () => {
    expect(typeKeys("1", "0", "0", "0", "0", "0", "0").digits).toBe("100000");
  });
});

describe("store forskelle", () => {
  it.each([
    [2, 30, true],
    [2, 11, true],
    [2, 10, false],
    [3, 15, false],
    [0, 500, false],
    [10, 0, true],
    [9, 0, false],
  ])("%i -> %i", (previous, counted, expected) => {
    expect(isLargeDifference(previous, counted)).toBe(expected);
  });

  it("lægger til det registrerede antal", () => {
    expect(totalToSave(2, 3, "add")).toBe(5);
    expect(totalToSave(2, 3, "replace")).toBe(2);
    expect(totalToSave(2, 3, null)).toBe(2);
  });
});

describe("dato og koder", () => {
  const now = new Date("2026-12-23T10:00:00Z");

  it("bruger dansk dato", () => {
    // 23.30 UTC den 22. er allerede den 23. i Danmark.
    const last = { countedQty: 1, previousQty: 0, staffName: null, createdAt: "2026-12-22T23:30:00Z" };
    expect(countedToday(last, now)).toBe(true);
    expect(dayLabel("2026-12-22T12:00:00Z", now)).toBe("i går");
    expect(dayLabel("2026-12-12T12:00:00Z", now)).toBe("d. 12/12");
  });

  it("genkender samme vare på tværs af UPC-A og EAN-13", () => {
    const item = { ean: "0012345678905", barcode: null, productNumber: "Ab-1" } as CountCandidate;
    expect(matchesCode(item, [], "012345678905")).toBe(true);
    expect(matchesCode(item, [], "AB-1")).toBe(true);
    expect(matchesCode(item, ["999"], "999")).toBe(true);
    expect(matchesCode(item, [], "111")).toBe(false);
  });
});
