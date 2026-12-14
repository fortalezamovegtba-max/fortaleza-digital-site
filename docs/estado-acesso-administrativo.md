# Estado do acesso administrativo — 14/12/2026

## Escopo

Auditoria do login e das permissões dos painéis administrativos da Fortaleza Digital Security e da Fortaleza Move. Os dois sites usam o mesmo projeto Supabase.

## Controles confirmados no banco

- As oito tabelas do schema público estão com RLS ativado.
- As funções de autorização ficam no schema não público `private`.
- As funções `site_papel`, `site_eh_dono`, `site_pode_editar`, `site_pode_ver` e `site_2fa_ok` usam `SECURITY DEFINER` com `search_path` vazio e referências qualificadas.
- O schema `private` e as funções auxiliares não têm acesso de execução para `anon`.
- As operações administrativas usam os helpers de papel e verificam o usuário autenticado, o site e o nível MFA.
- A leitura pública de textos, configurações e conteúdo publicado é intencional; não concede permissão para alterar conteúdo.
- A política de leitura de `site_perfis` permite que cada usuário leia somente o próprio registro sem passar pelo helper MFA. Isso revela apenas o próprio papel; não concede leitura de perfis alheios nem permissão administrativa. As demais operações administrativas continuam protegidas pelos helpers.

## Situação do MFA

- A regra atual é opcional: se a conta tem fator verificado, o banco exige sessão `aal2`; se não tem fator verificado, permite `aal1`.
- A consulta de produção mostrou que os registros de proprietário dos dois sites estão sem fator MFA verificado. Portanto, neste momento, o acesso dos proprietários é feito com e-mail e senha, sem segunda etapa ativa.
- O painel oferece TOTP. A interface mostra a chave manual durante o cadastro e orienta guardá-la em local seguro.
- A interface não oferece códigos de recuperação nem gerenciamento de um segundo autenticador de reserva. A referência atual do Supabase JS informa que códigos de recuperação não são suportados pela biblioteca; consulte [referência oficial de MFA](https://supabase.com/docs/reference/javascript/auth-mfa).
- Não tornar o MFA obrigatório antes de definir e testar um método de recuperação que evite bloquear o proprietário.

## Sessão e tentativas de login

- O painel encerra a sessão após 30 minutos sem atividade no navegador. Esse controle é executado no JavaScript do cliente; não é, por si só, um limite de inatividade imposto pelo servidor.
- O bloqueio após cinco tentativas por 60 segundos também é local ao navegador e pode ser reiniciado ao recarregar a página. Não deve ser tratado como substituto dos limites de autenticação do Supabase.
- A configuração hospedada de duração de sessão e de limites do Auth não foi confirmada nesta etapa; precisa ser verificada no painel do Supabase.
- Existe opção de sair de todos os aparelhos pelo Supabase Auth.

## Correção aplicada ao fluxo de login

Antes da correção, o painel ignorava um eventual erro na consulta de nível MFA. As políticas do banco ainda protegiam os dados administrativos, mas a interface poderia avançar até a consulta do próprio perfil.

A correção agora:
- interrompe a entrada quando a consulta MFA retorna erro;
- aceita somente os níveis conhecidos `aal1` e `aal2`;
- mostra a tela do código antes de consultar o perfil quando o segundo fator é exigido;
- inclui testes simulados para erro, resposta inválida e exigência de TOTP.

PRs mescladas:
- FDS PR #38 — commit de merge `fb5662989c7164298baf11d3e27d8babeb09d2ca`.
- Move PR #29 — commit de merge `7d664d79efa8b8f4903276224ca80224847531fa`.

Todos os testes de sintaxe, painel/MFA, segurança e Gitleaks executados nas PRs passaram.

## Limitações e pendências

- Não foi realizado login real nas contas proprietárias nem teste com códigos TOTP reais. Os testes automatizados de MFA são simulados; a inspeção do banco foi somente leitura.
- Definir se o MFA será obrigatório para os proprietários. Antes disso, preparar e validar a recuperação ou um segundo fator de reserva.
- Verificar no projeto Supabase a duração de sessão, os limites de tentativas do Auth e a política de expiração.
- Considerar restringir também a leitura do próprio registro em `site_perfis` ao nível MFA exigido, como defesa adicional. A regra atual não permite, por si só, acessar dados administrativos.
- Na etapa inicial, a inspeção do banco foi somente leitura. Na atualização posterior de 14/12/2026, foi aplicada apenas a migration de políticas RLS da matriz de papéis; nenhuma conta, perfil, fator MFA, chave ou conteúdo foi alterado.


## Registro da documentação

- Correção funcional registrada: FDS PR #38, merge commit `fb5662989c7164298baf11d3e27d8babeb09d2ca`.
- Documentação desta etapa: FDS PR #39, merge commit `00c12472c84089a71ccc6cb1959647b6bc242310`.
- Testes e verificações da PR documental concluídos com sucesso.


## Matriz de papéis aplicada — 14/12/2026

A separação foi reforçada na interface e nas políticas RLS do Supabase compartilhado.

| Papel | Permissões efetivas |
|---|---|
| Dono | Controle completo do próprio site; gerencia perfis; baixa/restaura backup; lê, atualiza e exclui contatos; exclui conteúdo e arquivos. |
| Editor | Cria, edita, organiza e publica conteúdo; consulta contatos e marca como lidos/novos; não exclui fotos, itens, publicações, contatos ou arquivos do Storage. |
| Leitor | Consulta conteúdo do painel e histórico; não altera nem exclui; não consulta contatos pessoais. |

Detalhes importantes:
- As operações são verificadas no banco por RLS; esconder botões na interface não é a única proteção.
- A leitura de conteúdo pelo leitor inclui conteúdo não publicado/oculto e histórico do próprio site. Textos e configurações públicas continuam acessíveis conforme o desenho atual.
- O editor continua podendo apagar uma substituição de texto (site_texts) ao limpar um campo, pois essa operação é usada pelo painel como edição/reset do texto padrão; não é uma exclusão de fotos, itens ou publicações.
- A consulta de site_leads agora exige dono ou editor. Atualizar somente a coluna lida também exige esses papéis; excluir contato exige dono.
- Exclusão de registros em site_fotos, site_itens e site_posts, além de exclusão de objetos no bucket site-fotos, exige dono.
- O painel mostra a opção de backup somente ao dono; a RPC de restauração já exigia dono. A leitura normal do conteúdo continua disponível conforme o papel, portanto esconder o botão de exportação não substitui as políticas RLS.
- Gestão de perfis continua exclusiva do dono. O trigger existente impede remover ou rebaixar o último dono do site.
- As permissões continuam separadas por site (digital e move); o papel de um site não concede acesso ao outro.

## Aplicação e validação da matriz

- Migration Supabase 20261214150441_admin_roles_least_privilege aplicada ao projeto compartilhado em 14/12/2026.
- FDS PR #41 mesclada; merge commit c5b8091d5b34516098c6b9f46c11bcba4d4d0526.
- Move PR #32 mesclada; merge commit 2ab310d635cb7be6985891ec75e844ad646a98f7.
- Testes automatizados de papéis, interface, políticas, sintaxe, segurança e Gitleaks concluíram SUCCESS nos dois repositórios.
- A consulta de produção ainda mostra apenas um perfil de dono por site. Não existem perfis editor/leitor cadastrados; portanto, os testes desses papéis foram simulados e não substituem um login real com contas desses níveis.
- Nenhuma conta, perfil, contato ou conteúdo foi criado, alterado ou excluído durante a aplicação. A alteração de produção ficou restrita às políticas RLS descritas acima.

## Pendências desta etapa

- Quando existirem contas reais de editor/leitor, validar login e operações permitidas/negadas em cada papel, sem usar contas de produção para testes destrutivos.
- A decisão sobre MFA obrigatório, recuperação e configuração de sessão permanece pendente conforme as seções anteriores.


## Registro de versão da migration — 14/12/2026

- A migration de permissões foi aplicada no Supabase com a versão `20261214150441_admin_roles_least_privilege`.
- FDS PR #42 alinhou o nome do arquivo SQL versionado ao histórico de produção; merge commit `d2a42931c92024cf7d3df7b83b8ab4e291e4a869`. O SQL não foi reaplicado.


## Registro da documentação da matriz — 14/12/2026

- FDS PR #44 mesclada com commit `688e28e1fb0d108c956b26b6388e4f3ec19b19f6`.
- Testes, sintaxe JavaScript, cobertura CSP e Gitleaks concluíram SUCCESS.


## Administração de perfis — atualização de 14/12/2026

- A migration compartilhada `20261214152112_site_perfis_lock_last_owner_and_least_privilege` foi aplicada no Supabase.
- A tabela `public.site_perfis` deixou de conceder `TRUNCATE`, `TRIGGER` e `REFERENCES` ao papel `authenticated`; os privilégios necessários de leitura e manipulação continuam sujeitos às políticas RLS.
- O gatilho de proteção do último dono agora usa bloqueio transacional por site (`pg_advisory_xact_lock`) antes de verificar a existência de outro dono. Isso evita que duas remoções/rebaixamentos simultâneos retirem o último proprietário.
- Foi publicada a Edge Function `admin-perfis` (versão 4, `verify_jwt=true`). Ela aceita somente as origens oficiais FDS e Move, valida a sessão, exige papel dono no site solicitado e, quando há TOTP verificado, exige sessão AAL2.
- As alterações de perfil (inserir, atualizar e excluir) são executadas com a sessão autenticada do proprietário, mantendo a validação RLS e o registro de auditoria. A chave administrativa é usada apenas para convites e consulta dos e-mails.
- A tela Conta dos dois painéis passa a listar os perfis e permite convidar editor/leitor, alterar níveis e retirar acesso. O dono não pode alterar nem revogar o próprio perfil pela tela ou pela função.
- Convites podem criar uma conta nova ou vincular uma conta Supabase Auth já existente. A retirada de acesso remove apenas o perfil daquele site; não apaga a conta Auth nem o acesso independente ao outro site.
- A interface permite promover outra pessoa a dono. O banco continua impedindo a remoção/redução do último dono.

### Validação e limites

- Migration aplicada e listada no histórico de migrações do projeto.
- Edge Function implantada e ativa na versão 4 com verificação JWT obrigatória.
- O teste de ponta a ponta de convite, entrega de e-mail e login de editor/leitor ainda depende de destinatários reais. Nenhuma conta ou perfil de pessoa foi criado, convidado, alterado ou revogado nesta execução.
- FDS PR #46 foi mesclada no commit `1310350d114aebeb31f2cb7c9295ccf3603a504b`; Move PR #36 foi mesclada no commit `c4c392133859d6034cd93c1465c2e8e44c4ab9e9`. Os arquivos JavaScript publicados dos dois painéis foram consultados e já contêm a nova administração de perfis.
- A política MFA continua a mesma: contas sem fator verificado não são forçadas a usar TOTP. A obrigatoriedade geral e a recuperação continuam pendentes.

## Validação complementar sem custo — 14/12/2026

A validação de integração com contas fictícias foi suspensa nesta etapa para evitar cobrança de ambiente adicional no Supabase. Nenhuma ramificação paga foi criada.

Verificações gratuitas confirmadas:
- Os workflows de administração de perfis e segurança do GitHub Actions terminaram com resultado SUCCESS nos commits de implementação dos dois sites.
- Os testes existentes de papéis simulam as funções de permissão e verificam restrições da interface para dono, editor e leitor.
- Os testes existentes de MFA simulam respostas de autenticação, incluindo falha na consulta e exigência de segundo fator.
- A inspeção de código confirma que a Edge Function exige JWT, valida o dono do site, verifica fatores TOTP e impede ações sobre a própria conta.

Limites desta validação:
- Os testes simulados não equivalem a login real nem comprovam RLS com JWTs de usuários distintos no banco.
- Os workflows de administração executam verificações estáticas e de sintaxe; não executam o ciclo completo de convite, alteração e revogação.
- Não foram criados usuários fictícios, enviados convites, alterados perfis ou cadastrados fatores MFA.
- Não foi realizado teste com código TOTP real nem comparação real de sessões AAL1/AAL2.

Pendências para uma futura validação de integração:
1. Login real com contas de teste para dono, editor e leitor.
2. Conferência das permissões na interface e no banco usando as sessões de cada papel.
3. Convite, alteração de papel e revogação em ambiente de teste, sem envio de e-mail real.
4. Cadastro e validação de TOTP, incluindo o bloqueio em AAL1 e a autorização em AAL2.
5. Teste da proteção contra remoção ou rebaixamento do último dono.

Nenhuma alteração foi feita nas contas, perfis, fatores MFA, dados ou configurações de produção durante esta validação complementar.

## Automação de testes isolados no GitHub Actions

Foi preparada uma rotina de integração gratuita, executada em cada Pull Request relevante:
- Sobe uma instância local e descartável do Supabase dentro do executor do GitHub Actions.
- Usa banco, Auth e Edge Function locais, com contas fictícias e senhas exclusivas de teste.
- Direciona convites para o serviço local de captura de e-mails (Mailpit), sem SMTP de produção.
- Aplica as migrações administrativas reais sobre uma estrutura-base sintética de teste.
- Executa testes de login, RLS, isolamento entre os sites, convite, conta compartilhada, alteração de papel, revogação e MFA TOTP.
- Executa também os testes automatizados das regras da interface.

A estrutura-base de teste é uma fixture sintética, não uma cópia de dados nem um dump completo do banco de produção. Por isso, os resultados comprovam o comportamento do código e das políticas reproduzidas no ambiente local; não substituem uma futura conferência de equivalência integral do esquema de produção.

A rotina ainda precisa concluir sua primeira execução no GitHub Actions. Até a conclusão com resultado SUCCESS, os testes de integração real permanecem pendentes. O ambiente local é encerrado ao final, inclusive quando algum teste falha.
