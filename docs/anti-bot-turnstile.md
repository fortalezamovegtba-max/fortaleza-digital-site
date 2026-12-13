# Proteção anti-robô do formulário (Cloudflare Turnstile)

Estado: **preparado, desligado**. `TURNSTILE_SITE_KEY` está vazia em `config.js`, então o formulário funciona como antes.

## Fluxo quando ligado
Navegador → Edge Function `contato-publico` → Siteverify (success, hostname, action `contato`) → `site_leads` (site `digital`).
Os limites do gatilho `site_leads_freio` continuam valendo. O honeypot também é conferido no servidor.

## Ordem para ativar (só após a revisão técnica)
1. Cloudflare → Turnstile → criar widget **Managed** (grátis) com os domínios `fortalezadigitalsecurity.com.br` e `www.fortalezadigitalsecurity.com.br`.
2. Supabase → Edge Functions → Secrets → criar `TURNSTILE_SECRET_KEY` com a chave secreta. Não enviar por chat nem gravar no GitHub.
3. Publicar a função `contato-publico` com `verify_jwt = false` (`supabase/config.toml`).
4. Testar a função antes de mexer no site: pedido sem token deve dar 403.
5. Preencher `TURNSTILE_SITE_KEY` (chave **pública**) em `config.js`, revisar e publicar o site.
6. Fazer um envio de teste (contato fictício) e um segundo, para ver o token renovar.
7. Aplicar `supabase/proposals/site-leads-digital-so-pela-funcao.sql`. **Só aqui** o envio direto pela API fica bloqueado.
8. Confirmar que um INSERT direto com a chave pública para `site = 'digital'` é negado e que o site Fortaleza Move continua gravando.

## Como voltar
1. Primeiro remover a política (comando no fim do arquivo SQL).
2. Depois esvaziar `TURNSTILE_SITE_KEY`.

## Limites conhecidos
- O site Fortaleza Move grava direto na mesma tabela (`site = 'move'`) e **não** fica protegido.
- O cabeçalho `Origin` pode ser falsificado fora do navegador; quem barra o robô é o token.
- O Supabase informa que as chaves antigas (`anon`/`service_role`) valem até o fim de 2026. `config.js` usa a `anon`: migrar para `sb_publishable_...` nos dois sites e no painel é urgente e é outra tarefa.

## Testes
`node --test tests/antibot/` (Siteverify e banco simulados).
