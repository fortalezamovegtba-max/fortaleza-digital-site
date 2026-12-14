import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ORIGENS = new Set([
  "https://fortalezadigitalsecurity.com.br",
  "https://www.fortalezadigitalsecurity.com.br",
  "https://move.fortalezadigitalsecurity.com.br",
]);

const URL = Deno.env.get("SUPABASE_URL") ?? "";
const ANON = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
function chaveServidor(): string {
  try {
    const novas = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
    if (novas.default) return novas.default;
  } catch { /* usa a chave antiga */ }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
}

const SERVICE = chaveServidor();

// getUser valida o JWT no Auth; leia o AAL diretamente do token validado.
// getAuthenticatorAssuranceLevel depende de uma sessão persistida no cliente,
// que esta Edge Function stateless não mantém.
function nivelAalDoToken(token: string): string | null {
  try {
    const parte = token.split(".")[1];
    if (!parte) return null;
    const base64 = parte.replace(/-/g, "+").replace(/_/g, "/");
    const preenchido = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const bytesBinarios = atob(preenchido);
    const bytes = Uint8Array.from(bytesBinarios, (c) => c.charCodeAt(0));
    const claims = JSON.parse(new TextDecoder().decode(bytes));
    return typeof claims.aal === "string" ? claims.aal : null;
  } catch {
    return null;
  }
}

function resposta(status: number, dados: Record<string, unknown>, origin: string) {
  const headers = new Headers({
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    "Vary": "Origin",
  });
  if (ORIGENS.has(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
    headers.set("Access-Control-Allow-Headers", "authorization, apikey, content-type, x-client-info");
  }
  return new Response(JSON.stringify(dados), { status, headers });
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") ?? "";
  if (!ORIGENS.has(origin)) return resposta(403, { erro: "origem" }, origin);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Vary": "Origin",
  }});
  if (req.method !== "POST") return resposta(405, { erro: "metodo" }, origin);
  if (!URL || !ANON || !SERVICE) return resposta(503, { erro: "configuracao" }, origin);

  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "");
  if (!token || token === authHeader) return resposta(401, { erro: "sessao" }, origin);

  let body: Record<string, unknown>;
  try {
    const raw = await req.text();
    if (raw.length > 8192) return resposta(413, { erro: "tamanho" }, origin);
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("invalid");
    body = parsed;
  } catch {
    return resposta(400, { erro: "formato" }, origin);
  }

  const site = body.site;
  const action = body.action;
  if (site !== "digital" && site !== "move") return resposta(400, { erro: "site" }, origin);
  if (!["listar", "convidar", "alterar", "revogar"].includes(String(action))) return resposta(400, { erro: "acao" }, origin);

  const userClient = createClient(URL, ANON, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: "Bearer " + token } },
  });
  const admin = createClient(URL, SERVICE, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: authData, error: authError } = await userClient.auth.getUser(token);
  if (authError || !authData.user) return resposta(401, { erro: "sessao" }, origin);

  // If the account enrolled a verified factor, require an AAL2 session for profile administration.
  const { data: factors, error: factorsError } = await userClient.auth.mfa.listFactors();
  if (factorsError) return resposta(503, { erro: "verificacao" }, origin);
  const hasVerifiedTotp = (factors?.totp ?? []).some((f) => f.status === "verified");
  const nivelAal = nivelAalDoToken(token);
  if (hasVerifiedTotp && nivelAal !== "aal2") return resposta(403, { erro: "mfa" }, origin);

  const callerId = authData.user.id;
  const { data: caller, error: callerError } = await admin
    .from("site_perfis").select("papel").eq("site", site).eq("user_id", callerId).maybeSingle();
  if (callerError || caller?.papel !== "dono") return resposta(403, { erro: "permissao" }, origin);

  if (action === "listar") {
    const { data: profiles, error } = await admin
      .from("site_perfis").select("user_id,papel").eq("site", site).order("papel");
    if (error) return resposta(500, { erro: "consulta" }, origin);
    const lista = await Promise.all((profiles ?? []).map(async (p) => {
      const { data } = await admin.auth.admin.getUserById(p.user_id);
      return { user_id: p.user_id, papel: p.papel, email: data.user?.email ?? "E-mail indisponível" };
    }));
    return resposta(200, { perfis: lista }, origin);
  }

  if (action === "convidar") {
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const papel = body.papel;
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return resposta(400, { erro: "email" }, origin);
    if (papel !== "editor" && papel !== "leitor") return resposta(400, { erro: "papel" }, origin);
    let targetUser: { id: string } | null = null;
    let novoConvite = false;
    const { data: invited, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email);
    if (!inviteError && invited.user) {
      targetUser = { id: invited.user.id };
      novoConvite = true;
    } else {
      // Shared Auth: an existing account may receive access to the second site without a second invitation.
      for (let page = 1; page <= 20 && !targetUser; page++) {
        const { data: users, error: listError } = await admin.auth.admin.listUsers({ page, perPage: 100 });
        if (listError) return resposta(503, { erro: "consulta_contas" }, origin);
        const found = users.users.find((u) => (u.email ?? "").toLowerCase() === email);
        if (found) targetUser = { id: found.id };
        if (users.users.length < 100) break;
      }
    }
    if (!targetUser) return resposta(409, { erro: "conta_ou_convite_indisponivel" }, origin);
    const { error: insertError } = await userClient.from("site_perfis").insert({
      user_id: targetUser.id, site, papel,
    });
    if (insertError) {
      // Keep the Auth account intact: it may already be used by the other site.
      // Without a site_perfis row, it has no access to this site's panel.
      return resposta(409, { erro: "perfil_nao_criado" }, origin);
    }
    return resposta(200, { ok: true, convite_enviado: novoConvite }, origin);
  }

  const targetId = typeof body.user_id === "string" ? body.user_id : "";
  if (!targetId || targetId === callerId) return resposta(400, { erro: "alvo" }, origin);

  if (action === "alterar") {
    const papel = body.papel;
    if (!["dono", "editor", "leitor"].includes(String(papel))) return resposta(400, { erro: "papel" }, origin);
    const { data: updated, error } = await userClient.from("site_perfis")
      .update({ papel }).eq("site", site).eq("user_id", targetId).select("user_id").maybeSingle();
    if (error || !updated) return resposta(409, { erro: "alteracao_recusada" }, origin);
    return resposta(200, { ok: true }, origin);
  }

  const { data: removed, error } = await userClient.from("site_perfis")
    .delete().eq("site", site).eq("user_id", targetId).select("user_id").maybeSingle();
  if (error || !removed) return resposta(409, { erro: "revogacao_recusada" }, origin);
  return resposta(200, { ok: true }, origin);
});
