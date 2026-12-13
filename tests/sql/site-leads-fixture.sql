-- Fixture exclusivo para banco PostgreSQL descartável de testes.
-- Não executar em projeto Supabase compartilhado ou produção.

CREATE TABLE public.site_leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  site text NOT NULL CHECK (site IN ('digital', 'move')),
  nome text NOT NULL,
  contato text NOT NULL,
  mensagem text NOT NULL DEFAULT '',
  origem text NOT NULL DEFAULT '',
  criado_em timestamptz NOT NULL DEFAULT now(),
  lida boolean NOT NULL DEFAULT false
);

CREATE INDEX site_leads_lista
  ON public.site_leads (site, criado_em DESC);

-- Stub substituído pela função candidata ao aplicar a proposta.
CREATE OR REPLACE FUNCTION public.site_leads_freio()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  RETURN NEW;
END;
$function$;

CREATE TRIGGER site_leads_freio
BEFORE INSERT ON public.site_leads
FOR EACH ROW
EXECUTE FUNCTION public.site_leads_freio();
