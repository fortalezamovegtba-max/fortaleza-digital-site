# Pendências — Fortaleza Digital Security

> Registro técnico contínuo. Atualizado em 2026-12-13.
> Escopo desta rodada: auditoria inicial do site público e do projeto Supabase associado.
> Ambiente: produção consultada somente para leitura. Nenhuma alteração de banco, autenticação, DNS ou publicação foi executada nesta rodada.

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
- Revisar CSP e cabeçalhos HTTP no domínio servido (CSP em meta não substitui cabeçalhos de servidor; alguns diretivos só funcionam via header).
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
