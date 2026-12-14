-- Move SECURITY DEFINER helpers out of the API-exposed public schema.
-- Their function OIDs remain unchanged, so existing RLS policy dependencies
-- continue to reference the same functions after the schema move.

CREATE SCHEMA IF NOT EXISTS private AUTHORIZATION postgres;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
REVOKE ALL ON SCHEMA private FROM anon;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

ALTER FUNCTION public.site_2fa_ok() SET SCHEMA private;
ALTER FUNCTION public.site_papel(text) SET SCHEMA private;
ALTER FUNCTION public.site_eh_dono(text) SET SCHEMA private;
ALTER FUNCTION public.site_pode_editar(text) SET SCHEMA private;
ALTER FUNCTION public.site_pode_ver(text) SET SCHEMA private;

-- Recreate moved function bodies with explicit private references.
-- SECURITY DEFINER is retained because RLS uses these helpers to avoid
-- recursive policy evaluation while reading the user's own site profile.
CREATE OR REPLACE FUNCTION private.site_2fa_ok()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  select coalesce((select auth.jwt() ->> 'aal'), '') = 'aal2'
      or not exists (
        select 1 from auth.mfa_factors f
        where f.user_id = (select auth.uid())
          and f.status = 'verified'
      );
$function$;

CREATE OR REPLACE FUNCTION private.site_papel(p_site text)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  select p.papel
  from public.site_perfis p
  where p.user_id = (select auth.uid())
    and p.site = p_site
    and private.site_2fa_ok()
  limit 1;
$function$;

CREATE OR REPLACE FUNCTION private.site_eh_dono(p_site text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  select coalesce(private.site_papel(p_site) = 'dono', false);
$function$;

CREATE OR REPLACE FUNCTION private.site_pode_editar(p_site text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  select coalesce(private.site_papel(p_site) in ('dono', 'editor'), false);
$function$;

CREATE OR REPLACE FUNCTION private.site_pode_ver(p_site text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  select coalesce(private.site_papel(p_site) in ('dono', 'editor', 'leitor'), false);
$function$;

REVOKE ALL ON FUNCTION private.site_2fa_ok() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.site_papel(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.site_eh_dono(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.site_pode_editar(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.site_pode_ver(text) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION private.site_2fa_ok() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.site_papel(text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.site_eh_dono(text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.site_pode_editar(text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.site_pode_ver(text) TO authenticated, service_role;
