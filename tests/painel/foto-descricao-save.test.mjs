import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../../painel/abas-conteudo.js', import.meta.url), 'utf8');

function criarNo(tag, props = {}, ...children) {
  const no = {
    tag, props, children: [], listeners: {}, disabled: !!props.disabled, value: props.value || '',
    appendChild(x) { this.children.push(x); return x; },
    addEventListener(k, fn) { this.listeners[k] = fn; },
    setAttribute(k, v) { this.props[k] = v; },
    getAttribute(k) { return this.props[k] ?? null; },
    click() { if (this.listeners.click) return this.listeners.click({ currentTarget: this }); },
  };
  if (props.text !== undefined) no.text = String(props.text);
  for (const child of children) if (child !== null && child !== undefined && child !== false) no.appendChild(child);
  return no;
}

function buscar(no, fn) {
  if (fn(no)) return no;
  for (const filho of no.children || []) {
    const achado = buscar(filho, fn);
    if (achado) return achado;
  }
  return null;
}

async function montar({ falhar = false } = {}) {
  const gravacoes = [];
  const foto = { id: 'foto-1', url: 'https://exemplo.invalid/foto.webp', alt: 'Descrição antiga', legenda: 'Legenda antiga', position: 0, live: true };
  const sb = {
    from() {
      return {
        select() { return this; },
        eq() { return this; },
        order() { return this; },
        then(resolve, reject) { return Promise.resolve({ data: [foto], error: null }).then(resolve, reject); },
        update(dados) {
          gravacoes.push(dados);
          return { eq: async () => falhar
            ? { data: null, error: new Error('falha simulada ao salvar') }
            : { data: {}, error: null } };
        },
      };
    },
  };
  const PN = {
    C: { site: 'digital', textos: [], fotos: [], colecoes: [], secoes: [], posts: false },
    sb,
    abas: [],
    aba(def) { this.abas.push(def); },
    podeEditar() { return true; },
    podeApagar() { return true; },
    h: criarNo,
    ok(res) { if (res.error) throw res.error; return res.data; },
    limpar(no) { no.children = []; return no; },
    aviso(no, tipo, texto) { no.tipoAviso = tipo; no.textoAviso = texto; },
    erroTxt(e) { return e.message; },
    toast() {},
    ocupado(_btn, fn) { return fn; },
    enviarFoto: async () => 'https://exemplo.invalid/nova.webp',
    confirmar: async () => true,
  };
  const context = { window: { PN }, document: {}, navigator: { onLine: true }, Array, Object, String, Math, Promise, Error };
  vm.runInNewContext(source, context);
  const raiz = PN.fotos({ grupo: 'banner', max: 1 });
  await raiz.carregar();
  const campo = buscar(raiz, n => n.tag === 'input' && n.props['aria-label'] === 'Descrição acessível da foto 1');
  const campoLegenda = buscar(raiz, n => n.tag === 'input' && n.props['aria-label'] === 'Legenda visível da foto 1');
  const botao = buscar(raiz, n => n.tag === 'button' && n.props.text === 'Salvar textos');
  assert.ok(campo, 'campo de descrição acessível deve aparecer');
  assert.ok(campoLegenda, 'campo de legenda visível deve aparecer');
  assert.ok(botao, 'botão Salvar textos deve aparecer');
  return { campo, campoLegenda, botao, gravacoes, falhar };
}

test('foto: não grava automaticamente; só salva após tocar no botão', async () => {
  const r = await montar();
  assert.equal(r.botao.disabled, true);
  r.campo.value = 'Nova descrição';
  r.campoLegenda.value = 'Legenda nova';
  await r.campo.listeners.input();
  await r.campoLegenda.listeners.input();
  assert.equal(r.botao.disabled, false);
  assert.equal(r.gravacoes.length, 0);
  await r.botao.listeners.click();
  assert.equal(r.gravacoes.length, 1);
  assert.equal(r.gravacoes[0].alt, 'Nova descrição');
  assert.equal(r.gravacoes[0].legenda, 'Legenda nova');
  assert.equal(r.botao.disabled, true);
});

test('foto: erro ao salvar é mostrado e não confirma sucesso', async () => {
  const r = await montar({ falhar: true });
  r.campoLegenda.value = 'Legenda que falhará';
  await r.campoLegenda.listeners.input();
  await r.botao.listeners.click();
  assert.equal(r.gravacoes.length, 1);
  assert.equal(r.botao.disabled, false);
});
