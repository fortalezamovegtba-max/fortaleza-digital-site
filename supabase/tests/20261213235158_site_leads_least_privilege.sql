-- Read-only verification; safe to run against production.
DO $test$
BEGIN
  IF has_table_privilege('anon', 'public.site_leads', 'SELECT')
     OR has_table_privilege('anon', 'public.site_leads', 'INSERT')
     OR has_table_privilege('anon', 'public.site_leads', 'UPDATE')
     OR has_table_privilege('anon', 'public.site_leads', 'DELETE')
     OR has_table_privilege('anon', 'public.site_leads', 'TRUNCATE')
     OR has_table_privilege('anon', 'public.site_leads', 'TRIGGER')
     OR has_table_privilege('anon', 'public.site_leads', 'REFERENCES') THEN
    RAISE EXCEPTION 'FAIL: anon still has direct table privileges';
  END IF;

  IF NOT has_table_privilege('authenticated', 'public.site_leads', 'SELECT')
     OR NOT has_table_privilege('authenticated', 'public.site_leads', 'DELETE') THEN
    RAISE EXCEPTION 'FAIL: authenticated lost required panel privileges';
  END IF;

  IF has_table_privilege('authenticated', 'public.site_leads', 'INSERT')
     OR has_table_privilege('authenticated', 'public.site_leads', 'UPDATE')
     OR has_table_privilege('authenticated', 'public.site_leads', 'TRUNCATE')
     OR has_table_privilege('authenticated', 'public.site_leads', 'TRIGGER')
     OR has_table_privilege('authenticated', 'public.site_leads', 'REFERENCES') THEN
    RAISE EXCEPTION 'FAIL: authenticated retains broad table privileges';
  END IF;

  IF NOT has_column_privilege('authenticated', 'public.site_leads', 'lida', 'UPDATE')
     OR has_column_privilege('authenticated', 'public.site_leads', 'site', 'UPDATE')
     OR has_column_privilege('authenticated', 'public.site_leads', 'criado_em', 'UPDATE') THEN
    RAISE EXCEPTION 'FAIL: authenticated update is not limited to lida';
  END IF;

  IF NOT has_table_privilege('service_role', 'public.site_leads', 'INSERT') THEN
    RAISE EXCEPTION 'FAIL: service_role lost required Edge Function insert';
  END IF;

  IF NOT (SELECT relrowsecurity FROM pg_class
          WHERE oid = 'public.site_leads'::regclass) THEN
    RAISE EXCEPTION 'FAIL: RLS is disabled';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_trigger
                 WHERE tgrelid = 'public.site_leads'::regclass
                   AND tgname = 'site_leads_freio'
                   AND NOT tgisinternal) THEN
    RAISE EXCEPTION 'FAIL: rate-limit trigger is missing';
  END IF;
END;
$test$;

SELECT 'PASS: site_leads least-privilege grants, RLS and trigger' AS resultado;
