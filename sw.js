/* HYBRID 2027 — service worker (hors ligne). Build 1.2.10-rc.1-my1n38pm */
const CACHE = 'hybrid2027-1.2.10-rc.1-my1n38pm';
const FILES = ["./","./index.html","./manifest.webmanifest","./icons/icon.svg","./icons/apple-touch-icon.png","./icons/icon-192.png","./icons/icon-512.png","./icons/icon-maskable-512.png"];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  // Réseau d'abord pour la page (mises à jour), cache en secours (hors ligne)
  if (req.mode === 'navigate') {
    // Page d'erreur du serveur (404, 503…) : jamais mise en cache ; la dernière version enregistrée s'ouvre à la place
    e.respondWith(fetch(req).then((r) => {
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put('./index.html', copy)); return r; }
      return r.status >= 400 ? caches.match('./index.html').then((hit) => hit || r) : r;
    }).catch(() => caches.match('./index.html')));
    return;
  }
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
});
