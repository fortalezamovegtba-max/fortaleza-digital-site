/* Cartão digital: mantém a arte 1080x1920 inteira na tela (cabe na largura do celular; no computador, na altura). */
(function () {
  var cena = document.getElementById('cena'), palco = document.getElementById('palco');
  function ajustar() {
    var s = Math.min(window.innerWidth / 1080, window.innerHeight / 1920);
    palco.style.transform = 'scale(' + s + ')';
    cena.style.width = (1080 * s) + 'px';
    cena.style.height = (1920 * s) + 'px';
  }
  ajustar();
  window.addEventListener('resize', ajustar);
  window.addEventListener('orientationchange', ajustar);
})();
