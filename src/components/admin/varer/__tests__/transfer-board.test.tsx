import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

import { ToastProvider } from "@/components/admin/ui/toast";
import type { Transfer, TransferLine } from "@/lib/transfers/types";
import { TransferBoard } from "../transfer-board";

const line = (over: Partial<TransferLine> = {}): TransferLine => ({
  id: "LN1",
  skuProductId: "sku",
  deviceId: null,
  templateId: null,
  storage: null,
  grade: null,
  description: "Skærm iPhone 13 (OEM)",
  qty: 2,
  sentQty: 0,
  receivedQty: 0,
  returnedQty: 0,
  codes: [],
  imei: null,
  senderQty: 4,
  ...over,
});

const transfer = (over: Partial<Transfer> = {}): Transfer => ({
  id: "T1",
  number: 7,
  status: "requested",
  from: { id: "k", slug: "vejle-kontor", name: "Vejle Kontor" },
  to: { id: "e", slug: "esbjerg", name: "Esbjerg" },
  note: null,
  requestedAt: "2026-12-23T11:20:00",
  requestedByName: "Welle",
  sentAt: null,
  sentByName: null,
  receivedAt: null,
  receivedByName: null,
  cancelledAt: null,
  cancelReason: null,
  cancelledByRequester: false,
  closedShort: false,
  lines: [line()],
  can: { send: true, receive: false, cancel: true },
  ...over,
});

const sent = (lines: TransferLine[]) =>
  transfer({ status: "sent", sentAt: "2026-12-23T12:00:00", lines, can: { send: false, receive: true, cancel: false } });

let calls: { url: string; body: unknown }[];

beforeEach(() => {
  calls = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      calls.push({ url, body: JSON.parse(String(init.body)) });
      return new Response("{}", { status: 200 });
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const board = (t: Transfer, mine: "vejle-kontor" | "esbjerg") =>
  render(
    <ToastProvider>
      <TransferBoard transfers={[t]} mine={mine} />
    </ToastProvider>,
  );
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

describe("afsenderens kort", () => {
  it("viser hvem, hvad og hvor mange vi har, og sender det hele med ét tryk", async () => {
    board(transfer(), "vejle-kontor");
    expect(screen.getByRole("heading", { name: "Til dig nu (1)" })).toBeTruthy();
    expect(screen.getByText("Esbjerg beder om")).toBeTruthy();
    expect(screen.getByText("2× Skærm iPhone 13 (OEM)")).toBeTruthy();
    expect(screen.getByText("I har: 4")).toBeTruthy();
    click("Send 2 stk.");
    await screen.findByText("Markeret som sendt. Læg den i pakken til Esbjerg.");
    expect(calls).toEqual([{ url: "/api/admin/transfers/T1/send", body: {} }]);
    click("Fortryd");
    await waitFor(() =>
      expect(calls[1]).toEqual({ url: "/api/admin/transfers/T1/cancel", body: { reason: "Fortrudt af afsender" } }),
    );
  });

  it("Kan ikke sende kræver en grund og sender den med", async () => {
    board(transfer(), "vejle-kontor");
    click("Kan ikke sende");
    const submit = screen.getByRole("button", { name: "Meld tilbage til Esbjerg" });
    expect(submit).toBeDisabled();
    click("Ikke på hylden");
    fireEvent.change(screen.getByLabelText("Note (valgfri)"), { target: { value: "bestilt" } });
    fireEvent.click(submit);
    await waitFor(() =>
      expect(calls).toEqual([{ url: "/api/admin/transfers/T1/cancel", body: { reason: "Ikke på hylden: bestilt" } }]),
    );
  });

  it("enheder sendes gennem dialogen, ikke med ét tryk", () => {
    board(transfer({ lines: [line({ skuProductId: null, deviceId: "d", qty: 1, senderQty: null })] }), "vejle-kontor");
    expect(screen.queryByRole("button", { name: /^Send \d/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Pak og send" })).toBeTruthy();
  });

  it("uden lager kan man ikke sende med ét tryk", () => {
    board(transfer({ lines: [line({ senderQty: 0 })] }), "vejle-kontor");
    expect(screen.queryByRole("button", { name: /^Send/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Kan ikke sende" })).toBeTruthy();
  });
});

describe("modtagerens kort", () => {
  it("Modtaget, alt er der modtager alt det resterende", async () => {
    board(sent([line({ sentQty: 2, receivedQty: 1 })]), "esbjerg");
    expect(screen.getByText("På vej fra Vejle Kontor")).toBeTruthy();
    expect(screen.getByText("1 af 2 modtaget")).toBeTruthy();
    click("Modtaget, alt er der");
    await waitFor(() =>
      expect(calls).toEqual([
        { url: "/api/admin/transfers/T1/receive", body: { lines: [{ lineId: "LN1", qty: 1 }], closeShort: false } },
      ]),
    );
  });

  it("enheder skal scannes", () => {
    board(sent([line({ skuProductId: null, deviceId: "d", qty: 1, sentQty: 1 })]), "esbjerg");
    expect(screen.queryByRole("button", { name: "Modtaget, alt er der" })).toBeNull();
    expect(screen.getByRole("button", { name: "Scan og modtag" })).toBeTruthy();
  });

  it("et afslag viser grunden og en vej videre", () => {
    board(
      transfer({ status: "cancelled", cancelReason: "Ikke på hylden", can: { send: false, receive: false, cancel: false } }),
      "esbjerg",
    );
    expect(screen.getByText("Vejle Kontor kan ikke sende: Ikke på hylden")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Prøv en anden butik" }).getAttribute("href")).toBe(
      `/admin/varer?q=${encodeURIComponent("Skærm iPhone 13 (OEM)")}`,
    );
  });
});
