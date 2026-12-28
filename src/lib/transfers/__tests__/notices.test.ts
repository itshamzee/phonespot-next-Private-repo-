// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ client: null as unknown, staff: null as null | Record<string, unknown> }));
vi.mock("@/lib/supabase/client", () => ({ createServerClient: () => state.client }));
vi.mock("@/lib/auth/require-staff", () => ({ requireStaff: vi.fn(async () => state.staff) }));

import { createFakeDb } from "@/test/fake-supabase";
import { resetLocationCache } from "@/lib/auth/store-scope-server";
import type { StaffIdentity } from "@/lib/auth/require-staff";
import { GET } from "@/app/api/admin/nav-counts/route";
import { getTransferNotices } from "../notices";
import { listTransfers, requestTransfer } from "../service";

const L = { kontor: "L-k", gaagade: "L-g", esbjerg: "L-e" };
const staff = (id: string, location_id: string | null, location_slug: StaffIdentity["location_slug"], role = "employee"): StaffIdentity => ({
  id,
  role,
  name: id,
  email: null,
  location_id,
  location_slug,
  permissions: [],
});
const KONTOR = staff("k", L.kontor, "vejle-kontor");
const ESBJERG = staff("e", L.esbjerg, "esbjerg");
const OWNER = staff("o", null, null, "owner");
const NOW = new Date("2026-12-23T12:00:00Z");

const header = (id: string, status: string, over: Record<string, unknown> = {}) => ({
  id,
  number: 1,
  status,
  from_location_id: L.kontor,
  to_location_id: L.esbjerg,
  requested_by: "e",
  requested_at: "2026-12-23T10:00:00.000Z",
  sent_by: null,
  sent_at: null,
  cancelled_by: null,
  cancelled_at: null,
  cancel_reason: null,
  ...over,
});

function setup(transfers: Record<string, unknown>[]) {
  resetLocationCache();
  const fake = createFakeDb({
    locations: [
      { id: L.kontor, name: "Vejle Kontor", type: "store", slug: "vejle-kontor" },
      { id: L.gaagade, name: "Vejle Gågade", type: "store", slug: "vejle-gaagade" },
      { id: L.esbjerg, name: "Esbjerg", type: "store", slug: "esbjerg" },
    ],
    stock_transfers: transfers,
    stock_transfer_lines: transfers.map((t) => ({
      id: `l-${t.id}`,
      transfer_id: t.id,
      sku_product_id: "sku",
      device_id: null,
      template_id: null,
      description: "Skærm iPhone 13",
      qty: 2,
      sent_qty: t.status === "sent" ? 2 : 0,
      received_qty: 0,
      returned_qty: 0,
    })),
    sku_stock: [{ product_id: "sku", location_id: L.kontor, quantity: 4 }],
    sku_products: [],
    devices: [],
    staff: [
      { id: "k", name: "Kontor", location_id: L.kontor },
      { id: "e", name: "Welle", location_id: L.esbjerg },
    ],
  });
  const rpc = vi.fn(async () => ({ data: { id: "T1", number: 1 }, error: null }));
  state.client = { ...fake.client, rpc };
  return { db: state.client as never, rpc };
}

beforeEach(() => {
  state.staff = null;
});

describe("getTransferNotices", () => {
  it("afsenderen får anmodningen, modtageren gør ikke", async () => {
    const { db } = setup([header("T1", "requested")]);
    const sender = await getTransferNotices(KONTOR, "vejle-kontor", db, NOW);
    expect(sender).toMatchObject({ toSend: 1, toReceive: 0, requestFrom: [{ name: "Esbjerg", count: 1 }] });
    expect(sender.requests).toEqual([
      { id: "T1", from: "Vejle Kontor", to: "Esbjerg", summary: "2× Skærm iPhone 13", requestedAt: "2026-12-23T10:00:00.000Z" },
    ]);
    expect(sender.latest?.title).toBe("Esbjerg beder om 2× Skærm iPhone 13");
    const asker = await getTransferNotices(ESBJERG, "esbjerg", db, NOW);
    expect(asker).toMatchObject({ toSend: 0, toReceive: 0, latest: null });
  });

  it("modtageren får besked, når der er sendt", async () => {
    const { db } = setup([header("T1", "sent", { sent_by: "k", sent_at: "2026-12-23T11:00:00.000Z" })]);
    const n = await getTransferNotices(ESBJERG, "esbjerg", db, NOW);
    expect(n).toMatchObject({ toReceive: 1, incomingFrom: [{ name: "Vejle Kontor", count: 1 }] });
    expect(n.latest?.title).toBe("Vejle Kontor har sendt 2× Skærm iPhone 13");
  });

  it("modtageren får afslaget med grunden, men ikke sin egen fortrydelse", async () => {
    const cancelled = { cancelled_at: "2026-12-23T11:00:00.000Z" };
    const declined = setup([header("T1", "cancelled", { ...cancelled, cancelled_by: "k", cancel_reason: "Ikke på hylden" })]);
    expect((await getTransferNotices(ESBJERG, "esbjerg", declined.db, NOW)).latest?.title).toBe(
      "Vejle Kontor kan ikke sende: Ikke på hylden",
    );
    const own = setup([header("T1", "cancelled", { ...cancelled, cancelled_by: "e" })]);
    expect((await getTransferNotices(ESBJERG, "esbjerg", own.db, NOW)).latest).toBeNull();
  });

  it("ejeren på alle ser alle butikker, men får ikke besked om egne handlinger", async () => {
    const { db } = setup([header("T1", "requested", { requested_by: "o" })]);
    expect(await getTransferNotices(OWNER, "alle", db, NOW)).toMatchObject({ toSend: 1, latest: null });
  });
});

describe("nav-counts", () => {
  it("lægger skal-sendes og skal-modtages sammen", async () => {
    setup([header("T1", "requested"), header("T2", "sent", { from_location_id: L.esbjerg, to_location_id: L.kontor })]);
    state.staff = KONTOR;
    const body = await (await GET(new Request("http://x/api/admin/nav-counts"))).json();
    expect(body.transfers).toBe(2);
    expect(body.transferNotices).toMatchObject({ toSend: 1, toReceive: 1 });
  });
});

describe("de nye butikker hele vejen", () => {
  it("anmodning mellem nye butikker, lager hos afsender og afslagsgrund", async () => {
    const { db, rpc } = setup([header("T1", "requested")]);
    await requestTransfer(ESBJERG, { fromSlug: "vejle-gaagade", toSlug: "esbjerg", lines: [{ skuProductId: "sku", qty: 1 }] }, db);
    expect(rpc).toHaveBeenCalledWith("transfer_request", expect.objectContaining({ p_from: L.gaagade, p_to: L.esbjerg }));
    const [open] = await listTransfers(KONTOR, "vejle-kontor", db);
    expect(open.from.name).toBe("Vejle Kontor");
    expect(open.lines[0].senderQty).toBe(4);

    const done = setup([
      header("T1", "cancelled", { cancelled_by: "k", cancelled_at: new Date().toISOString(), cancel_reason: "Defekt" }),
    ]);
    const [closed] = await listTransfers(ESBJERG, "esbjerg", done.db);
    expect(closed).toMatchObject({ cancelReason: "Defekt", cancelledByRequester: false });
  });
});
