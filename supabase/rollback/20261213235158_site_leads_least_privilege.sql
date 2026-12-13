-- SAFE COMPATIBILITY ROLLBACK.
-- Do not restore the previous broad grants: they included TRUNCATE for
-- authenticated and direct table privileges for anon.
-- If a confirmed admin-panel compatibility issue requires broader updates,
-- this restores table-level UPDATE for authenticated while keeping:
--   * anon without direct table access;
--   * TRUNCATE / TRIGGER / REFERENCES revoked;
--   * RLS policies and service_role unchanged.
--
-- This is intentionally not a full security rollback.

GRANT UPDATE ON TABLE public.site_leads TO authenticated;
