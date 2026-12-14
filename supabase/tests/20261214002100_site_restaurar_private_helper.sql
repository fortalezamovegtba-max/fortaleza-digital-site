-- Read-only regression test for the site backup restore authorization path.
-- Run as a privileged test role. No backup is restored and no site data is changed.
DO $test$
DECLARE
  v_message text;
BEGIN
  PERFORM set_config('role', 'authenticated', true);

  BEGIN
    PERFORM public.site_restaurar('digital', '{}'::jsonb);
    RAISE EXCEPTION 'FAIL: caller without an authenticated owner identity passed authorization';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
    IF v_message <> 'Só o dono do site pode restaurar um backup.' THEN
      RAISE EXCEPTION 'FAIL: unexpected restore authorization result: %', v_message;
    END IF;
  END;

  PERFORM set_config('role', 'none', true);
END;
$test$;

DO $verify$
DECLARE
  v_definition text;
  v_is_definer boolean;
BEGIN
  SELECT pg_get_functiondef(p.oid), p.prosecdef
    INTO v_definition, v_is_definer
  FROM pg_proc p
  WHERE p.oid = 'public.site_restaurar(text,jsonb)'::regprocedure;

  IF position('private.site_eh_dono' IN v_definition) = 0 THEN
    RAISE EXCEPTION 'FAIL: restore RPC does not use private.site_eh_dono';
  END IF;
  IF position('public.site_eh_dono' IN v_definition) > 0 THEN
    RAISE EXCEPTION 'FAIL: stale public.site_eh_dono reference remains';
  END IF;
  IF v_is_definer THEN
    RAISE EXCEPTION 'FAIL: restore RPC unexpectedly changed to SECURITY DEFINER';
  END IF;
  IF NOT has_function_privilege('authenticated', 'public.site_restaurar(text,jsonb)', 'EXECUTE')
     OR NOT has_function_privilege('service_role', 'public.site_restaurar(text,jsonb)', 'EXECUTE') THEN
    RAISE EXCEPTION 'FAIL: existing restore RPC grants were not preserved';
  END IF;
END;
$verify$;

SELECT 'PASS: restore RPC calls private helper and preserves fail-closed authorization' AS resultado;
