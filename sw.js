// Service worker: permite abrir o app sem internet.
// Rede primeiro (pega sempre a versão nova), cache como reserva.
const CACHE = 'postorossi-v3';
const FILES = ['./', './index.html', './styles.css', './app.js', './sync.js', './config.js', './vendor/supabase-2.120.1.js', './manifest.json',
  './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  // Só os arquivos do próprio app. Chamadas ao banco (Supabase) passam direto, sem cache.
  if (new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
