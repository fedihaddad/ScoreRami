// Network first, so a new version shows at once; the cache serves when offline.
const CACHE = 'score-rami-8';
const FILES = ['./', 'index.html', 'live.js', 'online.html', 'online.js', 'rules.js', 'bots.js', 'vendor/qrcode.js', 'vendor/jsqr.js', ...['draw', 'throw', 'down', 'shuffle', 'close', 'turn', 'bad'].map(s => `sounds/${s}.mp3`), 'manifest.webmanifest', 'fonts/rubik.woff2', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  'cards/back.webp', 'cards/X1.webp', 'cards/X2.webp',
  ...['A', 2, 3, 4, 5, 6, 7, 8, 9, 10, 'J', 'Q', 'K'].flatMap(r => ['S', 'H', 'C', 'D'].map(s => `cards/${r}${s}.webp`))];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('score-rami-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const { request } = e;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  e.respondWith(fetch(request).then(res => {
    if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(request, copy))); }
    return res;
  }).catch(() => caches.match(request, { ignoreSearch: true }).then(hit => hit || Response.error())));
});
