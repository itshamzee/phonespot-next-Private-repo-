-- Optælling pr. butik: log over optællinger, atomisk "sæt optalt antal" + fortryd, og
-- stock_overview med kolonner for alle seks lokationer.
--
-- Kør EFTER 20261218100000_stock_move_parts.sql. Kræver pos_fail, transfer_fail,
-- transfer_check_actor, repair_allocate_backorders og transfer_grade_label (findes i prod).
-- KØR FØR koden deployes: varelisten selecter de nye kolonner i stock_overview.
--
-- Indhold:
--   * stock_counts: én række pr. optælling, også når antallet ikke ændrede sig (så "talt til 0"
--     og "talt og passede" kan ses). RLS uden policies, kun service_role.
--   * stock_count_set: sætter sku_stock.quantity til det optalte antal under rækkelås. Skriver
--     en lagerbevægelse ('adjust', 'Optælling') kun når antallet ændres. Rører IKKE sku_products
--     (always_in_stock, is_active, status, pris) eller andet webshop-relateret.
--   * stock_count_undo: trækker den samme forskel fra igen (ikke det gamle absolutte antal), så
--     salg i mellemtiden bevares. Afvises, hvis varen er talt op igen i butikken efterfølgende.
--   * Begge tildeler ventende reparationsdele (repair_allocate_backorders), når lageret stiger,
--     ligesom pos_adjust_stock og stock_move_parts gør.
--   * stock_overview: eksisterende kolonner uændret i navn/type/rækkefølge; nye kolonner sidst.
--     search_text indeholder nu også barcode. WHERE-filteret er uændret: alle inaktive
--     reservedele i prod har repair_only og vises allerede.
--
-- Idempotent og transaktionel.

BEGIN;

CREATE TABLE IF NOT EXISTS public.stock_counts (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id   uuid NOT NULL REFERENCES public.sku_products(id) ON DELETE CASCADE,
  location_id  uuid NOT NULL REFERENCES public.locations(id),
  staff_id     uuid NOT NULL,
  previous_qty integer NOT NULL CHECK (previous_qty >= 0),
  counted_qty  integer NOT NULL CHECK (counted_qty >= 0),
  delta        integer NOT NULL,
  note         text,
  created_at   timestamptz NOT NULL DEFAULT clock_timestamp(),
  undone_at    timestamptz,
  undone_by    uuid,
  CONSTRAINT stock_counts_delta_matches CHECK (delta = counted_qty - previous_qty),
  CONSTRAINT stock_counts_undo_pair CHECK ((undone_at IS NULL) = (undone_by IS NULL))
);

CREATE INDEX IF NOT EXISTS stock_counts_location
  ON public.stock_counts (location_id, created_at DESC);
CREATE INDEX IF NOT EXISTS stock_counts_product_location
  ON public.stock_counts (product_id, location_id, created_at DESC);

ALTER TABLE public.stock_counts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.stock_counts FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.stock_counts TO service_role;

CREATE OR REPLACE FUNCTION public.stock_count_set(
  p_product_id uuid,
  p_location_id uuid,
  p_counted integer,
  p_staff_id uuid,
  p_note text DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  v_type text;
  v_prev integer;
  v_res integer;
  v_delta integer;
  v_count_id uuid;
BEGIN
  SELECT type INTO v_type FROM public.locations WHERE id = p_location_id;
  IF NOT FOUND THEN PERFORM public.pos_fail('location_not_found'); END IF;
  -- Medarbejder skal være aktiv og høre til butikken; ejeren må alle.
  PERFORM public.transfer_check_actor(p_staff_id, p_location_id, false);
  IF EXISTS (SELECT 1 FROM public.staff WHERE id = p_staff_id AND role = 'intern') THEN
    PERFORM public.transfer_fail('forbidden_role');
  END IF;
  IF v_type = 'online' THEN PERFORM public.pos_fail('online_location'); END IF;
  IF p_counted IS NULL OR p_counted < 0 OR p_counted > 100000 THEN PERFORM public.pos_fail('invalid_count'); END IF;

  -- Samme låserækkefølge som checkout (vare før lagerrække), så de ikke låser hinanden fast.
  PERFORM 1 FROM public.sku_products WHERE id = p_product_id FOR KEY SHARE;
  IF NOT FOUND THEN PERFORM public.pos_fail('sku_not_found'); END IF;

  INSERT INTO public.sku_stock (product_id, location_id, quantity)
    VALUES (p_product_id, p_location_id, 0)
    ON CONFLICT (product_id, location_id) DO NOTHING;
  SELECT quantity, reserved_qty INTO v_prev, v_res FROM public.sku_stock
    WHERE product_id = p_product_id AND location_id = p_location_id FOR UPDATE;

  IF p_counted < coalesce(v_res, 0) THEN
    PERFORM public.pos_fail('stock_below_reserved', coalesce(v_res, 0)::text);
  END IF;
  v_delta := p_counted - v_prev;

  INSERT INTO public.stock_counts (product_id, location_id, staff_id, previous_qty, counted_qty, delta, note, created_at)
    VALUES (p_product_id, p_location_id, p_staff_id, v_prev, p_counted, v_delta,
            nullif(btrim(coalesce(p_note, '')), ''), clock_timestamp())
    RETURNING id INTO v_count_id;

  IF v_delta <> 0 THEN
    UPDATE public.sku_stock SET quantity = p_counted, updated_at = clock_timestamp()
      WHERE product_id = p_product_id AND location_id = p_location_id;
    INSERT INTO public.stock_movements (location_id, sku_product_id, qty_delta, reason, ref_note, staff_id)
      VALUES (p_location_id, p_product_id, v_delta, 'adjust', 'Optælling', p_staff_id);
    IF v_delta > 0 THEN
      PERFORM public.repair_allocate_backorders(p_product_id, p_location_id);
    END IF;
  END IF;

  RETURN jsonb_build_object('count_id', v_count_id, 'previous_qty', v_prev, 'counted_qty', p_counted, 'delta', v_delta);
END;
$$;

CREATE OR REPLACE FUNCTION public.stock_count_undo(
  p_count_id uuid,
  p_staff_id uuid
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  c public.stock_counts%ROWTYPE;
  v_qty integer;
  v_res integer;
  v_new integer;
BEGIN
  SELECT * INTO c FROM public.stock_counts WHERE id = p_count_id FOR UPDATE;
  IF NOT FOUND THEN PERFORM public.pos_fail('count_not_found'); END IF;
  PERFORM public.transfer_check_actor(p_staff_id, c.location_id, false);
  IF EXISTS (SELECT 1 FROM public.staff WHERE id = p_staff_id AND role = 'intern') THEN
    PERFORM public.transfer_fail('forbidden_role');
  END IF;
  IF c.undone_at IS NOT NULL THEN PERFORM public.pos_fail('count_already_undone'); END IF;

  PERFORM 1 FROM public.sku_products WHERE id = c.product_id FOR KEY SHARE;
  SELECT quantity, reserved_qty INTO v_qty, v_res FROM public.sku_stock
    WHERE product_id = c.product_id AND location_id = c.location_id FOR UPDATE;
  v_qty := coalesce(v_qty, 0);

  -- En senere optælling er den nyeste sandhed; at fortryde en ældre ville forvanske den.
  IF EXISTS (
    SELECT 1 FROM public.stock_counts x
    WHERE x.product_id = c.product_id AND x.location_id = c.location_id
      AND x.undone_at IS NULL AND x.created_at > c.created_at
  ) THEN
    PERFORM public.pos_fail('count_superseded');
  END IF;

  v_new := v_qty - c.delta;
  IF v_new < 0 THEN PERFORM public.pos_fail('stock_would_go_negative'); END IF;
  IF v_new < coalesce(v_res, 0) THEN PERFORM public.pos_fail('stock_below_reserved', coalesce(v_res, 0)::text); END IF;

  IF c.delta <> 0 THEN
    INSERT INTO public.sku_stock (product_id, location_id, quantity)
      VALUES (c.product_id, c.location_id, v_new)
      ON CONFLICT (product_id, location_id)
      DO UPDATE SET quantity = v_new, updated_at = clock_timestamp();
    INSERT INTO public.stock_movements (location_id, sku_product_id, qty_delta, reason, ref_note, staff_id)
      VALUES (c.location_id, c.product_id, -c.delta, 'adjust', 'Optælling fortrudt', p_staff_id);
    IF c.delta < 0 THEN
      PERFORM public.repair_allocate_backorders(c.product_id, c.location_id);
    END IF;
  END IF;

  UPDATE public.stock_counts SET undone_at = clock_timestamp(), undone_by = p_staff_id WHERE id = c.id;

  RETURN jsonb_build_object('count_id', c.id, 'previous_qty', v_qty, 'counted_qty', v_new, 'delta', -c.delta);
END;
$$;

REVOKE ALL ON FUNCTION public.stock_count_set(uuid, uuid, integer, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.stock_count_set(uuid, uuid, integer, uuid, text) TO service_role;
REVOKE ALL ON FUNCTION public.stock_count_undo(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.stock_count_undo(uuid, uuid) TO service_role;

CREATE OR REPLACE VIEW public.stock_overview AS
WITH sku_rows AS (
  SELECT
    'sku:' || p.id::text AS row_key,
    'sku'::text AS kind,
    p.id AS sku_product_id,
    NULL::uuid AS template_id,
    NULL::text AS storage,
    NULL::text AS grade,
    p.title AS name,
    CASE WHEN p.subcategory = 'spare-part' OR p.category = 'spare-part' THEN 'reservedel' ELSE 'tilbehoer' END AS item_type,
    'regular'::text AS vat_scheme,
    p.cost_price::bigint AS cost_price,
    (CASE WHEN p.sale_price IS NOT NULL AND p.sale_price < p.selling_price THEN p.sale_price ELSE p.selling_price END)::bigint AS price,
    (CASE WHEN p.sale_price IS NOT NULL AND p.sale_price < p.selling_price THEN p.sale_price ELSE p.selling_price END)::bigint AS price_max,
    coalesce(p.always_in_stock, false) AS always_in_stock,
    coalesce(s.qty_vejle, 0)::int AS qty_vejle,
    coalesce(s.qty_slagelse, 0)::int AS qty_slagelse,
    coalesce(s.qty_webshop, 0)::int AS qty_webshop,
    s.min_vejle, s.min_slagelse, s.min_webshop,
    coalesce(tr.in_transit, 0)::int AS in_transit,
    lower(concat_ws(' ', p.title, p.ean, p.barcode, p.product_number)) AS search_text,
    coalesce(p.repair_only, false) AS repair_only,
    coalesce(s.res_vejle, 0)::int AS reserved_vejle,
    coalesce(s.res_slagelse, 0)::int AS reserved_slagelse,
    coalesce(s.qty_vejle_gaagade, 0)::int AS qty_vejle_gaagade,
    coalesce(s.qty_esbjerg, 0)::int AS qty_esbjerg,
    coalesce(s.qty_vejle_kontor, 0)::int AS qty_vejle_kontor,
    s.min_vejle_gaagade,
    s.min_esbjerg,
    s.min_vejle_kontor,
    coalesce(s.res_webshop, 0)::int AS reserved_webshop,
    coalesce(s.res_vejle_gaagade, 0)::int AS reserved_vejle_gaagade,
    coalesce(s.res_esbjerg, 0)::int AS reserved_esbjerg,
    coalesce(s.res_vejle_kontor, 0)::int AS reserved_vejle_kontor,
    p.ean,
    p.barcode,
    p.images[1] AS image
  FROM public.sku_products p
  LEFT JOIN LATERAL (
    SELECT
      sum(st.quantity) FILTER (WHERE l.slug = 'vejle') AS qty_vejle,
      sum(st.quantity) FILTER (WHERE l.slug = 'slagelse') AS qty_slagelse,
      sum(st.quantity) FILTER (WHERE l.slug = 'webshop') AS qty_webshop,
      max(st.min_level) FILTER (WHERE l.slug = 'vejle') AS min_vejle,
      max(st.min_level) FILTER (WHERE l.slug = 'slagelse') AS min_slagelse,
      max(st.min_level) FILTER (WHERE l.slug = 'webshop') AS min_webshop,
      sum(st.reserved_qty) FILTER (WHERE l.slug = 'vejle') AS res_vejle,
      sum(st.reserved_qty) FILTER (WHERE l.slug = 'slagelse') AS res_slagelse,
      sum(st.quantity) FILTER (WHERE l.slug = 'vejle-gaagade') AS qty_vejle_gaagade,
      sum(st.quantity) FILTER (WHERE l.slug = 'esbjerg') AS qty_esbjerg,
      sum(st.quantity) FILTER (WHERE l.slug = 'vejle-kontor') AS qty_vejle_kontor,
      max(st.min_level) FILTER (WHERE l.slug = 'vejle-gaagade') AS min_vejle_gaagade,
      max(st.min_level) FILTER (WHERE l.slug = 'esbjerg') AS min_esbjerg,
      max(st.min_level) FILTER (WHERE l.slug = 'vejle-kontor') AS min_vejle_kontor,
      sum(st.reserved_qty) FILTER (WHERE l.slug = 'webshop') AS res_webshop,
      sum(st.reserved_qty) FILTER (WHERE l.slug = 'vejle-gaagade') AS res_vejle_gaagade,
      sum(st.reserved_qty) FILTER (WHERE l.slug = 'esbjerg') AS res_esbjerg,
      sum(st.reserved_qty) FILTER (WHERE l.slug = 'vejle-kontor') AS res_vejle_kontor
    FROM public.sku_stock st JOIN public.locations l ON l.id = st.location_id
    WHERE st.product_id = p.id
  ) s ON true
  LEFT JOIN LATERAL (
    SELECT sum(ln.sent_qty - ln.received_qty - ln.returned_qty) AS in_transit
    FROM public.stock_transfer_lines ln JOIN public.stock_transfers t ON t.id = ln.transfer_id
    WHERE ln.sku_product_id = p.id AND t.status = 'sent'
  ) tr ON true
  WHERE coalesce(p.is_active, true) OR p.repair_only
),
device_rows AS (
  SELECT
    'dev:' || d.template_id::text || ':' || coalesce(d.storage, '') || ':' || d.grade AS row_key,
    'device'::text AS kind,
    NULL::uuid AS sku_product_id,
    d.template_id,
    d.storage,
    d.grade,
    t.display_name || coalesce(' ' || d.storage, '') || ' · ' || public.transfer_grade_label(d.grade) AS name,
    'serievare'::text AS item_type,
    CASE WHEN bool_or(d.vat_scheme = 'brugtmoms') THEN 'brugtmoms' ELSE 'regular' END AS vat_scheme,
    round(avg(d.purchase_price))::bigint AS cost_price,
    min(d.selling_price)::bigint AS price,
    max(d.selling_price)::bigint AS price_max,
    false AS always_in_stock,
    (count(*) FILTER (WHERE d.status = 'listed' AND l.slug = 'vejle'))::int AS qty_vejle,
    (count(*) FILTER (WHERE d.status = 'listed' AND l.slug = 'slagelse'))::int AS qty_slagelse,
    (count(*) FILTER (WHERE d.status = 'listed' AND l.slug = 'webshop'))::int AS qty_webshop,
    NULL::int AS min_vejle, NULL::int AS min_slagelse, NULL::int AS min_webshop,
    (count(*) FILTER (WHERE d.status = 'in_transit'))::int AS in_transit,
    lower(concat_ws(' ', t.display_name, d.storage, public.transfer_grade_label(d.grade),
                    string_agg(DISTINCT concat_ws(' ', d.imei, d.barcode, d.serial_number), ' '))) AS search_text,
    false AS repair_only,
    0::int AS reserved_vejle,
    0::int AS reserved_slagelse,
    (count(*) FILTER (WHERE d.status = 'listed' AND l.slug = 'vejle-gaagade'))::int AS qty_vejle_gaagade,
    (count(*) FILTER (WHERE d.status = 'listed' AND l.slug = 'esbjerg'))::int AS qty_esbjerg,
    (count(*) FILTER (WHERE d.status = 'listed' AND l.slug = 'vejle-kontor'))::int AS qty_vejle_kontor,
    NULL::int AS min_vejle_gaagade,
    NULL::int AS min_esbjerg,
    NULL::int AS min_vejle_kontor,
    0::int AS reserved_webshop,
    0::int AS reserved_vejle_gaagade,
    0::int AS reserved_esbjerg,
    0::int AS reserved_vejle_kontor,
    NULL::text AS ean,
    NULL::text AS barcode,
    NULL::text AS image
  FROM public.devices d
  JOIN public.product_templates t ON t.id = d.template_id
  JOIN public.locations l ON l.id = d.location_id
  WHERE d.status IN ('listed', 'reserved', 'in_transit') AND d.source IS DISTINCT FROM 'foxway'
  GROUP BY d.template_id, d.storage, d.grade, t.display_name
)
SELECT * FROM sku_rows
UNION ALL
SELECT * FROM device_rows;

REVOKE ALL ON public.stock_overview FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.stock_overview TO service_role;

COMMIT;

-- Verifikation:
--   SELECT relrowsecurity FROM pg_class WHERE oid = 'public.stock_counts'::regclass;                 -- true
--   SELECT grantee, privilege_type FROM information_schema.role_table_grants
--     WHERE table_name IN ('stock_counts', 'stock_overview') AND grantee IN ('anon', 'authenticated'); -- ingen rækker
--   SELECT proname, has_function_privilege('anon', oid, 'EXECUTE') AS anon, prosecdef
--     FROM pg_proc WHERE proname IN ('stock_count_set', 'stock_count_undo');                          -- anon=false, prosecdef=true
--   SELECT count(*) FROM information_schema.columns WHERE table_name = 'stock_overview'
--     AND column_name IN ('qty_vejle_gaagade', 'qty_esbjerg', 'qty_vejle_kontor', 'min_vejle_gaagade',
--                         'min_esbjerg', 'min_vejle_kontor', 'ean', 'barcode', 'image');              -- 9
--   SELECT kind, count(*) FROM stock_overview GROUP BY 1;                                             -- sku + device
