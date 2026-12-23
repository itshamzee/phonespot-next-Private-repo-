// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ client: null as unknown }));
const send = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase/client", () => ({ createServerClient: () => state.client }));
vi.mock("@/lib/email/resend", () => ({ resend: { emails: { send } } }));

import { createFakeDb } from "@/test/fake-supabase";
import { resetLocationCache } from "@/lib/auth/store-scope-server";
import { notifyTransferRequested } from "../transfer-request";

function setup(fromSlug: string) {
  resetLocationCache();
  state.client = createFakeDb({
    locations: [
      { id: "F", name: fromSlug, type: "store", slug: fromSlug },
      { id: "E", name: "Esbjerg", type: "store", slug: "esbjerg" },
    ],
    stock_transfers: [{ id: "T1", from_location_id: "F", to_location_id: "E", note: null }],
    stock_transfer_lines: [{ transfer_id: "T1", description: "Skærm iPhone 13", qty: 2 }],
  }).client;
  send.mockReset().mockResolvedValue({ error: null });
}

describe("notifyTransferRequested", () => {
  it("skriver til afsenderbutikkens postkasse; Vejle Kontor bruger Vejles", async () => {
    setup("vejle-kontor");
    await notifyTransferRequested("T1");
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({ to: "vejle@phonespot.dk", subject: "Esbjerg beder om varer" }),
    );
    expect(send.mock.calls[0][0].text).toContain("2× Skærm iPhone 13");
    expect(send.mock.calls[0][0].bcc).toBeUndefined();
  });

  it("sender intet til webshoppen", async () => {
    setup("webshop");
    await notifyTransferRequested("T1");
    expect(send).not.toHaveBeenCalled();
  });

  it("kaster aldrig", async () => {
    setup("slagelse");
    send.mockRejectedValue(new Error("nede"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(notifyTransferRequested("T1")).resolves.toBeUndefined();
  });
});
