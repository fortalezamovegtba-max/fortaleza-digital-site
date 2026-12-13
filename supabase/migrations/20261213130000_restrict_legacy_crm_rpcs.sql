-- Isola RPCs legadas de snapshot do CRM no banco do site FDS.
-- O CRM atual usa Firebase/Firestore; estas funções não são chamadas pelo site.
-- Mantemos execução apenas para service_role, usada exclusivamente no backend confiável.
BEGIN;

REVOKE EXECUTE ON FUNCTION public.crm_snapshot_assumir(text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.crm_snapshot_assumir(text, text)
  TO service_role;

REVOKE EXECUTE ON FUNCTION public.crm_snapshot_gravar(text, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.crm_snapshot_gravar(text, text, text)
  TO service_role;

COMMENT ON FUNCTION public.crm_snapshot_assumir(text, text) IS
  'RPC administrativa legada; execução restrita a service_role. Não expor a clientes públicos ou autenticados.';
COMMENT ON FUNCTION public.crm_snapshot_gravar(text, text, text) IS
  'RPC administrativa legada; execução restrita a service_role. Não expor a clientes públicos ou autenticados.';

COMMIT;
