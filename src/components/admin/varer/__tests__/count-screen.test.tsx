import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent, within, waitFor } from "@testing-library/react";
import type { CountCandidate } from "@/lib/stock/count";
import { CountScreen } from "../count/count-screen";

const location = { slug: "vejle-gaagade" as const, label: "Vejle Gågade" };

function candidate(id: string, title: string, ean: string, over: Partial<CountCandidate> = {}): CountCandidate {
  return {
    id,
    title,
    itemType: "accessory",
    ean,
    barcode: null,
    productNumber: null,
    image: null,
    quantity: 0,
    reserved: 0,
    others: [
      { slug: "vejle-kontor", label: "Vejle Kontor", quantity: 4 },
      { slug: "esbjerg", label: "Esbjerg", quantity: 0 },
      { slug: "slagelse", label: "Slagelse", quantity: 1 },
    ],
    lastCount: null,
    costPrice: null,
    ...over,
  };
}

const api = {
  byCode: {} as Record<string, CountCandidate[]>,
  byName: [] as CountCandidate[],
  setResponses: [] as Array<{ status: number; body: unknown } | "offline">,
  calls: [] as Array<{ url: string; body: { productId?: string; counted?: number; code?: string; locationSlug?: string } | null }>,
};

const json = (data: unknown, status = 200) =>
  Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(data) } as Response);

beforeEach(() => {
  api.byCode = {};
  api.byName = [];
  api.setResponses = [];
  api.calls = [];
  vi.stubGlobal(
    "fetch",
    vi.fn((input: string, init?: RequestInit) => {
      const url = new URL(String(input), "http://test");
      const body = init?.body ? JSON.parse(String(init.body)) : null;
      api.calls.push({ url: url.pathname, body });
      if (url.pathname.endsWith("/progress")) {
        return json({ location, countedToday: 27, countedTotal: 90, recent: [] });
      }
      if (url.pathname.endsWith("/lookup")) {
        const code = url.searchParams.get("code");
        const candidates = code ? (api.byCode[code] ?? []) : api.byName;
        return json({ location, canSeeCost: false, candidates, truncated: false });
      }
      if (url.pathname.endsWith("/set")) {
        const next = api.setResponses.shift();
        if (next === "offline") return Promise.reject(new TypeError("offline"));
        if (next) return json(next.body, next.status);
        return json({ countId: "c1", previousQty: 0, countedQty: body.counted, delta: body.counted, location }, 201);
      }
      if (url.pathname.endsWith("/create")) {
        return json({ countId: "c7", previousQty: 0, countedQty: body.counted, delta: body.counted, location, productId: "p7", title: body.title }, 201);
      }
      if (url.pathname.endsWith("/supplier")) {
        if (body.action === "preview") {
          return json(
            body.code === "8719273492147"
              ? { found: true, supplier: "NT Mobiel", title: "Tuniq Skintouch cover til iPhone 17 Pro Max, grå", image: null, suggestedPrice: 19900, costPrice: null, unknownModels: [] }
              : { found: false },
          );
        }
        return json({ countId: "c9", previousQty: 0, countedQty: body.counted, delta: body.counted, location, productId: "p9", title: "Tuniq Skintouch cover til iPhone 17 Pro Max, grå" }, 201);
      }
      if (url.pathname.endsWith("/barcode")) return json({ productId: body.productId, ean: body.code });
      return json({ countId: "c1", previousQty: 0, countedQty: 0, delta: 0 });
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const field = () => screen.getByLabelText("Scan stregkode") as HTMLInputElement;

function scan(code: string) {
  fireEvent.change(field(), { target: { value: code } });
  fireEvent.submit(field().closest("form")!);
}

function press(...keys: string[]) {
  const pad = screen.getByRole("group", { name: "Taltastatur" });
  for (const key of keys) fireEvent.click(within(pad).getByRole("button", { name: key }));
}

const sets = () => api.calls.filter((c) => c.url.endsWith("/set")).map((c) => c.body);
const heading = (name: string) => screen.findByRole("heading", { name });

function setup() {
  api.byCode = {
    "111111": [candidate("p1", "Cover A", "111111")],
    "222222": [candidate("p2", "Cover B", "222222")],
  };
  render(<CountScreen location={location} canSwitch={false} />);
}

describe("Optælling", () => {
  it("viser varen med tomt antal og gemmer det tastede", async () => {
    setup();
    expect(await screen.findByText("27 varer talt i dag")).toBeInTheDocument();
    expect(field()).toHaveFocus();
    expect(field()).toHaveAttribute("inputmode", "none");

    scan("111111");
    await heading("Cover A");
    expect(screen.getByText("Vejle Kontor 4 · Esbjerg 0 · Slagelse 1")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Gem" })).toBeDisabled();

    press("3");
    fireEvent.click(screen.getByRole("button", { name: "Gem 3" }));
    expect(await screen.findByText("Gemt: 3 stk. Cover A")).toBeInTheDocument();
    expect(sets()).toEqual([{ productId: "p1", counted: 3, locationSlug: "vejle-gaagade" }]);
    expect(screen.getByText("Scan den næste vare")).toBeInTheDocument();
    expect(field()).toHaveFocus();
  });

  it("siger ingen på lager ved 0", async () => {
    setup();
    scan("111111");
    await heading("Cover A");
    press("0");
    expect(screen.getByRole("button", { name: "Gem 0 (ingen på lager)" })).toBeEnabled();
  });

  it("gemmer den nuværende vare, før den næste scanning slås op", async () => {
    setup();
    scan("111111");
    await heading("Cover A");
    press("1", "2");
    scan("222222");
    await heading("Cover B");
    expect(sets()).toEqual([{ productId: "p1", counted: 12, locationSlug: "vejle-gaagade" }]);
    const order = api.calls.map((c) => c.url.split("/").pop()).filter((n) => n === "set" || n === "lookup");
    expect(order).toEqual(["lookup", "set", "lookup"]);
  });

  it("skifter bare vare, når der ikke er tastet noget", async () => {
    setup();
    scan("111111");
    await heading("Cover A");
    scan("222222");
    await heading("Cover B");
    expect(sets()).toEqual([]);
  });

  it("tæller 1 op for hver scanning, når der tælles ved at scanne", async () => {
    setup();
    fireEvent.click(screen.getByRole("switch", { name: "Tæl ved at scanne" }));
    scan("111111");
    await heading("Cover A");
    scan("111111");
    scan("111111");
    expect(await screen.findByRole("button", { name: "Gem 3" })).toBeInTheDocument();
    scan("222222");
    await heading("Cover B");
    expect(sets()).toEqual([{ productId: "p1", counted: 3, locationSlug: "vejle-gaagade" }]);
    expect(api.calls.filter((c) => c.url.endsWith("/lookup"))).toHaveLength(2);
  });

  it("kræver et valg, når varen allerede er talt i dag, og lægger til", async () => {
    setup();
    const lastCount = { countedQty: 3, previousQty: 0, createdAt: new Date().toISOString(), staffName: "Welle Hansen" };
    api.byCode["111111"] = [candidate("p1", "Cover A", "111111", { quantity: 3, lastCount })];
    scan("111111");
    await heading("Cover A");
    expect(screen.getByText("Du har allerede talt den: 3 stk.")).toBeInTheDocument();
    expect(screen.getByText("Talt i dag af Welle: 3")).toBeInTheDocument();

    press("2");
    fireEvent.click(screen.getByRole("button", { name: "Gem 2" }));
    expect(await screen.findByText("Vælg Læg til eller Ret tallet for at gemme.")).toBeInTheDocument();
    expect(sets()).toEqual([]);

    fireEvent.click(screen.getByRole("button", { name: "Læg til" }));
    fireEvent.click(screen.getByRole("button", { name: "Gem 5" }));
    await screen.findByText("Gemt: 5 stk. Cover A");
    expect(sets()).toEqual([{ productId: "p1", counted: 5, locationSlug: "vejle-gaagade" }]);
  });

  it("retter tallet og fortsætter med den ventende scanning", async () => {
    setup();
    const lastCount = { countedQty: 3, previousQty: 0, createdAt: new Date().toISOString(), staffName: null };
    api.byCode["111111"] = [candidate("p1", "Cover A", "111111", { quantity: 3, lastCount })];
    scan("111111");
    await heading("Cover A");
    press("4");
    scan("222222");
    await screen.findByText("Vælg Læg til eller Ret tallet for at gemme.");
    fireEvent.click(screen.getByRole("button", { name: "Ret tallet" }));
    await heading("Cover B");
    expect(sets()).toEqual([{ productId: "p1", counted: 4, locationSlug: "vejle-gaagade" }]);
  });

  it("spørger ved stor forskel", async () => {
    setup();
    api.byCode["111111"] = [candidate("p1", "Cover A", "111111", { quantity: 2 })];
    scan("111111");
    await heading("Cover A");
    press("3", "0");
    fireEvent.click(screen.getByRole("button", { name: "Gem 30" }));
    expect(await screen.findByText("Der stod 2, du har talt 30. Er det rigtigt?")).toBeInTheDocument();
    expect(sets()).toEqual([]);

    fireEvent.click(screen.getByRole("button", { name: "Ret" }));
    press("3");
    fireEvent.click(screen.getByRole("button", { name: "Gem 3" }));
    await screen.findByText("Gemt: 3 stk. Cover A");

    scan("111111");
    await heading("Cover A");
    press("4", "0");
    fireEvent.click(screen.getByRole("button", { name: "Gem 40" }));
    fireEvent.click(await screen.findByRole("button", { name: "Ja, gem 40" }));
    await screen.findByText("Gemt: 40 stk. Cover A");
    expect(sets().map((s) => s?.counted)).toEqual([3, 40]);
  });

  it("beholder tallet, når der ikke er net, og prøver igen", async () => {
    setup();
    api.setResponses = ["offline"];
    scan("111111");
    await heading("Cover A");
    press("7");
    scan("222222");
    expect(await screen.findByText("Ikke gemt. Tjek nettet.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Gem 7" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Prøv igen" }));
    await heading("Cover B");
    expect(sets()).toHaveLength(2);
  });

  it("viser serverens besked, når antallet er lavere end det reserverede", async () => {
    setup();
    const error = "2 stk. er reserveret til reparationssager. Antallet kan ikke være lavere.";
    api.setResponses = [{ status: 409, body: { error, code: "stock_below_reserved" } }];
    scan("111111");
    await heading("Cover A");
    press("1");
    fireEvent.click(screen.getByRole("button", { name: "Gem 1" }));
    expect(await screen.findByText(error)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Prøv igen" })).not.toBeInTheDocument();
  });

  it("kobler en ukendt stregkode til en vare fundet på navn", async () => {
    setup();
    api.byName = [candidate("p9", "Oplader 20W", "", { ean: null, quantity: 1 })];
    scan("999999");
    expect(await screen.findByText("Stregkoden kendes ikke")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Find varen på navn" }));
    fireEvent.change(screen.getByLabelText("Søg på navn"), { target: { value: "oplader" } });
    fireEvent.click(await screen.findByRole("button", { name: /Oplader 20W.*Hos jer: 1/ }));
    await heading("Oplader 20W");
    expect(api.calls.find((c) => c.url.endsWith("/barcode"))?.body).toEqual({ productId: "p9", code: "999999" });
    await waitFor(() => expect(field()).toHaveFocus());
  });

  it("opretter en ukendt vare som kladde og tæller den op", async () => {
    setup();
    scan("999999");
    fireEvent.click(await screen.findByRole("button", { name: "Opret ny vare" }));
    fireEvent.click(screen.getByRole("button", { name: "Cover" }));
    fireEvent.change(screen.getByLabelText("Navn, som det står på pakken"), { target: { value: "Sort cover" } });
    fireEvent.change(screen.getByLabelText("Hvor mange har du talt?"), { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: "Gem 2" }));
    expect(await screen.findByText("Gemt: 2 stk. Sort cover")).toBeInTheDocument();
    expect(api.calls.find((c) => c.url.endsWith("/create"))?.body).toEqual({
      kind: "cover",
      title: "Sort cover",
      code: "999999",
      counted: 2,
      locationSlug: "vejle-gaagade",
    });
    expect(api.calls.some((c) => c.url === "/api/admin/products")).toBe(false);
    await waitFor(() => expect(field()).toHaveFocus());
  });

  it("henter en ukendt stregkode hos leverandøren og beder kun om pris og antal", async () => {
    setup();
    scan("8719273492147");
    expect(await screen.findByText("Tuniq Skintouch cover til iPhone 17 Pro Max, grå")).toBeInTheDocument();
    expect(screen.getByText("Ny vare · fundet hos NT Mobiel")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "199 kr." })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "149 kr." }));
    fireEvent.change(screen.getByLabelText("Hvor mange har du talt?"), { target: { value: "6" } });
    fireEvent.click(screen.getByRole("button", { name: "Gem 6" }));
    expect(await screen.findByText("Gemt: 6 stk. Tuniq Skintouch cover til iPhone 17 Pro Max, grå")).toBeInTheDocument();
    expect(api.calls.filter((c) => c.url.endsWith("/supplier")).at(-1)?.body).toEqual({
      action: "create",
      code: "8719273492147",
      price: 14900,
      counted: 6,
      locationSlug: "vejle-gaagade",
    });
  });

  it("tager ikke en scannet stregkode som antal på en ny leverandørvare", async () => {
    setup();
    scan("8719273492147");
    const qty = await screen.findByLabelText("Hvor mange har du talt?");
    fireEvent.change(qty, { target: { value: "8719273493427" } });
    expect(qty).toHaveValue("");
    expect(screen.getByText("Gem denne vare, før du scanner den næste.")).toBeInTheDocument();
  });

  it("viser den manuelle vej, når leverandøren ikke kender koden", async () => {
    setup();
    scan("5701234567899");
    expect(await screen.findByRole("button", { name: "Opret ny vare" })).toBeInTheDocument();
  });
});
