import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const gestao = readFileSync("painel/abas-gestao.js", "utf8");
const site = readFileSync("script.js", "utf8");
const antibot = readFileSync("turnstile-contato.js", "utf8");
const html = readFileSync("index.html", "utf8");

test("prévia usa sandbox sem permitir same-origin", () => {
  assert.match(gestao, /sandbox:\s*"allow-scripts"/);
  const consulta = gestao.slice(gestao.indexOf("async function dadosPublicosPrevia"), gestao.indexOf("function enviarDadosPrevia"));
  assert.doesNotMatch(consulta, /site_leads|site_perfis|auth\\.getSession/);
  assert.match(gestao, /fortalezadigitalsecurity\.com\.br/);
});

test("painel envia somente conteúdo publicado para a prévia", () => {
  assert.match(gestao, /\.eq\("live", true\)/);
  assert.match(gestao, /fortaleza-preview-data/);
  assert.match(gestao, /postMessage\(/);
  assert.doesNotMatch(gestao, /site_leads|site_perfis|auth\.getSession/);
});

test("site recebe dados apenas do documento pai e não acessa banco na prévia", () => {
  assert.match(site, /ev\.source !== parent/);
  assert.match(site, /fortaleza-preview-data/);
  assert.match(site, /if \(!PREVIEW\) carregar\(\)/);
  assert.match(site, /fortaleza-preview-ready/);
});

test("Turnstile não é iniciado dentro da prévia e o formulário fica desativado", () => {
  assert.match(antibot, /painel-preview/);
  assert.doesNotMatch(html, /challenges\\.cloudflare\\.com\\/turnstile/);
  assert.match(site, /Verificação Cloudflare ativa no site público/);
  assert.match(site, /enviar\.disabled = true/);
});
