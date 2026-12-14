-- Least privilege and concurrency-safe protection for site administrator profiles.
REVOKE TRUNCATE, TRIGGER, REFERENCES ON TABLE public.site_perfis FROM authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.site_perfis TO authenticated;

CREATE OR REPLACE FUNCTION public.site_perfis_ultimo_dono()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  -- Serialize owner removal/demotion per site to avoid concurrent last-owner races.
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(OLD.site, 0)
  );

  IF OLD.papel = 'dono'
     AND (
       TG_OP = 'DELETE'
       OR NEW.papel <> 'dono'
       OR NEW.site <> OLD.site
     )
  THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.site_perfis AS p
      WHERE p.site = OLD.site
        AND p.papel = 'dono'
        AND p.user_id <> OLD.user_id
    ) THEN
      RAISE EXCEPTION 'O site precisa ter pelo menos um dono.';
    END IF;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$function$;
