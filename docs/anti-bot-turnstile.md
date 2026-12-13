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


## Auditoria automatica de segredos no GitHub

O workflow `.github/workflows/secret-scan.yml` executa o Gitleaks em pull requests para `main`, em pushes para `main` e branches `security/**` / `feat/**`, e manualmente.

- O checkout usa `fetch-depth: 0`, baixando o historico completo da branch, e o Gitleaks verifica os arquivos e o historico Git disponivel no clone.
- O workflow tem permissao somente de leitura para o conteudo do repositorio e desativa comentarios automaticos.
- Um alerta deve ser investigado; nao se deve copiar o valor encontrado para issues, comentarios ou logs.
- Se um segredo verdadeiro for encontrado, remover o valor do codigo atual nao basta: deve-se revogar/rotacionar a credencial e avaliar a limpeza do historico Git. A limpeza de historico exige planejamento porque altera hashes e pode afetar colaboradores.
- A Site Key do Turnstile e a chave anon/publicavel do Supabase sao publicas por desenho; nao devem ser tratadas como segredos. Alertas correspondentes precisam ser avaliados sem criar allowlist ampla que esconda credenciais privadas.
- O scan do historico alcançavel pela branch nao garante que refs apagadas, forks, caches ou clones externos tenham sido auditados.


## Tratamento das chaves

- **Site Key (pública):** é um identificador do widget Turnstile e precisa ser entregue ao navegador. Por isso, ela pode aparecer em `config.js`, no HTML carregado ou nas ferramentas do navegador. Não é possível torná-la secreta por máscara, ofuscação ou mudança de arquivo. Sua exposição é esperada e não concede, por si só, acesso administrativo à Cloudflare.
- **Secret Key (privada):** deve existir somente como segredo de ambiente `TURNSTILE_SECRET_KEY` da Edge Function no Supabase. O código lê o valor com `Deno.env.get()`; não o inclui na resposta HTTP, não o registra em logs e não o envia ao navegador. Nunca copiar esse valor para o repositório, issues, documentação ou mensagens.
- **Chaves Supabase:** a chave `anon`/publicável também é pública por desenho e não deve ser confundida com a chave `service_role` ou uma chave secreta. A credencial de servidor é lida apenas no runtime da Edge Function.
- A auditoria do PR verifica o conteúdo versionado e o código da função; ela não revela nem lê o valor armazenado nos segredos do Supabase. A confirmação do segredo deve ser feita no painel do Supabase, apenas conferindo que o nome `TURNSTILE_SECRET_KEY` está cadastrado, sem abrir ou copiar seu valor.

## Testes automatizados

node --test tests/antibot/ — testes locais/simulados. Não afirmam que o widget real, a Cloudflare ou a gravação de produção foram testados.
