import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

import type { OverviewRow } from "@/lib/stock/rules";
import { RequestDialog } from "../request-dialog";

const row = {
  kind: "sku",
  skuProductId: "sku",
  name: "Skærm iPhone 13",
  alwaysInStock: false,
  qty: { "vejle-kontor": 4, "vejle-gaagade": 0, esbjerg: 0, slagelse: 1, vejle: 0, webshop: 0 },
} as unknown as OverviewRow;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("RequestDialog", () => {
  it("vælger butikken med flest og sender det valgte antal", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => new Response("{}", { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);
    render(<RequestDialog row={row} mine="esbjerg" onClose={() => {}} />);
    expect(screen.getByRole("button", { name: "Vejle Kontor · 4" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByRole("button", { name: "5" })).toBeNull();
    expect(screen.getByLabelText("Antal")).toHaveAttribute("inputmode", "numeric");
    fireEvent.click(screen.getByRole("button", { name: "3" }));
    fireEvent.click(screen.getByRole("button", { name: "Send anmodning" }));
    await screen.findByText("Sendt til Vejle Kontor. I får besked, når den er på vej.");
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({
      fromSlug: "vejle-kontor",
      toSlug: "esbjerg",
      note: null,
      lines: [{ skuProductId: "sku", qty: 3 }],
    });
  });
});
