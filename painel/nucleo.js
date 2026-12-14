/* Painel dos sites da Fortaleza — núcleo: ajudantes, entrada (login, 2 etapas), abas e avisos.
   Regras: nada de HTML montado com texto vindo do banco (só textContent), nada de script embutido (CSP),
   e a segurança de verdade fica no banco (RLS). A tela só ajuda a pessoa a não errar. */
(function () {
  "use strict";
  var C = window.PAINEL;
  var sb = window.supabase.createClient(C.supabaseUrl, C.anonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: "sb-painel-" + C.site }
  });
  var PN = window.PN = { C: C, sb: sb, e: { papel: "", uid: "", email: "" }, abas: [], atual: "", sujo: false };

  /* ---------- ajudantes ---------- */
  function add(el, c) {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { add(el, x); }); return; }
    el.appendChild(c.nodeType ? c : document.createTextNode(String(c)));
  }
  function h(tag, p) {
    var el = document.createElement(tag);
    p = p || {};
    Object.keys(p).forEach(function (k) {
      var v = p[k];
      if (v === null || v === undefined || v === false) return;
      if (k === "class") el.className = v;
      else if (k === "text") el.textContent = v;
      else if (k.slice(0, 2) === "on" && typeof v === "function") el.addEventListener(k.slice(2), v);
      else if (k === "value") el.value = v;
      else if (k === "checked") el.checked = !!v;
      else el.setAttribute(k, v === true ? "" : String(v));
    });
    for (var i = 2; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  }
  function $(id) { return document.getElementById(id); }
  function limpar(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function quando(iso) {
    var d = new Date(iso); if (isNaN(d)) return "";
    var hoje = new Date(), hm = pad(d.getHours()) + ":" + pad(d.getMinutes());
    if (d.toDateString() === hoje.toDateString()) return "hoje " + hm;
    var ontem = new Date(hoje); ontem.setDate(hoje.getDate() - 1);
    if (d.toDateString() === ontem.toDateString()) return "ontem " + hm;
    return pad(d.getDate()) + "/" + pad(d.getMonth() + 1) + (d.getFullYear() !== hoje.getFullYear() ? "/" + d.getFullYear() : "") + " " + hm;
  }
  function ok(res) { if (res && res.error) throw res.error; return res ? res.data : null; }

  function erroTxt(err, padrao) {
    var m = String((err && (err.message || err.error_description || err.msg)) || err || "");
    if (/Failed to fetch|NetworkError|Load failed|network/i.test(m)) return "Sem conexão com a internet. Confira e tente de novo.";
    if (/pelo menos um dono/i.test(m)) return "O site precisa ter pelo menos um dono.";
    if (/Muitos envios/i.test(m)) return m;
    if (/row-level security|permission denied|not allowed|policy/i.test(m)) return "Você não tem permissão para fazer isso.";
    if (/JWT expired|invalid JWT|session.*(missing|not found)/i.test(m)) return "Sua sessão venceu. Entre de novo.";
    if (/violates check constraint/i.test(m)) return "Algum valor não é aceito (muito longo, vazio ou em formato errado). Confira os campos.";
    if (/duplicate key|already exists/i.test(m)) return "Isso já existe.";
    if (/Invalid login credentials/i.test(m)) return "E-mail ou senha incorretos.";
    if (/Email not confirmed/i.test(m)) return "Esse e-mail ainda não foi confirmado.";
    if (/same password|different from the old/i.test(m)) return "A nova senha precisa ser diferente da atual.";
    if (/weak|password should|at least \d+ char/i.test(m)) return "Senha fraca. Use pelo menos 10 caracteres, com letras e números.";
    if (/rate limit|too many|over_request|seconds/i.test(m)) return "Muitas tentativas seguidas. Espere um pouco e tente de novo.";
    if (/Invalid TOTP|invalid.*code|MFA/i.test(m)) return "Código incorreto ou vencido. Confira o código no aplicativo e tente de novo.";
    return padrao || "Não deu certo. Tente de novo.";
  }

  var tTimer = null;
  function toast(texto, tipo) {
    var el = $("toast"); if (!el) return;
    el.className = "toast " + (tipo || "ok"); el.textContent = texto; el.hidden = false;
    clearTimeout(tTimer); tTimer = setTimeout(function () { el.hidden = true; }, tipo === "erro" ? 7000 : 4000);
  }
  function aviso(el, tipo, texto) { el.className = "aviso " + (texto ? tipo : ""); el.textContent = texto || ""; }

  /* botão que não aceita clique repetido, não roda sem internet e mostra erro amigável */
  function ocupado(btn, fn) {
    return function (ev) {
      if (ev && ev.preventDefault) ev.preventDefault();
      if (btn.disabled || btn.getAttribute("aria-busy") === "true") return;
      if (!navigator.onLine) { toast("Sem internet. Nada foi salvo.", "erro"); return; }
      btn.setAttribute("aria-busy", "true"); btn.disabled = true;
      Promise.resolve().then(fn).catch(function (e) { console.error(e); toast(erroTxt(e), "erro"); })
        .then(function () { btn.disabled = false; btn.removeAttribute("aria-busy"); });
    };
  }

  function confirmar(texto, sim, perigo) {
    return new Promise(function (resolve) {
      var antes = document.activeElement;
      var fundo = h("div", { class: "modal-fundo", role: "dialog", "aria-modal": "true" });
      function fim(v) { return function () { document.removeEventListener("keydown", tecla); if (fundo.parentNode) fundo.parentNode.removeChild(fundo); if (antes && antes.focus) antes.focus(); resolve(v); }; }
      function tecla(e) { if (e.key === "Escape") fim(false)(); }
      var nao = h("button", { class: "btn", type: "button", text: "Cancelar", onclick: fim(false) });
      var simB = h("button", { class: "btn " + (perigo === false ? "forte" : "perigo"), type: "button", text: sim || "Confirmar", onclick: fim(true) });
      add(fundo, h("div", { class: "modal" }, h("p", { text: texto }), h("div", { class: "linha-botoes" }, nao, simB)));
      document.body.appendChild(fundo); document.addEventListener("keydown", tecla); nao.focus();
    });
  }

  /* ---------- validação de campos ---------- */
  function validar(campo, bruto) {
    var v = String(bruto === null || bruto === undefined ? "" : bruto).replace(/\r\n/g, "\n").trim();
    var nome = campo.rotulo || campo.k;
    if (campo.max && v.length > campo.max) return { erro: nome + ": passou de " + campo.max + " caracteres." };
    if (v === "") return { valor: "" };
    var t = campo.tipo || "texto";
    if (t === "telefone") {
      var d = v.replace(/\D/g, "");
      if (d.length === 10 || d.length === 11) d = "55" + d;
      if (!/^55\d{10,11}$/.test(d)) return { erro: nome + ": use DDD + número, por exemplo (64) 99999-9999." };
      return { valor: d };
    }
    if (t === "email") {
      if (v.length > 120 || v.indexOf("..") >= 0 || !/^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/.test(v)) return { erro: nome + ": e-mail inválido." };
      return { valor: v };
    }
    if (t === "url") {
      try {
        var u = new URL(v);
        if (u.protocol !== "https:" || u.username || u.password) throw 0;
        if (v.length > 500) return { erro: nome + ": endereço muito longo." };
        if (campo.hosts && campo.hosts.indexOf(u.host) < 0) return { erro: nome + ": só são aceitos endereços de " + campo.hosts.join(", ") + "." };
        if (typeof campo.funcao === "function") return campo.funcao(u.href, nome, campo);
        return { valor: u.href };
      } catch (e) { return { erro: nome + ": o endereço precisa começar com https://" }; }
    }
    if (typeof campo.funcao === "function") return campo.funcao(v, nome, campo);
    if (campo.so && !campo.so.test(v)) return { erro: nome + ": formato não aceito." };
    return { valor: v };
  }

  /* ---------- fotos: redesenha (tira localização/dados do aparelho), reduz e converte ---------- */
  function otimizarFoto(file, maxLado) {
    maxLado = maxLado || 1600;
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\/(jpeg|png|webp)$/i.test(file.type)) return reject(new Error("Use uma foto JPG, PNG ou WEBP."));
      if (file.size > 25 * 1024 * 1024) return reject(new Error("A foto é muito grande (mais de 25 MB)."));
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        URL.revokeObjectURL(url);
        var w = img.naturalWidth, hh = img.naturalHeight;
        if (!w || !hh) return reject(new Error("Não consegui abrir essa foto."));
        var f = Math.min(1, maxLado / Math.max(w, hh)); w = Math.round(w * f); hh = Math.round(hh * f);
        var cv = document.createElement("canvas"); cv.width = w; cv.height = hh;
        var cx = cv.getContext("2d"); cx.drawImage(img, 0, 0, w, hh);
        function tenta(q, tipo) {
          cv.toBlob(function (b) {
            if (!b) return reject(new Error("Não consegui preparar a foto."));
            if (tipo === "image/webp" && b.type !== "image/webp") return tenta(0.88, "image/jpeg");
            if (b.size > 4.5 * 1024 * 1024 && q > 0.5) return tenta(q - 0.15, tipo);
            resolve(b);
          }, tipo, q);
        }
        tenta(0.86, "image/webp");
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error("Não consegui abrir essa foto.")); };
      img.src = url;
    });
  }
  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    var a = new Uint8Array(16); crypto.getRandomValues(a);
    return Array.prototype.map.call(a, function (x) { return (x + 256).toString(16).slice(1); }).join("");
  }
  function urlFoto(path) { return sb.storage.from(C.bucket).getPublicUrl(path).data.publicUrl; }
  async function enviarFoto(file, pasta, maxLado) {
    var blob = await otimizarFoto(file, maxLado);
    var ext = blob.type === "image/webp" ? "webp" : "jpg";
    var path = C.site + "/" + pasta + "/" + uuid() + "." + ext;
    var r = await sb.storage.from(C.bucket).upload(path, blob, { contentType: blob.type, cacheControl: "31536000", upsert: false });
    if (r.error) throw r.error;
    return urlFoto(path);
  }

  function podeEditar() { return PN.e.papel === "dono" || PN.e.papel === "editor"; }
  function podeApagar() { return PN.e.papel === "dono"; }
  function podeVerContatos() { return PN.e.papel === "dono" || PN.e.papel === "editor"; }
  function ehDono() { return PN.e.papel === "dono"; }

  Object.assign(PN, { h: h, $: $, limpar: limpar, quando: quando, ok: ok, erroTxt: erroTxt, toast: toast, aviso: aviso, ocupado: ocupado, confirmar: confirmar,
    validar: validar, otimizarFoto: otimizarFoto, enviarFoto: enviarFoto, urlFoto: urlFoto, uuid: uuid,
    podeEditar: podeEditar, podeApagar: podeApagar, podeVerContatos: podeVerContatos, ehDono: ehDono });

  /* ---------- telas ---------- */
  var TELAS = ["login", "codigo", "senha", "semacesso", "painel"];
  function tela(qual) {
    TELAS.forEach(function (t) { var el = $("tela-" + t); if (el) el.hidden = (t !== qual); });
    $("btn-sair").hidden = (qual === "login");
    var q = $("papel"); if (q) q.hidden = (qual !== "painel");
  }

  /* sai sozinho depois de 30 minutos sem mexer */
  var ultima = Date.now(), idleTimer = null;
  function atividade() { ultima = Date.now(); }
  function vigiar() {
    ["click", "keydown", "touchstart", "mousemove", "scroll"].forEach(function (ev) { document.addEventListener(ev, atividade, { passive: true }); });
    if (idleTimer) clearInterval(idleTimer);
    idleTimer = setInterval(function () {
      if (PN.e.uid && Date.now() - ultima > 30 * 60 * 1000) { PN.sujo = false; sb.auth.signOut().then(function () { mostrarLogin("Você ficou 30 minutos sem usar e foi desconectado por segurança."); }); }
    }, 30000);
  }

  function mostrarLogin(msg) {
    PN.e = { papel: "", uid: "", email: "" };
    tela("login"); aviso($("msg-login"), "erro", msg || "");
    $("senha").value = ""; var f = $("email"); if (f && !f.value) f.focus();
  }

  var falhas = 0, bloqueioAte = 0;
  async function entrar(ev) {
    ev.preventDefault();
    var msg = $("msg-login"), btn = $("btn-entrar");
    if (Date.now() < bloqueioAte) return aviso(msg, "erro", "Espere alguns segundos antes de tentar de novo.");
    var email = $("email").value.trim(), senha = $("senha").value;
    if (!email || !senha) return aviso(msg, "erro", "Digite o e-mail e a senha.");
    if (!navigator.onLine) return aviso(msg, "erro", "Sem internet.");
    btn.disabled = true; aviso(msg, "info", "Entrando…");
    try {
      var r = await sb.auth.signInWithPassword({ email: email, password: senha });
      if (r.error) throw r.error;
      falhas = 0; $("senha").value = ""; aviso(msg, "", "");
      await depoisDoLogin();
    } catch (e) {
      falhas++; if (falhas >= 5) { bloqueioAte = Date.now() + 60000; falhas = 0; }
      aviso(msg, "erro", erroTxt(e, "Não consegui entrar."));
    } finally { btn.disabled = false; }
  }

  async function depoisDoLogin() {
    var u = (await sb.auth.getUser()).data.user;
    if (!u) return mostrarLogin();
    var resultadoAal = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
    if (resultadoAal.error) throw resultadoAal.error;
    var a = resultadoAal.data;
    if (!a || (a.currentLevel !== "aal1" && a.currentLevel !== "aal2") ||
        (a.nextLevel !== "aal1" && a.nextLevel !== "aal2")) {
      throw new Error("Não foi possível confirmar o nível de autenticação da conta.");
    }
    if (a.nextLevel === "aal2" && a.currentLevel !== "aal2") { tela("codigo"); $("codigo").value = ""; $("codigo").focus(); return; }
    var p = await sb.from("site_perfis").select("papel").eq("site", C.site).eq("user_id", u.id).maybeSingle();
    if (p.error || !p.data) { PN.e = { papel: "", uid: u.id, email: u.email || "" }; tela("semacesso"); return; }
    PN.e = { papel: p.data.papel, uid: u.id, email: u.email || "" };
    $("papel").textContent = ({ dono: "Dono", editor: "Editor", leitor: "Só leitura" })[PN.e.papel] || "";
    tela("painel"); montarAbas(); vigiar();
  }

  async function confirmarCodigo(ev) {
    ev.preventDefault();
    var msg = $("msg-codigo"), cod = $("codigo").value.replace(/\s/g, "");
    if (!/^\d{6}$/.test(cod)) return aviso(msg, "erro", "O código tem 6 números.");
    var btn = $("btn-codigo"); btn.disabled = true;
    try {
      var fs = ok(await sb.auth.mfa.listFactors());
      var f = (fs.totp || []).filter(function (x) { return x.status === "verified"; })[0];
      if (!f) throw new Error("MFA: nenhum autenticador");
      var ch = ok(await sb.auth.mfa.challenge({ factorId: f.id }));
      ok(await sb.auth.mfa.verify({ factorId: f.id, challengeId: ch.id, code: cod }));
      aviso(msg, "", ""); await depoisDoLogin();
    } catch (e) { aviso(msg, "erro", erroTxt(e, "Código incorreto.")); }
    finally { btn.disabled = false; }
  }

  async function novaSenha(ev) {
    ev.preventDefault();
    var msg = $("msg-senha"), a = $("nova1").value, b = $("nova2").value;
    if (a.length < 10) return aviso(msg, "erro", "A senha precisa ter pelo menos 10 caracteres.");
    if (!/[A-Za-z]/.test(a) || !/\d/.test(a)) return aviso(msg, "erro", "Use letras e números na senha.");
    if (a !== b) return aviso(msg, "erro", "As duas senhas não são iguais.");
    var btn = $("btn-senha"); btn.disabled = true;
    try { ok(await sb.auth.updateUser({ password: a })); $("nova1").value = ""; $("nova2").value = ""; aviso(msg, "", ""); toast("Senha salva."); await depoisDoLogin(); }
    catch (e) { aviso(msg, "erro", erroTxt(e)); } finally { btn.disabled = false; }
  }

  /* O link do e-mail de troca de senha SEMPRE leva ao endereço oficial guardado na configuração do site, nunca a um endereço vindo do navegador ou do pedido. */
  function enderecoFixoDoPainel() {
    var base = String(C.siteUrl || "").replace(/\/+$/, "");
    return /^https:\/\/[a-z0-9.-]+$/i.test(base) ? base + "/painel/" : location.origin + location.pathname;
  }
  async function esqueci(ev) {
    ev.preventDefault();
    var msg = $("msg-login"), email = $("email").value.trim();
    if (!email) return aviso(msg, "erro", "Digite o seu e-mail acima e toque de novo em “Esqueci a senha”.");
    try { ok(await sb.auth.resetPasswordForEmail(email, { redirectTo: enderecoFixoDoPainel() })); }
    catch (e) { /* não revela se o e-mail existe */ }
    aviso(msg, "info", "Se esse e-mail tiver acesso, você vai receber um link para criar uma senha nova.");
  }

  async function sair() {
    if (PN.sujo && !(await confirmar("Há alterações que ainda não foram salvas. Sair mesmo assim?", "Sair"))) return;
    PN.sujo = false;
    await sb.auth.signOut(); mostrarLogin();
  }

  /* ---------- abas ---------- */
  PN.aba = function (def) { PN.abas.push(def); };
  /* Menu do rodapé: poucas partes sempre à vista e o botão "Mais" abre o resto numa folha grande (nada de deslizar para o lado). */
  var ICONES = { resumo: "🏠", textos: "✏️", fotos: "🖼️", posts: "📰", secoes: "🧩", contatos: "✉️", historico: "🕘", conta: "🔒" };
  function icone(d) { return d.icone || ICONES[d.id] || (String(d.id).indexOf("col-") === 0 ? "📋" : "•"); }
  function fecharMais() {
    var f = $("menu-mais"), g = $("menu-fundo"), m = $("aba-mais");
    if (f) f.hidden = true; if (g) g.hidden = true; if (m) m.setAttribute("aria-expanded", "false");
  }
  function alternarMais() {
    var f = $("menu-mais"); if (!f) return;
    if (!f.hidden) { fecharMais(); return; }
    f.hidden = false; $("menu-fundo").hidden = false; $("aba-mais").setAttribute("aria-expanded", "true");
    var p = f.querySelector("button"); if (p) p.focus();
  }
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") { var m = $("menu-mais"); if (m && !m.hidden) { fecharMais(); var b = $("aba-mais"); if (b) b.focus(); } } });
  function montarAbas() {
    var barra = limpar($("abas")), lista = PN.abas.filter(function (d) { return !d.visivel || d.visivel(); })
      .sort(function (x, y) { return (x.ordem || 50) - (y.ordem || 50); });
    var fixos = C.menuPrincipal || ["resumo", "textos", "contatos"];
    var noRodape = lista.filter(function (d) { return fixos.indexOf(d.id) >= 0; }), noMais = lista.filter(function (d) { return fixos.indexOf(d.id) < 0; });
    var posicao = {}; lista.forEach(function (d, i) { posicao[d.id] = Math.min(i, 30); });
    function botao(d, classe) {
      return h("button", { type: "button", class: classe + " ord-" + posicao[d.id], id: "aba-" + d.id, role: "tab", "aria-selected": "false", onclick: function () { fecharMais(); abrir(d.id); } },
        h("span", { class: "aba-ico", "aria-hidden": "true", text: icone(d) }), h("span", { class: "aba-rot", text: d.rotulo }), h("span", { class: "selo", id: "selo-" + d.id, hidden: true }));
    }
    var fundo = h("div", { class: "menu-fundo", id: "menu-fundo", hidden: true, onclick: fecharMais });
    var folha = h("div", { class: "menu-folha", id: "menu-mais", role: "tablist", "aria-label": "Outras partes do painel", hidden: true });
    noMais.forEach(function (d) { folha.appendChild(botao(d, "aba")); });
    var rodape = h("div", { class: "barra" });
    noRodape.forEach(function (d) { rodape.appendChild(botao(d, "aba")); });
    if (noMais.length) rodape.appendChild(h("button", { type: "button", class: "aba", id: "aba-mais", "aria-haspopup": "true", "aria-expanded": "false", "aria-controls": "menu-mais", onclick: alternarMais },
      h("span", { class: "aba-ico", "aria-hidden": "true", text: "☰" }), h("span", { class: "aba-rot", text: "Mais" })));
    barra.appendChild(fundo); barra.appendChild(folha); barra.appendChild(rodape);
    var inicial = lista.filter(function (d) { return d.id === PN.atual; })[0] || lista[0];
    abrir(inicial.id, true);
    lista.forEach(function (d) { if (d.selo) d.selo().then(function (n) { PN.selo(d.id, n); }).catch(function () {}); });
  }
  PN.selo = function (id, n) { var s = $("selo-" + id); if (!s) return; s.textContent = n > 99 ? "99+" : String(n); s.hidden = !(n > 0); };
  async function abrir(id, forcar) {
    if (!forcar && PN.sujo && !(await confirmar("Há alterações que ainda não foram salvas. Trocar de aba mesmo assim?", "Trocar"))) return;
    PN.sujo = false; PN.atual = id;
    PN.abas.forEach(function (d) { var b = $("aba-" + d.id); if (!b) return; var sel = d.id === id; b.setAttribute("aria-selected", sel ? "true" : "false"); if (sel) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
    var mais = $("aba-mais"); if (mais) mais.classList.toggle("ativo", !!($("menu-mais") && $("menu-mais").querySelector("#aba-" + id)));
    var area = limpar($("area")), def = PN.abas.filter(function (d) { return d.id === id; })[0];
    area.appendChild(h("p", { class: "carregando", text: "Carregando…" }));
    try { var corpo = h("div", { class: "aba-corpo" }); await def.montar(corpo); limpar(area).appendChild(corpo); }
    catch (e) { console.error(e); limpar(area).appendChild(h("div", { class: "aviso erro", text: erroTxt(e, "Não consegui carregar esta aba.") })); }
    window.scrollTo(0, 0);
  }
  PN.recarregar = function () { return abrir(PN.atual, true); };

  window.addEventListener("beforeunload", function (e) { if (PN.sujo) { e.preventDefault(); e.returnValue = ""; } });
  window.addEventListener("online", function () { var b = $("offline"); if (b) b.hidden = true; });
  window.addEventListener("offline", function () { var b = $("offline"); if (b) b.hidden = false; });

  /* ---------- início ---------- */
  PN.iniciar = async function () {
    document.title = "Painel — " + C.nome;
    var r = document.documentElement.style;
    Object.keys(C.cores || {}).forEach(function (k) { r.setProperty("--" + k, C.cores[k]); });
    $("marca").textContent = C.nome;
    $("tela-login").querySelector("p.sub").textContent = "Acesso restrito à equipe da " + C.nome + ".";
    $("form-login").addEventListener("submit", entrar);
    $("form-codigo").addEventListener("submit", confirmarCodigo);
    $("form-senha").addEventListener("submit", novaSenha);
    $("esqueci").addEventListener("click", esqueci);
    $("btn-sair").addEventListener("click", sair);
    $("btn-sair2").addEventListener("click", sair);
    $("codigo-voltar").addEventListener("click", async function (e) { e.preventDefault(); await sb.auth.signOut(); mostrarLogin(); });
    if (!navigator.onLine) $("offline").hidden = false;
    sb.auth.onAuthStateChange(function (ev) { if (ev === "PASSWORD_RECOVERY") tela("senha"); });
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(function () {});
    var s = await sb.auth.getSession();
    if (location.hash.indexOf("type=recovery") >= 0) { tela("senha"); return; }
    if (s.data && s.data.session) { try { await depoisDoLogin(); } catch (e) { mostrarLogin(erroTxt(e)); } } else mostrarLogin();
  };
  PN.depoisDoLogin = depoisDoLogin;
})();
