// @vitest-environment node
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/** Migrationen køres ikke mod en database i tests; de her låser reglerne, lagersikkerheden hviler på. */
const sql = readFileSync(path.resolve(__dirname, "../../../../supabase/migrations/20261223100000_stock_counts.sql"), "utf8");
const fn = (name: string) => {
  const start = sql.indexOf(`CREATE OR REPLACE FUNCTION public.${name}(`);
  return sql.slice(start, sql.indexOf("\n$$;", start));
};

describe("stock_counts-migrationen", () => {
  it("er transaktionel, RLS-låst uden policies og kun for service_role", () => {
    expect(sql).toMatch(/^BEGIN;$/m);
    expect(sql).toMatch(/^COMMIT;$/m);
    expect(sql).toContain("ALTER TABLE public.stock_counts ENABLE ROW LEVEL SECURITY");
    expect(sql).toContain("REVOKE ALL ON public.stock_counts FROM PUBLIC, anon, authenticated");
    expect(sql).not.toContain("CREATE POLICY");
    for (const sig of ["stock_count_set(uuid, uuid, integer, uuid, text)", "stock_count_undo(uuid, uuid)"]) {
      expect(sql).toContain(`REVOKE ALL ON FUNCTION public.${sig} FROM PUBLIC, anon, authenticated`);
      expect(sql).toContain(`GRANT EXECUTE ON FUNCTION public.${sig} TO service_role`);
    }
  });

  it("funktionerne tjekker butikken, låser rækken og rører ikke varen", () => {
    for (const name of ["stock_count_set", "stock_count_undo"]) {
      expect(fn(name)).toContain("SECURITY DEFINER SET search_path = pg_catalog, public");
      expect(fn(name)).toContain("transfer_check_actor(p_staff_id,");
      expect(fn(name)).toContain("FOR UPDATE");
      expect(fn(name)).not.toMatch(/UPDATE public\.sku_products|always_in_stock|repair_part_start_tracking/);
    }
  });

  it("logger kun en bevægelse når antallet ændres, men altid en optælling", () => {
    const set = fn("stock_count_set");
    expect(set.indexOf("INSERT INTO public.stock_counts")).toBeLessThan(set.indexOf("IF v_delta <> 0 THEN"));
    expect(set.indexOf("INSERT INTO public.stock_movements")).toBeGreaterThan(set.indexOf("IF v_delta <> 0 THEN"));
  });

  it("viewet har kolonner for alle lokationer og er stadig kun for service_role", () => {
    for (const col of ["qty_vejle_gaagade", "qty_esbjerg", "qty_vejle_kontor", "min_vejle_gaagade", "min_esbjerg", "min_vejle_kontor", "p.barcode", "AS image"]) {
      expect(sql).toContain(col);
    }
    expect(sql).toContain("REVOKE ALL ON public.stock_overview FROM PUBLIC, anon, authenticated");
  });
});
