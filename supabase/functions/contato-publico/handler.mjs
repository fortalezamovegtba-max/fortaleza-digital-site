// Formulário público com Cloudflare Turnstile. Fail-closed: sem validação positiva, nada é gravado.
// Sem dependências, para poder ser testado no Node e rodar no Deno (Edge Function).

export const ORIGENS = ['https://fortalezadigitalsecurity.com.br', 'https://www.fortalezadigitalsecurity.com.br'];
export const HOSTNAMES = ['fortalezadigitalsecurity.com.br', 'www.fortalezadigitalsecurity.com.br'];
export const ACAO = 'contato';
const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const MAX_CORPO = 16 * 1024;
const PRAZO_MS = 8000;

const EMAIL = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;

// Mesmas regras do site (config.js), repetidas no servidor.
export function contatoValido(c) {
  if (c.length <= 120 && !c.includes('..') && EMAIL.test(c)) return true;
  if (c.length > 30 || !/^[0-9()+\-.\s]+$/.test(c)) return false;
  let d = c.replace(/\D/g, '');
  if (d.length === 10 || d.length === 11) d = '55' + d;
  return /^55\d{10,11}$/.test(d);
}

async function lerCorpo(req) {
  if (!req.body) return '';
  const leitor = req.body.getReader();
  const partes = [];
  let total = 0;
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_CORPO) { await leitor.cancel(); return null; }
    partes.push(value);
  }
  const tudo = new Uint8Array(total);
  let pos = 0;
  for (const p of partes) { tudo.set(p, pos); pos += p.byteLength; }
  return new TextDecoder().decode(tudo);
}

// env: { turnstileSecret, supabaseUrl, serviceKey }
export function criarHandler(env, buscar = fetch, registrar = console.error) {
  return async function (req) {
    const origem = req.headers.get('origin') || '';
    const permitida = ORIGENS.includes(origem);
    const cabecalhos = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Vary': 'Origin' };
    if (permitida) {
      cabecalhos['Access-Control-Allow-Origin'] = origem;
      cabecalhos['Access-Control-Allow-Methods'] = 'POST, OPTIONS';
      cabecalhos['Access-Control-Allow-Headers'] = 'content-type';
    }
    const responder = (status, codigo) =>
      new Response(JSON.stringify(status === 200 ? { ok: true } : { ok: false, erro: codigo }), { status, headers: cabecalhos });

    if (!permitida) return responder(403, 'recusado');
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cabecalhos });
    if (req.method !== 'POST') return responder(405, 'metodo');
    if (!(req.headers.get('content-type') || '').toLowerCase().startsWith('application/json')) return responder(415, 'formato');

    let dados;
    try {
      const bruto = await lerCorpo(req);
      if (bruto === null) return responder(413, 'grande');
      dados = JSON.parse(bruto);
    } catch { return responder(400, 'formato'); }
    if (!dados || typeof dados !== 'object' || Array.isArray(dados)) return responder(400, 'formato');

    // Armadilha: robô preencheu o campo escondido. Finge sucesso e não grava.
    if (dados.armadilha) return responder(200);

    const { nome, contato, mensagem = '', token } = dados;
    if (typeof nome !== 'string' || typeof contato !== 'string' || typeof mensagem !== 'string') return responder(400, 'campos');
    const n = nome.trim(), c = contato.trim(), m = mensagem.trim();
    if (n.length < 2 || n.length > 120 || c.length > 160 || !contatoValido(c) || m.length > 2000) return responder(400, 'campos');
    if ([n, c, m].some((t) => t.includes('\u0000'))) return responder(400, 'campos');
    if (typeof token !== 'string' || !token || token.length > 2048) return responder(403, 'verificacao');

    if (!env.turnstileSecret || !env.supabaseUrl || !env.serviceKey) {
      registrar('contato-publico: configuracao incompleta');
      return responder(503, 'indisponivel');
    }

    let v;
    try {
      const r = await buscar(SITEVERIFY, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ secret: env.turnstileSecret, response: token }).toString(),
        signal: AbortSignal.timeout(PRAZO_MS),
      });
      if (!r.ok) throw new Error('status ' + r.status);
      v = await r.json();
    } catch {
      registrar('contato-publico: siteverify indisponivel');
      return responder(503, 'indisponivel');
    }
    if (!v || v.success !== true || v.action !== ACAO || !HOSTNAMES.includes(v.hostname)) {
      // Só os códigos de erro vão para o log: nada de token, segredo ou dados pessoais.
      registrar('contato-publico: verificacao recusada ' + JSON.stringify((v && v['error-codes']) || []));
      return responder(403, 'verificacao');
    }

    // Grava com chave de servidor; o gatilho site_leads_freio continua valendo.
    const chaves = { apikey: env.serviceKey };
    if (!env.serviceKey.startsWith('sb_secret_')) chaves.Authorization = 'Bearer ' + env.serviceKey;
    try {
      const r = await buscar(env.supabaseUrl + '/rest/v1/site_leads', {
        method: 'POST',
        headers: { ...chaves, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify({ site: 'digital', nome: n, contato: c, mensagem: m, origem: 'site' }),
        signal: AbortSignal.timeout(PRAZO_MS),
      });
      if (r.ok) return responder(200);
      const erro = await r.text();
      if (/Muitos envios/i.test(erro)) return responder(429, 'limite');
      registrar('contato-publico: falha ao gravar, status ' + r.status);
    } catch {
      registrar('contato-publico: banco indisponivel');
    }
    return responder(502, 'indisponivel');
  };
}
