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
    const inicio = head.lastIndexOf('<script', pos); // nosemgrep: javascript.lang.security.audit.unknown-value-with-script-tag.unknown-value-with-script-tag (teste le o proprio index.html; nada entra no DOM)
    const fim = head.indexOf('>', pos);
    assert.match(head.slice(inicio, fim), /\bdefer\b/, nome + ' precisa usar defer');
    anterior = pos;
  }
  const corpo = html.slice(html.indexOf('</head>') + 7);
  for (const src of [api, ...nomes]) {
    assert.equal(corpo.includes('src="' + src + '"'), false, src + ' não deve ser carregado no fim do body');
  }
});
test('preconnect/dns-prefetch não carregam arquivo: SRI não se aplica e fica registrado', () => {
  // missing-integrity (Auto XDR 24/12/2026): preconnect e dns-prefetch só
  // preparam a conexão, não baixam script/estilo; integrity não existe p/ eles.
  // O script externo real (Turnstile) é dinâmico da Cloudflare, sem SRI estável,
  // e já é limitado pela CSP script-src. Registro via nosemgrep justificado.
  for (const rel of ['preconnect', 'dns-prefetch']) {
    const linha = head.split('\n').find((l) => l.includes('rel="' + rel + '"'));
    assert.ok(linha, rel + ' ausente');
    assert.ok(linha.includes('nosemgrep: html.security.audit.missing-integrity'), rel + ' sem registro justificado');
    assert.equal(linha.includes('integrity='), false, rel + ' não deve ter integrity falso');
  }
});
