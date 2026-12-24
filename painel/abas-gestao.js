/* Painel dos sites da Fortaleza — abas de gestão: Resumo (com backup), Contatos, Histórico (com “desfazer”) e Conta. */
(function () {
  "use strict";
  var PN = window.PN, C = PN.C, sb = PN.sb, h = PN.h, ok = PN.ok;
  function somenteLeitura() { return !PN.podeEditar(); }

  /* ---------- Resumo + backup ---------- */
  async function contar(tabela, filtros) {
    var q = sb.from(tabela).select("id", { count: "exact", head: true }).eq("site", C.site);
    Object.keys(filtros || {}).forEach(function (k) { q = q.eq(k, filtros[k]); });
    var r = await q; if (r.error) throw r.error; return r.count || 0;
  }
  function baixar(nome, texto) {
    var blob = new Blob([texto], { type: "application/json" }), url = URL.createObjectURL(blob);
    var a = h("a", { href: url, download: nome }); document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }
  async function montarBackup() {
    var r = await Promise.all([
      sb.from("site_texts").select("*").eq("site", C.site), sb.from("site_settings").select("*").eq("site", C.site).maybeSingle(),
      sb.from("site_fotos").select("*").eq("site", C.site), sb.from("site_itens").select("*").eq("site", C.site), sb.from("site_posts").select("*").eq("site", C.site)]);
    r.forEach(function (x) { if (x.error) throw x.error; });
    return { versao: 1, site: C.site, gerado_em: new Date().toISOString(), texts: r[0].data || [], settings: r[1].data || null, fotos: r[2].data || [], itens: r[3].data || [], posts: r[4].data || [] };
  }
  PN.aba({ id: "resumo", rotulo: "Início", ordem: 1, selo: null, montar: async function (el) {
    var papel = ({ dono: "dono", editor: "editor", leitor: "leitor (só vê)" })[PN.e.papel];
    el.appendChild(h("h2", { text: "Olá!" }));
    el.appendChild(h("p", { text: "Você entrou como " + papel + " no painel da " + C.nome + "." }));
    var cards = h("div", { class: "cartoes" }); el.appendChild(cards);
    var podeContatos = PN.podeVerContatos();
    var novos = podeContatos ? await contar("site_leads", { lida: false }) : 0;
    var ult = ok(await sb.from("site_historico").select("em,por,tabela,acao").eq("site", C.site).order("em", { ascending: false }).limit(1));
    if (podeContatos) cards.appendChild(h("button", { type: "button", class: "cartao", onclick: function () { document.getElementById("aba-contatos").click(); } }, h("strong", { text: String(novos) }), h("span", { text: novos === 1 ? "contato novo" : "contatos novos" })));
    if (C.posts) cards.appendChild(h("div", { class: "cartao" }, h("strong", { text: String(await contar("site_posts", { publicado: true })) }), h("span", { text: "publicações no ar" })));
    cards.appendChild(h("div", { class: "cartao" }, h("strong", { text: ult && ult.length ? PN.quando(ult[0].em) : "—" }), h("span", { text: "última alteração" })));
    if (C.siteUrl) el.appendChild(h("p", {}, h("a", { class: "btn", href: C.siteUrl, target: "_blank", rel: "noopener", text: "Abrir o site" })));

    var caixa = h("section", { class: "grupo caixa" }, h("h3", { text: "Cópia de segurança (backup)" }),
      h("p", { class: "dica", text: "Baixe uma cópia de tudo que está no painel (textos, fotos listadas, itens e publicações). Se algo der errado, o dono pode restaurar esta cópia." }));
    var msg = h("div", { class: "aviso" });
    var bBaixar = h("button", { type: "button", class: "btn forte", text: "Baixar backup agora" });
    bBaixar.addEventListener("click", PN.ocupado(bBaixar, async function () {
      var d = await montarBackup(), t = new Date(), p = function (n) { return (n < 10 ? "0" : "") + n; };
      baixar("backup-" + C.site + "-" + t.getFullYear() + p(t.getMonth() + 1) + p(t.getDate()) + "-" + p(t.getHours()) + p(t.getMinutes()) + ".json", JSON.stringify(d, null, 1));
      PN.aviso(msg, "ok", "Backup baixado: " + d.texts.length + " textos, " + d.fotos.length + " fotos, " + d.itens.length + " itens, " + d.posts.length + " publicações.");
    }));
    caixa.appendChild(h("div", { class: "linha-botoes esq" }, bBaixar));
    if (PN.ehDono()) {
      var arq = h("input", { type: "file", accept: "application/json,.json", class: "oculto", "aria-label": "Escolher arquivo de backup" });
      var bRest = h("button", { type: "button", class: "btn perigo", text: "Restaurar um backup…" });
      bRest.addEventListener("click", function () { arq.click(); });
      arq.addEventListener("change", async function () {
        var f = arq.files && arq.files[0]; arq.value = ""; if (!f) return;
        if (f.size > 5 * 1024 * 1024) return PN.aviso(msg, "erro", "Esse arquivo é grande demais para ser um backup.");
        var dados; try { dados = JSON.parse(await f.text()); } catch (e) { return PN.aviso(msg, "erro", "Esse arquivo não é um backup válido."); }
        if (!dados || dados.site !== C.site || dados.versao !== 1) return PN.aviso(msg, "erro", "Esse backup não é deste site.");
        if (!(await PN.confirmar("Restaurar o backup de " + PN.quando(dados.gerado_em) + "? Isso troca TODO o conteúdo atual do site pelo do backup. Por segurança, baixe um backup do estado atual antes.", "Restaurar"))) return;
        bRest.disabled = true;
        try { var r = ok(await sb.rpc("site_restaurar", { p_site: C.site, p_dados: dados })); PN.aviso(msg, "ok", "Backup restaurado (" + r.textos + " textos, " + r.fotos + " fotos, " + r.itens + " itens, " + r.publicacoes + " publicações)."); PN.toast("Backup restaurado."); }
        catch (e) { console.error(e); PN.aviso(msg, "erro", PN.erroTxt(e, e && e.message ? e.message : "Não consegui restaurar.")); }
        finally { bRest.disabled = false; }
      });
      caixa.appendChild(h("div", { class: "linha-botoes esq" }, bRest, arq));
    }
    caixa.appendChild(msg);
    if (PN.ehDono()) el.appendChild(caixa);

    /* Prévia pública: sandbox sem acesso à origem do painel.
       O painel envia somente conteúdo já publicado por postMessage; nunca envia sessão ou dados privados. */
    var previa = h("section", { class: "grupo caixa previa-site" },
      h("div", { class: "previa-cabecalho" },
        h("div", {}, h("h3", { text: "Prévia do site" }),
          h("p", { class: "dica", text: "Espelho visual do conteúdo publicado. Formulários, links e ações ficam desativados nesta prévia." })),
        h("button", { type: "button", class: "btn mini", text: "Atualizar prévia", "aria-label": "Atualizar prévia do site" })));
    var quadro = h("div", { class: "previa-quadro" });
    var frame = h("iframe", {
      class: "previa-frame", title: "Prévia visual da página inicial do site",
      loading: "lazy", referrerpolicy: "no-referrer",
      sandbox: "allow-scripts"
    });
    var estadoPrevia = h("p", { class: "dica previa-estado", text: "Preparando prévia isolada…" });
    quadro.appendChild(frame); previa.appendChild(estadoPrevia); previa.appendChild(quadro);
    var botaoPrevia = previa.querySelector("button");
    var origemPrevia = "";
    async function dadosPublicosPrevia() {
      var consultas = [
        sb.from("site_texts").select("key,value").eq("site", C.site),
        sb.from("site_settings").select("sections_order,sections_off").eq("site", C.site).maybeSingle(),
        sb.from("site_itens").select("id,colecao,titulo,subtitulo,texto,preco,link,extra,position,live").eq("site", C.site).eq("live", true).order("position"),
        sb.from("site_fotos").select("id,grupo,ref,url,alt,legenda,position,live").eq("site", C.site).eq("live", true).order("position")
      ];
      if (C.site === "move") consultas.push(sb.from("site_posts").select("*").eq("site", "move").eq("publicado", true).order("destaque", { ascending: false }).order("criado_em", { ascending: false }).limit(12));
      var r = await Promise.all(consultas);
      r.forEach(function (x) { if (x.error) throw x.error; });
      return {
        textos: r[0].data || [], settings: r[1].data || null,
        itens: r[2].data || [], fotos: r[3].data || [],
        posts: C.site === "move" ? (r[4].data || []) : []
      };
    }
    function enviarDadosPrevia() {
      if (!frame.contentWindow || !origemPrevia) return;
      estadoPrevia.textContent = "Carregando conteúdo público…";
      dadosPublicosPrevia().then(function (dados) {
        // Quadro sandbox sem allow-same-origin tem origem opaca: o navegador
        // só entrega com "*". Destino já validado em atualizarPrevia (origem
        // oficial exata) e o conteúdo é só público (live/publicado).
        frame.contentWindow.postMessage({ type: "fortaleza-preview-data", site: C.site, dados: dados }, "*"); // nosemgrep: javascript.browser.security.wildcard-postmessage.wildcard-postmessage
      }).catch(function (e) {
        console.error("Prévia pública:", e);
        estadoPrevia.textContent = "Não foi possível carregar os dados públicos. Atualize a prévia ou tente novamente.";
      });
    }
    frame.addEventListener("load", function () {
      estadoPrevia.textContent = "Página isolada carregada; enviando somente dados públicos…";
      enviarDadosPrevia();
    });
    window.addEventListener("message", function (ev) {
      if (ev.origin !== "null" || ev.source !== frame.contentWindow || !ev.data || ev.data.type !== "fortaleza-preview-ready" || ev.data.site !== C.site) return;
      estadoPrevia.textContent = "Prévia carregada em modo somente visual. A proteção do formulário continua ativa no site público.";
    });
    function atualizarPrevia() {
      if (!C.siteUrl) { estadoPrevia.textContent = "Endereço do site não configurado."; return; }
      var destino;
      try {
        destino = new URL(C.siteUrl);
        if (destino.protocol !== "https:" || destino.origin !== "https://fortalezadigitalsecurity.com.br") {
          estadoPrevia.textContent = "Endereço oficial da prévia inválido.";
          return;
        }
      } catch (e) { estadoPrevia.textContent = "Endereço do site inválido."; return; }
      origemPrevia = destino.origin;
      destino.searchParams.set("painel-preview", "1");
      destino.searchParams.set("painel-preview-cache", String(Date.now()));
      estadoPrevia.textContent = "Abrindo prévia isolada…";
      frame.src = destino.href;
    }
    botaoPrevia.addEventListener("click", atualizarPrevia);

  } });

  /* ---------- Contatos recebidos ---------- */
  function linkContato(txt) {
    var s = String(txt || "").trim();
    if (/^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/.test(s)) return { href: "mailto:" + s, rotulo: "Responder por e-mail" };
    var d = s.replace(/\D/g, "");
    if (d.length === 10 || d.length === 11) d = "55" + d;
    if (/^55\d{10,11}$/.test(d)) return { href: "https://wa.me/" + d, rotulo: "Responder no WhatsApp" };
    return null;
  }
  PN.aba({ id: "contatos", rotulo: "Contatos", ordem: 60, visivel: function () { return PN.podeVerContatos(); }, selo: function () { return contar("site_leads", { lida: false }); }, montar: async function (el) {
    el.appendChild(h("h2", { text: "Pedidos de contato" }));
    el.appendChild(h("p", { class: "dica", text: "Quem preenche o formulário do site aparece aqui." }));
    var soNovos = false, caixa = h("div", { class: "lista" });
    var bTodos = h("button", { type: "button", class: "btn mini", text: "Todos", "aria-pressed": "true" }), bNovos = h("button", { type: "button", class: "btn mini", text: "Só os novos", "aria-pressed": "false" });
    var bAtual = h("button", { type: "button", class: "btn mini", text: "Atualizar" });
    function filtro(v) { soNovos = v; bTodos.setAttribute("aria-pressed", String(!v)); bNovos.setAttribute("aria-pressed", String(v)); desenhar(); }
    bTodos.addEventListener("click", function () { filtro(false); }); bNovos.addEventListener("click", function () { filtro(true); }); bAtual.addEventListener("click", function () { desenhar(); });
    el.appendChild(h("div", { class: "linha-botoes esq" }, bTodos, bNovos, bAtual)); el.appendChild(caixa);
    async function desenhar() {
      var q = sb.from("site_leads").select("*").eq("site", C.site).order("criado_em", { ascending: false }).limit(200);
      if (soNovos) q = q.eq("lida", false);
      var ls = ok(await q) || []; PN.limpar(caixa);
      PN.selo("contatos", (await contar("site_leads", { lida: false })));
      if (!ls.length) caixa.appendChild(h("p", { class: "vazio", text: soNovos ? "Nenhum contato novo." : "Nenhum contato recebido ainda." }));
      ls.forEach(function (l) {
        var lk = linkContato(l.contato);
        var mudar = h("button", { type: "button", class: "btn mini", text: l.lida ? "Marcar como novo" : "Marcar como lido", disabled: somenteLeitura() });
        mudar.addEventListener("click", PN.ocupado(mudar, async function () { ok(await sb.from("site_leads").update({ lida: !l.lida }).eq("id", l.id)); await desenhar(); }));
        var apagar = PN.ehDono() ? h("button", { type: "button", class: "btn mini perigo", text: "Excluir" }) : null;
        if (apagar) apagar.addEventListener("click", PN.ocupado(apagar, async function () {
          if (!(await PN.confirmar("Excluir o contato de " + l.nome + "? Isso não dá para desfazer.", "Excluir"))) return;
          ok(await sb.from("site_leads").delete().eq("id", l.id)); await desenhar();
        }));
        caixa.appendChild(h("div", { class: "item" + (l.lida ? "" : " novo") },
          h("div", { class: "item-topo" }, h("div", { class: "item-texto" }, h("strong", { text: l.nome }), h("small", { text: PN.quando(l.criado_em) + (l.origem ? " • " + l.origem : "") }), l.lida ? null : h("span", { class: "badge ok", text: "Novo" }))),
          h("p", { class: "contato-linha" }, h("span", { text: l.contato })), l.mensagem ? h("p", { class: "msg-lead", text: l.mensagem }) : null,
          h("div", { class: "linha-botoes esq" }, lk ? h("a", { class: "btn mini forte", href: lk.href, target: "_blank", rel: "noopener noreferrer", text: lk.rotulo }) : null, mudar, apagar)));
      });
    }
    await desenhar();
  } });

  /* ---------- Histórico com “desfazer” ---------- */
  var NOMES = { site_texts: "texto", site_settings: "seções", site_fotos: "foto", site_itens: "item", site_posts: "publicação", site_perfis: "acesso" };
  var PK = { site_texts: ["site", "key"], site_settings: ["site"], site_fotos: ["id"], site_itens: ["id"], site_posts: ["id"] };
  var SERVIDOR = ["updated_at", "updated_by", "atualizado_em"];
  function resumo(v) { v = v === null || v === undefined ? "" : String(v); return v.length > 70 ? v.slice(0, 70) + "…" : v; }
  function descricao(r) {
    var d = r.depois || r.antes || {}, acao = ({ INSERT: "Criou", UPDATE: "Alterou", DELETE: "Apagou" })[r.acao] || r.acao, nome = NOMES[r.tabela] || r.tabela, alvo = "";
    if (r.tabela === "site_texts") alvo = " “" + d.key + "”" + (r.acao === "UPDATE" ? ": “" + resumo(r.antes && r.antes.value) + "” → “" + resumo(r.depois && r.depois.value) + "”" : "");
    else if (r.tabela === "site_itens" || r.tabela === "site_posts") alvo = " “" + resumo(d.titulo) + "”" + (r.acao === "UPDATE" && r.antes && r.depois && r.antes.live !== r.depois.live ? (r.depois.live ? " (passou a aparecer)" : " (foi escondido)") : "") + (r.acao === "UPDATE" && r.antes && r.depois && r.antes.publicado !== r.depois.publicado ? (r.depois.publicado ? " (publicada)" : " (voltou a rascunho)") : "");
    else if (r.tabela === "site_fotos") alvo = " (grupo " + d.grupo + ")";
    else if (r.tabela === "site_perfis") alvo = " (" + d.papel + ")";
    return acao + " " + nome + alvo;
  }
  async function desfazer(r) {
    var pk = PK[r.tabela]; if (!pk) throw new Error("não dá para desfazer");
    var ref = r.depois || r.antes, t = r.tabela;
    function com(q) { pk.forEach(function (c) { q = q.eq(c, ref[c]); }); return q; }
    if (r.acao === "INSERT") ok(await com(sb.from(t).delete()));
    else if (r.acao === "UPDATE") {
      var patch = {}; Object.keys(r.antes).forEach(function (k) { if (pk.indexOf(k) < 0 && SERVIDOR.indexOf(k) < 0) patch[k] = r.antes[k]; });
      ok(await com(sb.from(t).update(patch)));
    } else if (r.acao === "DELETE") {
      var linha = {}; Object.keys(r.antes).forEach(function (k) { if (SERVIDOR.indexOf(k) < 0) linha[k] = r.antes[k]; });
      ok(await sb.from(t).insert(linha));
    }
  }
  PN.aba({ id: "historico", rotulo: "Histórico", ordem: 70, montar: async function (el) {
    el.appendChild(h("h2", { text: "Histórico de alterações" }));
    el.appendChild(h("p", { class: "dica", text: "Tudo o que foi mudado no painel, de quem e quando. Em cada linha dá para desfazer a mudança." }));
    var rs = ok(await sb.from("site_historico").select("*").eq("site", C.site).order("em", { ascending: false }).limit(100)) || [];
    var caixa = h("div", { class: "lista" }); el.appendChild(caixa);
    if (!rs.length) caixa.appendChild(h("p", { class: "vazio", text: "Ainda não há alterações." }));
    rs.forEach(function (r) {
      var temDadosParaDesfazer = r.acao === "INSERT" ? !!r.depois : !!r.antes;
      var podeDesfazer = !!PK[r.tabela] && !(r.tabela === "site_settings" && r.acao !== "UPDATE") && temDadosParaDesfazer &&
        (r.acao === "UPDATE" ? PN.podeEditar() : PN.podeApagar());
      var b = podeDesfazer ? h("button", { type: "button", class: "btn mini", text: "Desfazer" }) : null;
      if (b) b.addEventListener("click", PN.ocupado(b, async function () {
        if (!(await PN.confirmar("Desfazer: " + descricao(r) + "?", "Desfazer", false))) return;
        await desfazer(r); PN.toast("Desfeito."); await PN.recarregar();
      }));
      caixa.appendChild(h("div", { class: "item" }, h("div", { class: "item-topo" },
        h("div", { class: "item-texto" }, h("strong", { text: descricao(r) }), h("small", { text: PN.quando(r.em) + " • " + (r.por === PN.e.uid ? "você" : r.por ? "outra pessoa" : "sistema") })), b ? h("div", { class: "item-botoes" }, b) : null)));
    });
  } });

  /* ---------- Conta: senha e verificação em duas etapas ---------- */
  PN.aba({ id: "conta", rotulo: "Conta", ordem: 90, montar: async function (el) {
    el.appendChild(h("h2", { text: "Minha conta" }));
    el.appendChild(h("p", {}, "Entrada: ", h("strong", { text: PN.e.email })));

    // trocar senha
    var n1 = h("input", { type: "password", id: "c-nova1", autocomplete: "new-password", minlength: "10" }), n2 = h("input", { type: "password", id: "c-nova2", autocomplete: "new-password", minlength: "10" });
    var msgS = h("div", { class: "aviso" }), bS = h("button", { type: "button", class: "btn forte", text: "Salvar nova senha" });
    bS.addEventListener("click", PN.ocupado(bS, async function () {
      if (n1.value.length < 10) return PN.aviso(msgS, "erro", "A senha precisa ter pelo menos 10 caracteres.");
      if (!/[A-Za-z]/.test(n1.value) || !/\d/.test(n1.value)) return PN.aviso(msgS, "erro", "Use letras e números na senha.");
      if (n1.value !== n2.value) return PN.aviso(msgS, "erro", "As duas senhas não são iguais.");
      ok(await sb.auth.updateUser({ password: n1.value })); n1.value = ""; n2.value = ""; PN.aviso(msgS, "ok", "Senha trocada."); PN.toast("Senha trocada.");
    }));
    el.appendChild(h("section", { class: "grupo caixa" }, h("h3", { text: "Trocar a senha" }),
      h("div", { class: "campo" }, h("label", { for: "c-nova1", text: "Nova senha (mínimo 10, com letras e números)" }), n1),
      h("div", { class: "campo" }, h("label", { for: "c-nova2", text: "Repita a nova senha" }), n2), h("div", { class: "linha-botoes esq" }, bS), msgS));

    // duas etapas
    var cx = h("section", { class: "grupo caixa" }, h("h3", { text: "Verificação em duas etapas" })); el.appendChild(cx);
    async function pintar2fa() {
      PN.limpar(cx); cx.appendChild(h("h3", { text: "Verificação em duas etapas" }));
      var fs = ok(await sb.auth.mfa.listFactors()), ver = (fs.totp || []).filter(function (f) { return f.status === "verified"; })[0];
      var msg = h("div", { class: "aviso" });
      if (ver) {
        cx.appendChild(h("p", { text: "Ativada. Ao entrar, o painel pede o código de 6 números do seu aplicativo autenticador." }));
        var bOff = h("button", { type: "button", class: "btn perigo", text: "Desligar a verificação em duas etapas" });
        bOff.addEventListener("click", PN.ocupado(bOff, async function () {
          if (!(await PN.confirmar("Desligar a verificação em duas etapas? A conta fica protegida só pela senha.", "Desligar"))) return;
          ok(await sb.auth.mfa.unenroll({ factorId: ver.id })); await sb.auth.refreshSession(); PN.toast("Verificação desligada."); await pintar2fa();
        }));
        cx.appendChild(h("div", { class: "linha-botoes esq" }, bOff)); cx.appendChild(msg); return;
      }
      cx.appendChild(h("p", { text: "Desligada. Ligando, além da senha o painel pede um código do aplicativo autenticador (Google Authenticator, Authy, Bitwarden…). O banco também passa a exigir esse código." }));
      var bOn = h("button", { type: "button", class: "btn forte", text: "Ligar a verificação em duas etapas" });
      bOn.addEventListener("click", PN.ocupado(bOn, async function () {
        // Limpa fatores pendentes antes de criar outro; aguarda cada operação e trata falhas.
        var pendentes = (fs.totp || []).filter(function (f) { return f.status !== "verified"; });
        for (var i = 0; i < pendentes.length; i++) {
          ok(await sb.auth.mfa.unenroll({ factorId: pendentes[i].id }));
        }
        var e = ok(await sb.auth.mfa.enroll({ factorType: "totp", friendlyName: "Painel " + C.nome + " " + Date.now() }));
        PN.limpar(cx); cx.appendChild(h("h3", { text: "Verificação em duas etapas" }));
        cx.appendChild(h("p", { text: "1) No aplicativo autenticador, escolha “adicionar conta” e leia este QR code (ou digite a chave abaixo)." }));
        cx.appendChild(h("img", { class: "qr", src: e.totp.qr_code, alt: "QR code para o aplicativo autenticador", width: "200", height: "200" }));
        cx.appendChild(h("p", { class: "dica" }, "Chave manual: ", h("code", { text: e.totp.secret })));
        cx.appendChild(h("p", { text: "2) Guarde essa chave num lugar seguro (ex.: Bitwarden). Se perder o celular, ela recupera o acesso." }));
        var cod = h("input", { type: "text", id: "c-cod", inputmode: "numeric", autocomplete: "one-time-code", maxlength: "7", placeholder: "000000" });
        var m2 = h("div", { class: "aviso" }), bC = h("button", { type: "button", class: "btn forte", text: "Confirmar e ligar" });
        bC.addEventListener("click", PN.ocupado(bC, async function () {
          var c = cod.value.replace(/\s/g, ""); if (!/^\d{6}$/.test(c)) return PN.aviso(m2, "erro", "O código tem 6 números.");
          var ch = ok(await sb.auth.mfa.challenge({ factorId: e.id })); ok(await sb.auth.mfa.verify({ factorId: e.id, challengeId: ch.id, code: c }));
          PN.toast("Verificação em duas etapas ligada."); await pintar2fa();
        }));
        cx.appendChild(h("div", { class: "campo" }, h("label", { for: "c-cod", text: "3) Digite o código de 6 números que o aplicativo mostra" }), cod));
        cx.appendChild(h("div", { class: "linha-botoes esq" }, bC)); cx.appendChild(m2);
      }));
      cx.appendChild(h("div", { class: "linha-botoes esq" }, bOn)); cx.appendChild(msg);
    }
    await pintar2fa();

    // sair de todos os aparelhos
    var bG = h("button", { type: "button", class: "btn", text: "Sair em todos os aparelhos" });
    bG.addEventListener("click", PN.ocupado(bG, async function () {
      if (!(await PN.confirmar("Desconectar este painel em todos os aparelhos onde você entrou?", "Desconectar"))) return;
      PN.sujo = false; await sb.auth.signOut({ scope: "global" }); location.reload();
    }));
    el.appendChild(h("section", { class: "grupo caixa" }, h("h3", { text: "Segurança" }), h("div", { class: "linha-botoes esq" }, bG)));

    if (PN.ehDono()) {
      var caixaPerfis = h("section", { class: "grupo caixa" }, h("h3", { text: "Quem tem acesso" }),
        h("p", { class: "dica", text: "Somente o dono pode convidar, alterar ou retirar acessos. Cada pessoa recebe apenas o nível escolhido." }));
      var emailPerfil = h("input", { type: "email", autocomplete: "email", maxlength: "254", placeholder: "E-mail da pessoa", "aria-label": "E-mail para convite" });
      var papelPerfil = h("select", { "aria-label": "Nível de acesso" },
        h("option", { value: "editor", text: "Editor" }), h("option", { value: "leitor", text: "Leitor" }));
      var msgPerfis = h("div", { class: "aviso", role: "status" });
      var bConvidar = h("button", { type: "button", class: "btn forte", text: "Enviar convite" });
      var listaPerfis = h("div", { class: "lista" });
      caixaPerfis.appendChild(h("div", { class: "campo" }, h("label", {}, "Convidar por e-mail"), emailPerfil));
      caixaPerfis.appendChild(h("div", { class: "campo" }, h("label", {}, "Nível inicial"), papelPerfil));
      caixaPerfis.appendChild(h("div", { class: "linha-botoes esq" }, bConvidar));
      caixaPerfis.appendChild(msgPerfis);
      caixaPerfis.appendChild(h("h4", { text: "Pessoas com acesso" }));
      caixaPerfis.appendChild(listaPerfis);
      el.appendChild(caixaPerfis);

      async function chamarAdminPerfis(acao, dados) {
        var payload = Object.assign({ action: acao, site: C.site }, dados || {});
        return ok(await sb.functions.invoke("admin-perfis", { body: payload }));
      }
      async function carregarPerfis() {
        PN.limpar(listaPerfis);
        var resultado = await chamarAdminPerfis("listar");
        var perfis = resultado.perfis || [];
        if (!perfis.length) listaPerfis.appendChild(h("p", { class: "vazio", text: "Nenhuma conta cadastrada." }));
        perfis.forEach(function (p) {
          var ehAtual = p.user_id === PN.e.uid;
          var papelAtual = h("select", { "aria-label": "Nível de " + p.email },
            h("option", { value: "dono", text: "Dono" }),
            h("option", { value: "editor", text: "Editor" }),
            h("option", { value: "leitor", text: "Leitor" }));
          papelAtual.value = p.papel;
          papelAtual.disabled = ehAtual;
          var bSalvarPapel = h("button", { type: "button", class: "btn mini", text: "Salvar nível", disabled: ehAtual });
          bSalvarPapel.addEventListener("click", PN.ocupado(bSalvarPapel, async function () {
            if (papelAtual.value === p.papel) return;
            if (!(await PN.confirmar("Alterar o acesso de " + p.email + " para " + papelAtual.options[papelAtual.selectedIndex].text + "?", "Alterar acesso"))) return;
            await chamarAdminPerfis("alterar", { user_id: p.user_id, papel: papelAtual.value });
            PN.aviso(msgPerfis, "ok", "Nível de acesso atualizado.");
            await carregarPerfis();
          }));
          var bRevogar = ehAtual ? null : h("button", { type: "button", class: "btn mini perigo", text: "Retirar acesso" });
          if (bRevogar) bRevogar.addEventListener("click", PN.ocupado(bRevogar, async function () {
            if (!(await PN.confirmar("Retirar o acesso de " + p.email + " a este site? A conta de autenticação não será apagada.", "Retirar acesso"))) return;
            await chamarAdminPerfis("revogar", { user_id: p.user_id });
            PN.aviso(msgPerfis, "ok", "Acesso retirado.");
            await carregarPerfis();
          }));
          listaPerfis.appendChild(h("div", { class: "item" },
            h("strong", { text: p.email + (ehAtual ? " (você)" : "") }),
            h("div", { class: "linha-botoes esq" }, papelAtual, bSalvarPapel, bRevogar)));
        });
      }
      bConvidar.addEventListener("click", PN.ocupado(bConvidar, async function () {
        var email = emailPerfil.value.trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return PN.aviso(msgPerfis, "erro", "Digite um e-mail válido.");
        var convite = await chamarAdminPerfis("convidar", { email: email, papel: papelPerfil.value });
        emailPerfil.value = "";
        PN.aviso(msgPerfis, "ok", convite.convite_enviado ? "Convite enviado por e-mail." : "Conta existente vinculada a este site.");
        await carregarPerfis();
      }));
      try { await carregarPerfis(); }
      catch (e) { console.error(e); PN.aviso(msgPerfis, "erro", "Não foi possível carregar os acessos. " + PN.erroTxt(e, "")); }
    }
  } });

  PN.iniciar();
})();
