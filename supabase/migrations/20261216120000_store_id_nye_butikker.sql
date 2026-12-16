-- Nye butikker dec. 2026: Vejle Gågade og Esbjerg kan stå på reparationssager og
-- henvendelser. Uden dette afviser databasen en booking til dem.
-- Kører som én forespørgsel (indeholder en funktion med semikolon).
ALTER TABLE public.repair_tickets DROP CONSTRAINT IF EXISTS repair_tickets_store_id_check;
ALTER TABLE public.repair_tickets ADD CONSTRAINT repair_tickets_store_id_check
  CHECK (store_id IS NULL OR store_id IN ('slagelse', 'vejle', 'vejle-gaagade', 'esbjerg'));

ALTER TABLE public.contact_inquiries DROP CONSTRAINT IF EXISTS contact_inquiries_store_id_check;
ALTER TABLE public.contact_inquiries ADD CONSTRAINT contact_inquiries_store_id_check
  CHECK (store_id IS NULL OR store_id IN ('slagelse', 'vejle', 'vejle-gaagade', 'esbjerg'));

CREATE OR REPLACE FUNCTION public.repair_tickets_sync_location()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE v_slug text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.store_id IS NOT NULL THEN
      NEW.location_id := (SELECT id FROM public.locations WHERE slug = NEW.store_id);
    ELSIF NEW.location_id IS NOT NULL THEN
      SELECT slug INTO v_slug FROM public.locations WHERE id = NEW.location_id;
      IF v_slug IN ('vejle', 'slagelse', 'vejle-gaagade', 'esbjerg') THEN NEW.store_id := v_slug; END IF;
    END IF;
  ELSE
    IF NEW.store_id IS DISTINCT FROM OLD.store_id THEN
      NEW.location_id := (SELECT id FROM public.locations WHERE slug = NEW.store_id);
    ELSIF NEW.location_id IS DISTINCT FROM OLD.location_id THEN
      SELECT slug INTO v_slug FROM public.locations WHERE id = NEW.location_id;
      NEW.store_id := CASE WHEN v_slug IN ('vejle', 'slagelse', 'vejle-gaagade', 'esbjerg') THEN v_slug ELSE NULL END;
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;
