## Atualização de decisões e validações — 14/12/2026

- **Turnstile:** validação manual concluída nos dois sites. Foram confirmados três registros de formulário em cada site (seis no total) no Supabase. Não é necessário novo envio de teste nesta rodada.
- **Backup de imagens:** por decisão do responsável, não será desenvolvido backup adicional dos arquivos binários do Storage. As imagens originais já são guardadas em uma pasta própria e podem ser reenviadas. O backup atual de conteúdo/metadados permanece como está.
- **Documentação contínua:** novas correções, resultados de testes, merges e decisões devem ser registrados nesta documentação conforme a auditoria avançar. Preservar o histórico abaixo.
- **Registro da atualização documental:** PR #36 mesclada em 14/12/2026 (merge commit `51ac8d367d66d932c27037021feb0f17078d8389`). Testes `Sintaxe JavaScript`, `Gitleaks`, `testes` e `Cobertura CSP das páginas HTML`: todos SUCCESS.

# Pendências — Fortaleza Digital Security

> Situação consolidada em 14/12/2026. A seção **Situação atual** abaixo prevalece sobre anotações históricas posteriores, que foram mantidas para preservar o histórico da auditoria.
> Auditoria da branch `main` no commit `46d768713da4d6736116eb8386d3b738401ccd8b`, com consultas somente de leitura ao Supabase `xefeimjmvofeujcqlnuv` (PostgreSQL 17.11).

## Situação atual — 14/12/2026

### Concluído e verificado

- Supabase ativo e saudável; migrações de produção listadas até `20261214150441_admin_roles_least_privilege` (migration compartilhada de permissões dos papéis).
- Tabelas públicas do site com RLS habilitado. A leitura anônima de fotos e itens está limitada a registros com `live = true`; posts públicos dependem de `publicado = true`.
- Formulários FDS e Move usam funções Edge separadas. `contato-publico` está ACTIVE (versão 5) e `contato-publico-move` está ACTIVE (versão 4). Em 14/12/2026, foram confirmados no banco três envios de formulário do FDS e três da Move (seis registros no total). O conteúdo pessoal dos registros não foi exposto nesta documentação. Nenhum valor de segredo foi lido.
- `site_leads`: RLS ativo; `anon` não tem acesso direto; leitura e atualização de `lida` exigem papel dono/editor; exclusão exige dono. A gravação do formulário usa `service_role` dentro da Edge Function.
- O trigger `site_leads_freio` usa advisory transaction lock por site e mantém os limites de 20 envios/10 minutos e 200/24 horas. A coluna `criado_em` tem default `now()`; as Edge Functions não recebem nem enviam esse campo.
- As duas RPCs antigas de snapshot `crm_snapshot_assumir` e `crm_snapshot_gravar` só permitem EXECUTE a `service_role` e `postgres`. Os helpers de autorização do site foram movidos para o schema privado; as policies continuam referenciando os helpers.
- `crm_cofre_ping()` permanece executável por `anon` e `service_role`, mas é SECURITY INVOKER e retorna apenas `ok`; o acesso anônimo foi mantido para o health-check.
- O bucket `site-fotos` é público por finalidade de publicação, limitado a 5 MiB e JPEG/PNG/WebP. Envio/alteração exigem editor/dono; exclusão exige dono, sempre na pasta do site correspondente.
- PR #21 implementou o salvamento de `alt`; PR #26 adicionou o campo `legenda` separado e o botão **Salvar textos** para gravar ambos. A legenda aparece no portfólio e no banner quando preenchida.
- CI básico (PR #13), Turnstile FDS (PR #18), salvamento de descrição (PR #21), helpers privados (PR #24) e matriz de papéis (PR #41) têm execuções GitHub Actions consultadas com conclusão SUCCESS.
- A matriz dono/editor/leitor foi aplicada no painel e no RLS compartilhado pela migration `20261214150441_admin_roles_least_privilege`; FDS PR #41 e Move PR #32 estão mescladas.
- O nome do arquivo da migration foi alinhado ao registro real do Supabase pela FDS PR #42, mesclada com commit d2a42931c92024cf7d3df7b83b8ab4e291e4a869; não houve reaplicação do SQL.

### Pendências confirmadas ou decisões necessárias

1. **MFA obrigatório:** a função `private.site_2fa_ok()` libera contas sem fator MFA verificado. Definir se dono/administradores devem ser obrigados a usar TOTP e preparar recuperação antes de alterar.
2. **Legenda visível nas fotos:** concluída pela PR #26, já mesclada. O painel salva `alt` e `legenda` separadamente; o site exibe a legenda quando preenchida.
3. **Cabeçalhos HTTP e CSP:** a verificação externa de 14/12/2026 confirmou HSTS (`max-age=31556952`), mas não encontrou CSP como cabeçalho HTTP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy ou Permissions-Policy. Na branch deste PR, todas as 13 páginas HTML com `<head>` agora possuem CSP via meta tag; os dois arquivos simples de verificação do Google, sem estrutura `<head>`, foram preservados. As políticas consideram estilos inline, recursos locais e Supabase. Foi criado teste automatizado de cobertura e workflow próprio; os testes de cobertura CSP, sintaxe/qualidade e formulário anti-robô concluíram SUCCESS no commit mais recente desta branch. **Cabeçalhos HTTP continuam pendentes:** a zona `fortalezadigitalsecurity.com.br` consultada na Cloudflare aparece com status `pending`; não foi criada regra, não houve alteração de DNS e não há confirmação de que o tráfego passe pela Cloudflare. Quando a zona estiver ativa e o proxy confirmado, aplicar cabeçalhos de resposta específicos por domínio: CSP FDS permitindo scripts locais, Supabase e o Worker de licenças; X-Frame-Options `DENY`; X-Content-Type-Options `nosniff`; Referrer-Policy `strict-origin-when-cross-origin`; Permissions-Policy restringindo câmera, microfone, geolocalização e pagamentos. Manter o HSTS atual, sem preload ou ampliação de escopo nesta etapa. TLS 1.3 válido; HTTP redireciona com 301 para HTTPS. Certificado FDS vence em 27/01/2027 e Move em 10/02/2027 (datas verificadas em 14/12/2026).
   **Configuração preparada para o cabeçalho HTTP CSP FDS (ainda não aplicada):**
   ```
   default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://xefeimjmvofeujcqlnuv.supabase.co; font-src 'self' data:; connect-src 'self' https://xefeimjmvofeujcqlnuv.supabase.co https://fortaleza-licencas.fortalezadigitalsecurity.workers.dev; object-src 'none'; frame-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
   ```
   Cabeçalhos adicionais: `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` e `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()`. Manter HSTS atual.
4. **Backup das imagens — decisão:** não implementar exportação/restauração dos arquivos binários do Storage nesta etapa. O responsável mantém cópias originais de todas as imagens em uma pasta própria e poderá reenviá-las se necessário. O backup atual continua cobrindo conteúdo, metadados e URLs; essa limitação é conhecida e aceita. Não tratar como pendência recorrente, salvo se o processo de armazenamento local mudar.
5. **Chave pública Supabase:** o frontend ainda usa a chave pública legada `anon`. Planejar migração para chave publishable coordenada entre os dois sites e demais clientes do projeto compartilhado; a chave pública não é segredo.
6. **Cofre:** o advisor informa que `cofre.acesso` não tem chave primária e que as três tabelas do schema `cofre` não têm policies. A consulta confirmou RLS ativo e grants apenas para `postgres`; não há evidência de exposição direta a `anon`/ `authenticated`. Tratar como revisão de desenho, não como falha pública confirmada.
7. **Papéis editor/leitor:** os testes automatizados foram simulados; validar operações com contas reais somente quando forem criadas, preferencialmente em ambiente de teste.
8. **DNS e domínio:** não foram alterados nem auditados nesta rodada; manter como trilha separada, sem bloquear as demais correções.

### Decisão registrada — fora das pendências recorrentes

A proteção contra senhas vazadas do Supabase Auth foi adiada por decisão do responsável, sem prazo definido, até nova decisão expressa. Não contratar nem iniciar upgrade do plano. Em auditorias futuras, não reapresentar como tarefa pendente; se o alerta técnico continuar visível, tratá-lo apenas como limitação conhecida e decisão adiada.

### Pull requests — estado correto

- **PR #12:** auditoria e documentação FDS mescladas em 14/12/2026 (commit `048b7381`). Causa do bloqueio corrigida: a regra de proteção exigia o status clássico de commit `Sintaxe JavaScript`, enquanto o workflow publicava somente o check run. O workflow agora publica explicitamente esse status com `GITHUB_TOKEN` e permissão restrita `statuses: write`; a regra de proteção permaneceu ativa. Sintaxe, cobertura CSP e testes anti-robô concluíram SUCCESS antes da mesclagem.
- **PR #13:** CI básico; mesclada e validada.
- **PR #14:** proposta antiga de INSERT direto para `anon`; está superada pelas PRs #16 e #22. **Não mesclar.** A PR #22 confirma que a abordagem antiga reabriria INSERT direto e não corresponde ao fluxo Turnstile atual.
- **PR #17:** permanece Draft. O CRM usa outro projeto Supabase; não usar o banco do site para implementar gravação do CRM.
- **PR #18:** Turnstile FDS; mesclada. Testes automatizados passaram; o responsável também informou teste manual do formulário.
- **PR #20:** RPCs antigas de snapshot restringidas; mesclada e conferida no banco.
- **PR #21:** botão de salvar descrição acessível das fotos; mesclada.
- **PR #22:** privilégios mínimos de `site_leads`; mesclada e conferida no banco.
- **PR #24:** helpers RLS movidos para schema privado; mesclada e conferida no banco.
- **PR #19 (Fortaleza Move):** documentação e cobertura CSP mescladas em 14/12/2026 (commit `eb6cb788`). Testes de segurança, Turnstile e Gitleaks concluíram SUCCESS.
- **PR #2:** permanece aberta, mas a proposta menciona o painel/Firestore antigo. A arquitetura atual é Supabase; não mesclar sem reavaliar o código e a finalidade.

### Limites desta auditoria

- A inspeção foi somente leitura, exceto pela migration `20261214150441_admin_roles_least_privilege`, aplicada para reforçar as policies RLS dos papéis. Nenhum grant, dado, segredo, DNS ou configuração de autenticação foi alterado.
- As funções Edge estão ativas. O responsável realizou os testes manuais; a auditoria confirmou três registros FDS e três Move no banco, sem repetir envios para não criar dados adicionais.
- Os testes de CI citados são os dos commits/PRs identificados; não equivalem a teste completo de todos os fluxos em aparelho real.
- Não foram executados testes reais de login com contas editor/leitor (não existem perfis desses níveis em produção), testes de login/MFA com TOTP real, restauração do Storage ou auditoria externa de cabeçalhos HTTP.

---

## Histórico da auditoria anterior

## Regras obrigatórias de trabalho

1. Toda mudança começa em branch isolada; nunca editar diretamente `main`.
2. Abrir PR para cada conjunto coerente de alterações.
3. Revisar diff, executar testes e validar efeitos colaterais antes de solicitar merge.
4. Não mesclar nem publicar sem autorização expressa do responsável.
5. Não executar testes destrutivos ou inserir dados artificiais no banco de produção.
6. Para alterações de banco: preparar migração versionada, backup/rollback documentado, testar em ambiente de desenvolvimento e validar funções consumidoras antes de produção.
7. Nunca registrar segredos, tokens, chaves privadas, contatos pessoais ou dados de clientes neste arquivo.
8. Preservar o histórico deste documento: acrescentar entradas; não apagar registros anteriores.

## Contexto técnico confirmado

- Repositório do site: `fortalezamovegtba-max/fortaleza-digital-site`.
- Branch principal: `main`.
- Projeto Supabase associado: `xefeimjmvofeujcqlnuv`.
- Banco: PostgreSQL 17; estado consultado: ativo e saudável.
- Migrações registradas:
  - `20261105230100 cofre_crm`
  - `20261105230717 crm_manter_acordado`
  - `20261106115347 cofre_historico`
  - `20261106132019 pg_net_para_extensions`
  - `20261212022728 kit_sites_fortaleza`
  - `20261212022915 kit_sites_fechar_funcoes_de_gatilho`
  - `20261212025417 kit_sites_restaurar_backup`
- O frontend usa Supabase JS 2.64.4 e uma chave publicável/anon no cliente. Não confundir chave anon com segredo; segurança efetiva depende de RLS e grants.
- O projeto contém os sites `digital` e `move`; o painel usa funções de autorização compartilhadas.

## Achados da auditoria inicial — 2026-12-13

### P0 — Revisar o limite de envios do formulário

**Evidência:** trigger `site_leads_freio()` conta registros pela coluna `criado_em`, usando janelas de 10 minutos e 1 dia. A política de INSERT para `anon`/`authenticated` verifica `lida = false`, sem impedir explicitamente o envio de `criado_em` pelo cliente. O frontend atual omite essa coluna e usa um intervalo de 20 segundos local.

**Risco:** cliente que chama a API diretamente pode tentar fornecer horário antigo e reduzir a eficácia do limitador. Além disso, o trigger faz contagem sem serialização explícita; solicitações concorrentes podem ultrapassar o limite.

**Correção proposta:** impor timestamp no servidor (sem permitir que cliente o defina), revisar privilégios por coluna/INSERT, e implementar rate limit atômico e seguro para concorrência. Considerar camada confiável de proteção contra abuso por origem/IP e CAPTCHA/Turnstile como defesa adicional, sem depender de IP enviado pelo navegador.

**Dependências e validação:** manter compatibilidade com o formulário público e o painel que lê/atualiza contatos. Testar em branch Supabase com casos de timestamp forjado, envio simultâneo, limites por site e leitura/atualização administrativa. Não testar com contatos reais em produção.

### P1 — Reduzir privilégios SQL desnecessários em `site_leads`

**Evidência:** grants atuais incluem `SELECT`, `REFERENCES` e `TRIGGER` para `anon`; a policy RLS de SELECT só existe para `authenticated`. `anon` precisa de INSERT para o formulário, mas não há motivo aparente para os outros privilégios.

**Risco:** privilégios SQL amplos aumentam superfície de ataque e tornam a configuração mais permissiva do que o necessário. RLS não substitui o princípio do menor privilégio.

**Correção proposta:** revisar grants de tabela/coluna e retirar somente privilégios comprovadamente não necessários, preservando INSERT anônimo e leitura administrativa autorizada. Verificar também privilégios herdados de `PUBLIC` e de `authenticated`.

**Validação:** testar submissão anônima e garantir que SELECT público continue negado; testar leitura/gestão no painel como dono/editor/leitor conforme matriz de permissões.

### P1 — Revisar exposição das funções SECURITY DEFINER do cofre/CRM

**Evidência:** advisors Supabase reportam como executáveis por `anon`:
- `public.crm_cofre_ping()`
- `public.crm_snapshot_assumir(text,text)`
- `public.crm_snapshot_gravar(text,text,text)`

As duas funções de snapshot chamam `cofre._confere(p_token)`; a função compara SHA-256 do token recebido com hash armazenado em `cofre.acesso`, valida o dono e o tamanho do payload. A função ping retorna somente `ok`. As funções usam `search_path = ''`.

**Risco:** endpoints SECURITY DEFINER publicamente invocáveis expõem uma superfície de tentativa de autenticação e abuso. O hash do token não deve ser confundido com autorização suficiente sem avaliar entropia, rotação, armazenamento, limitação de tentativas e comportamento de concorrência. Restringir EXECUTE sem entender o cliente CRM pode interromper backup/sincronização.

**Correção proposta:** localizar todos os consumidores CRM, documentar o fluxo de snapshot, validar geração/entropia/rotação do token, adicionar limitação/monitoramento se necessário e decidir se as funções devem permanecer acessíveis a `anon` ou migrar para canal autenticado/privado. Não revogar permissões antes de comprovar compatibilidade.

**Validação:** testes automatizados de token ausente/inválido/válido, dono incorreto, payload excessivo, concorrência, e compatibilidade ponta a ponta com CRM. Sem payload ou token real nos logs.

### P1 — MFA/2FA não é obrigatório para todas as contas do painel

**Evidência:** `site_2fa_ok()` retorna verdadeiro quando o JWT está em `aal2` OU quando não existe fator MFA verificado para o usuário. O frontend do painel também permite login sem etapa TOTP quando a conta não tem fator cadastrado.

**Risco:** a segunda etapa só protege contas que já cadastraram autenticador. O controle não garante MFA obrigatório para todos os operadores.

**Correção proposta:** definir política de adoção obrigatória por função (no mínimo dono e administradores; avaliar editores), planejar inscrição e recuperação antes de exigir MFA, e evitar bloquear o acesso legítimo sem plano de contingência.

**Validação:** testar conta sem MFA, conta com MFA, sessão AAL1/AAL2, recuperação, troca de aparelho e revogação de sessões. Confirmar que painel e rotinas administrativas não ficam inacessíveis.

### P1 — Proteção contra senhas comprometidas desativada

**Evidência:** advisor Supabase `auth_leaked_password_protection` reporta o controle desativado.

**Risco:** usuários podem definir senhas conhecidas em vazamentos.

**Correção proposta:** habilitar proteção contra senhas comprometidas após verificar disponibilidade/plano e impacto nos fluxos de cadastro e troca de senha. Planejar comunicação e redefinição quando necessário.

**Validação:** testar cadastro, troca e recuperação de senha com credenciais de teste; nunca usar senha pessoal real em testes.

### P2 — Funções administrativas SECURITY DEFINER do painel

**Evidência:** advisors listam `site_2fa_ok`, `site_eh_dono`, `site_papel`, `site_pode_editar` e `site_pode_ver` como executáveis por `authenticated`. O corpo usa `auth.uid()`, consulta `site_perfis` e verifica MFA quando já configurado. As funções usam `search_path = ''`. As policies RLS usam essas funções para autorização.

**Risco:** não é automaticamente uma vulnerabilidade; a execução por usuários autenticados pode ser intencional para avaliação das policies. É necessário conferir se funções expõem apenas boolean/papel do próprio usuário e se não permitem enumeração de outros usuários/sites.

**Correção proposta:** manter `search_path` fixo e referências qualificadas; revisar chamadas, parâmetros e resultados; restringir EXECUTE somente se não quebrar as policies/painel. Avaliar mover helpers para schema privado e ajustar grants/RLS como mudança separada.

**Validação:** matriz de dono/editor/leitor/usuário sem perfil; testar os dois sites (`digital`, `move`), tentativas de alterar `p_site`, acesso cruzado e operações de leitura/escrita.

### P2 — Tabelas do schema cofre sem policies RLS

**Evidência:** advisor INFO lista `cofre.acesso`, `cofre.historico` e `cofre.snapshot` com RLS ativado e sem policies. A função `cofre._confere` é SECURITY DEFINER e não tem EXECUTE para anon/authenticated. As tabelas ficam em schema `cofre`.

**Risco:** ausência de policy não é, isoladamente, falha se os papéis de API não têm grants e o schema não está exposto. É necessário confirmar grants, exposição do schema e caminhos de acesso.

**Correção proposta:** auditar grants de schema/tabelas/sequences e configuração de schemas expostos. Manter sem policies se o acesso direto deve ser negado; não criar policy ampla apenas para silenciar advisor.

**Validação:** comprovar que anon/authenticated não conseguem acessar diretamente tabelas ou RPCs internas e que o CRM autorizado continua funcionando.

### P2 — Revisão de segurança complementar

- Verificar todos os privilégios herdados de `PUBLIC`, inclusive funções e schemas.
- Confirmar configuração de schemas expostos no Data API.
- Revisar bucket público `site-fotos`: conteúdo público é intencional? Validar caminhos, MIME, tamanho, upload, substituição e exclusão.
- Após a zona Cloudflare sair de `pending` e o tráfego proxy ser confirmado, aplicar e validar os cabeçalhos HTTP de segurança; a cobertura CSP via meta já foi uniformizada na branch deste PR.
- Confirmar que cache/service worker não mantém conteúdo privado do painel.
- Verificar logs sem expor tokens, mensagens de contato ou dados pessoais.
- Rever backups, retenção, restauração e acesso ao histórico.

### Complemento de grants e schema — 2026-12-13

Consulta adicional de privilégios efetivos confirmou:

- O schema `cofre` não concede `USAGE` a `anon` nem `authenticated`.
- As tabelas `cofre.acesso`, `cofre.historico` e `cofre.snapshot` não concedem SELECT/INSERT/UPDATE/DELETE a esses papéis.
- Portanto, o alerta RLS sem policy nas tabelas `cofre` é informativo neste estado observado; não criar policies públicas. Manter schema e tabelas inacessíveis diretamente.
- `anon` possui privilégio SQL de SELECT na tabela `public.site_leads`, mas não existe policy RLS de SELECT para `anon`; a leitura continua bloqueada por RLS. Mesmo assim, avaliar revogar o SELECT SQL desnecessário como defesa em profundidade, preservando INSERT do formulário.
- `anon` possui INSERT na tabela `site_leads`, o que permite que o cliente tente definir qualquer coluna permitida pelo grant de tabela, inclusive `criado_em`; confirmar e corrigir isso por grants de coluna ou validação server-side.

## Estado da rodada

- [x] Instalações GitHub da conta nova e antiga confirmadas.
- [x] Repositório do site identificado e lido.
- [x] Estado do projeto Supabase e migrações consultados.
- [x] Advisors de segurança consultados.
- [x] Policies RLS, grants de `site_leads`, funções e triggers relevantes inspecionados.
- [x] Branch de auditoria criada: `security/auditoria-inicial-2026-12-13`.
- [x] Adicionar este arquivo à branch e abrir PR #12.
- [ ] Criar ambiente de desenvolvimento Supabase após cotação e autorização de custo.
- [ ] Corrigir e testar itens P0/P1 em branch Supabase.
- [ ] Executar testes de regressão do formulário, painel e CRM.
- [ ] Solicitar revisão/aprovação antes de merge ou deploy.
- [ ] Comparar a cópia privada `dasilvagonchoroskie-cpu/fortaleza-digital-site` com o repositório ativo; acesso de leitura pelo conector antigo ainda precisa ser validado.

## PR e validação

- Branch: `security/auditoria-inicial-2026-12-13`
- PR #12: https://github.com/fortalezamovegtba-max/fortaleza-digital-site/pull/12 (aberto; não mesclado).
- Testes executados nesta rodada: consultas SQL somente leitura, inspeção estática de arquivos do frontend/painel e consulta de advisors.
- Testes dinâmicos de formulário/autenticação/CRM: não executados.
- Produção alterada: não.
- Merge/deploy: não.
- Diff do PR revisado: 1 arquivo novo (`pendencias.md`), 147 linhas adicionadas; estado do PR: aberto e mergeable.

## Rollback

Esta rodada não alterou banco, frontend publicado, DNS ou configurações de autenticação. Para desfazer somente a documentação, fechar o PR sem merge e excluir a branch após aprovação do responsável. Para futuras migrações, registrar aqui o procedimento específico de rollback antes de executar qualquer mudança em ambiente compartilhado.


## Complemento da auditoria — separação Site/CRM e validação do cofre (2026-12-13)

### Correção de contexto e custo — prevalece sobre anotações anteriores

- A decisão atual é **não criar branch paga do Supabase, não contratar serviço e não ativar recurso que possa gerar cobrança**. A anotação anterior sobre criar ambiente de desenvolvimento "após cotação" fica superada por esta decisão.
- Não existe branch de desenvolvimento Supabase nos projetos consultados: nem no projeto do site nem no projeto ativo do CRM.
- Nenhuma branch ou recurso pago foi criado nesta rodada.

### Mapa confirmado dos projetos

- **Site Fortaleza Digital Security:** repositório ativo `fortalezamovegtba-max/fortaleza-digital-site`; Supabase `xefeimjmvofeujcqlnuv`.
- **CRM Fortaleza Move:** repositório privado `dasilvagonchoroskie-cpu/CRM-Fortaleza-move-`; Supabase ativo documentado no próprio repositório como `jjrcfoxhzpaguskeywkf` (`crm-fortaleza-move`).
- O arquivo `CLAUDE.md` do CRM registra que o cofre foi transferido do projeto antigo `xefeimjmvofeujcqlnuv` para `jjrcfoxhzpaguskeywkf` em 09/11/2026. O mesmo documento registra que retratos antigos permanecem cifrados no cofre anterior e não podem ser recuperados sem a chave antiga. **Não apontar o CRM de volta para o projeto do site e não apagar os dados/funções antigas.**
- O workflow `.github/workflows/crm-cofre-ativo.yml` do CRM chama `crm_cofre_ping` no projeto `jjrcfoxhzpaguskeywkf`. O código `src/persist.js` implementa o cliente RPC de snapshots. O valor efetivo de `SNAPSHOT_URL`/segredos não foi lido nem deve ser exposto; a documentação do CRM identifica o projeto atual.
- O repositório `dasilvagonchoroskie-cpu/fortaleza-crm` é outro produto (CRM de WhatsApp/IA com Firebase), não deve ser confundido com o CRM administrativo Fortaleza Move.

### Comparação limitada entre as cópias do site

Arquivos centrais comparados por leitura nas duas contas:

- A cópia privada antiga usa Firebase/Firestore (`firebase-config.js`, SDK Firebase no `index.html` e leitura de coleções no `script.js`).
- O repositório ativo usa Supabase (`supabase.js`, `config.js`, tabelas `site_*`) e possui `CNAME` com o domínio oficial.
- A cópia antiga não contém `CNAME`, `config.js`, `supabase.js` nem `README.md`; o repositório ativo não contém `firebase-config.js` nem o antigo `admin.js`.
- Isso confirma arquiteturas distintas/uma migração de Firebase para Supabase nos arquivos examinados. Não copiar arquivos da cópia antiga para o repositório ativo sem comparar histórico, dependências e dados. Esta foi uma comparação de arquivos selecionados, não uma auditoria integral de todos os commits.

### Cofre do CRM — achados confirmados no projeto correto

- `src/persist.js` cifra os retratos no próprio servidor com AES-256-GCM; a chave `SNAPSHOT_KEY` é variável de ambiente separada do token de acesso. O cofre recebe o texto cifrado, não o banco em claro.
- A inicialização é fail-closed: se o cofre configurado não responder, o CRM não sobe vazio; o código também evita que um processo antigo continue gravando depois que outro assume o cofre.
- `supabase/cofre.sql` e as definições SQL consultadas no projeto ativo confirmam três RPCs SECURITY DEFINER em `public`: `crm_cofre_ping`, `crm_snapshot_assumir` e `crm_snapshot_gravar`. As duas funções de snapshot validam o token por hash em `cofre.acesso`; a função interna `cofre._confere` não é executável por `anon` nem `authenticated`.
- No projeto ativo do CRM, `anon` consegue executar as três RPCs, enquanto `authenticated` não. Isso é intencional no desenho atual: o CRM usa a chave publicável mais um `SNAPSHOT_TOKEN` secreto do servidor. O alerta do advisor sobre SECURITY DEFINER é real e merece revisão, mas **não revogar EXECUTE agora**: isso interromperia o backup/restauração do CRM. O controle do token, sua entropia/rotação e tentativas precisam ser validados separadamente.
- As tabelas do schema `cofre` têm RLS ativado e não concedem USAGE do schema nem acesso direto de leitura/escrita a `anon`/ `authenticated`. O advisor "RLS sem policy" é informativo para essas tabelas privadas no estado observado; não criar policies públicas.
- Consulta somente leitura do cofre ativo observou 1 hash de token configurado, 1 linha de snapshot, versão 23634, snapshot com cerca de 4,4 MB e 57 registros de histórico. Nenhum conteúdo cifrado, token ou chave foi lido.
- O projeto antigo do site `xefeimjmvofeujcqlnuv` ainda contém funções com os mesmos nomes, mas definições diferentes/legadas. Não confundir essas funções com a versão ativa do CRM nem modificá-las sem plano próprio.

### CI e validação do GitHub

- O repositório do site não possui diretório `.github/workflows` na branch principal consultada; a consulta de execuções para o commit do PR #12 retornou zero workflows. Portanto, o PR #12 não tem CI automatizado associado neste momento.
- O CRM Fortaleza Move possui workflows próprios, incluindo `apk-android.yml` e `crm-cofre-ativo.yml`. Não copiar esses workflows para o site sem adaptar e testar o escopo.
- A comparação do repositório antigo do site foi realizada em arquivos selecionados; o acesso de leitura está confirmado. A investigação de histórico completo ainda não foi executada.

### Estado atualizado desta rodada

- [x] Confirmar que PR #12 continua aberto e não mesclado.
- [x] Confirmar que a branch de auditoria e o arquivo `pendencias.md` existem.
- [x] Validar o mapa separado dos projetos Supabase do site e do CRM.
- [x] Localizar o repositório correto do CRM Fortaleza Move e seu consumidor das RPCs.
- [x] Inspecionar o SQL versionado do cofre e comparar com as funções implantadas nos dois projetos.
- [x] Confirmar por SQL somente leitura que as tabelas privadas `cofre` não são acessíveis diretamente por `anon`/ `authenticated`.
- [x] Comparar arquivos centrais selecionados da cópia antiga e do repositório ativo do site.
- [x] Confirmar ausência de workflows/CI no repositório do site e zero execuções para o commit do PR #12.
- [ ] Revisar a geração, armazenamento, rotação e entropia do `SNAPSHOT_TOKEN` sem ler o valor secreto.
- [ ] Verificar consumidores e histórico completo antes de propor qualquer alteração nas RPCs do cofre.
- [ ] Preparar testes locais gratuitos para as correções do formulário e privilégios do site.
- [ ] Criar workflows gratuitos de CI para o site em branch/PR separado, após definir testes estáticos adequados.
- [ ] Não mesclar PR nem publicar sem autorização expressa.

### Limites desta validação

- Todas as consultas Supabase desta etapa foram somente leitura.
- Não foram executadas chamadas RPC de escrita, restaurações, alterações de grants, migrações, deploys ou testes com dados reais.
- Não foram lidos valores de `SNAPSHOT_TOKEN`, `SNAPSHOT_KEY`, chaves de serviço ou conteúdo de snapshots.
- O snapshot observado demonstra que há estado e histórico armazenados; não comprova que a restauração foi testada recentemente nem que todo o processo de recuperação funciona ponta a ponta.


### Revisão complementar do formulário `site_leads` — evidências refinadas

Consultas SQL somente leitura adicionais em `xefeimjmvofeujcqlnuv` confirmaram:

- A constraint `site_leads_site_check` limita `site` aos valores `digital` e `move`. Portanto, o contador por site não pode ser contornado criando valores arbitrários; os dois sites mantêm contagens separadas.
- `criado_em` tem default `now()`, mas `anon` possui INSERT na coluna. Como o cliente pode fornecer um valor explicitamente, o default não impede timestamp retroativo. O trigger não substitui o valor por horário do servidor.
- O trigger `site_leads_freio` conta os registros recentes por site em janelas de 10 minutos e 1 dia, mas não usa bloqueio/serialização explícita. Requisições concorrentes podem consultar a mesma contagem antes de inserir e ultrapassar o limite.
- A policy INSERT exige `lida = false`, mas não restringe `criado_em` nem a origem. A constraint do site limita apenas os dois identificadores válidos.
- `anon` tem INSERT, SELECT, REFERENCES e TRIGGER no nível de tabela/colunas. A policy RLS de SELECT existe apenas para `authenticated`, então SELECT anônimo continua bloqueado por RLS no estado consultado; ainda assim, os privilégios SQL excedentes devem ser reduzidos em mudança separada.
- A função de trigger é SECURITY DEFINER, usa `search_path = ''` e não é executável diretamente por `anon` nem `authenticated` na consulta de privilégios.
- A consulta de contagem retornou zero registros em `site_leads` no momento da verificação. Isso não elimina a necessidade de proteger novos envios.

**Plano de correção a preparar (não aplicado):**

1. Fazer o timestamp ser definido exclusivamente no servidor, inclusive quando o cliente tentar enviar `criado_em`.
2. Tornar o limitador atômico para concorrência, preservando limites independentes de `digital` e `move` se essa for a regra funcional pretendida.
3. Rever grants de tabela e coluna para manter apenas o necessário ao formulário público e ao painel autenticado.
4. Testar submissão válida, timestamp retroativo, campos inesperados, limite por site, concorrência e operações administrativas em ambiente local gratuito.
5. Preparar migração versionada e rollback; não aplicar em produção enquanto não houver validação segura.

Não foi feito teste de escrita, não foi inserido lead artificial e nenhuma permissão foi alterada.


### Revisão complementar do painel e do Storage — 2026-12-13

Arquivos consultados: `painel/index.html`, `painel/config.js`, `painel/nucleo.js`, `painel/abas-conteudo.js`, `painel/abas-gestao.js` e `painel/sw.js`. Consultas SQL somente leitura no projeto do site.

**Pontos positivos confirmados:**

- O painel usa a chave publicável/anon do Supabase; não foi encontrada chave `service_role` no arquivo de configuração examinado.
- A CSP declarada no HTML do painel é restritiva (`default-src 'none'`, scripts e estilos apenas da mesma origem, conexões/imagens limitadas ao Supabase e bloqueio de objetos/frames). O painel não usa scripts inline no HTML examinado.
- Nos arquivos JavaScript do painel examinados, a montagem da interface usa criação de elementos e `textContent`; não foi encontrado uso de `innerHTML` nesses arquivos.
- O service worker do painel armazena somente o shell estático (HTML, CSS e JS). As chamadas ao Supabase usam outro domínio e não são colocadas no cache local pelo código examinado.
- A tabela `site_perfis` tem RLS. Usuário pode ler o próprio perfil; somente dono pode ler perfis do site, criar, alterar ou excluir perfis. Não foi observada policy de autoelevação.
- Todas as tabelas `site_*` consultadas têm RLS ativado.
- A função `site_restaurar(text,jsonb)` é SECURITY INVOKER, não executável por `anon`, e exige papel de dono. Valida site, versão e formato do backup, limita cada lista a 5.000 itens e executa a restauração em uma transação.

**Itens que ainda exigem decisão/teste:**

- MFA é opcional para contas sem fator verificado: `site_2fa_ok()` libera o acesso quando o usuário não tem fator MFA verificado. A tela de login só solicita TOTP quando o Supabase informa que a sessão precisa subir para `aal2`. Definir obrigatoriedade de MFA para dono/administradores e um procedimento de recuperação antes de alterar essa regra.
- O bloqueio após cinco falhas de login por 60 segundos está implementado em JavaScript no navegador; pode ser reiniciado ao recarregar a página e não substitui limitação server-side do Supabase Auth. Confirmar os limites de autenticação do projeto e testar sem tentar senhas de contas reais.
- O encerramento após 30 minutos sem atividade também é controlado pelo temporizador do navegador. Não deve ser tratado como expiração server-side da sessão; revisar a configuração de expiração/refresh de sessão do Supabase.
- A CSP do painel está em meta tag. Isso não substitui cabeçalhos HTTP de segurança e não permite aplicar alguns diretivos, como `frame-ancestors`. Os cabeçalhos reais do domínio ainda precisam ser verificados por resposta HTTP.
- O bucket `site-fotos` é público, com limite de 5 MiB e MIME permitido JPEG/PNG/WebP. Políticas de escrita/alteração/exclusão exigem usuário autenticado com papel de editor/dono e pasta `digital/` ou `move/`. A leitura pública é compatível com imagens publicadas no site, mas qualquer objeto enviado ao bucket deve ser considerado publicamente acessível; não guardar documentos ou imagens privadas nele.
- O backup exportado pelo painel guarda metadados e URLs das fotos, não os bytes originais dos arquivos. A restauração não recupera uma imagem que tenha sido apagada do Storage. A interface deve ser entendida como backup do conteúdo/estrutura do site, não como backup completo do bucket.

Nenhuma política, configuração de autenticação, cabeçalho HTTP ou objeto de Storage foi alterado. Nenhum teste de login, MFA, upload ou restauração foi executado nesta etapa.


### Atualização do CI gratuito — PR separado (2026-12-13)

- Foi criada a branch `ci/site-quality-checks-2026-12-13` e aberto o PR #13: https://github.com/fortalezamovegtba-max/fortaleza-digital-site/pull/13.
- O workflow proposto executa `node --check` nos 14 arquivos JavaScript versionados e `git diff --check` nos PRs.
- Usa runner padrão do GitHub Actions, permissão `contents: read`, nenhuma secret, nenhuma dependência do projeto e checkout oficial fixado em SHA.
- O PR #13 permanece aberto e não mesclado. A consulta à API do GitHub ainda retornou zero execuções; portanto, o workflow **ainda não foi validado em runner**. Não marcar como teste aprovado até existir execução concluída.
- A ausência de workflows na branch `main` continua verdadeira no momento da auditoria. O PR #13 propõe adicionar o primeiro workflow, sem alterar `main` ou produção.


## Atualização — endurecimento do formulário público (2026-12-13)

### PR #14 — proposta técnica e testes
- Branch: `security/site-leads-hardening-2026-12-13`.
- PR #14: https://github.com/fortalezamovegtba-max/fortaleza-digital-site/pull/14 (aberto, não mesclado).
- A proposta substitui `criado_em` pelo horário do servidor e serializa o limitador por site com advisory transaction lock.
- Mantém os limites funcionais existentes: 20 envios por 10 minutos e 200 por 24 horas por site.
- Usa o índice existente `site_leads_lista (site, criado_em DESC)`; não propõe índice duplicado.
- Inclui rollback da função observada, fixture isolada PostgreSQL 17, testes de timestamp, limites, isolamento entre sites, timestamps futuros legados e 25 requisições concorrentes.
- O workflow proposto usa runner padrão do GitHub Actions, PostgreSQL 17 descartável, checkout oficial fixado por SHA e permissão `contents: read`. Não usa secrets, serviços pagos ou acesso ao Supabase de produção.

### Validação real executada e pendente
- [x] `bash -n tests/shell/test-site-leads-concurrency.sh` validado localmente.
- [x] Diff do PR #14 revisado: seis arquivos novos, sem alterações no frontend ou no banco.
- [ ] Testes SQL em PostgreSQL 17: pendentes; o runner ainda não apresentou execução e o ambiente local não possui PostgreSQL/psql.
- [ ] Teste concorrente real: pendente da execução em PostgreSQL 17.
- [ ] Formalizar a migração com Supabase CLI em ambiente local gratuito, usando `supabase migration new`; o SQL atual está em `security/proposals/` e não deve ser aplicado diretamente.
- [ ] Após testes, revisar grants de `site_leads` em mudança separada, preservando o INSERT público e o acesso do painel autenticado.

### Limites e segurança
- Nenhum SQL foi executado no projeto `xefeimjmvofeujcqlnuv`.
- Nenhum dado foi inserido, alterado ou removido em produção.
- Nenhum grant, policy, trigger, função, configuração de Auth ou Storage foi alterado.
- Nenhuma branch Supabase foi criada; nenhum serviço ou recurso pago foi ativado.
- PR #14 está aberto e não mesclado. PR #12 e PR #13 continuam independentes e abertos.
- A proposta não deve ser considerada validada nem implantada até os testes de integração e concorrência passarem.


### Estado de revisão dos PRs — 2026-12-13
- PR #13 (CI básico) e PR #14 (hardening do formulário) foram convertidos para **Draft** porque ainda não há execução de GitHub Actions registrada.
- A API do GitHub retornou zero execuções para a branch do PR #14. Portanto, não declarar os testes PostgreSQL/concorrência como aprovados.
- O teste local de sintaxe Bash passou; a execução real do SQL continua pendente de PostgreSQL 17 descartável.
- Manter os PRs em Draft até concluir testes e revisão técnica. Nenhum merge ou deploy foi autorizado/executado.


### Complemento de ACLs de `site_leads` — privilégios excessivos confirmados

Consulta direta à ACL de `public.site_leads` confirmou:
- `anon`: INSERT, SELECT, REFERENCES, TRIGGER e MAINTAIN.
- `authenticated`: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE e UPDATE.
- `service_role` e proprietário `postgres`: privilégios administrativos esperados.
- Nenhuma ACL específica por coluna está configurada.
- Não foi encontrada concessão direta a PUBLIC na ACL da tabela.

O painel examinado consulta os leads, atualiza somente `lida` e exclui conforme a policy RLS de dono. O formulário público insere `site`, `nome`, `contato`, `mensagem` e `origem`; não precisa definir `id`, `criado_em` ou `lida`.

**Proposta incluída no PR #14:**
- `anon`: somente INSERT nas cinco colunas usadas pelo formulário.
- `authenticated`: SELECT e DELETE sob as policies RLS existentes; UPDATE somente em `lida`.
- Remover privilégios não necessários, inclusive MAINTAIN, TRIGGER, REFERENCES e TRUNCATE.
- Preservar `service_role`, proprietário e policies RLS.
- Rollback específico incluído em `security/proposals/site-leads-grants-rollback.sql`.

A mudança permanece apenas como proposta. Não foram revogados privilégios no projeto de produção. A alteração exige teste de regressão do formulário e do painel antes de qualquer aplicação.


### Atualização de auditoria somente leitura — ACLs, RLS e estado do CI (2026-12-13)

**Estado do projeto:** Supabase xefeimjmvofeujcqlnuv, PostgreSQL 17.11, ACTIVE_HEALTHY. Nenhuma alteração de produção foi executada.

**ACLs efetivas de funções (consulta has_function_privilege):**
- anon pode executar public.crm_cofre_ping(), public.crm_snapshot_assumir(text,text) e public.crm_snapshot_gravar(text,text,text).
- authenticated não pode executar essas três RPCs do cofre/CRM.
- authenticated pode executar os helpers do painel site_2fa_ok, site_eh_dono, site_papel, site_pode_editar e site_pode_ver, usados pelas policies RLS.
- anon não pode executar os helpers do painel nem site_restaurar.
- cofre._confere(text) não é executável por anon nem authenticated.
- As funções observadas usam search_path vazio. Não revogar RPCs do CRM sem validar o consumidor e o token no repositório correto.

**Policies RLS:**
- site_itens, site_fotos e site_posts permitem leitura pública apenas de registros publicados/ativos; escrita autenticada exige site_pode_editar(site).
- site_perfis restringe leitura do próprio perfil ou por dono; criação/alteração/exclusão exige dono. Não foi observada policy que permita autoelevação direta.
- site_leads permite INSERT para anon e authenticated com lida=false; leitura para autenticados com site_pode_ver(site); alteração exige site_pode_editar(site); exclusão exige dono.
- storage.objects restringe INSERT/UPDATE/DELETE ao usuário autenticado com papel de editor/dono e pasta digital/ ou move/. SELECT autenticado exige papel de leitura.

**Storage:**
- Bucket site-fotos é público. Arquivos enviados devem ser considerados acessíveis publicamente por URL; não armazenar documentos, backups privados ou dados pessoais nele.
- A leitura pública de imagens é compatível com o uso do site, desde que o conteúdo seja destinado à publicação.
- Confirmar em próximo ciclo MIME types, limite de 5 MiB e inventário de objetos.

**Achado técnico de atenção — cofre/CRM:**
- As RPCs do cofre são SECURITY DEFINER, acessíveis por anon, e validam token no banco por hash SHA-256; a função de ping apenas retorna ok.
- A verificação do token inclui atraso de 0,5 s quando falha, mas não foi confirmada limitação robusta de tentativas por origem/credencial. Avaliar risco de força bruta/abuso e rate limit no consumidor/infra.
- Não foram lidos tokens, hashes, chaves, payloads ou dados de snapshot. Não foram chamadas RPCs.

**CI no GitHub:**
- PR #13 contém .github/workflows/site-quality.yml; PR #14 contém .github/workflows/site-leads-hardening.yml.
- Ambos foram lidos nas respectivas branches. A API retornou zero execuções para os commits consultados, tanto para push quanto pull_request.
- O endpoint individual do workflow na branch PR #14 retornou 404; não foi possível concluir se Actions está desativado, se a workflow não foi registrada ou se há restrição de evento/configuração.
- Não existe ferramenta de conector disponível nesta sessão para habilitar Actions nas configurações do repositório. Não afirmar que foi habilitado.
- PR #13 e PR #14 permanecem Draft e abertos, sem merge.

**Correção de teste no PR #14:**
- Commit da8b06583318534cd93db503b95fe24de6d52bc0 removeu a verificação incorreta de INSERT no nível de tabela para anon; o teste agora valida INSERT somente nas cinco colunas permitidas.
- Leitura posterior confirmou a alteração no arquivo. Isso comprova gravação/read-back, não execução funcional dos testes PostgreSQL.
- bash -n tests/shell/test-site-leads-concurrency.sh havia passado anteriormente; testes SQL e concorrência continuam pendentes.

**Próximos passos sem custo adicional:**
1. Diagnosticar configuração do GitHub Actions e obter execução real dos workflows sem mudar visibilidade nem expor segredos.
2. Executar PostgreSQL 17 descartável localmente se houver Docker/Podman disponível; caso contrário, manter CI como bloqueio explícito.
3. Continuar auditoria read-only de headers HTTP, Auth/MFA, Storage e dependências.
4. Localizar consumidores e validar rate limit/entropia/rotação do token do cofre antes de propor qualquer mudança.
5. Preservar PRs abertos; não mesclar, migrar ou publicar sem autorização específica.

**Limites:** todas as consultas Supabase desta atualização foram SELECT/read-only. Nenhum dado foi inserido ou alterado, nenhum segredo foi lido, nenhum recurso pago foi criado e nenhum deploy/merge foi realizado.


## Resultado dos testes automatizados no GitHub Actions — 2026-12-13

- Configuração de Actions permissions conferida pelo responsável: workflows com permissão padrão somente de leitura.
- Os workflows foram ajustados para aceitar `workflow_dispatch`, mantendo `permissions: contents: read` e checkout fixado em SHA completo.
- PR #13 — commit testado `b18b394a8dfdf193ab0e821ec2cf845efd77757f`:
  - Run push #49091549006: sucesso.
  - Run pull_request #49091549869: sucesso.
  - Verificação de sintaxe JavaScript e `git diff --check`: sucesso no evento pull_request.
- PR #14 — commit testado `0680dae2d44b20c6231c1529b09ee453c240418f`:
  - Run push #49091549420: sucesso.
  - Run pull_request #49091555984: sucesso.
  - PostgreSQL 17 descartável: fixture, aplicação das propostas, teste de timestamp, limites de 10 minutos/24 horas, grants/RLS, 25 requisições simultâneas, sintaxe JavaScript e `git diff --check`: todos os passos concluídos com sucesso.
- Os testes utilizaram somente banco PostgreSQL descartável no runner GitHub Actions. Nenhuma migração ou dado foi aplicado ao Supabase de produção.
- Os dois workflows usam permissões de leitura; nenhum segredo foi necessário.
- Os PRs #12, #13 e #14 permanecem separados. Nenhum merge ou deploy foi realizado nesta etapa.
- Limitação: os testes validam a proposta SQL contra a fixture isolada; não substituem teste de integração em ambiente Supabase de desenvolvimento nem autorizam aplicação em produção.


## Legendas visíveis das fotos — concluído

- PR #26 mesclada: o painel salva separadamente a descrição acessível `alt` e a legenda visual `legenda`, pelo botão **Salvar textos**.
- A legenda é exibida no portfólio e no banner quando preenchida.
- A coluna `public.site_fotos.legenda` está criada no Supabase, com limite de 300 caracteres.
- A migração `20261214070000_add_site_fotos_legenda` está registrada no projeto compartilhado.


## Consolidação da auditoria — 14/12/2026

Esta seção prevalece sobre notas históricas anteriores quando houver divergência.

### Atualizações confirmadas
- Registro final da documentação do acesso administrativo: PR #39 mesclada; commit `00c12472c84089a71ccc6cb1959647b6bc242310`. Testes da documentação aprovados.
- Auditoria de acesso administrativo: PR #38 mesclada; falhas/níveis MFA inválidos agora bloqueiam a entrada no painel. Testes automatizados passaram. Detalhes e pendências em `docs/estado-acesso-administrativo.md`.
- PR #33: correção do reposicionamento da seção Contato/iframe Turnstile mesclada. Teste específico, verificações gerais, CSP e Gitleaks passaram.
- PR #34: documentação de cabeçalhos e Turnstile atualizada e mesclada.
- O formulário FDS já teve teste ponta a ponta informado pelo responsável: Turnstile, envio, Edge Function, Supabase e painel.
- PRs #15, #16, #20, #22, #23 e #24 registram correções de MFA pendente, limite de envios, RPCs antigas, privilégios de site_leads, função de health-check e helpers RLS. Não reabrir tarefas já resolvidas por essas alterações.

### Pendências reais
1. Acesso administrativo: login de dono/editor/leitor, RLS, convites, alteração, revogação e MFA TOTP foram aprovados no Supabase local descartável (GitHub Actions run `49338851685`). A correção AAL2 foi implantada: `admin-perfis` versão 5, ACTIVE, `verify_jwt=true`. Nenhuma conta ou fator foi criado em produção. Permanecem pendentes a decisão sobre MFA obrigatório para proprietários, recuperação/segundo fator de reserva, conferência das configurações hospedadas de sessão/limites do Auth, equivalência integral do schema, teste concorrente do último dono e validação da entrega SMTP real.
2. **Backup das imagens — decisão registrada:** não implementar backup dos bytes do Storage; o responsável mantém cópias locais das imagens originais. A decisão está documentada e não é uma pendência.
3. Planejar migração da chave pública Supabase legada para publishable, coordenada com Move e demais clientes do projeto compartilhado.
4. Revisar o desenho do schema `cofre`; as consultas anteriores não indicaram acesso direto por anon/authenticated. Não tratar o aviso de RLS sem policy como exposição confirmada.
5. PR #17 permanece Draft e suspensa: não usar o Supabase do site para implementar snapshot do CRM, pois a arquitetura do CRM usa outro projeto/serviços.
6. **Turnstile — validação manual concluída:** o responsável enviou três formulários em cada site. Os seis registros foram confirmados no banco em 14/12/2026. Não repetir testes em produção sem necessidade.

### Decisões e limites
- A zona Cloudflare permanece Somente DNS. Proxy, alteração de DNS e mudanças na VPS não fazem parte desta auditoria nem são pendências.
- CSP e Referrer-Policy em meta tags foram testadas. Cabeçalhos HTTP que o GitHub Pages não permite configurar continuam registrados como limitação técnica, não como tarefa para ativar proxy.
- A proteção contra senhas comprometidas do Supabase Auth permanece adiada por decisão do responsável.
- PR #14 é proposta antiga/superada; não mesclar.


## Registro da documentação da matriz — 14/12/2026

- FDS PR #44 mesclada com commit `688e28e1fb0d108c956b26b6388e4f3ec19b19f6`.
- Testes, sintaxe JavaScript, cobertura CSP e Gitleaks concluíram SUCCESS.


### Administração de perfis — atualização 14/12/2026
- Migration `20261214152112_site_perfis_lock_last_owner_and_least_privilege` aplicada; removidos privilégios `TRUNCATE`, `TRIGGER` e `REFERENCES` de `authenticated` em `site_perfis`.
- Proteção do último dono reforçada com bloqueio transacional por site.
- Edge Function `admin-perfis` publicada na versão 4 com JWT obrigatório, validação de dono por site, verificação MFA AAL2 quando o usuário já possui TOTP e mutações de perfis sob RLS da sessão autenticada.
- Painel dos dois sites recebeu gerenciamento de perfis: convite de editor/leitor, alteração de papel e revogação de acesso. O perfil do próprio dono não pode ser alterado pela interface nem pela função.
- Convite pode criar conta nova ou associar conta Auth existente. Revogar não exclui a conta Auth nem altera o perfil no outro site.
- Concluído: FDS PR #46 mesclada (`1310350d114aebeb31f2cb7c9295ccf3603a504b`) e Move PR #36 mesclada (`c4c392133859d6034cd93c1465c2e8e44c4ab9e9`); CI aprovada e publicação dos painéis confirmada. A integração de perfis foi aprovada no Auth local, com convites capturados pelo Mailpit. A entrega SMTP em produção permanece sem teste; nenhuma conta real foi criada ou alterada.


## Regra permanente de auditoria: somente recursos gratuitos

- As auditorias, correções e recomendações devem priorizar exclusivamente recursos disponíveis sem custo adicional nos planos e serviços já utilizados.
- Não propor como pendência, requisito, recomendação de implementação ou critério de aprovação qualquer recurso que exija upgrade de plano, assinatura, licença paga, contratação adicional ou cobrança por uso.
- Quando uma ferramenta ou plataforma oferecer determinado controle apenas em plano pago, registrar como **fora do escopo por custo**, não como vulnerabilidade pendente, falha de segurança ou bloqueio para concluir a auditoria.
- Antes de recomendar uma configuração, integração ou ferramenta, verificar se ela está disponível gratuitamente no plano atual. Se houver dúvida sobre cobrança, não ativar nem contratar: apresentar a limitação e aguardar decisão explícita.
- Não criar custos, habilitar avaliações pagas, migrar para planos superiores ou consumir serviços tarifados sem autorização expressa do responsável.
- Esta regra vale para os dois sites e deve ser aplicada também nas próximas auditorias dos demais projetos.
