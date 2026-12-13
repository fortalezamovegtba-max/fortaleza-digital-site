# Proteção anti-robô do formulário (Cloudflare Turnstile)

Estado desta branch: **integração preparada e chave pública configurada** em config.js. A chave secreta deve permanecer somente nos segredos do Supabase; nunca deve ser colocada no GitHub ou no navegador.

A Edge Function contato-publico está publicada no projeto Supabase. A integração só será considerada validada depois do teste ponta a ponta no formulário real do site.

## Fluxo

Navegador → widget Turnstile → Edge Function contato-publico → Siteverify → site_leads com site = 'digital'.

O servidor confere o token, a ação contato e o hostname autorizado antes de gravar. Sem token válido ou sem configuração, a gravação é recusada. O gatilho site_leads_freio continua valendo.

## Validação e ativação

1. Revisar o PR e confirmar que a chave pública está correta e que a chave secreta existe no Supabase, sem revelar seu valor.
2. Após autorização para mesclar/publicar, disponibilizar a versão do site com o widget.
3. Abrir o próprio site e enviar um contato de teste claramente fictício.
4. Confirmar que o widget aparece, que a Edge Function aceita o token real e que o registro chega em site_leads com site = 'digital'.
5. Confirmar que um token já utilizado não pode ser reutilizado e que o formulário renova o desafio para uma nova tentativa.
6. Confirmar que o fluxo do Fortaleza Move (site = 'move') continua funcionando.
7. Somente depois desses testes, avaliar e aplicar a proposta SQL supabase/proposals/site-leads-digital-so-pela-funcao.sql, que bloqueia INSERT direto apenas para site = 'digital'.

Os testes automatizados do PR usam Siteverify, banco e navegador simulados. Eles verificam o comportamento do código, mas **não substituem** o teste real descrito acima.

## Como voltar atrás

Se a integração causar falha depois de ativada, primeiro restaurar a capacidade de INSERT direto removendo a política restritiva (caso ela já tenha sido aplicada); depois retirar a chave pública de config.js e publicar a versão corrigida. A chave secreta não deve ser exposta nem copiada para o repositório.

## Limites conhecidos

- O site Fortaleza Move grava diretamente na mesma tabela (site = 'move') e não passa por este Turnstile.
- O cabeçalho Origin restringe o uso pelo navegador, mas pode ser falsificado fora dele; a validação real depende do token confirmado pela Cloudflare.
- O repositório ainda usa a chave pública antiga anon do Supabase. A migração para a chave publicável atual deve ser tratada como tarefa separada, coordenada nos sites e no painel, sem interromper o Fortaleza Move.

## Testes automatizados

node --test tests/antibot/ — testes locais/simulados. Não afirmam que o widget real, a Cloudflare ou a gravação de produção foram testados.
