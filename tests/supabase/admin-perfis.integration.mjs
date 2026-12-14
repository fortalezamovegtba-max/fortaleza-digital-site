import assert from "node:assert/strict";
import { createHmac } from "node:crypto";

const URL = process.env.API_URL || process.env.SUPABASE_URL;
const ANON = process.env.ANON_KEY || process.env.PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
const SERVICE = process.env.SERVICE_ROLE_KEY || process.env.SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
const ORIGIN = "https://fortalezadigitalsecurity.com.br";

for (const [name, value] of Object.entries({ URL, ANON, SERVICE })) {
  assert.ok(value, `Variável local ausente: ${name}`);
}
assert.match(URL, /^http:\/\/127\.0\.0\.1:/, "O teste deve apontar somente para o Supabase local.");

const headers = (token, admin = false) => ({
  apikey: admin ? SERVICE : ANON,
  Authorization: `Bearer ${token || (admin ? SERVICE : ANON)}`,
  "Content-Type": "application/json",
});

async function request(path, { method = "GET", token, admin = false, body, extra = {} } = {}) {
  const response = await fetch(`${URL}${path}`, {
    method,
    headers: { ...headers(token, admin), ...extra },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const raw = await response.text();
  let data = null;
  try { data = raw ? JSON.parse(raw) : null; } catch { data = raw; }
  return { response, data, raw };
}

async function createUser(email) {
  const r = await request("/auth/v1/admin/users", {
    method: "POST", admin: true,
    body: { email, password: "Test-Only-Password-2026!", email_confirm: true },
  });
  assert.equal(r.response.status, 200, `Criar usuário de teste ${email}: ${r.raw}`);
  return r.data.id;
}

async function login(email) {
  const r = await request("/auth/v1/token?grant_type=password", {
    method: "POST", body: { email, password: "Test-Only-Password-2026!" },
  });
  assert.equal(r.response.status, 200, `Login ${email}: ${r.raw}`);
  assert.ok(r.data.access_token);
  return r.data.access_token;
}

async function seed(table, row) {
  const r = await request(`/rest/v1/${table}`, {
    method: "POST", admin: true, body: row,
    extra: { Prefer: "return=representation" },
  });
  assert.equal(r.response.status, 201, `Seed ${table}: ${r.raw}`);
  return Array.isArray(r.data) ? r.data[0] : r.data;
}

async function rows(table, token, query = "") {
  const r = await request(`/rest/v1/${table}?select=*${query}`, { token });
  assert.equal(r.response.status, 200, `Consultar ${table}: ${r.raw}`);
  return r.data;
}

async function callAdmin(token, site, action, fields = {}) {
  const r = await request("/functions/v1/admin-perfis", {
    method: "POST", token,
    body: { site, action, ...fields },
    extra: { Origin: ORIGIN },
  });
  return r;
}

async function setProfile(userId, site, papel) {
  const r = await request("/rest/v1/site_perfis", {
    method: "POST", admin: true,
    body: { user_id: userId, site, papel },
  });
  assert.equal(r.response.status, 201, `Criar perfil ${site}/${papel}: ${r.raw}`);
}

async function updateAuthPassword(userId) {
  const r = await request(`/auth/v1/admin/users/${userId}`, {
    method: "PUT", admin: true,
    body: { password: "Test-Only-Password-2026!", email_confirm: true },
  });
  assert.equal(r.response.status, 200, `Definir senha de conta convidada: ${r.raw}`);
}

function base32Decode(value) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const char of value.replace(/=+$/g, "").toUpperCase()) {
    const n = alphabet.indexOf(char);
    assert.notEqual(n, -1, "Segredo TOTP inválido");
    bits += n.toString(2).padStart(5, "0");
  }
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}

function totp(secret, timestamp = Date.now()) {
  const counter = Math.floor(timestamp / 30000);
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(BigInt(counter));
  const digest = createHmac("sha1", base32Decode(secret)).update(message).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const binary = digest.readUInt32BE(offset) & 0x7fffffff;
  return String(binary % 1000000).padStart(6, "0");
}

console.log("1/6 — Criando contas fictícias e fazendo login real no Auth local.");
const ownerDigitalId = await createUser("ci-owner-digital@example.invalid");
const ownerMoveId = await createUser("ci-owner-move@example.invalid");
const editorId = await createUser("ci-editor@example.invalid");
const readerId = await createUser("ci-reader@example.invalid");
await setProfile(ownerDigitalId, "digital", "dono");
await setProfile(ownerMoveId, "move", "dono");
await setProfile(editorId, "digital", "editor");
await setProfile(readerId, "digital", "leitor");

let ownerToken = await login("ci-owner-digital@example.invalid");
const moveToken = await login("ci-owner-move@example.invalid");
const editorToken = await login("ci-editor@example.invalid");
const readerToken = await login("ci-reader@example.invalid");

console.log("2/6 — Conferindo isolamento por site e permissões no banco (RLS).");
const crossSite = await callAdmin(ownerToken, "move", "listar");
assert.equal(crossSite.response.status, 403, "Dono do FDS não pode administrar a Move sem perfil nela.");
const ownSite = await callAdmin(ownerToken, "digital", "listar");
assert.equal(ownSite.response.status, 200, ownSite.raw);

const lead = await seed("site_leads", {
  site: "digital", nome: "Contato fictício CI", contato: "ci@example.invalid",
  mensagem: "Registro sintético", origem: "teste", lida: false,
});
assert.equal((await rows("site_leads", ownerToken, "&site=eq.digital")).length, 1);
assert.equal((await rows("site_leads", editorToken, "&site=eq.digital")).length, 1);
assert.equal((await rows("site_leads", readerToken, "&site=eq.digital")).length, 0);

const editorDeleteLead = await request(`/rest/v1/site_leads?id=eq.${lead.id}`, {
  method: "DELETE", token: editorToken,
});
assert.ok(editorDeleteLead.response.ok, editorDeleteLead.raw);
assert.equal((await rows("site_leads", ownerToken, "&id=eq." + lead.id)).length, 1,
  "Editor não pode excluir contato.");

const post = await seed("site_posts", {
  site: "digital", titulo: "Post fictício CI", resumo: "", corpo: "",
  categoria: "Teste", publicado: false, destaque: false,
});
const editorDeletePost = await request(`/rest/v1/site_posts?id=eq.${post.id}`, {
  method: "DELETE", token: editorToken,
});
assert.ok(editorDeletePost.response.ok, editorDeletePost.raw);
assert.equal((await rows("site_posts", ownerToken, "&id=eq." + post.id)).length, 1,
  "Editor não pode excluir publicação.");

const text = await seed("site_texts", { site: "digital", key: "ci-test", value: "texto sintético" });
const editorDeleteText = await request(
  `/rest/v1/site_texts?site=eq.digital&key=eq.ci-test`, { method: "DELETE", token: editorToken },
);
assert.ok(editorDeleteText.response.ok, editorDeleteText.raw);
assert.equal((await rows("site_texts", ownerToken, "&site=eq.digital&key=eq.ci-test")).length, 0,
  "Editor pode remover override de texto, conforme regra atual.");

const ownProfiles = await rows("site_perfis", editorToken);
assert.equal(ownProfiles.length, 1, "Editor só pode consultar o próprio perfil.");
assert.equal(ownProfiles[0].user_id, editorId);
const editorChangesRole = await request(
  `/rest/v1/site_perfis?site=eq.digital&user_id=eq.${readerId}`,
  { method: "PATCH", token: editorToken, body: { papel: "editor" } },
);
assert.ok(editorChangesRole.response.ok, editorChangesRole.raw);
assert.equal((await rows("site_perfis", ownerToken, "&user_id=eq." + readerId))[0].papel, "leitor",
  "Editor não pode alterar perfis.");

console.log("3/6 — Testando convite local, conta compartilhada, listagem, alteração e revogação.");
const inviteEditor = await callAdmin(ownerToken, "digital", "convidar", {
  email: "ci-convidado@example.invalid", papel: "editor",
});
assert.equal(inviteEditor.response.status, 200, inviteEditor.raw);
assert.equal(inviteEditor.data.convite_enviado, true);
const usersAfterInvite = await request("/auth/v1/admin/users?page=1&per_page=100", { admin: true });
assert.equal(usersAfterInvite.response.status, 200, usersAfterInvite.raw);
const invitedUser = usersAfterInvite.data.users.find(u => u.email === "ci-convidado@example.invalid");
assert.ok(invitedUser, "Conta convidada deve existir no Auth local.");
// Simula a aceitação do primeiro convite antes de vincular a conta ao outro site.
await updateAuthPassword(invitedUser.id);

const invitedMove = await callAdmin(moveToken, "move", "convidar", {
  email: "ci-convidado@example.invalid", papel: "leitor",
});
assert.equal(invitedMove.response.status, 200, invitedMove.raw);
assert.equal(invitedMove.data.convite_enviado, false,
  "Conta já existente deve ser vinculada ao segundo site sem segundo convite.");

const inviteReader = await callAdmin(ownerToken, "digital", "convidar", {
  email: "ci-leitor-revogar@example.invalid", papel: "leitor",
});
assert.equal(inviteReader.response.status, 200, inviteReader.raw);
const usersAfterReaderInvite = await request("/auth/v1/admin/users?page=1&per_page=100", { admin: true });
assert.equal(usersAfterReaderInvite.response.status, 200, usersAfterReaderInvite.raw);
const invitedReaderUser = usersAfterReaderInvite.data.users.find(u => u.email === "ci-leitor-revogar@example.invalid");
assert.ok(invitedReaderUser, "Conta convidada deve existir no Auth local.");
await updateAuthPassword(invitedReaderUser.id);

const listed = await callAdmin(ownerToken, "digital", "listar");
assert.equal(listed.response.status, 200, listed.raw);
assert.ok(listed.data.perfis.some(p => p.email === "ci-convidado@example.invalid" && p.papel === "editor"));

const change = await callAdmin(ownerToken, "digital", "alterar", {
  user_id: invitedUser.id, papel: "leitor",
});
assert.equal(change.response.status, 200, change.raw);

const revoke = await callAdmin(ownerToken, "digital", "revogar", {
  user_id: invitedReaderUser.id,
});
assert.equal(revoke.response.status, 200, revoke.raw);
const stillExists = await request(`/auth/v1/admin/users/${invitedReaderUser.id}`, { admin: true });
assert.equal(stillExists.response.status, 200,
  "Revogar acesso ao site não deve apagar a conta Auth compartilhada.");

const selfChange = await callAdmin(ownerToken, "digital", "alterar", {
  user_id: ownerDigitalId, papel: "editor",
});
assert.equal(selfChange.response.status, 400, "Não pode alterar o próprio perfil.");

console.log("4/6 — Testando proteção do último dono no banco.");
const demoteLastOwner = await request(
  `/rest/v1/site_perfis?site=eq.digital&user_id=eq.${ownerDigitalId}`,
  { method: "PATCH", admin: true, body: { papel: "editor" } },
);
assert.ok(!demoteLastOwner.response.ok, "Banco deve bloquear rebaixamento do último dono.");
const deleteLastOwner = await request(
  `/rest/v1/site_perfis?site=eq.digital&user_id=eq.${ownerDigitalId}`,
  { method: "DELETE", admin: true },
);
assert.ok(!deleteLastOwner.response.ok, "Banco deve bloquear remoção do último dono.");
const ownerStillOwner = await request(
  `/rest/v1/site_perfis?site=eq.digital&user_id=eq.${ownerDigitalId}&select=papel`,
  { admin: true },
);
assert.equal(ownerStillOwner.data[0]?.papel, "dono");

console.log("5/6 — Testando MFA TOTP real no Auth local e bloqueio AAL1/AAL2.");
const enroll = await request("/auth/v1/factors", {
  method: "POST", token: ownerToken,
  body: { factor_type: "totp", friendly_name: "CI TOTP" },
});
assert.equal(enroll.response.status, 200, enroll.raw);
const factorId = enroll.data.id;
const secret = enroll.data.totp?.secret;
assert.ok(factorId && secret, "Auth deve retornar fator e segredo TOTP de teste.");

const beforeVerified = await callAdmin(ownerToken, "digital", "listar");
assert.equal(beforeVerified.response.status, 200,
  "Fator ainda não verificado não exige AAL2.");

const challenge = await request(`/auth/v1/factors/${factorId}/challenge`, {
  method: "POST", token: ownerToken, body: {},
});
assert.equal(challenge.response.status, 200, challenge.raw);
const verify = await request(`/auth/v1/factors/${factorId}/verify`, {
  method: "POST", token: ownerToken,
  body: { challenge_id: challenge.data.id, code: totp(secret) },
});
assert.equal(verify.response.status, 200, verify.raw);
const aal2Token = verify.data.access_token || verify.data.session?.access_token;
assert.ok(aal2Token, "Verificação TOTP deve retornar sessão atualizada.");
const claims = JSON.parse(Buffer.from(aal2Token.split(".")[1], "base64url").toString("utf8"));
assert.equal(claims.aal, "aal2", "Token após TOTP deve indicar AAL2.");

const blockedAal1 = await callAdmin(ownerToken, "digital", "listar");
assert.equal(blockedAal1.response.status, 403);
assert.equal(blockedAal1.data.erro, "mfa");
const allowedAal2 = await callAdmin(aal2Token, "digital", "listar");
assert.equal(allowedAal2.response.status, 200, allowedAal2.raw);

const mfaLead = await seed("site_leads", {
  site: "digital", nome: "Contato MFA CI", contato: "mfa@example.invalid",
  mensagem: "Registro sintético MFA", origem: "teste", lida: false,
});
assert.equal((await rows("site_leads", ownerToken, "&id=eq." + mfaLead.id)).length, 0,
  "AAL1 não deve acessar dados administrativos após ativar TOTP.");
assert.equal((await rows("site_leads", aal2Token, "&id=eq." + mfaLead.id)).length, 1,
  "AAL2 deve liberar o acesso autorizado.");

console.log("6/6 — Todos os testes de integração local passaram. Nenhum dado real foi usado.");
