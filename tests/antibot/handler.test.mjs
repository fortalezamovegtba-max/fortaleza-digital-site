// node --test tests/antibot/
// Siteverify e banco são simulados: nenhum contato real, nenhuma rede.
import test from 'node:test';
import assert from 'node:assert/strict';
import { criarHandler, contatoValido } from '../../supabase/functions/contato-publico/handler.mjs';

const ORIGEM = 'https://fortalezadigitalsecurity.com.br';
const env = { turnstileSecret: 'segredo-falso', supabaseUrl: 'https://exemplo.invalid', serviceKey: 'chave-falsa' };
const base = { nome: 'Teste Automatico', contato: 'teste@example.invalid', mensagem: 'oi', token: 'token-ok' };
const bom = { success: true, hostname: 'fortalezadigitalsecurity.com.br', action: 'contato' };
const json = (corpo, status = 200) => new Response(JSON.stringify(corpo), { status });

function montar({ verificar = () => json(bom), gravar = () => new Response(null, { status: 201 }), config = env } = {}) {
  const gravados = [], chamadas = [], logs = [];
  const buscar = async (url, op) => {
    chamadas.push(url);
    if (url.includes('siteverify')) return verificar(op);
    gravados.push({ corpo: JSON.parse(op.body), cabecalhos: op.headers });
    return gravar();
  };
  const handler = criarHandler(config, buscar, (m) => logs.push(m));
  const enviar = async (corpo = base, { origem = ORIGEM, metodo = 'POST', tipo = 'application/json' } = {}) => {
    const headers = { 'content-type': tipo };
    if (origem) headers.origin = origem;
    const r = await handler(new Request('https://f.invalid/', {
      method: metodo, headers, body: metodo === 'POST' ? (typeof corpo === 'string' ? corpo : JSON.stringify(corpo)) : undefined,
    }));
    return { status: r.status, cabecalhos: r.headers, corpo: r.status === 204 ? null : await r.json() };
  };
  return { enviar, gravados, chamadas, logs };
}

test('token válido grava uma vez, sempre como site digital', async () => {
  const m = montar();
  const r = await m.enviar({ ...base, site: 'move', lida: true, criado_em: '2000-01-01' });
  assert.equal(r.status, 200);
  assert.equal(m.gravados.length, 1);
  assert.deepEqual(m.gravados[0].corpo, { site: 'digital', nome: base.nome, contato: base.contato, mensagem: 'oi', origem: 'site' });
});

for (const [nome, token] of [['ausente', undefined], ['vazio', ''], ['não é texto', 123], ['grande demais', 'x'.repeat(2049)]]) {
  test('token ' + nome + ' é recusado sem gravar', async () => {
    const m = montar();
    assert.equal((await m.enviar({ ...base, token })).status, 403);
    assert.equal(m.gravados.length, 0);
    assert.equal(m.chamadas.length, 0);
  });
}

for (const [nome, resposta] of [
  ['inválido', { success: false, 'error-codes': ['invalid-input-response'] }],
  ['expirado ou reutilizado', { success: false, 'error-codes': ['timeout-or-duplicate'] }],
  ['de outro domínio', { ...bom, hostname: 'site-falso.example' }],
  ['de outra ação', { ...bom, action: 'login' }],
  ['com success em texto', { ...bom, success: 'true' }],
]) {
  test('token ' + nome + ' não grava', async () => {
    const m = montar({ verificar: () => json(resposta) });
    assert.equal((await m.enviar()).status, 403);
    assert.equal(m.gravados.length, 0);
  });
}

test('reutilização: o segundo envio com o mesmo token é recusado', async () => {
  const usados = new Set();
  const m = montar({ verificar: (op) => {
    const t = new URLSearchParams(op.body).get('response');
    if (usados.has(t)) return json({ success: false, 'error-codes': ['timeout-or-duplicate'] });
    usados.add(t); return json(bom);
  } });
  assert.equal((await m.enviar()).status, 200);
  assert.equal((await m.enviar()).status, 403);
  assert.equal(m.gravados.length, 1);
});

for (const [nome, verificar] of [
  ['fora do ar', () => { throw new Error('rede'); }],
  ['com erro 500', () => json({}, 500)],
  ['com resposta quebrada', () => new Response('<html>', { status: 200 })],
]) {
  test('Siteverify ' + nome + ' não grava', async () => {
    const m = montar({ verificar });
    assert.equal((await m.enviar()).status, 503);
    assert.equal(m.gravados.length, 0);
  });
}

for (const chave of ['turnstileSecret', 'supabaseUrl', 'serviceKey']) {
  test('sem ' + chave + ' configurado não grava', async () => {
    const m = montar({ config: { ...env, [chave]: '' } });
    assert.equal((await m.enviar()).status, 503);
    assert.equal(m.chamadas.length, 0);
  });
}

test('chamada direta sem navegador (sem origem ou origem alheia) é recusada', async () => {
  const m = montar();
  for (const origem of ['', 'https://site-falso.example', 'http://fortalezadigitalsecurity.com.br']) {
    const r = await m.enviar(base, { origem });
    assert.equal(r.status, 403);
    assert.equal(r.cabecalhos.get('access-control-allow-origin'), null);
  }
  assert.equal(m.chamadas.length, 0);
});

test('CORS, método e formato', async () => {
  const m = montar();
  const pre = await m.enviar(base, { metodo: 'OPTIONS' });
  assert.equal(pre.status, 204);
  assert.equal(pre.cabecalhos.get('access-control-allow-origin'), ORIGEM);
  assert.equal((await m.enviar(base, { metodo: 'GET' })).status, 405);
  assert.equal((await m.enviar(base, { tipo: 'text/plain' })).status, 415);
  for (const ruim of ['{', 'null', '[]', '"oi"']) assert.equal((await m.enviar(ruim)).status, 400);
  assert.equal((await m.enviar({ ...base, mensagem: 'x'.repeat(20000) })).status, 413);
  assert.equal(m.chamadas.length, 0);
});

test('campos inválidos não gravam', async () => {
  const m = montar();
  const ruins = [{ nome: '' }, { nome: ' a ' }, { nome: 'x'.repeat(121) }, { nome: 5 }, { contato: '' }, { contato: 'abc' },
    { contato: 'a..b@x.com' }, { contato: 'ligue 64 99999-9999' }, { mensagem: 'x'.repeat(2001) }, { mensagem: null }, { nome: 'ab\u0000' }];
  for (const troca of ruins) assert.equal((await m.enviar({ ...base, ...troca })).status, 400, JSON.stringify(troca).slice(0, 60));
  assert.equal(m.chamadas.length, 0);
});

test('telefone e e-mail válidos', () => {
  for (const ok of ['64 99999-9999', '(64) 3495-1234', '+55 64 99999-9999', 'a@b.com.br']) assert.ok(contatoValido(ok), ok);
  for (const ruim of ['123', 'a@b', '999999999999999']) assert.ok(!contatoValido(ruim), ruim);
});

test('armadilha preenchida finge sucesso e não grava', async () => {
  const m = montar();
  assert.equal((await m.enviar({ ...base, armadilha: 'http://spam' })).status, 200);
  assert.equal(m.chamadas.length, 0);
});

test('limite do banco vira 429; outros erros não vazam detalhes', async () => {
  const limite = montar({ gravar: () => json({ message: 'Muitos envios agora.' }, 400) });
  assert.equal((await limite.enviar()).status, 429);
  const erro = montar({ gravar: () => json({ message: 'detalhe interno da tabela' }, 500) });
  const r = await erro.enviar();
  assert.equal(r.status, 502);
  assert.deepEqual(r.corpo, { ok: false, erro: 'indisponivel' });
  const fora = montar({ gravar: () => { throw new Error('rede'); } });
  assert.equal((await fora.enviar()).status, 502);
});

test('chave nova vai só em apikey; logs sem dados pessoais nem segredos', async () => {
  const m = montar({ config: { ...env, serviceKey: 'sb_secret_falsa' } });
  await m.enviar();
  assert.equal(m.gravados[0].cabecalhos.Authorization, undefined);
  const f = montar({ verificar: () => json({ success: false }) });
  await f.enviar();
  assert.doesNotMatch(f.logs.join(' '), /segredo-falso|token-ok|example\.invalid|Teste Automatico/);
});
