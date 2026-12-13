-- Testes funcionais em PostgreSQL descartável.
-- Requer tests/sql/site-leads-fixture.sql e a proposta site-leads-hardening.sql.

DO $test$
DECLARE
  v_saved timestamptz;
BEGIN
  INSERT INTO public.site_leads
    (site, nome, contato, mensagem, origem, criado_em)
  VALUES
    ('digital', 'Teste', 'teste@example.invalid', 'teste', 'test', '2000-01-01T00:00:00Z');

  SELECT criado_em INTO v_saved
  FROM public.site_leads
  WHERE site = 'digital';

  IF v_saved < pg_catalog.clock_timestamp() - interval '1 minute'
     OR v_saved > pg_catalog.clock_timestamp() THEN
    RAISE EXCEPTION 'FAIL: criado_em não foi substituído pelo horário do servidor';
  END IF;
END;
$test$;

-- O limite de 20 envios em 10 minutos deve aceitar 20 e rejeitar o 21º.
TRUNCATE TABLE public.site_leads;
DO $test$
DECLARE
  i integer;
  v_blocked boolean := false;
BEGIN
  FOR i IN 1..20 LOOP
    INSERT INTO public.site_leads (site, nome, contato)
    VALUES ('digital', 'Teste', 'teste@example.invalid');
  END LOOP;

  BEGIN
    INSERT INTO public.site_leads (site, nome, contato)
    VALUES ('digital', 'Teste', 'teste@example.invalid');
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM LIKE 'Muitos envios%' THEN
      v_blocked := true;
    ELSE
      RAISE;
    END IF;
  END;

  IF NOT v_blocked THEN
    RAISE EXCEPTION 'FAIL: 21º envio não foi bloqueado';
  END IF;

  -- O contador é independente para cada site.
  INSERT INTO public.site_leads (site, nome, contato)
  VALUES ('move', 'Teste', 'teste@example.invalid');
END;
$test$;

-- O limite diário deve ser testado com registros fora da janela de 10 minutos.
TRUNCATE TABLE public.site_leads;
ALTER TABLE public.site_leads DISABLE TRIGGER site_leads_freio;
INSERT INTO public.site_leads (site, nome, contato, criado_em)
SELECT 'digital', 'Seed', 'seed@example.invalid',
       pg_catalog.clock_timestamp() - interval '1 hour'
FROM generate_series(1, 200);
ALTER TABLE public.site_leads ENABLE TRIGGER site_leads_freio;

DO $test$
DECLARE
  v_blocked boolean := false;
BEGIN
  BEGIN
    INSERT INTO public.site_leads (site, nome, contato)
    VALUES ('digital', 'Teste', 'teste@example.invalid');
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM LIKE 'Muitos envios%' THEN
      v_blocked := true;
    ELSE
      RAISE;
    END IF;
  END;

  IF NOT v_blocked THEN
    RAISE EXCEPTION 'FAIL: limite de 200 envios em 24 horas não foi aplicado';
  END IF;
END;
$test$;

-- Registros com data futura legada não podem causar bloqueio indefinido.
TRUNCATE TABLE public.site_leads;
ALTER TABLE public.site_leads DISABLE TRIGGER site_leads_freio;
INSERT INTO public.site_leads (site, nome, contato, criado_em)
SELECT 'digital', 'Seed futuro', 'seed@example.invalid',
       pg_catalog.clock_timestamp() + interval '30 days'
FROM generate_series(1, 200);
ALTER TABLE public.site_leads ENABLE TRIGGER site_leads_freio;

INSERT INTO public.site_leads (site, nome, contato)
VALUES ('digital', 'Teste', 'teste@example.invalid');

DO $test$
BEGIN
  IF (SELECT count(*) FROM public.site_leads WHERE site = 'digital' AND criado_em <= now()) <> 1 THEN
    RAISE EXCEPTION 'FAIL: timestamp futuro legado foi contado como envio válido';
  END IF;
END;
$test$;

SELECT 'PASS: timestamp do servidor, limites 10 min/24 h e isolamento por site' AS resultado;


-- Least privilege: validar grants do formulário público e do painel.
DO $test$
BEGIN
  IF NOT has_table_privilege('anon', 'public.site_leads', 'INSERT') THEN
    RAISE EXCEPTION 'FAIL: anon perdeu INSERT necessário ao formulário';
  END IF;
  IF has_table_privilege('anon', 'public.site_leads', 'SELECT')
     OR has_table_privilege('anon', 'public.site_leads', 'REFERENCES')
     OR has_table_privilege('anon', 'public.site_leads', 'TRIGGER')
     OR has_table_privilege('anon', 'public.site_leads', 'MAINTAIN') THEN
    RAISE EXCEPTION 'FAIL: anon ainda possui privilégio desnecessário';
  END IF;
  IF NOT has_column_privilege('anon', 'public.site_leads', 'site', 'INSERT')
     OR NOT has_column_privilege('anon', 'public.site_leads', 'nome', 'INSERT')
     OR NOT has_column_privilege('anon', 'public.site_leads', 'contato', 'INSERT')
     OR NOT has_column_privilege('anon', 'public.site_leads', 'mensagem', 'INSERT')
     OR NOT has_column_privilege('anon', 'public.site_leads', 'origem', 'INSERT') THEN
    RAISE EXCEPTION 'FAIL: anon não possui todos os INSERTs necessários';
  END IF;
  IF has_column_privilege('anon', 'public.site_leads', 'criado_em', 'INSERT')
     OR has_column_privilege('anon', 'public.site_leads', 'lida', 'INSERT')
     OR has_column_privilege('anon', 'public.site_leads', 'id', 'INSERT') THEN
    RAISE EXCEPTION 'FAIL: anon ainda pode definir colunas controladas pelo servidor';
  END IF;

  IF NOT has_table_privilege('authenticated', 'public.site_leads', 'SELECT')
     OR NOT has_table_privilege('authenticated', 'public.site_leads', 'DELETE') THEN
    RAISE EXCEPTION 'FAIL: painel perdeu SELECT ou DELETE necessário';
  END IF;
  IF has_table_privilege('authenticated', 'public.site_leads', 'INSERT')
     OR has_table_privilege('authenticated', 'public.site_leads', 'UPDATE')
     OR has_table_privilege('authenticated', 'public.site_leads', 'TRUNCATE')
     OR has_table_privilege('authenticated', 'public.site_leads', 'REFERENCES')
     OR has_table_privilege('authenticated', 'public.site_leads', 'TRIGGER')
     OR has_table_privilege('authenticated', 'public.site_leads', 'MAINTAIN') THEN
    RAISE EXCEPTION 'FAIL: authenticated ainda possui privilégio amplo desnecessário';
  END IF;
  IF NOT has_column_privilege('authenticated', 'public.site_leads', 'lida', 'UPDATE')
     OR has_column_privilege('authenticated', 'public.site_leads', 'criado_em', 'UPDATE')
     OR has_column_privilege('authenticated', 'public.site_leads', 'site', 'UPDATE') THEN
    RAISE EXCEPTION 'FAIL: painel não está limitado à coluna lida';
  END IF;

  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid='public.site_leads'::regclass) THEN
    RAISE EXCEPTION 'FAIL: RLS foi desabilitado';
  END IF;
END;
$test$;

SELECT 'PASS: grants mínimos anon/authenticated e RLS ativo' AS resultado;
