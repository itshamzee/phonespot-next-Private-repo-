import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup, within } from "@testing-library/react";
import type { ScopeSlug } from "@/lib/auth/store-scope";
import type { OverviewRow } from "@/lib/stock/rules";
import { VarerList } from "../varer-list";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: () => {}, refresh: () => {} }),
  usePathname: () => "/admin/varer",
}));
vi.mock("../request-dialog", () => ({ RequestDialog: () => null }));

afterEach(cleanup);

const qty = (over: Partial<Record<ScopeSlug, number>>) =>
  ({ "vejle-kontor": 0, "vejle-gaagade": 0, esbjerg: 0, slagelse: 0, vejle: 0, webshop: 0, ...over }) as OverviewRow["qty"];

const row = (over: Partial<Record<ScopeSlug, number>>): OverviewRow => ({
  rowKey: "r1",
  kind: "sku",
  skuProductId: "p1",
  templateId: null,
  storage: null,
  grade: null,
  name: "Cover A",
  itemType: "tilbehoer",
  vatScheme: "regular",
  costPrice: 2500,
  price: 9900,
  priceMax: null,
  alwaysInStock: false,
  qty: qty(over),
  min: { "vejle-kontor": null, "vejle-gaagade": null, esbjerg: null, slagelse: null, vejle: null, webshop: null },
  inTransit: 0,
  ean: null,
  barcode: null,
  image: null,
  category: null,
});

const list = (r: OverviewRow, canSeeCost = false) =>
  render(
    <VarerList
      rows={[r]}
      total={1}
      page={1}
      perPage={50}
      q=""
      kun={false}
      mine="vejle-gaagade"
      canSeeCost={canSeeCost}
      filters={{ type: "", brand: "", model: "", category: "", inStock: false }}
      options={null}
    />,
  );

describe("VarerList", () => {
  it("viser telefonkortet med eget lager og henter fra butikken med mest", () => {
    list(row({ "vejle-gaagade": 1, "vejle-kontor": 2, slagelse: 5 }));
    const cards = within(screen.getByRole("list", { name: "Varer" }));
    expect(cards.getByText("Hos jer: 1")).toBeInTheDocument();
    expect(cards.getByText("Vejle Kontor 2")).toBeInTheDocument();
    expect(cards.getByText("Slagelse 5")).toBeInTheDocument();
    expect(cards.getByRole("button", { name: "Hent fra Slagelse" })).toBeInTheDocument();
    expect(cards.queryByText(/Kostpris/)).not.toBeInTheDocument();
    expect(screen.queryByText("Vejle (gammel)")).not.toBeInTheDocument();
  });

  it("skjuler den gamle Vejle-profil, også når der står noget på den, og viser kostpris til dem der må se den", () => {
    list(row({ vejle: 2 }), true);
    expect(screen.queryByText("Vejle (gammel)")).not.toBeInTheDocument();
    expect(within(screen.getByRole("list", { name: "Varer" })).getByText(/Kostpris 25 kr\./)).toBeInTheDocument();
  });
});
