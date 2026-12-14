// Edge Function "contato-publico". A chave secreta do Turnstile vem do segredo TURNSTILE_SECRET_KEY.
import { criarHandler } from './handler.mjs';

function chaveServidor(): string {
  try {
    const novas = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}');
    if (novas.default) return novas.default;
  } catch { /* usa a chave antiga */ }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
}

Deno.serve(criarHandler({
  turnstileSecret: Deno.env.get('TURNSTILE_SECRET_KEY') ?? '',
  supabaseUrl: Deno.env.get('SUPABASE_URL') ?? '',
  serviceKey: chaveServidor(),
}));
