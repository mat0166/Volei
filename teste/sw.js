// Funciona sem internet: guarda o app no aparelho. Com internet, busca sempre a versão nova da página.
const C = "volei-teste-v50"; // versão de teste: caches próprios
const FILES = ["./", "./index.html", "./manifest.webmanifest", "./css/app.css", "./js/01-engine.js", "./js/02-voice.js", "./js/03-core.js", "./js/04-home-teams-new.js", "./js/05-game-core.js", "./js/05b-direction.js", "./js/06-game-view.js", "./js/07-game-voice.js", "./js/08-phone-camera.js", "./js/09-scoreboard.js", "./js/10-history.js", "./js/10b-analysis.js", "./js/11-report.js", "./js/12-rally-log.js", "./js/13-video-library.js", "./js/14-videos-screen.js", "./js/14b-demo.js", "./js/15-voice-training.js", "./js/16-settings.js", "./js/17-share-drive.js", "./js/18-action-cam.js", "./js/19-friends.js", "./js/20-video-screen.js", "./js/21-editor.js", "./js/22-truco.js", "./js/23-boot.js", "./icons/icon-64.png", "./icons/icon-180.png", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/icon-maskable-512.png"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(C).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== C && k.startsWith(C.replace(/\d+$/, ""))).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const own = req.url.startsWith(self.location.origin);
  // página, JS e CSS do próprio app: sempre tenta a versão nova primeiro
  const page = req.mode === "navigate" || req.url.endsWith("/index.html") || req.url.endsWith("/") || (own && /\.(js|css)(\?|$)/.test(req.url));
  const save = (res) => { if (res.ok && (req.url.startsWith(self.location.origin) || req.url.includes("fonts.g"))) { const cp = res.clone(); caches.open(C).then((c) => c.put(req, cp)); } return res; };
  if (page) { e.respondWith(fetch(req).then(save).catch(() => caches.match(req).then((h) => h || caches.match("./index.html")))); return; }
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then(save)));
});
