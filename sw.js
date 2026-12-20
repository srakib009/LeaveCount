// v2.9 — network-first but with a short timeout, so a slow/poor connection never keeps the app waiting:
// online & fast  -> always the newest index.html (updates appear immediately)
// slow / offline -> cached copy after 2.5 s (app still opens quickly)
const CACHE = 'leavecount-v2';
const FILES = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // Firebase/Google অনুরোধে হাত দেব না
  const fromCache = () => caches.match(e.request).then(r => r || caches.match('./index.html'));
  const network = fetch(e.request).then(r => {
    if (r && r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); }
    return r;
  });
  const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error('slow')), 2500));
  e.respondWith(
    Promise.race([network, timeout]).catch(() =>
      fromCache().then(r => r || network)   // কিছু ক্যাশে না থাকলে নেটওয়ার্কের জন্যই অপেক্ষা
    )
  );
});
