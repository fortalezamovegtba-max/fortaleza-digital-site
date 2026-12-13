-- Least privilege for public site leads.
-- Public submissions must pass through the Turnstile-validated Edge Function.
-- The browser does not receive direct table access.
-- The authenticated admin panel can read/delete rows under RLS and update
-- only the "lida" flag. service_role remains unchanged.

BEGIN;

REVOKE ALL PRIVILEGES ON TABLE public.site_leads FROM anon;

REVOKE ALL PRIVILEGES ON TABLE public.site_leads FROM authenticated;
GRANT SELECT, DELETE ON TABLE public.site_leads TO authenticated;
GRANT UPDATE (lida) ON TABLE public.site_leads TO authenticated;

-- Keep RLS, its three existing policies, the rate-limit trigger and service_role.
COMMIT;
