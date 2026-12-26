// Versienummer van de app. Wordt bij een wijziging op main automatisch opgehoogd (.github/workflows/versie.yml);
// met de hand ophogen mag ook, dan slaat de workflow over.
const CACHE = 'kraamhulp-v1.42';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/badge-96.png'];

self.addEventListener('install', e => {
  // Elk bestand apart opslaan: één ontbrekend bestand breekt de installatie niet meer
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.allSettled(SHELL.map(u => c.add(new Request(u, { cache:'reload' })))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Alleen eigen bestanden: eerst netwerk (dan altijd de nieuwste versie), anders cache.
// Google-verzoeken (inloggen, Sheets, Drive) worden nooit onderschept.
self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  // De demo en het aflezen met de camera nemen geen ruimte in op het apparaat: die bestanden worden niet bewaard
  if (/\/(demo\.js|aflezen\.(js|bin))$/.test(url.pathname)) return;
  const bewaren = !url.searchParams.has('demo');
  e.respondWith(
    fetch(req, { cache:'no-cache' }).then(res => {
      if (res.ok && bewaren) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then(r => r || caches.match('index.html')))
  );
});

// Tik op een melding: open Kraamhulp (of breng het bestaande venster naar voren)
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type:'window', includeUncontrolled:true }).then(list => {
    for (const c of list) if ('focus' in c) return c.focus();
    return self.clients.openWindow('./');
  }));
});
