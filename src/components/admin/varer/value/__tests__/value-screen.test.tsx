import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { buildSummary, type ValuationSnapshot } from "@/lib/stock/valuation-core";
import { ValueScreen } from "../value-screen";

const snapshot: ValuationSnapshot = {
  products: [
    {
      id: "glas",
      title: "Glas iPhone 17",
      ean: null,
      barcode: null,
      category: "accessory",
      subcategory: "screen_protector",
      repair_only: false,
      is_active: true,
      status: "published",
      always_in_stock: false,
      cost_price: null,
      selling_price: 9900,
      sale_price: null,
      attributes: {},
    },
  ],
  stock: [{ productId: "glas", slug: "slagelse", quantity: 4 }],
  counts: [],
  devices: [],
  staffNames: new Map(),
};

const summary = (isOwner: boolean) => buildSummary(snapshot, { isOwner, slugs: ["slagelse"] });

const listBody = {
  kind: "missing-cost",
  total: 1,
  page: 1,
  perPage: 50,
  rows: [
    { productId: "glas", title: "Glas iPhone 17", type: "accessory", code: null, quantity: 4, locations: [{ slug: "slagelse", label: "Slagelse", quantity: 4 }] },
  ],
};

function stubFetch() {
  const fetch = vi.fn(async (url: string, init?: RequestInit) => {
    const body = url.includes("/list") ? listBody : init?.method === "PATCH" ? { productId: "glas" } : summary(false);
    return new Response(JSON.stringify(body), { status: 200 });
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("ValueScreen", () => {
  it("gemmer en kostpris med komma som øre og kvitterer", async () => {
    const fetch = stubFetch();
    render(<ValueScreen initial={summary(false)} initialStore="alle" />);
    const input = await screen.findByLabelText("Indkøbspris for Glas iPhone 17");
    fireEvent.change(input, { target: { value: "24,50" } });
    fireEvent.blur(input);

    await screen.findByText("Gemt");
    const patch = fetch.mock.calls.find(([, init]) => init?.method === "PATCH")!;
    expect(JSON.parse(patch[1]!.body as string)).toEqual({ productId: "glas", costPriceOere: 2450 });
    // tallene hentes igen (lidt efter, så flere priser i træk giver én opdatering)
    await waitFor(() => expect(fetch.mock.calls.some(([url]) => url === "/api/admin/stock/valuation")).toBe(true), { timeout: 3000 });
  });

  it("sender ikke en ugyldig kostpris", async () => {
    const fetch = stubFetch();
    render(<ValueScreen initial={summary(false)} initialStore="alle" />);
    const input = await screen.findByLabelText("Indkøbspris for Glas iPhone 17");
    fireEvent.change(input, { target: { value: "abc" } });
    fireEvent.blur(input);
    expect(await screen.findByText("Skriv en indkøbspris i kroner, fx 24,50")).toBeInTheDocument();
    expect(fetch.mock.calls.every(([, init]) => init?.method !== "PATCH")).toBe(true);
  });

  it("advarer om manglende kostpris; kun ejeren har butiksfilter", () => {
    stubFetch();
    const { unmount } = render(<ValueScreen initial={summary(false)} initialStore="alle" />);
    expect(screen.getByRole("button", { name: "1 vare mangler pris" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Butik" })).not.toBeInTheDocument();
    unmount();
    render(<ValueScreen initial={buildSummary(snapshot, { isOwner: true, slugs: ["slagelse", "esbjerg"] })} initialStore="alle" />);
    expect(screen.getByRole("group", { name: "Butik" })).toBeInTheDocument();
  });

  it("viser hovedtallet med enheder og kroner pr. varetype, og henter ikke listen når serveren har sendt den", () => {
    const fetch = stubFetch();
    const priced: ValuationSnapshot = {
      ...snapshot,
      products: [{ ...snapshot.products[0], cost_price: 2500 }],
      devices: [{ slug: "slagelse", purchaseOere: 150000 }],
    };
    const s = buildSummary(priced, { isOwner: false, slugs: ["slagelse"] });
    render(<ValueScreen initial={s} initialStore="alle" initialList={{ kind: "missing-cost", total: 0, page: 1, perPage: 50, rows: [] }} />);
    expect(screen.getByText("1.600 kr.")).toBeInTheDocument();
    expect(screen.getByText("100 kr.")).toBeInTheDocument();
    expect(screen.getByText("1.500 kr.")).toBeInTheDocument();
    expect(screen.getByText("Alle varer på lager har en indkøbspris.")).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });
});
