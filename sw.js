/* US_TAX service worker
   - Opens the saved copy at once, then checks for a newer one in the background.
   - Every page visited on this site is saved and opens offline.
   Change VERSION only when this file's logic or the CORE list changes; page edits need nothing. */
const VERSION = 'us-tax-v4';
const CORE = ['./', 'index.html', 'Form1040.html', 'offline.html', 'manifest.webmanifest', 'pwa.js', 'fonts/us-tax-sans.woff2',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png'];
const SCOPE = new URL('./', self.location).href;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION)
    .then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'no-cache' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('us-tax-') && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const tag = r => r && (r.headers.get('etag') || r.headers.get('last-modified') || '').replace(/^W\//, '');

async function refresh(url, old, e) {
  const res = await fetch(url, { cache: 'no-cache', credentials: 'same-origin' });
  if (!res.ok || res.redirected || res.type !== 'basic') return res;
  const cache = await caches.open(VERSION);
  await cache.put(url, res.clone());
  if (old && e.request.mode === 'navigate' && tag(old) && tag(res) && tag(old) !== tag(res)) {
    const c = await self.clients.get(e.resultingClientId || e.clientId);
    if (c) c.postMessage({ type: 'updated' });
  }
  return res;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(SCOPE) || req.headers.has('range')) return;
  const u = new URL(req.url); u.search = ''; u.hash = '';
  const url = u.href;
  e.respondWith((async () => {
    const old = await caches.match(url, { cacheName: VERSION });
    const net = refresh(url, old && old.clone(), e);
    e.waitUntil(net.catch(() => {}));
    if (old) return old;
    try { return await net; }
    catch (err) {
      if (req.mode === 'navigate') return caches.match(new URL('offline.html', SCOPE).href);
      return Response.error();
    }
  })());
});

/* Push: ready to receive. Nothing arrives until a push server and a subscription are added. */
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data.json(); } catch (err) { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'US_TAX', {
    body: d.body || '', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { url: d.url || 'Form1040.html' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  let url = new URL(e.notification.data.url, SCOPE).href;
  if (!url.startsWith(SCOPE)) url = new URL('Form1040.html', SCOPE).href;
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(cs => {
    const c = cs.find(x => x.url.startsWith(SCOPE));
    return c ? c.focus().then(w => w.navigate(url)) : self.clients.openWindow(url);
  }));
});
