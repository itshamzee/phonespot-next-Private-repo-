import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { EMPTY_NOTICES } from "@/lib/transfers/notices";
import { RequestBanner, waitedFor } from "../request-banner";

const NOW = Date.parse("2026-12-28T12:00:00Z");
const request = { id: "1", from: "Vejle Kontor", to: "Esbjerg", summary: "2× Skærm iPhone 13", requestedAt: "2026-12-28T09:00:00Z" };
const notices = { ...EMPTY_NOTICES, toSend: 1, requests: [request] };
const show = (n: typeof notices | undefined, pathname = "/admin") => render(<RequestBanner notices={n} pathname={pathname} now={() => NOW} />);

afterEach(cleanup);

describe("RequestBanner", () => {
  it("bliver stående med hvem, hvad og hvor længe", () => {
    show(notices);
    expect(screen.getByRole("alert")).toHaveTextContent("Esbjerg beder Vejle Kontor om 2× Skærm iPhone 13");
    expect(screen.getByRole("alert")).toHaveTextContent("Har ventet i 3 timer");
    expect(screen.getByRole("link", { name: "Se og svar" })).toHaveAttribute("href", "/admin/varer/overforsler");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("samler flere anmodninger", () => {
    show({ ...notices, toSend: 3 });
    expect(screen.getByRole("alert")).toHaveTextContent("3 anmodninger om varer venter på svar");
  });

  it("er væk, når intet venter, og på overførselssiden", () => {
    show(undefined);
    show({ ...notices, toSend: 0, requests: [] });
    show(notices, "/admin/varer/overforsler");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("skriver ventetiden kort", () => {
    expect(waitedFor("2026-12-28T11:59:30Z", NOW)).toBe("lige nu");
    expect(waitedFor("2026-12-28T11:20:00Z", NOW)).toBe("40 min.");
    expect(waitedFor("2026-12-26T11:00:00Z", NOW)).toBe("2 dage");
  });
});
