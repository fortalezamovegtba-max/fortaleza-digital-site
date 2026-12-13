import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../../painel/abas-gestao.js', import.meta.url), 'utf8');

const criados = [];

function criarNo(tag, props = {}, ...children) {
  const node = {
    tag, props, children: [], listeners: {}, disabled: false, value: '',
    appendChild(child) { this.children.push(child); return child; },
    addEventListener(name, fn) { this.listeners[name] = fn; },
    setAttribute(name, value) { this.props[name] = value; },
    getAttribute(name) { return this.props[name] ?? null; },
    removeAttribute(name) { delete this.props[name]; },
    focus() {},
  };
  criados.push(node);
  if (props.text !== undefined) node.text = String(props.text);
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    node.appendChild(typeof child === 'string' ? { text: child, children: [] } : child);
  }
  return node;
}

function localizar(no, texto) {
  if (no.text === texto) return no;
  for (const filho of no.children || []) {
    const achado = localizar(filho, texto);
    if (achado) return achado;
  }
  return null;
}

async function executar({ fatores = [], falharRemocao = false } = {}) {
  const ordem = [];
  const abas = [];
  const PN = {
    C: { site: 'digital', nome: 'Fortaleza Digital Security', posts: false },
    e: { papel: 'editor', email: 'teste@exemplo.invalid', uid: 'u1' },
    abas,
    aba(def) { abas.push(def); },
    iniciar() {},
    h: criarNo,
    limpar(no) { no.children = []; return no; },
    ok(res) { if (res.error) throw res.error; return res.data; },
    ocupado(_btn, fn) { return fn; },
    podeEditar() { return true; },
    ehDono() { return false; },
    aviso() {}, toast() {}, confirmar: async () => false,
    quando() {}, erroTxt(_e, padrao) { return padrao; },
    recarregar: async () => {},
  };
  const auth = {
    mfa: {
      listFactors: async () => ({ data: { totp: fatores }, error: null }),
      unenroll: async ({ factorId }) => {
        ordem.push('remover:' + factorId);
        if (falharRemocao) return { data: null, error: new Error('falha simulada') };
        return { data: {}, error: null };
      },
      enroll: async () => {
        ordem.push('cadastrar');
        return { data: { id: 'novo', totp: { qr_code: 'data:image/png;base64,AA', secret: 'SEGREDO-DE-TESTE' } }, error: null };
      },
      challenge: async () => ({ data: { id: 'ch' }, error: null }),
      verify: async () => ({ data: {}, error: null }),
    },
    refreshSession: async () => {},
    signOut: async () => {},
  };
  const sb = { auth, from() { throw new Error('consulta inesperada no teste'); } };
  PN.sb = sb;
  const context = {
    window: { PN, location: { reload() {} } },
    Date, Promise, String, Object, Array, RegExp, Error, Math,
  };
  vm.runInNewContext(source, context);
  criados.length = 0;
  const el = criarNo('main');
  const conta = abas.find(a => a.id === 'conta');
  assert.ok(conta, 'aba Conta deve ser registrada');
  await conta.montar(el);
  const ligar = criados.find(n => n.tag === 'button' && n.props.text === 'Ligar a verificação em duas etapas');
  assert.ok(ligar, 'botão de ativação MFA deve aparecer');
  let erro = null;
  try { await ligar.listeners.click(); } catch (e) { erro = e; }
  return { ordem, erro };
}

test('MFA: remove fatores pendentes em sequência antes de cadastrar o novo', async () => {
  const r = await executar({ fatores: [
    { id: 'pendente-1', status: 'unverified' },
    { id: 'confirmado', status: 'verified' },
    { id: 'pendente-2', status: 'unverified' },
  ] });
  assert.deepEqual(r.ordem, ['remover:pendente-1', 'remover:pendente-2', 'cadastrar']);
});

test('MFA: se uma remoção falhar, não cadastra outro fator', async () => {
  const r = await executar({ fatores: [{ id: 'pendente-1', status: 'unverified' }], falharRemocao: true });
  assert.deepEqual(r.ordem, ['remover:pendente-1']);
  assert.match(String(r.erro && r.erro.message), /falha simulada/);
});

test('MFA: sem fatores pendentes, cadastra diretamente', async () => {
  const r = await executar({ fatores: [{ id: 'confirmado', status: 'verified' }] });
  assert.deepEqual(r.ordem, ['cadastrar']);
});
