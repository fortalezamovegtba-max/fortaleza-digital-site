# Estado dos cabeçalhos HTTP — Fortaleza Digital Security

## Situação confirmada em 14/12/2026

O site é servido pelo GitHub Pages. A zona DNS está em modo Somente DNS na Cloudflare; portanto, as respostas públicas não passam pelo proxy da Cloudflare.

- HSTS já é entregue pelo GitHub Pages.
- A CSP existente permanece nas meta tags HTML e não foi alterada nesta tarefa.
- A política Referrer-Policy foi declarada por meta tag nas páginas HTML que ainda não tinham uma política.
- Políticas existentes `no-referrer` foram preservadas por serem mais restritivas.

## Limitações e melhorias futuras

Sem uma camada que controle os cabeçalhos HTTP de resposta, meta tags não substituem todos os cabeçalhos de segurança.

Permanecem como melhorias futuras, condicionadas à escolha e validação de uma camada de entrega compatível com GitHub Pages:

- `X-Frame-Options` (ou política equivalente via CSP por cabeçalho).
- `X-Content-Type-Options: nosniff`.

Não ativar proxy, não alterar DNS e não aplicar regras na VPS como parte desta alteração.

## Validação

O teste automatizado verifica que cada página HTML com `<head>` declara `strict-origin-when-cross-origin` ou mantém `no-referrer`. Os testes CSP existentes continuam responsáveis por validar a política atual e os domínios necessários ao Supabase e ao Cloudflare Turnstile.

A presença da meta tag não significa que todos os cabeçalhos HTTP estejam implementados.
