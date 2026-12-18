-- Flyt reservedele mellem to lagre i ét hug (fx skærmlageret fra Vejle til Vejle Gågade).
-- Atomisk: enten flyttes alle linjer, eller ingen. Reserverede dele (til åbne sager) bliver liggende.
-- Hver linje giver to lagerbevægelser ('transfer'), så flytningen kan ses i historikken.
CREATE OR REPLACE FUNCTION public.stock_move_parts(
  p_from_location_id uuid,
  p_to_location_id uuid,
  p_lines jsonb,
  p_staff_id uuid
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  r record;
  v_from text;
  v_to text;
  v_qty integer;
  v_res integer;
  v_products integer := 0;
  v_units integer := 0;
BEGIN
  IF p_from_location_id = p_to_location_id THEN PERFORM public.pos_fail('same_location'); END IF;
  SELECT name INTO v_from FROM public.locations WHERE id = p_from_location_id;
  IF NOT FOUND THEN PERFORM public.pos_fail('location_not_found'); END IF;
  SELECT name INTO v_to FROM public.locations WHERE id = p_to_location_id;
  IF NOT FOUND THEN PERFORM public.pos_fail('location_not_found'); END IF;
  IF p_lines IS NULL OR jsonb_typeof(p_lines) <> 'array' OR jsonb_array_length(p_lines) = 0 OR jsonb_array_length(p_lines) > 1000 THEN
    PERFORM public.pos_fail('invalid_lines');
  END IF;

  -- Samme rækkefølge hver gang, så to samtidige flytninger ikke låser hinanden fast.
  FOR r IN
    SELECT (e->>'productId')::uuid AS pid, sum((e->>'qty')::integer)::integer AS qty
    FROM jsonb_array_elements(p_lines) e
    GROUP BY 1 ORDER BY 1
  LOOP
    IF r.pid IS NULL OR r.qty IS NULL OR r.qty <= 0 THEN PERFORM public.pos_fail('invalid_stock_delta'); END IF;
    SELECT quantity, reserved_qty INTO v_qty, v_res FROM public.sku_stock
      WHERE product_id = r.pid AND location_id = p_from_location_id FOR UPDATE;
    IF NOT FOUND OR v_qty - coalesce(v_res, 0) < r.qty THEN
      PERFORM public.pos_fail('insufficient_stock', r.pid::text);
    END IF;

    UPDATE public.sku_stock SET quantity = quantity - r.qty, updated_at = clock_timestamp()
      WHERE product_id = r.pid AND location_id = p_from_location_id;
    INSERT INTO public.sku_stock (product_id, location_id, quantity)
      VALUES (r.pid, p_to_location_id, r.qty)
      ON CONFLICT (product_id, location_id)
      DO UPDATE SET quantity = public.sku_stock.quantity + r.qty, updated_at = clock_timestamp();

    INSERT INTO public.stock_movements (location_id, sku_product_id, qty_delta, reason, ref_note, staff_id) VALUES
      (p_from_location_id, r.pid, -r.qty, 'transfer', 'Flyttet til ' || v_to, p_staff_id),
      (p_to_location_id, r.pid, r.qty, 'transfer', 'Flyttet fra ' || v_from, p_staff_id);

    -- Dele, der ventede på lager i modtagerbutikken, tildeles nu.
    IF to_regprocedure('public.repair_allocate_backorders(uuid,uuid)') IS NOT NULL THEN
      PERFORM public.repair_allocate_backorders(r.pid, p_to_location_id);
    END IF;

    v_products := v_products + 1;
    v_units := v_units + r.qty;
  END LOOP;

  RETURN jsonb_build_object('products', v_products, 'units', v_units);
END;
$$;

REVOKE ALL ON FUNCTION public.stock_move_parts(uuid, uuid, jsonb, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.stock_move_parts(uuid, uuid, jsonb, uuid) TO service_role;
