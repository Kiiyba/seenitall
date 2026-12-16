/* Network-first for the app's own files so updates show straight away; cached copy when offline.
   Requests skip the browser's HTTP cache (cache: 'no-cache'), so a new index.html never runs with an old app.js.
   index.html loads app.js/data.js with ?v=N: bump N (and C below) on every release. */
const C = 'seenitall-v43';
const SHELL = ['./', './index.html', './app.js?v=43', './data.js?v=43', './cats.js?v=43', './manifest.webmanifest', './icon-192.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }).then(r => { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); return r; })
    .catch(() => caches.match(e.request).then(r => r || caches.match('./index.html'))));
});
