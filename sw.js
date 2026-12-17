// Service worker: deixa o painel funcionando offline.
// index.html, widget.js e manifest.json vêm sempre da rede primeiro (o cache é só reserva offline).
// Os ícones vêm do cache: ao trocar um ícone (ou a lista ASSETS), rode `npm run cache:bump`.
const CACHE = 'painel-v11';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg',
  './icon-180.png',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './widget.js'
];
const NETWORK_FIRST = ['./widget.js', './manifest.json'].map(p => new URL(p, self.location).href);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', event => {
  if (event.data === 'skipWaiting') self.skipWaiting();
});

// Rede primeiro. Só respostas 200 entram no cache; erro (404/500) ou falta de rede caem na cópia guardada.
function networkFirst(event, req, key, fallback = () => undefined) {
  const fromCache = () => caches.match(key).then(r => r || fallback());
  return fetch(req)
    .then(res => {
      if (!res.ok) return fromCache().then(r => r || res);
      const copy = res.clone();
      event.waitUntil(caches.open(CACHE).then(c => c.put(key, copy)));
      return res;
    })
    .catch(() => fromCache().then(r => r || Response.error()));
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;

  // Página: pega a atualização de segunda assim que houver rede.
  if (req.mode === 'navigate') {
    event.respondWith(networkFirst(event, req, './index.html', () => caches.match('./')));
    return;
  }

  // widget.js ("Copiar script") e manifest.json não podem ficar presos numa versão velha.
  const url = new URL(req.url);
  if (NETWORK_FIRST.includes(url.origin + url.pathname)) {
    event.respondWith(networkFirst(event, req, req));
    return;
  }

  // Ícones: cache primeiro, rede como reserva.
  event.respondWith(
    caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); event.waitUntil(caches.open(CACHE).then(c => c.put(req, copy))); }
      return res;
    }).catch(() => Response.error()))
  );
});
