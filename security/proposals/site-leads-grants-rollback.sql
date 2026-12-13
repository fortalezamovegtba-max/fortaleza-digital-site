-- ROLLBACK DA PROPOSTA site-leads-grants.sql.
-- Restaura os grants de tabela observados em pg_class.relacl em 2026-12-13.
-- Usar apenas se a migração proposta tiver sido aplicada e após aprovação.
-- Não altera policies, dados, função do trigger ou Storage.

REVOKE ALL PRIVILEGES ON TABLE public.site_leads FROM anon;
GRANT INSERT, REFERENCES, SELECT, TRIGGER, MAINTAIN
  ON TABLE public.site_leads TO anon;

REVOKE ALL PRIVILEGES ON TABLE public.site_leads FROM authenticated;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
  ON TABLE public.site_leads TO authenticated;
