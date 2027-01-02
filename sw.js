// NjangiKwat service worker: opens on a weak connection and shows reminder notifications.
const CACHE = 'njangi-v37';
const V = '?v=36';
const SHELL = ['./', './index.html', './app.js' + V, './i18n.js' + V, './config.js' + V, './vendor/supabase-2.120.0.js', './manifest.webmanifest', './icon.svg', './icon-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || e.request.headers.has('range') || u.origin !== location.origin || /^\/(rest|auth|storage|functions|realtime)\//.test(u.pathname)) return;
  const page = e.request.mode === 'navigate' || /\/(index\.html)?$/.test(u.pathname);
  // Files with a version (?v=…, or the vendor file named by version) never change: use the saved copy at once.
  if (!page && (u.searchParams.has('v') || /^\/vendor\/|\.(png|svg|webmanifest|woff2?)$/.test(u.pathname))) {
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(res => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); } return res; })));
    return;
  }
  // The page itself: ask the server first so updates arrive, but use the saved copy if the network is slow (3.5 s) or down.
  const fresh = page ? new Request(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }) : new Request(e.request, { cache: 'no-cache' });
  const net = fetch(fresh).then(res => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then(x => x.put(page ? './index.html' : e.request, c)); } return res; });
  const saved = () => caches.match(page ? './index.html' : e.request, { ignoreSearch: !page }).then(r => r || caches.match('./index.html'));
  e.respondWith(new Promise(resolve => {
    let done = false; const finish = r => { if (!done && r) { done = true; resolve(r); } };
    const timer = setTimeout(() => saved().then(r => r ? finish(r) : null), 3500);
    net.then(r => { clearTimeout(timer); finish(r); }).catch(() => { clearTimeout(timer); saved().then(r => finish(r || Response.error())); });
  }));
});
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { title: 'NjangiKwat', body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'NjangiKwat', {
    body: d.body || '', icon: 'icon-192.png', badge: 'icon-192.png', tag: d.tag || 'njangi', data: { url: d.url || './' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL(e.notification.data && e.notification.data.url || './', self.registration.scope).href;
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    for (const w of ws) { if (w.url.startsWith(self.registration.scope)) { w.navigate(url); return w.focus(); } }
    return clients.openWindow(url);
  }));
});
