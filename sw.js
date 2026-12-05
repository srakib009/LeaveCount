const CACHE = 'leavecount-v2';
const FILES = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png',
  './style.css?v=2.5', './lc-safety.js?v=2.5', './lc-core.js?v=2.5', './lc-leave.js?v=2.5', './lc-overtime.js?v=2.5', './lc-history.js?v=2.5', './lc-ui.js?v=2.5', './lc-backup.js?v=2.5', './lc-duty.js?v=2.5', './lc-boot.js?v=2.5', './lc-effects.js?v=2.5', './lc-firebase-config.js?v=2.5', './lc-cloud.js?v=2.5', './lc-home.js?v=2.5'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // Firebase/Google অনুরোধে হাত দেব না
  e.respondWith(
    fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; })
      .catch(() => caches.match(e.request).then(r => r || caches.match('./index.html')))
  );
});
