/* WhatsApp: no Android abre o aplicativo direto, sem aba nova nem tela de espera.
   Se o celular tem WhatsApp e WhatsApp Business, o Android pergunta qual usar (o botão "Sempre" guarda a escolha).
   Se o aplicativo não estiver instalado, o Android cai no link normal do wa.me.
   Outros celulares abrem o wa.me na mesma aba (nunca uma aba nova em branco piscando). Computador: link normal. */
(function () {
  var ocupado = false;
  document.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('a[href^="https://wa.me/"]') : null;
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
    var ua = navigator.userAgent;
    var toque = matchMedia('(pointer: coarse)').matches;
    var android = /Android/.test(ua) || (/Linux/.test(ua) && toque);   // Chrome em "site para computador" diz Linux
    var embutido = /; wv\)|FBAN|FBAV|Instagram|Line\//.test(ua);       // navegador dentro de outro aplicativo
    var m = /^https:\/\/wa\.me\/(\d{10,15})(?:\?text=([^#]*))?$/.exec(a.href);
    if (!android || embutido || !/Chrome\//.test(ua) || !m) {
      if (toque) a.target = '_self';
      return;
    }
    e.preventDefault();
    if (ocupado) return;                                 // toque duplo não abre duas vezes
    ocupado = true; setTimeout(function () { ocupado = false; }, 2500);
    location.href = 'intent://send?phone=' + m[1] + (m[2] ? '&text=' + m[2] : '') +
      '#Intent;scheme=whatsapp;S.browser_fallback_url=' + encodeURIComponent(a.href) + ';end';
  }, true);   /* fase de captura: funciona também nos botões que têm onclick="event.stopPropagation()" */
})();
