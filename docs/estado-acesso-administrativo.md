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
- Nenhuma alteração foi feita no banco, nos usuários, nos fatores MFA, nas chaves ou nas configurações do Supabase durante esta etapa.


## Registro da documentação

- Correção funcional registrada: FDS PR #38, merge commit `fb5662989c7164298baf11d3e27d8babeb09d2ca`.
- Documentação desta etapa: FDS PR #39, merge commit `00c12472c84089a71ccc6cb1959647b6bc242310`.
- Testes e verificações da PR documental concluídos com sucesso.
