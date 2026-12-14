DO $test$
DECLARE
  v_count integer;
BEGIN
  IF NOT has_schema_privilege('authenticated', 'private', 'USAGE')
     OR NOT has_schema_privilege('service_role', 'private', 'USAGE') THEN
    RAISE EXCEPTION 'FAIL: required roles cannot use private schema';
  END IF;
  IF has_schema_privilege('anon', 'private', 'USAGE')
     OR has_schema_privilege('public', 'private', 'USAGE') THEN
    RAISE EXCEPTION 'FAIL: private schema is accessible to public roles';
  END IF;

  SELECT count(*) INTO v_count
  FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
  WHERE n.nspname='private'
    AND p.proname IN ('site_2fa_ok','site_papel','site_eh_dono','site_pode_editar','site_pode_ver')
    AND p.prosecdef
    AND has_function_privilege('authenticated',p.oid,'EXECUTE')
    AND has_function_privilege('service_role',p.oid,'EXECUTE')
    AND NOT has_function_privilege('anon',p.oid,'EXECUTE');
  IF v_count <> 5 THEN
    RAISE EXCEPTION 'FAIL: expected 5 correctly secured private helpers, found %', v_count;
  END IF;

  SELECT count(*) INTO v_count
  FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
  WHERE n.nspname='public'
    AND p.proname IN ('site_2fa_ok','site_papel','site_eh_dono','site_pode_editar','site_pode_ver');
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'FAIL: public helper RPC functions remain';
  END IF;

  SELECT count(*) INTO v_count
  FROM pg_policies
  WHERE schemaname='public'
    AND (coalesce(qual,'') || ' ' || coalesce(with_check,'')) LIKE '%private.site_%';
  IF v_count < 20 THEN
    RAISE EXCEPTION 'FAIL: expected RLS policies to reference private helpers, found %', v_count;
  END IF;
END;
$test$;

SELECT 'PASS: five RLS helpers moved to private schema; policies retained' AS resultado;
