# Relatório final de auditoria técnica — 14/12/2026

## 1. Identificação

- Projeto: **Fortaleza Digital Security**
- Repositório: `fortalezamovegtba-max/fortaleza-digital-site`
- Situação: **encerramento do ciclo de auditoria, com limitações e decisões registradas**.

Este relatório consolida as evidências e verificações registradas durante o ciclo. Não é uma certificação independente, um teste de invasão abrangente nem uma garantia de ausência absoluta de vulnerabilidades.

## 2. Escopo avaliado

- Formulários públicos com Cloudflare Turnstile e validação obrigatória no servidor.
- Validação de origem, hostname/ação, conteúdo recebido, honeypot e limites de envio.
- RLS e privilégios das tabelas públicas do Supabase.
- Separação de permissões administrativas Dono, Editor e Leitor.
- Restrições de exclusão e proteção do último proprietário.
- Fluxos de convite, alteração e revogação de perfis.
- Verificações automatizadas do repositório e auditoria de segredos.
- Funcionamento das páginas e painéis, incluindo teste manual em Chrome confirmado pelo responsável.

## 3. Resultados

### Formulários e proteção contra abuso

Os formulários públicos usam Turnstile validado no backend antes do processamento. As Edge Functions validam os dados recebidos e fazem a gravação com credencial de serviço exclusivamente no servidor. Honeypot e limites de envio permanecem ativos.

O responsável realizou envios manuais de teste nos dois sites e os registros correspondentes foram conferidos na tabela de leads. As verificações automatizadas e os testes de integração registrados anteriormente foram concluídos com sucesso.

### Supabase e controle de acesso

A revisão registrada confirmou RLS habilitado nas oito tabelas públicas avaliadas. Acesso anônimo de leitura e escrita foi restringido conforme a finalidade de cada tabela. Os contatos não ficam disponíveis para leitura pública. Tabelas de conteúdo e configurações mantêm leitura pública intencional para exibição do site.

O bucket de imagens `site-fotos` é público intencionalmente para servir imagens publicadas. Portanto, quem tiver a URL de um objeto publicado pode acessá-lo. Isso não significa acesso público irrestrito aos metadados administrativos não publicados.

### Painel e perfis administrativos

- **Dono:** administração integral, incluindo exclusões restritas e gestão de perfis.
- **Editor:** edição de conteúdo e atendimento de contatos, sem exclusões reservadas ao Dono.
- **Leitor:** consulta de conteúdo e histórico permitido, sem acesso aos contatos pessoais.

A proteção do último Dono utiliza controle transacional. O gerenciamento de perfis valida a sessão e aplica as regras de autorização no servidor.

### Testes automatizados e manuais

- FDS: verificações básicas, CSP, proteção anti-robô e auditoria de segredos concluídas com sucesso.
- Move: verificações de segurança do site e testes de segurança do Turnstile concluídos com sucesso.
- Testes de integração anteriores cobriram autenticação, RLS, isolamento entre sites, convites, alteração e revogação de perfis, proteção do último Dono e fluxos de MFA em ambiente isolado.
- O responsável confirmou manualmente o funcionamento dos dois sites no Chrome.

### Observações específicas do projeto

A Edge Function pública do formulário utiliza validação Turnstile e gravação segura de leads. As verificações de cabeçalhos/CSP e o conjunto de testes anti-robô do repositório passaram nas execuções associadas à integração da política.

## 4. Decisões e limitações aceitas

### Backup — dispensado pelo responsável

Não foi executado teste de restauração nem implantada rotina de backup neste ciclo. O responsável declarou que mantém imagens e arquivos em pastas locais e decidiu dispensar o recurso de backup neste momento. A ausência de backup fica registrada como **decisão operacional aceita**, não como pendência que impeça o encerramento.

Limitação: dados que existam exclusivamente no serviço remoto não têm recuperação por restauração validada neste ciclo. A guarda local de imagens e arquivos não comprova cópia de todos os dados do banco.

### Itens fora do escopo

- Recursos que exijam plano pago, assinatura, licença ou cobrança adicional.
- Proteção de senhas vazadas quando indisponível no plano atual.
- Ativação de MFA em contas reais: os fluxos foram testados em ambiente isolado; a ativação em produção foi adiada por decisão do responsável.
- Teste de entrega por SMTP externo neste ciclo.
- Teste de estresse concorrente específico do último proprietário.
- Paridade integral entre o banco local sintético de testes e todo o esquema de produção.

Nenhum recurso pago foi contratado ou ativado. Recursos pagos não constituem vulnerabilidade, pendência ou bloqueio desta auditoria.

## 5. Conclusão

As verificações previstas para este ciclo foram concluídas dentro do escopo definido, e as alterações de política foram integradas à branch principal. Não foi identificada, nas evidências e verificações descritas, correção adicional obrigatória para impedir o encerramento deste ciclo.

O encerramento não dispensa manutenção, atualização de dependências, revisão de permissões e novas auditorias quando houver alterações relevantes.

## 6. Rastreabilidade

- Política permanente de auditoria sem custos: PR #54, integrada.
- Verificações de CI da política: concluídas com sucesso.
- Validação manual em Chrome: confirmada pelo responsável.
- Data do registro: 14/12/2026.
