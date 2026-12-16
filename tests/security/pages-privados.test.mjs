import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
test('GitHub Pages nao publica pastas internas', () => {
  assert.ok(!fs.existsSync('.nojekyll'), '.nojekyll desliga a lista de exclusao');
  const c = fs.readFileSync('_config.yml', 'utf8');
  for (const n of ['supabase', 'tests', 'README.md']) assert.match(c, new RegExp('^\\s*- ' + n + '$', 'm'));
});
