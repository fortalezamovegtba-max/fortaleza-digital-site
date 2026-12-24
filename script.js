/* Site da Fortaleza Digital Security: lê tudo do banco novo (tabelas site_*). Sem código dentro do HTML; textos entram como texto (nunca como HTML). */
(function () {
  'use strict';
  var C = window.FD_CONFIG, SITE = 'digital', CACHE = 'fd-dados-v3';
  var PREVIEW = new URLSearchParams(location.search).get('painel-preview') === '1';
  var sb = !PREVIEW && window.supabase ? window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY) : null;
  var $ = function (id) { return document.getElementById(id); };
  var ordemPadrao = ['servicos', 'portfolio', 'aplicativos', 'equipe', 'contato'];
  var whatsLoja = '';

  $('ano').textContent = new Date().getFullYear();

  function el(tag, attrs, filhos) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'text') e.textContent = v; else if (k === 'class') e.className = v; else e.setAttribute(k, v === true ? '' : v);
    });
    (filhos || []).forEach(function (f) { if (f) e.appendChild(typeof f === 'string' ? document.createTextNode(f) : f); });
    return e;
  }
  function limpar(e) { while (e.firstChild) e.removeChild(e.firstChild); return e; }
  function ler() { try { return JSON.parse(localStorage.getItem(CACHE) || 'null'); } catch (e) { return null; } }
  function guardar(d) { try { localStorage.setItem(CACHE, JSON.stringify(d)); } catch (e) { /* sem cache */ } }

  var D = { textos: [], settings: null, itens: [], fotos: [] };
  var porId = {};   // itens do portfólio e dos apps, para abrir a janela de detalhes

  function texto(k) { var r = D.textos.filter(function (x) { return x.key === k; })[0]; return r && String(r.value || '').trim() ? String(r.value) : ((C.DEFAULTS || {})[k] || ''); }
  function itens(col) { return D.itens.filter(function (i) { return i.colecao === col; }).sort(function (a, b) { return (a.position - b.position) || String(a.titulo).localeCompare(String(b.titulo)); }); }
  function fotosDe(grupo, ref) { return D.fotos.filter(function (f) { return f.grupo === grupo && (ref === undefined || f.ref === ref) && C.fotoOficial(f.url); }).sort(function (a, b) { return a.position - b.position; }); }
  function setTexto(id, v) { var e = $(id); if (e && v) e.textContent = v; }

  // ---------- janela de detalhes ----------
  var lb = $('lightbox');
  function abrirJanela(titulo, meta, descricao, acoes, fotos, nomeAlt) {
    $('lightbox-titulo').textContent = titulo || '';
    $('lightbox-meta').textContent = meta || '';
    $('lightbox-descricao').textContent = descricao || '';
    var ac = limpar($('lightbox-acoes')); (acoes || []).forEach(function (a) { ac.appendChild(a); });
    var fx = limpar($('lightbox-fotos'));
    (fotos || []).forEach(function (f) {
      var figura = el('figure', { class: 'lightbox-foto' }, [el('img', { src: f.url, alt: f.alt || nomeAlt || '', loading: 'lazy' })]);
      if (f.legenda) figura.appendChild(el('figcaption', { class: 'foto-legenda', text: f.legenda }));
      fx.appendChild(figura);
    });
    lb.hidden = false;
  }
  function fecharJanela() { lb.hidden = true; }
  $('lightbox-fechar').addEventListener('click', fecharJanela);
  lb.addEventListener('click', function (e) { if (e.target === lb) fecharJanela(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !lb.hidden) fecharJanela(); });

  // ---------- partes do site ----------
  function aplicarTextos() {
    setTexto('hero-eyebrow', texto('hero_eyebrow'));
    setTexto('hero-descricao', texto('hero_descricao'));
    setTexto('hero-botao', texto('hero_botao'));
    setTexto('contato-texto', texto('contato_texto'));
    setTexto('form-titulo', texto('form_titulo'));
    setTexto('form-texto', texto('form_texto'));
    var t = texto('hero_titulo');
    if (t) {   // *palavra* vira destaque colorido
      var h = limpar($('hero-titulo'));
      t.split('*').forEach(function (parte, i) { if (parte) h.appendChild(i % 2 ? el('span', { class: 'accent', text: parte }) : document.createTextNode(parte)); });
    }
    var f = fotosDe('banner')[0];
    if (f) {
      $('banner-img').src = f.url;
      var legendaBanner = $('banner-legenda');
      if (legendaBanner) { legendaBanner.textContent = f.legenda || ''; legendaBanner.hidden = !f.legenda; }
      $('banner-wrap').hidden = false;
    } else { $('banner-wrap').hidden = true; }
  }

  function aplicarServicos() {
    var box = limpar($('servicos-lista')), lista = itens('servicos');
    if (!lista.length) { box.appendChild(el('p', { class: 'loading-msg', text: 'Nenhum serviço cadastrado ainda.' })); return; }
    lista.forEach(function (s) { box.appendChild(el('article', { class: 'service-card' }, [el('h3', { text: s.titulo || '' }), el('p', { text: s.texto || '' })])); });
  }

  function aplicarPortfolio() {
    var box = limpar($('portfolio-lista')), lista = itens('portfolio');
    if (!lista.length) { box.appendChild(el('div', { class: 'portfolio-empty' }, [el('p', { text: 'Os projetos entram aqui conforme forem ficando prontos.' })])); return; }
    lista.forEach(function (p) {
      porId[p.id] = p;
      var fotos = fotosDe('item-portfolio', p.id);
      var capa = fotos.length ? el('figure', { class: 'portfolio-foto' }, [
        el('img', { src: fotos[0].url, alt: fotos[0].alt || p.titulo || '', class: 'portfolio-img', loading: 'lazy' }),
        fotos[0].legenda ? el('figcaption', { class: 'foto-legenda', text: fotos[0].legenda }) : null
      ]) : el('div', { class: 'portfolio-img-placeholder', text: 'Sem foto' });
      var card = el('button', { type: 'button', class: 'portfolio-card' }, [capa, el('div', { class: 'portfolio-card-body' }, [
        el('h3', { text: p.titulo || '' }), el('p', { text: p.texto || '' }),
        fotos.length > 1 ? el('span', { class: 'portfolio-card-count', text: fotos.length + ' fotos — toque para ver' }) : null])]);
      card.addEventListener('click', function () { abrirJanela(p.titulo, '', p.texto, [], fotos, p.titulo); });
      box.appendChild(card);
    });
  }

  function preco(a) {
    var t = String(a.preco || '').trim();
    if (!t) return 'Consulte';
    return /^(0|0,00|gr[aá]tis)$/i.test(t) ? 'Grátis' : t;
  }
  function metaApp(a) { var ex = a.extra || {}, p = []; if (ex.versao) p.push('Versão ' + ex.versao); p.push('Android'); return p.join(' · '); }
  function botoesApp(a) {
    var b = [];
    if (whatsLoja) {
      var msg = 'Olá! Tenho interesse no aplicativo ' + (a.titulo || '') + ' (' + preco(a) + ') que vi no site.';
      b.push(el('a', { class: 'app-btn', href: 'https://wa.me/' + whatsLoja + '?text=' + encodeURIComponent(msg), target: '_blank', rel: 'noopener', text: preco(a) === 'Grátis' ? 'Pedir pelo WhatsApp' : 'Comprar pelo WhatsApp' }));
    }
    var dl = C.linkHttps(a.link);
    if (dl) b.push(el('a', { class: 'app-btn secundario', href: dl, target: '_blank', rel: 'noopener', text: 'Baixar APK' }));
    return b;
  }
  function aplicarApps() {
    var box = limpar($('apps-lista')), lista = itens('apps');
    lista.forEach(function (a) {
      var fotos = fotosDe('item-apps', a.id), icone = fotos[0], prints = fotos.slice(1);
      var ex = a.extra || {};
      var ic = icone ? el('img', { src: icone.url, alt: '', class: 'app-icone', loading: 'lazy' }) : el('div', { class: 'app-icone app-icone-vazio', text: String(a.titulo || '?').charAt(0).toUpperCase() });
      var card = el('div', { class: 'app-card', role: 'button', tabindex: '0' }, [
        el('div', { class: 'app-card-topo' }, [ic, el('div', {}, [el('h3', { text: a.titulo || '' }), el('span', { class: 'app-meta', text: metaApp(a) })])]),
        el('p', { class: 'app-desc', text: a.texto || '' }),
        el('p', { class: 'app-preco' }, [preco(a), ex.preco_detalhe ? el('small', { text: ' ' + ex.preco_detalhe }) : null]),
        el('div', { class: 'app-acoes' }, botoesApp(a)),
        el('span', { class: 'portfolio-card-count', text: 'Toque para ver detalhes' + (prints.length ? ' e prints' : '') })]);
      function abrir() { abrirJanela(a.titulo, preco(a) + (ex.preco_detalhe ? ' — ' + ex.preco_detalhe : '') + '  ·  ' + metaApp(a), a.texto, botoesApp(a), prints, a.titulo); }
      card.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('a')) return; abrir(); });
      card.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(); } });
      box.appendChild(card);
    });
    return lista.length;
  }

  function aplicarEquipe() {
    var box = limpar($('equipe-lista')), lista = itens('equipe');
    lista.forEach(function (p) {
      var ex = p.extra || {}, f = fotosDe('item-equipe', p.id)[0], tel = C.telefone(ex.whatsapp), em = C.emailValido(ex.email);
      var foto = f ? el('img', { src: f.url, alt: p.titulo || '', class: 'team-photo' }) : el('div', { class: 'team-photo team-photo-placeholder', text: String(p.titulo || '?').charAt(0).toUpperCase() });
      box.appendChild(el('article', { class: 'team-card' }, [foto, el('h3', { text: p.titulo || '' }), el('p', { class: 'team-cargo', text: p.subtitulo || '' }),
        el('div', { class: 'team-links' }, [tel ? el('a', { href: 'https://wa.me/' + tel, target: '_blank', rel: 'noopener', text: 'WhatsApp' }) : null, em ? el('a', { href: 'mailto:' + em, text: 'E-mail' }) : null])]));
    });
    return lista.length;
  }

  function aplicarContato() {
    var tel = C.telefone(texto('whatsapp')), em = C.emailValido(texto('email'));
    whatsLoja = tel;
    var btn = $('whatsapp-btn');
    if (tel) { btn.href = 'https://wa.me/' + tel; btn.hidden = false; } else btn.hidden = true;
    var info = $('contato-info');
    if (!tel && !em) return;
    limpar(info);
    if (em) info.appendChild(el('a', { href: 'mailto:' + em, class: 'contact-link', text: em }));
    if (tel) {
      var disp = tel.length === 13 ? '(' + tel.slice(2, 4) + ') ' + tel.slice(4, 9) + '-' + tel.slice(9) : tel;
      info.appendChild(el('a', { href: 'https://wa.me/' + tel, class: 'contact-link', target: '_blank', rel: 'noopener', text: 'WhatsApp: ' + disp }));
    }
  }

  // Ordem e visibilidade das seções (definidas no painel). Contato nunca some. Apps e equipe só aparecem se tiverem itens.
  function aplicarSecoes(vazias) {
    var main = document.querySelector('main'), s = D.settings || {}, off = String(s.sections_off || '').split(',');
    var secs = {}; main.querySelectorAll(':scope > [data-sec]').forEach(function (e) { secs[e.getAttribute('data-sec')] = e; });
    var ord = String(s.sections_order || '').split(',').filter(function (x) { return secs[x]; });
    ordemPadrao.forEach(function (x) { if (ord.indexOf(x) < 0) ord.push(x); });
    // A seção Contato não pode ser movida: mover recarrega a caixa anti-robô (iframe). As outras se ajeitam em volta.
    var fixa = secs.contato, i = ord.indexOf('contato');
    ord.slice(0, i).forEach(function (id) { main.insertBefore(secs[id], fixa); });
    ord.slice(i + 1).reverse().forEach(function (id) { main.insertBefore(secs[id], fixa.nextSibling); });
    var nav = document.querySelector('.site-nav'), links = {};
    nav.querySelectorAll('[data-nav]').forEach(function (a) { links[a.getAttribute('data-nav')] = a; });
    ord.forEach(function (id) {
      var oculta = (id !== 'contato' && off.indexOf(id) >= 0) || vazias.indexOf(id) >= 0;
      secs[id].hidden = oculta; if (links[id]) { links[id].hidden = oculta; nav.appendChild(links[id]); }
    });
  }

  function desenhar() {
    porId = {};
    aplicarTextos(); aplicarContato(); aplicarServicos(); aplicarPortfolio();
    var vazias = [];
    if (!aplicarApps()) vazias.push('aplicativos');
    if (!aplicarEquipe()) vazias.push('equipe');
    aplicarSecoes(vazias);
  }

  async function carregar() {
    if (!sb) return;
    try {
      var r = await Promise.all([
        sb.from('site_texts').select('key,value').eq('site', SITE),
        sb.from('site_settings').select('sections_order,sections_off').eq('site', SITE).maybeSingle(),
        sb.from('site_itens').select('id,colecao,titulo,subtitulo,texto,preco,link,extra,position').eq('site', SITE).eq('live', true).order('position'),
        sb.from('site_fotos').select('id,grupo,ref,url,alt,legenda,position').eq('site', SITE).eq('live', true).order('position')
      ]);
      r.forEach(function (x) { if (x.error) throw x.error; });
      D = { textos: r[0].data || [], settings: r[1].data || null, itens: r[2].data || [], fotos: r[3].data || [] };
      guardar(D); desenhar();
    } catch (e) { /* mantém a última cópia salva */ }
  }

  // ---------- formulário de contato ----------
  function iniciarFormulario() {
    var form = $('form-contato'); if (!form) return;
    if (PREVIEW) {
      var widget = $('fc-turnstile'), enviar = $('fc-enviar');
      if (widget) widget.textContent = 'Verificação Cloudflare ativa no site público. O desafio não é executado na prévia isolada.';
      if (enviar) { enviar.disabled = true; enviar.textContent = 'Envio desativado na prévia'; }
      form.querySelectorAll('input,textarea').forEach(function (campo) { campo.disabled = true; });
      return;
    }
    var ret = $('fc-retorno'), btn = $('fc-enviar'), enviando = false, espera = 0;
    function dizer(txt, erro) { ret.textContent = txt; ret.className = 'fc-retorno ' + (erro ? 'erro' : 'ok'); }
    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      if (enviando) return;
      if ($('fc-site').value) { dizer('Recebemos! Em breve a gente fala com você.'); return; }   // robô: finge que deu certo
      var nome = $('fc-nome').value.trim(), contato = $('fc-contato').value.trim(), msg = $('fc-msg').value.trim();
      var contatoOk = !!C.emailValido(contato) || (!!C.telefone(contato) && contato.length <= 30);
      if (nome.length < 2) return dizer('Digite o seu nome.', true);
      if (!contatoOk) return dizer('Digite um telefone com DDD ou um e-mail válido.', true);
      if (msg.length > 2000) return dizer('A mensagem passou de 2000 caracteres.', true);
      if (Date.now() < espera) return dizer('Sua mensagem já foi enviada. Aguarde um instante para enviar outra.', true);
      if (!navigator.onLine || !sb) return dizer('Sem internet agora. Tente de novo ou fale pelo WhatsApp.', true);
      // Fail-closed: sem a chave pública ou sem o módulo/widget, não existe envio alternativo direto ao banco.
      if (!C.TURNSTILE_SITE_KEY) return dizer('A verificação de segurança está indisponível. Tente novamente mais tarde ou fale pelo WhatsApp.', true);
      if (!(window.FD_ANTIBOT && window.FD_ANTIBOT.pronto())) return dizer('Aguarde a verificação de segurança e toque em Enviar de novo. Se não aparecer, fale pelo WhatsApp.', true);
      enviando = true; btn.disabled = true; dizer('Enviando…');
      try {
        await window.FD_ANTIBOT.enviar({ nome: nome, contato: contato, mensagem: msg });
        form.reset(); espera = Date.now() + 20000; dizer('Recebemos! Em breve a gente fala com você.');
      } catch (err) {
        dizer(/Muitos envios/i.test(String(err && err.message)) || (err && err.codigo === 'limite') ? 'Muitos envios agora. Tente em alguns minutos ou fale pelo WhatsApp.' : 'Não foi possível enviar agora. Tente de novo ou fale pelo WhatsApp.', true);
      } finally { enviando = false; btn.disabled = false; }
    });
  }

  if (PREVIEW) {
    window.addEventListener('message', function (ev) {
      if (ev.origin !== 'https://fortalezadigitalsecurity.com.br' || ev.source !== parent || !ev.data || ev.data.type !== 'fortaleza-preview-data' || ev.data.site !== SITE || !ev.data.dados) return;
      D = ev.data.dados;
      desenhar();
      window.parent.postMessage({ type: 'fortaleza-preview-ready', site: SITE }, 'https://fortalezadigitalsecurity.com.br');
    });
    document.addEventListener('click', function (ev) {
      var a = ev.target.closest && ev.target.closest('a');
      if (a) { ev.preventDefault(); ev.stopImmediatePropagation(); }
    }, true);
  } else {
    var guardado = ler();
    if (guardado && guardado.itens) { D = guardado; desenhar(); }
  }
  iniciarFormulario();
  if (!PREVIEW) carregar();
  if (!PREVIEW && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () { /* sem SW */ }); });
  }
})();
