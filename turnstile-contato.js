/* Proteção anti-robô do formulário (Cloudflare Turnstile). Só liga se FD_CONFIG.TURNSTILE_SITE_KEY estiver preenchida. */
(function () {
  'use strict';
  var C = window.FD_CONFIG;
  if (new URLSearchParams(location.search).get('painel-preview') === '1') return;
  if (!C || !C.TURNSTILE_SITE_KEY) return;
  var token = '', widget = null, carregando = false;

  function desenhar() {
    var caixa = document.getElementById('fc-turnstile');
    if (!caixa || widget !== null || !window.turnstile) return;
    widget = window.turnstile.render(caixa, {
      sitekey: C.TURNSTILE_SITE_KEY,
      action: 'contato',
      callback: function (t) { token = t; },
      'expired-callback': function () { token = ''; },
      'timeout-callback': function () { token = ''; },
      'error-callback': function () { token = ''; }
    });
  }

  function carregar() {
    if (window.turnstile) return desenhar();
    if (carregando) return;
    carregando = true;
    var s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true;
    s.onload = function () { carregando = false; desenhar(); };
    s.onerror = function () { carregando = false; s.remove(); };
    document.head.appendChild(s);
  }

  function falha(codigo) { var e = new Error(codigo); e.codigo = codigo; return e; }

  window.FD_ANTIBOT = {
    pronto: function () { if (!token) carregar(); return !!token; },
    enviar: async function (dados) {
      var corpo = { nome: dados.nome, contato: dados.contato, mensagem: dados.mensagem, armadilha: '', token: token };
      var controle = new AbortController();
      var relogio = setTimeout(function () { controle.abort(); }, 20000);
      try {
        var r = await fetch(C.SUPABASE_URL + '/functions/v1/contato-publico', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo), signal: controle.signal
        });
        var j = await r.json().catch(function () { return {}; });
        if (!r.ok || j.ok !== true) throw falha(j.erro || 'indisponivel');
      } finally {
        clearTimeout(relogio);
        // O token vale uma única vez: pede outro depois de cada tentativa.
        token = '';
        if (widget !== null && window.turnstile) window.turnstile.reset(widget);
      }
    }
  };
  carregar();
})();
