// Funciona sem internet: guarda o app no aparelho. Com internet, busca sempre a versão nova da página.
const C = "volei-v25";
const FILES = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./icon-180.png", "./icon-maskable-512.png"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(C).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== C).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const page = req.mode === "navigate" || req.url.endsWith("/index.html") || req.url.endsWith("/");
  const save = (res) => { if (res.ok && (req.url.startsWith(self.location.origin) || req.url.includes("fonts.g"))) { const cp = res.clone(); caches.open(C).then((c) => c.put(req, cp)); } return res; };
  if (page) { e.respondWith(fetch(req).then(save).catch(() => caches.match(req).then((h) => h || caches.match("./index.html")))); return; }
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then(save)));
});
