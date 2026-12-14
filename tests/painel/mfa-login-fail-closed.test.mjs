import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../../painel/nucleo.js', import.meta.url), 'utf8');

function preparar(resultadoAal) {
  const chamadas = { perfil: 0 };
  const elementos = new Map();
  function elemento(id) {
    if (!elementos.has(id)) elementos.set(id, {
      hidden: true, value: '', textContent: '', focus() {},
    });
    return elementos.get(id);
  }

  const sb = {
    auth: {
      getUser: async () => ({
        data: { user: { id: 'usuario-teste', email: 'teste@example.invalid' } },
        error: null,
      }),
      mfa: {
        getAuthenticatorAssuranceLevel: async () => resultadoAal,
      },
    },
    from(tabela) {
      assert.equal(tabela, 'site_perfis');
      chamadas.perfil++;
      return {
        select() { return this; },
        eq() { return this; },
        maybeSingle: async () => ({ data: null, error: null }),
      };
    },
  };

  const window = {
    PAINEL: {
      site: 'digital',
      nome: 'Painel de teste',
      supabaseUrl: 'https://projeto.example.invalid',
      anonKey: 'chave-publica-de-teste',
      bucket: 'site-fotos',
    },
    supabase: { createClient: () => sb },
    addEventListener() {},
    location: { origin: 'https://example.invalid', pathname: '/painel/' },
  };
  const document = {
    addEventListener() {},
    getElementById: elemento,
  };

  vm.runInNewContext(source, {
    window, document, Promise, Date, Math, String, Object, Array, RegExp, Error,
    URL, console, setTimeout, clearTimeout,
    navigator: { onLine: true },
  });

  return { PN: window.PN, chamadas, elementos };
}

test('erro ao consultar o nível MFA bloqueia a entrada no painel', async () => {
  const r = preparar({ data: null, error: new Error('falha simulada de MFA') });
  await assert.rejects(r.PN.depoisDoLogin(), /falha simulada de MFA/);
  assert.equal(r.chamadas.perfil, 0, 'não deve consultar o perfil administrativo');
});

test('resposta MFA incompleta ou desconhecida bloqueia a entrada', async () => {
  const r = preparar({ data: { currentLevel: null, nextLevel: 'desconhecido' }, error: null });
  await assert.rejects(r.PN.depoisDoLogin(), /Não foi possível confirmar o nível de autenticação/);
  assert.equal(r.chamadas.perfil, 0, 'não deve consultar o perfil administrativo');
});

test('quando o segundo fator é exigido, mostra a tela do código antes de consultar o perfil', async () => {
  const r = preparar({ data: { currentLevel: 'aal1', nextLevel: 'aal2' }, error: null });
  await r.PN.depoisDoLogin();
  assert.equal(r.elementos.get('tela-codigo').hidden, false);
  assert.equal(r.chamadas.perfil, 0, 'o perfil só pode ser consultado após validar o segundo fator');
});
