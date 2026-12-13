// Configuração pública do site (a chave "anon" é pública por padrão; a segurança fica nas regras RLS do banco).
window.FD_CONFIG = {
  SUPABASE_URL: "https://xefeimjmvofeujcqlnuv.supabase.co",
  SUPABASE_ANON_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhlZmVpbWptdm9mZXVqY3FsbnV2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTM5MTc3MjEsImV4cCI6MjEwOTQ5MzcyMX0.tUG3lRZ2QpOUTvnNl7zN-qbRCjlpv-y0VBz-uK1fEvA",
  BUCKET: "site-fotos",
  // Anti-robô: chave PÚBLICA (site key) do Turnstile. Vazia = formulário como antes.
  // A chave SECRETA nunca vem aqui: fica só nos segredos da Edge Function.
  TURNSTILE_SITE_KEY: "",
  // Foto só vale se estiver na pasta deste site (digital/) no depósito de fotos.
  fotoOficial: function (url) {
    var base = this.SUPABASE_URL + "/storage/v1/object/public/" + this.BUCKET + "/digital/";
    url = String(url || "");
    return url.indexOf(base) === 0 && /^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+\.(jpe?g|png|webp)$/.test(url.slice(base.length)) ? url : "";
  },
  // Link de download: só https, sem usuário/senha no endereço.
  linkHttps: function (texto) {
    try { var u = new URL(String(texto || "").trim()); return u.protocol === "https:" && !u.username && !u.password ? u.href : ""; } catch (e) { return ""; }
  },
  emailValido: function (texto) {
    var e = String(texto || "").trim();
    if (e.length > 120 || e.indexOf("..") >= 0) return "";
    return /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/.test(e) ? e : "";
  },
  // Valores originais: o painel não guarda um texto igual ao original, então o site usa estes quando não há nada guardado.
  DEFAULTS: { whatsapp: "5564992660010", email: "fortalezadigitalsecurity@gmail.com" },
  // Só números, com DDD; devolve "" se não parecer telefone.
  telefone: function (texto) {
    var d = String(texto || "").replace(/\D/g, "");
    if (d.length === 10 || d.length === 11) d = "55" + d;
    return /^55\d{10,11}$/.test(d) ? d : "";
  }
};
