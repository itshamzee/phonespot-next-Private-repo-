-- Luk 11 tabeller og 4 funktioner, som alle med den offentlige anon-nøgle kunne bruge.
--
-- Hvorfor: tabellerne blev oprettet uden RLS, og Supabase giver som standard anon og
-- authenticated alle rettigheder på nye tabeller i public. Anon-nøglen ligger i browserens
-- JavaScript, så enhver kunne læse (og havde ret til at ændre og slette) bl.a. repair_tickets
-- med kunders navn, mail og telefon, draft_orders og leverandørpriser. Konstateret 2026-12-23.
--
-- Hvem bruger dem (gennemgået i src/ og scripts/ og i pg_stat_statements siden 21/11):
--   * Alle offentlige sider, booking, betaling, webhooks, cron og /api-ruter: service_role.
--     Den har BYPASSRLS og egne grants og påvirkes ikke.
--   * Kun to steder læser fra browseren som indlogget medarbejder (authenticated):
--       repair_tickets  /admin/kunder/[id]
--       app_settings    BuybackPauseBanner, kun rækken 'buyback'
--   * Ingen kode læser eller skriver tabellerne som anon.
--
-- Indhold:
--   * RLS slås til på alle 11 tabeller, og anon og authenticated mister alle rettigheder.
--   * repair_tickets og app_settings: SELECT tilbage til authenticated, begrænset af en
--     policy med is_staff(). En almindelig kundekonto er også authenticated, så rollen
--     alene er ikke nok.
--   * De øvrige 9 tabeller har med vilje ingen policies: kun service_role har adgang.
--   * De 4 lager-/rabatfunktioner kan kun køres af service_role. expire_checkout_order og
--     reserve_recovery_order kalder foxway-funktionerne som SECURITY DEFINER med ejeren
--     postgres og virker derfor fortsat.
--   * is_staff(), get_staff_*() m.fl. røres ikke; de bruges af policies.
--
-- Kræver ingen kodeændring og kan køres før eller efter en deploy.
-- Idempotent og transaktionel. Kontrollen til sidst ruller alt tilbage, hvis noget mangler.

BEGIN;

-- Tabellerne er i brug: giv op efter 5 sekunder frem for at stille bookinger i kø bag låsen.
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.repair_tickets           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.draft_orders             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.foneday_catalog          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.foneday_sku_link         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.foneday_category_map     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.foxway_import_log        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sku_product_templates    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spare_part_categories    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spare_part_quality_tiers ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON
  public.repair_tickets,
  public.draft_orders,
  public.app_settings,
  public.foneday_catalog,
  public.foneday_sku_link,
  public.foneday_category_map,
  public.foxway_import_log,
  public.categories,
  public.sku_product_templates,
  public.spare_part_categories,
  public.spare_part_quality_tiers
FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.repair_tickets,
  public.draft_orders,
  public.app_settings,
  public.foneday_catalog,
  public.foneday_sku_link,
  public.foneday_category_map,
  public.foxway_import_log,
  public.categories,
  public.sku_product_templates,
  public.spare_part_categories,
  public.spare_part_quality_tiers
TO service_role;

-- Medarbejdere i admin: kun læsning, og kun det browseren faktisk henter.
GRANT SELECT ON public.repair_tickets, public.app_settings TO authenticated;

-- Ældre miljøer kan have en åben politik fra før; i prod fandtes ingen (tjekket 23/12).
DROP POLICY IF EXISTS "Allow all for authenticated users" ON public.repair_tickets;
DROP POLICY IF EXISTS "staff read repair_tickets" ON public.repair_tickets;
CREATE POLICY "staff read repair_tickets" ON public.repair_tickets
  FOR SELECT TO authenticated
  USING ((SELECT public.is_staff()));

DROP POLICY IF EXISTS "staff read buyback settings" ON public.app_settings;
CREATE POLICY "staff read buyback settings" ON public.app_settings
  FOR SELECT TO authenticated
  USING (key = 'buyback' AND (SELECT public.is_staff()));

REVOKE ALL ON FUNCTION public.decrement_sku_stock(uuid, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.increment_discount_usage(uuid)     FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.decrement_foxway_stock(uuid)       FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.increment_foxway_stock(uuid)       FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.decrement_sku_stock(uuid, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.increment_discount_usage(uuid)     TO service_role;
GRANT EXECUTE ON FUNCTION public.decrement_foxway_stock(uuid)       TO service_role;
GRANT EXECUTE ON FUNCTION public.increment_foxway_stock(uuid)       TO service_role;

-- Kontrol før COMMIT: en fejl her ruller hele migrationen tilbage.
DO $$
DECLARE
  t text;
  f text;
  v_priv text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'repair_tickets', 'draft_orders', 'app_settings', 'foneday_catalog', 'foneday_sku_link',
    'foneday_category_map', 'foxway_import_log', 'categories', 'sku_product_templates',
    'spare_part_categories', 'spare_part_quality_tiers'
  ] LOOP
    IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = format('public.%I', t)::regclass) THEN
      RAISE EXCEPTION 'RLS er ikke slået til på %', t;
    END IF;
    FOREACH v_priv IN ARRAY ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE'] LOOP
      IF has_table_privilege('anon', format('public.%I', t), v_priv) THEN
        RAISE EXCEPTION 'anon har stadig % på %', v_priv, t;
      END IF;
      IF v_priv <> 'SELECT' AND has_table_privilege('authenticated', format('public.%I', t), v_priv) THEN
        RAISE EXCEPTION 'authenticated har stadig % på %', v_priv, t;
      END IF;
      IF v_priv <> 'TRUNCATE' AND NOT has_table_privilege('service_role', format('public.%I', t), v_priv) THEN
        RAISE EXCEPTION 'service_role mangler % på %', v_priv, t;
      END IF;
    END LOOP;
  END LOOP;

  FOREACH f IN ARRAY ARRAY[
    'public.decrement_sku_stock(uuid, integer)', 'public.increment_discount_usage(uuid)',
    'public.decrement_foxway_stock(uuid)', 'public.increment_foxway_stock(uuid)'
  ] LOOP
    IF has_function_privilege('anon', f, 'EXECUTE') OR has_function_privilege('authenticated', f, 'EXECUTE') THEN
      RAISE EXCEPTION 'anon eller authenticated kan stadig køre %', f;
    END IF;
    IF NOT has_function_privilege('service_role', f, 'EXECUTE') THEN
      RAISE EXCEPTION 'service_role kan ikke køre %', f;
    END IF;
  END LOOP;

  IF NOT (SELECT rolbypassrls FROM pg_roles WHERE rolname = 'service_role') THEN
    RAISE EXCEPTION 'service_role har ikke BYPASSRLS';
  END IF;
END;
$$;

COMMIT;

-- Verifikation:
--   SELECT relname, relrowsecurity FROM pg_class WHERE relnamespace = 'public'::regnamespace
--     AND relkind = 'r' AND NOT relrowsecurity;                                      -- ingen rækker
--   SELECT table_name, grantee, privilege_type FROM information_schema.role_table_grants
--     WHERE table_schema = 'public' AND grantee IN ('anon', 'authenticated')
--       AND table_name IN ('repair_tickets', 'draft_orders', 'app_settings', 'foneday_catalog',
--         'foneday_sku_link', 'foneday_category_map', 'foxway_import_log', 'categories',
--         'sku_product_templates', 'spare_part_categories', 'spare_part_quality_tiers');
--                                         -- kun authenticated SELECT på repair_tickets og app_settings
--   SELECT tablename, policyname, cmd, roles, qual FROM pg_policies
--     WHERE tablename IN ('repair_tickets', 'app_settings');                         -- 2 rækker, begge SELECT
--   SELECT proname, has_function_privilege('anon', oid, 'EXECUTE') AS anon,
--          has_function_privilege('authenticated', oid, 'EXECUTE') AS auth,
--          has_function_privilege('service_role', oid, 'EXECUTE') AS service
--     FROM pg_proc WHERE proname IN ('decrement_sku_stock', 'increment_discount_usage',
--       'decrement_foxway_stock', 'increment_foxway_stock');                          -- false, false, true
--   Udefra: GET /rest/v1/repair_tickets?select=id&limit=1 med anon-nøglen skal give 401 (42501).
