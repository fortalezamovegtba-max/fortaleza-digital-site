// Testa o formulário do site (script.js + turnstile-contato.js) com um navegador simulado mínimo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ler = (a) => readFileSync(new URL('../../' + a, import.meta.url), 'utf8');

function site({ chave = '', token = 'tk', resposta = { status: 200, corpo: { ok: true } }, comModulo = true } = {}) {
  const els = {}, diretos = [], envios = [];
  let resets = 0, enviarForm;
  const el = () => ({ value: '', textContent: '', hidden: false, disabled: false, firstChild: null, children: [],
    addEventListener() {}, appendChild() {}, removeChild() {}, setAttribute() {}, querySelectorAll: () => [], reset() { this.zerou = true; }, remove() {} });
  const get = (id) => (els[id] ||= el());
  get('form-contato').addEventListener = (_, f) => { enviarForm = f; };
  const consulta = { select() { return this; }, eq() { return this; }, order() { return this; }, maybeSingle() { return this; },
    insert: async (d) => { diretos.push(d); return {}; }, then(ok) { return Promise.resolve({ error: new Error('sem rede') }).then(ok); } };
  const ctx = {
    console, setTimeout, clearTimeout, URL, URLSearchParams, AbortController, navigator: { onLine: true }, location: { protocol: 'http:', hostname: 'teste', search: '' },
    localStorage: { getItem: () => null, setItem() {} },
    document: { getElementById: get, querySelector: () => el(), createElement: () => el(), createTextNode: () => el(), addEventListener() {}, head: el() },
    fetch: async (url, op) => { envios.push({ url, corpo: JSON.parse(op.body) }); if (resposta === 'rede') throw new Error('rede'); return { ok: resposta.status < 300, json: async () => resposta.corpo }; },
  };
  ctx.window = ctx;
  ctx.supabase = { createClient: () => ({ from: () => consulta }) };
  ctx.turnstile = { render: (_, o) => { if (token) o.callback(token); return 'w1'; }, reset: () => { resets++; } };
  vm.createContext(ctx);
  vm.runInContext(ler('config.js'), ctx);
  ctx.FD_CONFIG.TURNSTILE_SITE_KEY = chave;
  if (comModulo) vm.runInContext(ler('turnstile-contato.js'), ctx);
  vm.runInContext(ler('script.js'), ctx);
  get('fc-nome').value = 'Teste'; get('fc-contato').value = 'teste@example.invalid';
  return { enviar: () => enviarForm({ preventDefault() {} }), ret: () => get('fc-retorno').textContent, get, diretos, envios, resets: () => resets };
}

test('sem chave configurada o formulário falha fechado e não grava diretamente', async () => {
  const s = site();
  await s.enviar();
  assert.equal(s.diretos.length, 0);
  assert.equal(s.envios.length, 0);
  assert.match(s.ret(), /indisponível/);
});

test('com chave: envia só pela função, com token, e pede token novo', async () => {
  const s = site({ chave: 'publica' });
  await s.enviar();
  assert.equal(s.diretos.length, 0);
  assert.equal(s.envios[0].corpo.token, 'tk');
  assert.match(s.envios[0].url, /functions\/v1\/contato-publico$/);
  assert.equal(s.resets(), 1);
  assert.match(s.ret(), /Recebemos/);
});

test('cliques repetidos fazem um envio só', async () => {
  const s = site({ chave: 'publica' });
  await Promise.all([s.enviar(), s.enviar(), s.enviar()]);
  assert.equal(s.envios.length, 1);
});

for (const [nome, opcoes] of [['sem token', { token: '' }], ['sem o módulo carregado', { comModulo: false }]]) {
  test(nome + ': não envia por nenhum caminho', async () => {
    const s = site({ chave: 'publica', ...opcoes });
    await s.enviar();
    assert.equal(s.envios.length + s.diretos.length, 0);
    assert.match(s.ret(), /verificação/);
  });
}

for (const [nome, resposta, texto] of [
  ['recusa da função', { status: 403, corpo: { ok: false, erro: 'verificacao' } }, /Não foi possível/],
  ['limite', { status: 429, corpo: { ok: false, erro: 'limite' } }, /Muitos envios/],
  ['queda de internet', 'rede', /Não foi possível/],
]) {
  test(nome + ': mostra aviso, mantém o texto digitado e libera o botão', async () => {
    const s = site({ chave: 'publica', resposta });
    await s.enviar();
    assert.match(s.ret(), texto);
    assert.equal(s.get('fc-enviar').disabled, false);
    assert.equal(s.get('form-contato').zerou, undefined);
    assert.equal(s.diretos.length, 0);
  });
}
