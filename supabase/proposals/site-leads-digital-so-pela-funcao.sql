-- PROPOSTA. NÃO EXECUTAR antes de: função publicada, site novo no ar e envio real testado.
-- Sem isto, um robô ainda grava direto pela API usando a chave pública.
-- Vale só para site = 'digital'. O site Fortaleza Move (site = 'move') continua gravando como hoje.
-- A Edge Function usa a chave de servidor, que não passa por RLS.
create policy site_leads_digital_so_pela_funcao
  on public.site_leads
  as restrictive
  for insert
  to anon, authenticated
  with check (site <> 'digital');

-- ROLLBACK (obrigatório ANTES de voltar o site para a versão antiga):
-- drop policy site_leads_digital_so_pela_funcao on public.site_leads;
