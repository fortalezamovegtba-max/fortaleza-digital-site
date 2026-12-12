// Service worker do painel: deixa o painel instalável e abre rápido.
// Rede primeiro (sempre a versão mais nova); sem internet usa a cópia guardada. Nunca guarda dados do Supabase.
var VERSAO = "painel-v3";
var BASICO = ["./", "index.html", "painel.css", "supabase.js", "config.js", "nucleo.js", "abas-conteudo.js", "abas-gestao.js", "icone-192.png"];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(VERSAO).then(function (c) { return c.addAll(BASICO); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (n) { return Promise.all(n.filter(function (x) { return x !== VERSAO; }).map(function (x) { return caches.delete(x); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  e.respondWith(
    fetch(req, { cache: "no-cache" }).then(function (res) {
      if (res && res.ok) { var copia = res.clone(); caches.open(VERSAO).then(function (c) { c.put(req, copia); }); }
      return res;
    }).catch(function () { return caches.match(req).then(function (g) { return g || (req.mode === "navigate" ? caches.match("index.html") : Response.error()); }); })
  );
});
