-- ROLLBACK EMERGENCIAL da migration 20261213100836_site_leads_serializar_limite.
-- Restaura exatamente a função anterior, inclusive a limitação original.
-- Atenção: a versão restaurada volta a permitir ultrapassagem do limite em envios concorrentes.
CREATE OR REPLACE FUNCTION public.site_leads_freio()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
begin
  if (select count(*) from public.site_leads l where l.site = new.site and l.criado_em > now() - interval '10 minutes') >= 20
     or (select count(*) from public.site_leads l where l.site = new.site and l.criado_em > now() - interval '1 day') >= 200 then
    raise exception 'Muitos envios agora. Tente de novo em alguns minutos ou fale pelo WhatsApp.';
  end if;
  return new;
end
$function$;
