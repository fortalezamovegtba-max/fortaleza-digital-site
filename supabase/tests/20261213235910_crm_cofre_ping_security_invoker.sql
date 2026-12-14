-- Read-only verification for the legacy health-check RPC.
DO $test$
BEGIN
  IF (SELECT prosecdef FROM pg_proc
      WHERE oid = 'public.crm_cofre_ping()'::regprocedure) THEN
    RAISE EXCEPTION 'FAIL: crm_cofre_ping still uses SECURITY DEFINER';
  END IF;

  IF NOT has_function_privilege('anon', 'public.crm_cofre_ping()', 'EXECUTE') THEN
    RAISE EXCEPTION 'FAIL: existing anonymous health-check access was removed';
  END IF;

  IF NOT has_function_privilege('service_role', 'public.crm_cofre_ping()', 'EXECUTE') THEN
    RAISE EXCEPTION 'FAIL: service_role execute privilege was removed';
  END IF;
END;
$test$;

SELECT 'PASS: crm_cofre_ping is SECURITY INVOKER; existing health-check grants preserved' AS resultado;
