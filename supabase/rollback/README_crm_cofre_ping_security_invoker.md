# Rollback policy: crm_cofre_ping

No automatic rollback to SECURITY DEFINER is provided.

The function body returns only the constant text `ok`. The forward migration
changes only its execution mode to SECURITY INVOKER and preserves the existing
EXECUTE grants, including the anonymous grant used by the legacy health-check
caller. Therefore the compatibility path is preserved without elevated rights.

Reverting to SECURITY DEFINER would reintroduce the exact security finding and
is not an acceptable routine rollback. If a future, documented implementation
requires elevated privileges, redesign that operation with narrowly scoped
privileges and a dedicated function rather than restoring this mode.
