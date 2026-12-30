/* Merkt sich die Oberfläche, damit die Handy-Seite sofort aufgeht, auch bei schlechtem Netz. Daten aus dem Zuhause landen hier nie. */
const LAGER = 'ayvo-os-__VERSION__', ERLAUBT = /^\/(fern|probe|css\/|js\/|kern\/|schrift\/|geist\.svg|app-icon\.png|app\.webmanifest)/;
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(LAGER).then(c => c.addAll(['/fern', '/css/os.css', '/css/apps.css', '/geist.svg', '/schrift/geist.woff2']))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(n => n.startsWith('ayvo-os-') && n !== LAGER).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !ERLAUBT.test(u.pathname)) return; const key = u.pathname;
  e.respondWith(fetch(e.request).then(r => { if (r.ok && !r.redirected) { const k = r.clone(); e.waitUntil(caches.open(LAGER).then(c => c.put(key, k))); } return r; }).catch(async () => (await caches.match(key)) || Response.error()));
});
