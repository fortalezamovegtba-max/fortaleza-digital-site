# Fortaleza Digital Security — site

Site institucional da Fortaleza Digital Security, publicado em https://fortalezadigitalsecurity.com.br.

## Prévia do site no painel

A tela inicial do painel exibe uma prévia visual da página pública. O conteúdo é consultado pelo próprio painel com a chave pública e enviado ao quadro por `postMessage`, contendo somente textos, configurações, itens, fotos publicados (`live = true`) e, quando aplicável, publicações visíveis. A página incorporada permanece em `sandbox="allow-scripts"`, sem `allow-same-origin`, sem sessão administrativa e sem acesso ao armazenamento do painel.

Na prévia, links e formulários ficam desativados. O Turnstile não é executado dentro do quadro; uma indicação informa que a verificação continua ativa no formulário público. O envio real permanece protegido pela validação obrigatória no servidor. O teste automatizado de isolamento fica em `tests/painel/preview-isolation.test.mjs`.

## Estrutura

- Site público: páginas e arquivos estáticos na raiz do repositório.
- Painel administrativo: diretório `painel/`.
- Cartão digital: diretório `cartao/`.
- Backend de conteúdo e contatos: Supabase `xefeimjmvofeujcqlnuv`, compartilhado com o site Fortaleza Move.
- Banco PostgreSQL 17.11; tabelas públicas com RLS.

## Formulário de contato

O formulário público usa a Edge Function `contato-publico`, atualmente ACTIVE (versão 5). A função valida o Turnstile no servidor, restringe origem/hostname/ação, valida os campos e grava o lead com credencial de servidor. O navegador não faz INSERT direto em `site_leads`.

O responsável informou que cadastrou o segredo do Turnstile e enviou um formulário de teste. O valor do segredo não é armazenado neste repositório nem deve ser publicado.

## Segurança confirmada

- RLS ativo nas tabelas de conteúdo e contatos.
- Visitantes anônimos só leem conteúdo publicado.
- `anon` não tem acesso direto a `site_leads`; a gravação é feita pela Edge Function.
- O painel autenticado pode atualizar somente `site_leads.lida`, além das operações permitidas pelas policies.
- O limite de contatos usa bloqueio transacional por site: 20 envios em 10 minutos e 200 em 24 horas.
- Helpers de autorização ficam no schema privado.
- As RPCs antigas de snapshot do cofre não são executáveis por `anon` nem `authenticated`.
- O bucket `site-fotos` é público para imagens destinadas ao site; não armazenar documentos ou arquivos privados nele.

## Testes

- PR #13: verificações básicas de sintaxe e diff — aprovado.
- PR #18: testes anti-robô, verificações do site e Gitleaks — aprovados.
- PR #21: testes do painel e formulário — aprovados.
- PR #24: verificações básicas e testes anti-robô — aprovados.
- PR #12: auditoria e documentação FDS mescladas em 14/12/2026; os testes de sintaxe, cobertura CSP e formulário anti-robô passaram.
- PR #19 do site Fortaleza Move: documentação e cobertura CSP mescladas em 14/12/2026 (commit `eb6cb788`).
- PR #12 desta documentação FDS: permanece aberto; a mesclagem aguarda o GitHub reconhecer o check obrigatório `Sintaxe JavaScript`.

## Documentação e pendências

Consulte [pendencias.md](pendencias.md) para o estado detalhado, evidências, decisões pendentes e histórico. O [CHANGELOG.md](CHANGELOG.md) registra as principais alterações concluídas.

O painel permite salvar, pelo botão **Salvar textos**, a descrição acessível (`alt`) e a legenda visível (`legenda`) separadamente. A legenda aparece junto das fotos do portfólio e do banner quando preenchida. A obrigatoriedade de MFA ainda depende de decisão.
