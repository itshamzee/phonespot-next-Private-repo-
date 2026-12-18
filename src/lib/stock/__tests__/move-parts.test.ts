// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/store-scope-server", () => ({
  loadLocationIndex: async () => ({
    idBySlug: { vejle: "loc-vejle", "vejle-gaagade": "loc-gaagade", webshop: "loc-web" },
    slugById: { "loc-vejle": "vejle", "loc-gaagade": "vejle-gaagade", "loc-web": "webshop" },
  }),
}));
vi.mock("@/lib/supabase/client", () => ({ createServerClient: () => ({}) }));

import type { StaffIdentity } from "@/lib/auth/require-staff";
import { canMoveParts, moveParts, movePartsSchema, partStores } from "../move-parts";

const staff = (role: string) => ({ id: "s1", role, name: null, email: null, location_id: null, location_slug: null, permissions: [] }) as unknown as StaffIdentity;
const P = "11111111-1111-4111-8111-111111111111";
const input = { fromSlug: "vejle" as const, toSlug: "vejle-gaagade" as const, lines: [{ productId: P, qty: 5 }] };

describe("move parts between stores", () => {
  const rpc = vi.fn();
  const db = { rpc } as never;
  beforeEach(() => rpc.mockReset());

  it("only the owner may move stock", async () => {
    expect(canMoveParts(staff("owner"))).toBe(true);
    expect(canMoveParts(staff("manager"))).toBe(false);
    await expect(moveParts(staff("manager"), input, db)).rejects.toMatchObject({ code: "forbidden_role", status: 403 });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("sends the two location ids and the lines to stock_move_parts", async () => {
    rpc.mockResolvedValue({ data: { products: 1, units: 5 }, error: null });
    expect(await moveParts(staff("owner"), input, db)).toEqual({ products: 1, units: 5 });
    expect(rpc).toHaveBeenCalledWith("stock_move_parts", {
      p_from_location_id: "loc-vejle",
      p_to_location_id: "loc-gaagade",
      p_lines: input.lines,
      p_staff_id: "s1",
    });
  });

  it("refuses the same store twice and unknown stores without calling the database", async () => {
    await expect(moveParts(staff("owner"), { ...input, toSlug: "vejle" }, db)).rejects.toMatchObject({ code: "same_location" });
    await expect(moveParts(staff("owner"), { ...input, toSlug: "esbjerg" }, db)).rejects.toMatchObject({ code: "location_not_found" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("turns too little stock into a calm Danish message", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: `pos:insufficient_stock:${P}` } });
    await expect(moveParts(staff("owner"), input, db)).rejects.toMatchObject({ code: "insufficient_stock", status: 409 });
  });

  it("validates the body and lists stores without the webshop", () => {
    expect(movePartsSchema.safeParse(input).success).toBe(true);
    expect(movePartsSchema.safeParse({ ...input, lines: [] }).success).toBe(false);
    expect(movePartsSchema.safeParse({ ...input, lines: [{ productId: P, qty: 0 }] }).success).toBe(false);
    expect(movePartsSchema.safeParse({ ...input, toSlug: "odense" }).success).toBe(false);
    expect(partStores({ idBySlug: { vejle: "a", webshop: "b", "vejle-gaagade": "c" }, slugById: {} } as never)).toEqual(["vejle", "vejle-gaagade"]);
  });
});
