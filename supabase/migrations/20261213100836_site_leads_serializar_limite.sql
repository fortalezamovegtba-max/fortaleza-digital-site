-- Serializa envios por site antes de conferir os limites do formulário público.
-- Migration aplicada no Supabase em 2026-12-13 (versão 20261213100836).
-- Não altera tabelas, políticas RLS, dados ou limites configurados.
CREATE OR REPLACE FUNCTION public.site_leads_freio()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
begin
  -- Evita que transações simultâneas consultem a mesma contagem e ultrapassem
  -- os limites de 20 envios/10 minutos e 200 envios/24 horas por site.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(coalesce(new.site, ''), 0)
  );

  if (select count(*) from public.site_leads l
      where l.site = new.site and l.criado_em > now() - interval '10 minutes') >= 20
     or (select count(*) from public.site_leads l
         where l.site = new.site and l.criado_em > now() - interval '1 day') >= 200 then
    raise exception 'Muitos envios agora. Tente de novo em alguns minutos ou fale pelo WhatsApp.';
  end if;
  return new;
end
$function$;

-- Rollback (se necessário): substituir a função acima pela definição anterior
-- registrada na migration anterior/backup de auditoria.
