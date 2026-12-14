import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8');
const antibot = await readFile(new URL('../../turnstile-contato.js', import.meta.url), 'utf8');
const head = html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1] || '';
const api = 'https://challenges.cloudflare.com/turnstile/v0/api.js';

test('Turnstile é carregado sob demanda fora da prévia isolada', () => {
  assert.ok(head, 'head do documento não encontrado');
  assert.ok(head.includes('<link rel="preconnect" href="https://challenges.cloudflare.com" crossorigin>'));
  assert.ok(head.includes('<link rel="dns-prefetch" href="//challenges.cloudflare.com">'));
  assert.equal(head.includes(api), false, 'a API não deve ser carregada diretamente no HTML');
  assert.ok(antibot.includes("painel-preview"));
  assert.ok(antibot.includes("s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'"));
  assert.ok(antibot.includes("s.async = true"));
});
test('scripts locais mantêm a ordem de dependência e defer dentro do head', () => {
  const nomes = ["supabase.js","config.js","whatsapp.js","turnstile-contato.js","script.js"];
  let anterior = -1;
  for (const nome of nomes) {
    const pos = head.indexOf('src="' + nome + '"');
    assert.ok(pos > anterior, nome + ' ausente ou fora da ordem no head');
    const inicio = head.lastIndexOf('<script', pos);
    const fim = head.indexOf('>', pos);
    assert.match(head.slice(inicio, fim), /\bdefer\b/, nome + ' precisa usar defer');
    anterior = pos;
  }
  const corpo = html.slice(html.indexOf('</head>') + 7);
  for (const src of [api, ...nomes]) {
    assert.equal(corpo.includes('src="' + src + '"'), false, src + ' não deve ser carregado no fim do body');
  }
});
