import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const core = readFileSync(new URL('../../painel/nucleo.js', import.meta.url), 'utf8');
const gestao = readFileSync(new URL('../../painel/abas-gestao.js', import.meta.url), 'utf8');
const conteudo = readFileSync(new URL('../../painel/abas-conteudo.js', import.meta.url), 'utf8');

function carregarPapel(papel) {
  const window = {
    PAINEL: {
      site: 'digital',
      nome: 'Painel de teste',
      supabaseUrl: 'https://projeto.example.invalid',
      anonKey: 'chave-publica-de-teste',
      bucket: 'site-fotos',
    },
    supabase: { createClient: () => ({}) },
    addEventListener() {},
  };
  const document = { addEventListener() {} };
  vm.runInNewContext(core, {
    window, document, navigator: { onLine: true },
    Promise, Date, Math, String, Object, Array, RegExp, Error, URL,
    setTimeout() {}, clearTimeout() {},
  });
  window.PN.e.papel = papel;
  return window.PN;
}

test('dono possui controle completo', () => {
  const pn = carregarPapel('dono');
  assert.equal(pn.podeEditar(), true);
  assert.equal(pn.podeApagar(), true);
  assert.equal(pn.podeVerContatos(), true);
});

test('editor pode trabalhar e atender contatos, mas não excluir', () => {
  const pn = carregarPapel('editor');
  assert.equal(pn.podeEditar(), true);
  assert.equal(pn.podeApagar(), false);
  assert.equal(pn.podeVerContatos(), true);
});

test('leitor não altera, não exclui e não consulta contatos pessoais', () => {
  const pn = carregarPapel('leitor');
  assert.equal(pn.podeEditar(), false);
  assert.equal(pn.podeApagar(), false);
  assert.equal(pn.podeVerContatos(), false);
});

test('papel desconhecido não recebe permissões', () => {
  const pn = carregarPapel('desconhecido');
  assert.equal(pn.podeEditar(), false);
  assert.equal(pn.podeApagar(), false);
  assert.equal(pn.podeVerContatos(), false);
});

test('interface restringe contatos e backup aos papéis autorizados', () => {
  assert.match(gestao, /visivel:\s*function\s*\(\)\s*\{\s*return PN\.podeVerContatos\(\);\s*\}/);
  assert.match(gestao, /if\s*\(PN\.ehDono\(\)\)\s*el\.appendChild\(caixa\)/);
  assert.match(gestao, /PN\.podeApagar\(\)/);
});

test('interface mostra ações de exclusão somente ao dono', () => {
  assert.ok((conteudo.match(/PN\.podeApagar\(\)\s*\?/g) || []).length >= 3);
});

