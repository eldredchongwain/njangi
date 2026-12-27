// Cloudflare Worker for the old address, njangi.ayongnestudio.com.
// It moves people to NjangiKwat. A plain redirect is not enough: phones that used the old app keep its
// offline helper (service worker), which cannot follow a redirect to another address and shows an error.
//   /sw.js   a helper that removes the old one and its saved files
//   /lite/   still served here, because Njangi Lite keeps its books in this address's browser storage
//   the rest a small page that opens the same place on the new address (keeps ?... and #...)
const NEW = 'https://njangikwat.ayongnestudio.com';

const SW = `self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== 'njangi-v1' && k !== 'njangi-v2') await caches.delete(k);
  const tabs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  await self.registration.unregister();
  for (const t of tabs) if (!new URL(t.url).pathname.startsWith('/lite')) t.navigate(t.url).catch(() => {});
})()));`;

const page = (target) => `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>NjangiKwat</title><link rel="canonical" href="${target}">
<script>location.replace(${JSON.stringify(NEW)} + location.pathname + location.search + location.hash)</script>
<noscript><meta http-equiv="refresh" content="0;url=${target}"></noscript>
<body style="font:18px system-ui,sans-serif;text-align:center;padding:15vh 20px;background:#1d1512;color:#fff4d6">
<p>Njangi is now <b>NjangiKwat</b> · Njangi s’appelle maintenant <b>NjangiKwat</b></p>
<p><a style="color:#ffc233" href="${target}">Open NjangiKwat · Ouvrir NjangiKwat</a></p></body></html>`;

export default {
  async fetch(request) {
    const u = new URL(request.url);
    if (u.pathname === '/sw.js') return new Response(SW, { headers: { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-store' } });
    if (u.pathname === '/lite' ) return Response.redirect(u.origin + '/lite/' + u.search, 302);
    if (u.pathname.startsWith('/lite/')) return fetch(NEW + u.pathname + u.search, { headers: { accept: request.headers.get('accept') || '*/*' } });
    const target = (NEW + u.pathname + u.search).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
    return new Response(page(target), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
  }
};
