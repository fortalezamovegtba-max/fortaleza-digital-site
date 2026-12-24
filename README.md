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

## Painel: fotos

O painel permite salvar, pelo botão **Salvar textos**, a descrição acessível (`alt`) e a legenda visível (`legenda`) separadamente. A legenda aparece junto das fotos do portfólio e do banner quando preenchida.

## Triagem Auto XDR 24/12/2026 (grupo A)

- Chave Firebase (`firebase-config.js:3`, histórico): chave web pública do projeto `fortaleza-digital-17635` (termina `XbH0`), restrita a Identity Toolkit API + Token Service API em 06–07/12/2026; arquivo removido em 12/12/2026 na migração para o Supabase. Alarme falso/risco aceito, registrado em `.gitleaksignore`. Pendência do dono: confirmar no console Google que a restrição continua (e apagar a chave se o projeto Firebase não for mais usado) — exige o "sim" dele, fora desta PR.
- `missing-integrity` (`index.html:8-9`): `preconnect`/`dns-prefetch` não carregam arquivo, SRI não se aplica; script externo real (Turnstile) é dinâmico da Cloudflare, sem SRI estável, limitado pela CSP. Registrado com `nosemgrep` justificado.
- `unknown-value-with-script-tag` (teste Turnstile): o teste lê o próprio `index.html` como texto; nada entra no DOM. Registrado com `nosemgrep` justificado.
- `postMessage` da prévia: site valida origem exata do painel e responde só para ela; painel valida origem opaca (`"null"`, sandbox sem `allow-same-origin`) + fonte = próprio quadro. O envio do painel mantém `"*"` porque quadro de origem opaca só recebe assim; destino é validado antes (origem oficial exata) e o conteúdo é só público. Registrado no código.

## Anotações internas

Pendências, auditorias e histórico ficam num repositório privado. Não publicar essas anotações aqui.
