-- This RPC returns only a constant health-check string.
-- It does not need elevated database privileges.
-- Keep the existing EXECUTE grants for compatibility with the external
-- health-check client while removing SECURITY DEFINER execution.

ALTER FUNCTION public.crm_cofre_ping() SECURITY INVOKER;
