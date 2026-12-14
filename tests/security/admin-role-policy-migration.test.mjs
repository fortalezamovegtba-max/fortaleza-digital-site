import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const sql = readFileSync(new URL('../../supabase/migrations/20261214150441_admin_roles_least_privilege.sql', import.meta.url), 'utf8');

test('exclusão de fotos, itens e publicações exige papel de dono', () => {
  for (const policy of ['site_fotos_apagar', 'site_itens_apagar', 'site_posts_apagar']) {
    const trecho = sql.match(new RegExp('ALTER POLICY ' + policy + '[\\s\\S]*?;'));
    assert.ok(trecho, 'política ausente: ' + policy);
    assert.match(trecho[0], /private\.site_eh_dono\(site\)/);
  }
});

test('leitura de contatos fica restrita a dono e editor', () => {
  const trecho = sql.match(/ALTER POLICY site_leads_ler[\s\S]*?;/);
  assert.ok(trecho);
  assert.match(trecho[0], /private\.site_pode_editar\(site\)/);
});

test('exclusão dos arquivos de fotos exige dono do site correspondente', () => {
  const trecho = sql.match(/ALTER POLICY "site fotos: editor apaga"[\s\S]*?;/);
  assert.ok(trecho);
  assert.match(trecho[0], /private\.site_eh_dono\(\(storage\.foldername\(name\)\)\[1\]\)/);
});
