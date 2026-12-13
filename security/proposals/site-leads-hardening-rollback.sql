-- ROLLBACK DA PROPOSTA site-leads-hardening.sql.
-- Executar somente após aprovação e somente se a versão anterior for a esperada.
-- Restaura exatamente a função observada na auditoria de 2026-12-13.
-- Não altera tabela, dados, grants, policies ou trigger.

CREATE OR REPLACE FUNCTION public.site_leads_freio()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  IF (
    SELECT count(*)
    FROM public.site_leads AS l
    WHERE l.site = NEW.site
      AND l.criado_em > now() - interval '10 minutes'
  ) >= 20
  OR (
    SELECT count(*)
    FROM public.site_leads AS l
    WHERE l.site = NEW.site
      AND l.criado_em > now() - interval '1 day'
  ) >= 200 THEN
    RAISE EXCEPTION
      'Muitos envios agora. Tente de novo em alguns minutos ou fale pelo WhatsApp.';
  END IF;

  RETURN NEW;
END;
$function$;
