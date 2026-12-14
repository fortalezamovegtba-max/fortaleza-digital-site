-- PROPOSTA DE CORREÇÃO — NÃO EXECUTAR DIRETAMENTE EM PRODUÇÃO.
-- Projeto: xefeimjmvofeujcqlnuv (site Fortaleza Digital Security).
-- Pré-condição: trigger public.site_leads_freio já existe em BEFORE INSERT.
-- A função mantém os limites atuais: 20/10 min e 200/24 h por site.
-- A trava transacional impede que requisições simultâneas ultrapassem os limites.
-- O horário é sempre definido pelo servidor, após obter a trava.

CREATE OR REPLACE FUNCTION public.site_leads_freio()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_now timestamptz;
  v_recent bigint;
  v_daily bigint;
BEGIN
  -- Serializa a contagem por site até o fim da transação.
  -- O hash é apenas uma chave de trava; colisões ocasionam serialização extra,
  -- nunca liberação indevida do limite.
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(NEW.site, 0)
  );

  -- Nunca confiar em criado_em enviado pelo navegador/API.
  NEW.criado_em := pg_catalog.clock_timestamp();
  v_now := NEW.criado_em;

  SELECT
    count(*) FILTER (
      WHERE l.criado_em > v_now - interval '10 minutes'
    ),
    count(*)
  INTO v_recent, v_daily
  FROM public.site_leads AS l
  WHERE l.site = NEW.site
    AND l.criado_em > v_now - interval '1 day'
    AND l.criado_em <= v_now;

  IF v_recent >= 20 OR v_daily >= 200 THEN
    RAISE EXCEPTION
      'Muitos envios agora. Tente de novo em alguns minutos ou fale pelo WhatsApp.';
  END IF;

  RETURN NEW;
END;
$function$;

-- Índice existente confirmado pela auditoria:
-- site_leads_lista ON public.site_leads (site, criado_em DESC)
-- Não criar índice duplicado.
