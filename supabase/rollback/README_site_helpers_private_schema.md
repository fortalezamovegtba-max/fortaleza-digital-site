# Rollback policy: private RLS helper functions

No routine rollback moves these SECURITY DEFINER functions back into `public`.
Doing so would re-expose them as callable RPC endpoints and recreate the
Supabase security warnings.

The migration preserves the original function OIDs, so PostgreSQL policy
dependencies continue to point to the same functions after their schema move.
The forward change is verified by checking the five helpers, grants, schema
usage and the policies that depend on them.

If an application compatibility issue is discovered, investigate the affected
policy and client before changing schema placement. Do not restore public
EXECUTE access or move SECURITY DEFINER functions back to an API-exposed schema.
