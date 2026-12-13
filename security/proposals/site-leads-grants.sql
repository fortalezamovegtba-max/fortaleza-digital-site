-- PROPOSTA DE CORREÇÃO — NÃO EXECUTAR DIRETAMENTE EM PRODUÇÃO.
-- Projeto: xefeimjmvofeujcqlnuv (site Fortaleza Digital Security).
-- Privilégios atuais foram lidos de pg_class.relacl em 2026-12-13.
-- O painel usa SELECT, UPDATE somente em lida e DELETE conforme RLS.
-- O formulário público insere apenas site/nome/contato/mensagem/origem.

-- Remover os privilégios amplos de anon, incluindo SELECT, REFERENCES,
-- TRIGGER e MAINTAIN. O RLS continua sendo uma camada adicional.
REVOKE ALL PRIVILEGES ON TABLE public.site_leads FROM anon;

-- O formulário público não envia id, criado_em ou lida:
-- id tem default; criado_em é imposto pelo trigger; lida tem default false.
GRANT INSERT (site, nome, contato, mensagem, origem)
  ON TABLE public.site_leads TO anon;

-- O painel não insere contatos nem altera outros campos do lead.
REVOKE ALL PRIVILEGES ON TABLE public.site_leads FROM authenticated;

-- Leitura e exclusão continuam protegidas pelas policies RLS existentes.
GRANT SELECT, DELETE ON TABLE public.site_leads TO authenticated;

-- O painel só altera o estado lida; a policy RLS continua exigindo papel editor.
GRANT UPDATE (lida) ON TABLE public.site_leads TO authenticated;

-- service_role e proprietário não são alterados.
