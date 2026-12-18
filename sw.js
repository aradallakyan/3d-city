/* Vanadzor '93 — service worker: the game works without a network once it has been opened.
   Network first (so a new version always arrives when there is a connection), the saved copy when offline. */
const CACHE = 'vanadzor93-v1';
const CORE = ['./', 'index.html', 'manifest.json', 'css/style.css', 'icons/icon-192.png', 'icons/icon-512.png',
  'js/util.js', 'js/screen.js', 'js/i18n.js', 'js/fx.js', 'js/models.js', 'js/nature.js', 'js/buildings.js', 'js/playground.js', 'js/extras.js',
  'js/noy-data.js', 'js/par-data.js', 'js/par-land.js', 'js/paravakar.js', 'js/noyemberyan.js', 'js/world.js', 'js/radio.js', 'js/game.js',
  'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => Promise.all(CORE.map((u) => c.add(u).catch(() => {})))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const q = e.request; if (q.method !== 'GET' || !/^https?:/.test(q.url)) return;
  e.respondWith(fetch(q).then((r) => {
    if (r && (r.ok || r.type === 'opaque')) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(q, copy)).catch(() => {}); }
    return r;
  }).catch(() => caches.match(q).then((m) => m || caches.match(q, { ignoreSearch: true })).then((m) => m || Response.error())));
});
