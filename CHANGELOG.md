# Histórico de alterações — Fortaleza Digital Security

## 2026-12-14

- Atualização da documentação com o estado verificado do site e do Supabase compartilhado.
- Registradas como concluídas: proteção Turnstile do formulário, bloqueio concorrente do limitador, privilégios mínimos em `site_leads`, restrição das RPCs antigas de snapshot e helpers RLS no schema privado.
- Registrados os testes aprovados dos PRs #13, #18, #21 e #24.
- Registradas como pendentes: proteção contra senhas vazadas, decisão sobre MFA obrigatório, legenda visível de fotos, conferência de cabeçalhos HTTP e validação do backup de imagens.
- Nenhuma alteração de produção foi realizada durante esta atualização documental.

- Uniformizada a CSP via meta tag em todas as 13 páginas HTML com `<head>`; adicionados teste automatizado de cobertura e workflow dedicado. Cabeçalhos HTTP de resposta continuam pendentes da ativação da zona Cloudflare.

- PR #19 da Fortaleza Move mesclada em 14/12/2026; documentação FDS atualizada para registrar a integração e o bloqueio pendente de check obrigatório no PR #12.

- PR #12 da auditoria FDS mesclada após corrigir a publicação do status clássico `Sintaxe JavaScript` exigido pela proteção da `main`; nenhuma regra de proteção foi desativada.
