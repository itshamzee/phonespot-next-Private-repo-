-- Sager ved disken kan oprettes i Vejle Gågade og Esbjerg, og restordrer viser også deres lager.
-- Funktionerne rettes ud fra den udgave, der ligger i databasen, så intet andet i dem ændres.
DO $mig$
DECLARE
  v_def text; v_new text; r record;
BEGIN
  FOR r IN SELECT * FROM (VALUES
      ('public.repair_case_create(jsonb)', 'v_store NOT IN (''vejle'', ''slagelse'')', 'v_store NOT IN (''vejle'', ''slagelse'', ''vejle-gaagade'', ''esbjerg'')'),
      ('public.repair__backorders_json(uuid)', 'ol.slug IN (''vejle'', ''slagelse'')', 'ol.slug IN (''vejle'', ''slagelse'', ''vejle-gaagade'', ''esbjerg'')')
    ) AS x(fn, old_text, new_text)
  LOOP
    v_def := pg_get_functiondef(r.fn::regprocedure);
    IF position(r.new_text IN v_def) > 0 THEN CONTINUE; END IF;
    v_new := replace(v_def, r.old_text, r.new_text);
    IF v_new = v_def THEN RAISE EXCEPTION 'Fandt ikke butikslisten i %', r.fn; END IF;
    EXECUTE v_new;
  END LOOP;
END;
$mig$;
