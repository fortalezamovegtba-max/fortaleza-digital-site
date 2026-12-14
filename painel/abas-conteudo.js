/* Painel dos sites da Fortaleza — abas de conteúdo: Textos, Fotos, coleções (serviços, equipe, aplicativos…),
   Publicações e Seções. Tudo é montado a partir de window.PAINEL (config do site). */
(function () {
  "use strict";
  var PN = window.PN, C = PN.C, sb = PN.sb, h = PN.h, ok = PN.ok;
  function somenteLeitura() { return !PN.podeEditar(); }
  function nota() { return somenteLeitura() ? h("div", { class: "aviso info", text: "Você só pode ver. Para mudar alguma coisa, peça acesso de editor." }) : document.createDocumentFragment(); }

  /* ---------- componente: fotos de um grupo (várias, com ordem, esconder e legenda) ---------- */
  PN.fotos = function (o) {
    var ref = o.ref || "", lista = [];
    var grade = h("div", { class: "fotos-grade" }), msg = h("div", { class: "aviso" });
    var entrada = h("input", { type: "file", accept: "image/jpeg,image/png,image/webp", multiple: true, class: "oculto", "aria-label": "Escolher fotos" });
    var btnAdd = h("button", { type: "button", class: "btn forte", text: "＋ Adicionar fotos" });
    var raiz = h("div", { class: "fotos" },
      o.rotulo ? h("h3", { text: o.rotulo }) : null, o.dica ? h("p", { class: "dica", text: o.dica }) : null, grade,
      somenteLeitura() ? null : h("div", { class: "linha-botoes esq" }, btnAdd, entrada), msg);

    function consulta() { return sb.from("site_fotos").select("*").eq("site", C.site).eq("grupo", o.grupo).eq("ref", ref); }
    async function carregar() { lista = ok(await consulta().order("position").order("created_at")) || []; desenhar(); }
    async function renumerar(nova) {
      for (var i = 0; i < nova.length; i++) if (nova[i].position !== i) { ok(await sb.from("site_fotos").update({ position: i }).eq("id", nova[i].id)); nova[i].position = i; }
    }
    function desenhar() {
      PN.limpar(grade);
      if (!lista.length) grade.appendChild(h("p", { class: "vazio", text: "Nenhuma foto ainda." }));
      lista.forEach(function (f, i) {
        var alt = h("input", { type: "text", maxlength: "200", value: f.alt || "", placeholder: "Descrição acessível da foto", "aria-label": "Descrição acessível da foto " + (i + 1), disabled: somenteLeitura() });
        var legenda = h("input", { type: "text", maxlength: "300", value: f.legenda || "", placeholder: "Texto que aparecerá junto da foto no site", "aria-label": "Legenda visível da foto " + (i + 1), disabled: somenteLeitura() });
        var msgAlt = h("div", { class: "aviso" });
        var salvarAlt = h("button", { type: "button", class: "btn mini forte", text: "Salvar textos", disabled: somenteLeitura() || (alt.value.trim() === String(f.alt || "").trim() && legenda.value.trim() === String(f.legenda || "").trim()) });
        function atualizarBotaoTextos() {
          salvarAlt.disabled = somenteLeitura() || (alt.value.trim() === String(f.alt || "").trim() && legenda.value.trim() === String(f.legenda || "").trim());
          PN.aviso(msgAlt, "", "");
        }
        alt.addEventListener("input", atualizarBotaoTextos);
        legenda.addEventListener("input", atualizarBotaoTextos);
        salvarAlt.addEventListener("click", async function () {
          if (salvarAlt.disabled) return;
          if (!navigator.onLine) { PN.toast("Sem internet. Nada foi salvo.", "erro"); return; }
          salvarAlt.disabled = true;
          var descricao = alt.value.trim().slice(0, 200);
          var textoLegenda = legenda.value.trim().slice(0, 300);
          try {
            ok(await sb.from("site_fotos").update({ alt: descricao, legenda: textoLegenda }).eq("id", f.id));
            f.alt = descricao;
            f.legenda = textoLegenda;
            PN.aviso(msgAlt, "ok", "Descrição e legenda salvas.");
          } catch (e) {
            salvarAlt.disabled = false;
            PN.aviso(msgAlt, "erro", PN.erroTxt(e, "Não foi possível salvar os textos da foto."));
          }
        });
        var bs = somenteLeitura() ? null : h("div", { class: "foto-botoes" },
          h("button", { type: "button", class: "btn mini", text: "←", "aria-label": "Mover para antes", disabled: i === 0, onclick: function (e) { mover(i, -1, e.currentTarget); } }),
          h("button", { type: "button", class: "btn mini", text: "→", "aria-label": "Mover para depois", disabled: i === lista.length - 1, onclick: function (e) { mover(i, 1, e.currentTarget); } }),
          h("button", { type: "button", class: "btn mini", text: f.live ? "Esconder" : "Mostrar", onclick: function (e) { alternar(f, e.currentTarget); } }),
          PN.podeApagar() ? h("button", { type: "button", class: "btn mini perigo", text: "Remover", onclick: function (e) { remover(f, e.currentTarget); } }) : null);
        grade.appendChild(h("div", { class: "foto" + (f.live ? "" : " escondida") },
          h("img", { src: f.url, alt: f.alt || "", loading: "lazy" }), f.live ? null : h("span", { class: "badge", text: "Escondida" }),
          alt, legenda, somenteLeitura() ? null : h("div", { class: "linha-botoes esq" }, salvarAlt), msgAlt, bs));
      });
      btnAdd.disabled = lista.length >= (o.max || 12);
      btnAdd.textContent = lista.length >= (o.max || 12) ? "Limite de fotos atingido" : "＋ Adicionar fotos";
    }
    async function mover(i, d, btn) {
      var j = i + d; if (j < 0 || j >= lista.length) return;
      btn.disabled = true;
      try { var nova = lista.slice(); var t = nova[i]; nova[i] = nova[j]; nova[j] = t; await renumerar(nova); lista = nova; desenhar(); }
      catch (e) { PN.toast(PN.erroTxt(e), "erro"); btn.disabled = false; }
    }
    async function alternar(f, btn) {
      btn.disabled = true;
      try { ok(await sb.from("site_fotos").update({ live: !f.live }).eq("id", f.id)); f.live = !f.live; desenhar(); PN.toast(f.live ? "Foto visível no site." : "Foto escondida do site."); }
      catch (e) { PN.toast(PN.erroTxt(e), "erro"); btn.disabled = false; }
    }
    async function remover(f, btn) {
      if (!(await PN.confirmar("Remover esta foto do site? (O histórico guarda a remoção e dá para desfazer.)", "Remover"))) return;
      btn.disabled = true;
      try { ok(await sb.from("site_fotos").delete().eq("id", f.id)); lista = lista.filter(function (x) { return x.id !== f.id; }); await renumerar(lista); desenhar(); PN.toast("Foto removida."); }
      catch (e) { PN.toast(PN.erroTxt(e), "erro"); btn.disabled = false; }
    }
    btnAdd.addEventListener("click", function () { if (!btnAdd.disabled) entrada.click(); });
    entrada.addEventListener("change", async function () {
      var arq = Array.prototype.slice.call(entrada.files || []); entrada.value = "";
      if (!arq.length) return;
      if (!navigator.onLine) return PN.aviso(msg, "erro", "Sem internet. Nada foi enviado.");
      var vaga = (o.max || 12) - lista.length;
      if (arq.length > vaga) { PN.aviso(msg, "erro", "Cabem só mais " + vaga + " foto(s) aqui. Escolha menos fotos."); return; }
      btnAdd.disabled = true; var erros = [], feitas = 0;
      for (var i = 0; i < arq.length; i++) {
        PN.aviso(msg, "info", "Enviando foto " + (i + 1) + " de " + arq.length + "…");
        try {
          var url = await PN.enviarFoto(arq[i], o.grupo, o.maxLado || 1600);
          var pos = lista.length ? Math.max.apply(null, lista.map(function (x) { return x.position; })) + 1 : 0;
          var novo = ok(await sb.from("site_fotos").insert({ site: C.site, grupo: o.grupo, ref: ref, url: url, alt: "", legenda: "", position: pos, live: true }).select().single());
          lista.push(novo); feitas++;
        } catch (e) { console.error(e); erros.push((arq[i].name || "foto") + ": " + PN.erroTxt(e, e && e.message)); }
      }
      desenhar();
      if (erros.length) PN.aviso(msg, "erro", erros.join(" • ")); else PN.aviso(msg, "ok", feitas + " foto(s) enviada(s).");
    });
    raiz.carregar = carregar;
    return raiz;
  };

  /* ---------- aba Textos ---------- */
  PN.aba({ id: "textos", rotulo: "Textos", ordem: 10, visivel: function () { return (C.textos || []).length > 0; }, montar: async function (el) {
    var linhas = ok(await sb.from("site_texts").select("key,value").eq("site", C.site)) || [], atual = {};
    linhas.forEach(function (r) { atual[r.key] = r.value; });
    var sujos = {};
    function marcar(g, v) { if (v) sujos[g] = 1; else delete sujos[g]; PN.sujo = Object.keys(sujos).length > 0; }
    el.appendChild(h("h2", { text: "Textos do site" }));
    el.appendChild(h("p", { class: "dica", text: "Mude as frases do site. Deixar um campo em branco volta ao texto original (menos nos campos marcados como opcionais, que somem do site). Toque em Salvar no fim de cada bloco." }));
    el.appendChild(nota());
    C.textos.forEach(function (g, gi) {
      var campos = [], msg = h("div", { class: "aviso" });
      var det = h("details", { class: "grupo", open: gi === 0 }, h("summary", { text: g.grupo }));
      if (g.ajuda) det.appendChild(h("p", { class: "dica", text: g.ajuda }));
      g.campos.forEach(function (c) {
        var base = (c.k in atual) ? atual[c.k] : (c.padrao || "");
        var id = "t-" + c.k;
        var ctl = c.linhas ? h("textarea", { id: id, rows: String(c.linhas), maxlength: String(c.max || 500), disabled: somenteLeitura() })
                           : h("input", { id: id, type: c.tipo === "email" ? "email" : "text", maxlength: String(c.max || 200), inputmode: c.tipo === "telefone" ? "tel" : null, disabled: somenteLeitura() });
        ctl.value = base;
        var cont = h("span", { class: "contador", text: ctl.value.length + "/" + (c.max || 200) });
        ctl.addEventListener("input", function () { cont.textContent = ctl.value.length + "/" + (c.max || 200); marcar(g.grupo, true); });
        campos.push({ c: c, ctl: ctl, ref: { base: base } });
        det.appendChild(h("div", { class: "campo" }, h("label", { for: id, text: c.rotulo + (c.opcional ? " (opcional)" : "") }), ctl, h("div", { class: "campo-pe" }, c.dica ? h("span", { class: "dica", text: c.dica }) : h("span"), cont)));
      });
      var btn = h("button", { type: "button", class: "btn forte", text: "Salvar este bloco", disabled: somenteLeitura() });
      btn.addEventListener("click", PN.ocupado(btn, async function () {
        var up = [], del = [], mudou = [];
        for (var i = 0; i < campos.length; i++) {
          var f = campos[i], v = PN.validar(f.c, f.ctl.value);
          if (v.erro) { PN.aviso(msg, "erro", v.erro); f.ctl.focus(); return; }
          var novo = v.valor;
          if (novo === f.ref.base) continue;
          if (novo === "" && !f.c.opcional) { if (f.c.k in atual) del.push(f.c.k); mudou.push([f, f.c.padrao || ""]); }
          else { up.push({ site: C.site, key: f.c.k, value: novo }); mudou.push([f, novo]); }
        }
        if (!up.length && !del.length) { PN.aviso(msg, "info", "Nada mudou neste bloco."); marcar(g.grupo, false); return; }
        if (up.length) ok(await sb.from("site_texts").upsert(up, { onConflict: "site,key" }));
        if (del.length) ok(await sb.from("site_texts").delete().eq("site", C.site).in("key", del));
        up.forEach(function (r) { atual[r.key] = r.value; }); del.forEach(function (k) { delete atual[k]; });
        mudou.forEach(function (m) { m[0].ref.base = m[1]; m[0].ctl.value = m[1]; m[0].ctl.dispatchEvent(new Event("input")); });
        marcar(g.grupo, false); PN.aviso(msg, "ok", "Salvo. O site já mostra o texto novo."); PN.toast("Textos salvos.");
      }));
      det.appendChild(h("div", { class: "linha-botoes esq" }, btn)); det.appendChild(msg);
      el.appendChild(det);
    });
  } });

  /* ---------- aba Fotos ---------- */
  PN.aba({ id: "fotos", rotulo: "Fotos", ordem: 20, visivel: function () { return (C.fotos || []).length > 0; }, montar: async function (el) {
    el.appendChild(h("h2", { text: "Fotos do site" }));
    el.appendChild(h("p", { class: "dica", text: "Toda foto é reduzida e refeita no envio (some a localização e os dados do aparelho). Aceita JPG, PNG e WEBP." }));
    el.appendChild(nota());
    for (var i = 0; i < C.fotos.length; i++) {
      var g = C.fotos[i], comp = PN.fotos({ grupo: g.grupo, max: g.max, rotulo: g.rotulo, dica: g.dica, maxLado: g.maxLado });
      var caixa = h("section", { class: "grupo caixa" }, comp); el.appendChild(caixa); await comp.carregar();
    }
  } });

  /* ---------- coleções (serviços, portfólio, equipe, aplicativos, cidades…) ---------- */
  (C.colecoes || []).forEach(function (col, idx) {
    PN.aba({ id: "col-" + col.id, rotulo: col.rotulo, ordem: 30 + idx, montar: async function (el) {
      el.appendChild(h("h2", { text: col.rotulo })); if (col.ajuda) el.appendChild(h("p", { class: "dica", text: col.ajuda })); el.appendChild(nota());
      var caixa = h("div", { class: "lista" }); el.appendChild(caixa);
      var btnNovo = h("button", { type: "button", class: "btn forte", text: "＋ Adicionar " + (col.singular || "item"), disabled: somenteLeitura() });
      var abertoId = null;
      async function dados() { return ok(await sb.from("site_itens").select("*").eq("site", C.site).eq("colecao", col.id).order("position").order("created_at")) || []; }
      async function renumerar(nova) { for (var i = 0; i < nova.length; i++) if (nova[i].position !== i) { ok(await sb.from("site_itens").update({ position: i }).eq("id", nova[i].id)); nova[i].position = i; } }
      async function desenhar() {
        var itens = await dados(); PN.limpar(caixa);
        if (!itens.length) caixa.appendChild(h("p", { class: "vazio", text: "Nada cadastrado ainda." }));
        itens.forEach(function (it, i) {
          var topo = h("div", { class: "item-topo" },
            h("div", { class: "item-texto" }, h("strong", { text: it.titulo }), it.subtitulo ? h("small", { text: it.subtitulo }) : null, it.live ? null : h("span", { class: "badge", text: "Escondido" })),
            somenteLeitura() ? null : h("div", { class: "item-botoes" },
              h("button", { type: "button", class: "btn mini", text: "↑", "aria-label": "Subir", disabled: i === 0, onclick: function (e) { mover(itens, i, -1, e.currentTarget); } }),
              h("button", { type: "button", class: "btn mini", text: "↓", "aria-label": "Descer", disabled: i === itens.length - 1, onclick: function (e) { mover(itens, i, 1, e.currentTarget); } }),
              h("button", { type: "button", class: "btn mini", text: abertoId === it.id ? "Fechar" : "Editar", onclick: function () { abertoId = abertoId === it.id ? null : it.id; desenhar(); } })));
          var cx = h("div", { class: "item" }, topo);
          if (abertoId === it.id) cx.appendChild(editor(it));
          caixa.appendChild(cx);
        });
      }
      async function mover(itens, i, d, btn) {
        var j = i + d; if (j < 0 || j >= itens.length) return; btn.disabled = true;
        try { var n = itens.slice(); var t = n[i]; n[i] = n[j]; n[j] = t; await renumerar(n); await desenhar(); } catch (e) { PN.toast(PN.erroTxt(e), "erro"); btn.disabled = false; }
      }
      function editor(it) {
        var msg = h("div", { class: "aviso" }), cs = [], extra = it.extra || {};
        var form = h("div", { class: "editor" });
        (col.campos || []).forEach(function (c) {
          var isExtra = c.k.indexOf("extra.") === 0, nome = isExtra ? c.k.slice(6) : c.k;
          var valor = isExtra ? (extra[nome] || "") : (it[nome] || "");
          var id = "i-" + col.id + "-" + nome;
          var ctl = c.linhas ? h("textarea", { id: id, rows: String(c.linhas), maxlength: String(c.max || 500) }) : h("input", { id: id, type: "text", maxlength: String(c.max || 200) });
          ctl.value = valor;
          form.appendChild(h("div", { class: "campo" }, h("label", { for: id, text: c.rotulo + (c.obrigatorio ? "" : " (opcional)") }), ctl, c.dica ? h("span", { class: "dica", text: c.dica }) : null));
          cs.push({ c: c, ctl: ctl, nome: nome, isExtra: isExtra });
        });
        var live = h("input", { type: "checkbox", id: "live-" + it.id, checked: it.live });
        form.appendChild(h("div", { class: "campo check" }, live, h("label", { for: "live-" + it.id, text: "Aparece no site" })));
        if (col.fotos) {
          var comp = PN.fotos({ grupo: "item-" + col.id, ref: it.id, max: col.fotos, rotulo: "Fotos", maxLado: col.maxLado || 1400 });
          form.appendChild(comp); comp.carregar();
        }
        var salvar = h("button", { type: "button", class: "btn forte", text: "Salvar" });
        var apagar = PN.podeApagar() ? h("button", { type: "button", class: "btn perigo", text: "Excluir" }) : null;
        salvar.addEventListener("click", PN.ocupado(salvar, async function () {
          var patch = { live: live.checked }, ex = Object.assign({}, extra);
          for (var i = 0; i < cs.length; i++) {
            var v = PN.validar(Object.assign({}, cs[i].c, { item: it }), cs[i].ctl.value);
            if (v.erro) return PN.aviso(msg, "erro", v.erro);
            if (cs[i].c.obrigatorio && !v.valor) return PN.aviso(msg, "erro", cs[i].c.rotulo + ": preencha este campo.");
            if (cs[i].isExtra) { if (v.valor) ex[cs[i].nome] = v.valor; else delete ex[cs[i].nome]; } else patch[cs[i].nome] = v.valor;
          }
          if (cs.some(function (x) { return x.isExtra; })) patch.extra = ex;
          if (patch.live && !(patch.titulo || it.titulo)) return PN.aviso(msg, "erro", "Preencha o título antes de mostrar no site.");
          ok(await sb.from("site_itens").update(patch).eq("id", it.id));
          PN.sujo = false; PN.toast("Salvo."); abertoId = null; await desenhar();
        }));
        if (apagar) apagar.addEventListener("click", PN.ocupado(apagar, async function () {
          if (!(await PN.confirmar("Excluir “" + it.titulo + "” do site? (O histórico guarda e dá para desfazer.)", "Excluir"))) return;
          ok(await sb.from("site_itens").delete().eq("id", it.id)); abertoId = null; PN.toast("Excluído."); await desenhar();
        }));
        form.addEventListener("input", function () { PN.sujo = true; });
        form.appendChild(h("div", { class: "linha-botoes" }, salvar, col.fixo ? null : apagar)); form.appendChild(msg);
        return form;
      }
      btnNovo.addEventListener("click", PN.ocupado(btnNovo, async function () {
        var itens = await dados(), pos = itens.length ? Math.max.apply(null, itens.map(function (x) { return x.position; })) + 1 : 0;
        var novo = ok(await sb.from("site_itens").insert({ site: C.site, colecao: col.id, titulo: "Novo " + (col.singular || "item"), live: false, position: pos }).select().single());
        abertoId = novo.id; await desenhar(); PN.toast("Preencha os dados e marque “Aparece no site” quando estiver pronto.");
      }));
      if (!somenteLeitura() && !col.fixo) el.appendChild(h("div", { class: "linha-botoes esq" }, btnNovo));
      await desenhar();
    } });
  });

  /* ---------- Publicações (novidades, avisos, dicas) ---------- */
  if (C.posts) PN.aba({ id: "posts", rotulo: C.posts.rotulo || "Publicações", ordem: 40, montar: async function (el) {
    el.appendChild(h("h2", { text: C.posts.rotulo || "Publicações" })); el.appendChild(nota());
    var caixa = h("div", { class: "lista" }), abertoId = null, btnNovo = h("button", { type: "button", class: "btn forte", text: "＋ Nova publicação", disabled: somenteLeitura() });
    async function dados() { return ok(await sb.from("site_posts").select("*").eq("site", C.site).order("criado_em", { ascending: false })) || []; }
    async function desenhar() {
      var ps = await dados(); PN.limpar(caixa);
      if (!ps.length) caixa.appendChild(h("p", { class: "vazio", text: "Nenhuma publicação ainda." }));
      ps.forEach(function (p) {
        var cx = h("div", { class: "item" }, h("div", { class: "item-topo" },
          h("div", { class: "item-texto" }, h("strong", { text: p.titulo }), h("small", { text: p.categoria + " • " + PN.quando(p.criado_em) }),
            h("span", { class: "badge " + (p.publicado ? "ok" : ""), text: p.publicado ? "No ar" : "Rascunho" }), p.destaque ? h("span", { class: "badge", text: "Destaque" }) : null),
          somenteLeitura() ? null : h("div", { class: "item-botoes" }, h("button", { type: "button", class: "btn mini", text: abertoId === p.id ? "Fechar" : "Editar", onclick: function () { abertoId = abertoId === p.id ? null : p.id; desenhar(); } }))));
        if (abertoId === p.id) cx.appendChild(editor(p));
        caixa.appendChild(cx);
      });
    }
    function editor(p) {
      var msg = h("div", { class: "aviso" }), form = h("div", { class: "editor" }), imagem = p.imagem_url || "";
      var t = h("input", { type: "text", id: "p-titulo", maxlength: "200", value: p.titulo }), r = h("textarea", { id: "p-resumo", rows: "2", maxlength: "400" }), c = h("textarea", { id: "p-corpo", rows: "8", maxlength: "20000" });
      r.value = p.resumo || ""; c.value = p.corpo || "";
      var cat = h("select", { id: "p-cat" }, (C.posts.categorias || ["Novidades"]).map(function (x) { return h("option", { value: x, text: x }); })); cat.value = p.categoria;
      var pub = h("input", { type: "checkbox", id: "p-pub", checked: p.publicado }), dest = h("input", { type: "checkbox", id: "p-dest", checked: p.destaque });
      var prev = h("img", { class: "previa", alt: "", hidden: !imagem, src: imagem || null });
      var arq = h("input", { type: "file", accept: "image/jpeg,image/png,image/webp", class: "oculto", "aria-label": "Escolher imagem" });
      var bImg = h("button", { type: "button", class: "btn", text: imagem ? "Trocar imagem" : "Escolher imagem" });
      var bTira = h("button", { type: "button", class: "btn", text: "Tirar imagem", hidden: !imagem });
      bImg.addEventListener("click", function () { arq.click(); });
      arq.addEventListener("change", async function () {
        var f = arq.files && arq.files[0]; arq.value = ""; if (!f) return;
        try { PN.aviso(msg, "info", "Enviando imagem…"); imagem = await PN.enviarFoto(f, "posts", 1400); prev.src = imagem; prev.hidden = false; bTira.hidden = false; bImg.textContent = "Trocar imagem"; PN.aviso(msg, "ok", "Imagem pronta. Toque em Salvar."); PN.sujo = true; }
        catch (e) { PN.aviso(msg, "erro", PN.erroTxt(e, e && e.message)); }
      });
      bTira.addEventListener("click", function () { imagem = ""; prev.hidden = true; bTira.hidden = true; bImg.textContent = "Escolher imagem"; PN.sujo = true; });
      [["Título", t, "p-titulo"], ["Resumo (uma ou duas frases)", r, "p-resumo"], ["Texto completo", c, "p-corpo"], ["Tipo", cat, "p-cat"]].forEach(function (x) { form.appendChild(h("div", { class: "campo" }, h("label", { for: x[2], text: x[0] }), x[1])); });
      form.appendChild(h("div", { class: "campo" }, h("label", { text: "Imagem (opcional)" }), prev, h("div", { class: "linha-botoes esq" }, bImg, bTira, arq)));
      form.appendChild(h("div", { class: "campo check" }, pub, h("label", { for: "p-pub", text: "Publicada (aparece no site)" })));
      form.appendChild(h("div", { class: "campo check" }, dest, h("label", { for: "p-dest", text: "Destaque na página inicial" })));
      var salvar = h("button", { type: "button", class: "btn forte", text: "Salvar" }), apagar = PN.podeApagar() ? h("button", { type: "button", class: "btn perigo", text: "Excluir" }) : null;
      salvar.addEventListener("click", PN.ocupado(salvar, async function () {
        var titulo = t.value.trim(); if (!titulo) return PN.aviso(msg, "erro", "Escreva o título.");
        ok(await sb.from("site_posts").update({ titulo: titulo, resumo: r.value.trim(), corpo: c.value.trim(), categoria: cat.value, imagem_url: imagem || null, publicado: pub.checked, destaque: dest.checked }).eq("id", p.id));
        PN.sujo = false; PN.toast("Salvo."); abertoId = null; await desenhar();
      }));
      if (apagar) apagar.addEventListener("click", PN.ocupado(apagar, async function () {
        if (!(await PN.confirmar("Excluir esta publicação? (O histórico guarda e dá para desfazer.)", "Excluir"))) return;
        ok(await sb.from("site_posts").delete().eq("id", p.id)); abertoId = null; PN.toast("Excluída."); await desenhar();
      }));
      form.addEventListener("input", function () { PN.sujo = true; });
      form.appendChild(h("div", { class: "linha-botoes" }, salvar, apagar)); form.appendChild(msg);
      return form;
    }
    btnNovo.addEventListener("click", PN.ocupado(btnNovo, async function () {
      var novo = ok(await sb.from("site_posts").insert({ site: C.site, titulo: "Nova publicação", publicado: false, categoria: (C.posts.categorias || ["Novidades"])[0] }).select().single());
      abertoId = novo.id; await desenhar(); PN.toast("Escreva e marque “Publicada” quando estiver pronta.");
    }));
    if (!somenteLeitura()) el.appendChild(h("div", { class: "linha-botoes esq" }, btnNovo));
    el.appendChild(caixa); await desenhar();
  } });

  /* ---------- Seções: ordem e visibilidade ---------- */
  PN.aba({ id: "secoes", rotulo: "Seções", ordem: 50, visivel: function () { return (C.secoes || []).length > 0; }, montar: async function (el) {
    var cfg = ok(await sb.from("site_settings").select("*").eq("site", C.site).maybeSingle()) || { sections_order: "", sections_off: "" };
    var ids = C.secoes.map(function (s) { return s.id; }), def = {}; C.secoes.forEach(function (s) { def[s.id] = s; });
    var ordem = (cfg.sections_order || "").split(",").filter(function (x) { return def[x]; });
    ids.forEach(function (x) { if (ordem.indexOf(x) < 0) ordem.push(x); });
    var fora = (cfg.sections_off || "").split(",").filter(function (x) { return def[x] && !def[x].fixa; });
    el.appendChild(h("h2", { text: "Seções da página" }));
    el.appendChild(h("p", { class: "dica", text: "Mude a ordem em que as partes aparecem e esconda as que não quer mostrar agora. A parte de contato fica sempre visível." }));
    el.appendChild(nota());
    var caixa = h("div", { class: "lista" }), msg = h("div", { class: "aviso" });
    function desenhar() {
      PN.limpar(caixa);
      ordem.forEach(function (id, i) {
        var s = def[id], escondida = fora.indexOf(id) >= 0;
        var box = h("input", { type: "checkbox", id: "sec-" + id, checked: !escondida, disabled: !!s.fixa || somenteLeitura() });
        box.addEventListener("change", function () { fora = fora.filter(function (x) { return x !== id; }); if (!box.checked) fora.push(id); PN.sujo = true; });
        caixa.appendChild(h("div", { class: "item" }, h("div", { class: "item-topo" },
          h("div", { class: "item-texto check" }, box, h("label", { for: "sec-" + id, text: s.rotulo + (s.fixa ? " (sempre visível)" : "") })),
          somenteLeitura() ? null : h("div", { class: "item-botoes" },
            h("button", { type: "button", class: "btn mini", text: "↑", "aria-label": "Subir", disabled: i === 0, onclick: function () { var t = ordem[i]; ordem[i] = ordem[i - 1]; ordem[i - 1] = t; PN.sujo = true; desenhar(); } }),
            h("button", { type: "button", class: "btn mini", text: "↓", "aria-label": "Descer", disabled: i === ordem.length - 1, onclick: function () { var t = ordem[i]; ordem[i] = ordem[i + 1]; ordem[i + 1] = t; PN.sujo = true; desenhar(); } })))));
      });
    }
    desenhar(); el.appendChild(caixa);
    var salvar = h("button", { type: "button", class: "btn forte", text: "Salvar seções", disabled: somenteLeitura() });
    salvar.addEventListener("click", PN.ocupado(salvar, async function () {
      ok(await sb.from("site_settings").upsert({ site: C.site, sections_order: ordem.join(","), sections_off: fora.join(",") }, { onConflict: "site" }));
      PN.sujo = false; PN.aviso(msg, "ok", "Salvo. O site já segue a nova ordem."); PN.toast("Seções salvas.");
    }));
    el.appendChild(h("div", { class: "linha-botoes esq" }, salvar)); el.appendChild(msg);
  } });
})();
