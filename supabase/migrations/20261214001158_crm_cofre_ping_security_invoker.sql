-- This migration version matches production history: 20261214001158.
-- This RPC returns only a constant health-check string and needs no elevated rights.
-- Keep existing EXECUTE grants for compatibility with its external health-check caller.
ALTER FUNCTION public.crm_cofre_ping() SECURITY INVOKER;
