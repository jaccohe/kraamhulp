// Versienummer van de app. Wordt bij een wijziging op main automatisch opgehoogd (.github/workflows/versie.yml);
// met de hand ophogen mag ook, dan slaat de workflow over.
const CACHE = 'kraamhulp-v1.66';
const SHELL = ['./', 'index.html', 'privacy.html', 'terms.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/badge-96.png'];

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
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== AFLEZEN).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// De lezer voor thermometer, weegschaal en bloeddrukmeter (aflezen.js, aflezen.bin en aflezen-druk.bin, 370 KB):
// opgehaald zodra de app is geïnstalleerd (offlineKlaarzetten in index.html) of bij het eerste gebruik in de browser, en
// daarna bewaard, los van CACHE zodat een nieuwe versie van de app hem niet wist. Het adres bevat het versienummer:
// dezelfde versie komt meteen van het apparaat, een nieuwe versie van internet, en zonder internet de vorige.
const AFLEZEN = 'kraamhulp-aflezen';
async function lezer(req) {
  const c = await caches.open(AFLEZEN), hier = await c.match(req);
  if (hier) return hier;
  try {
    const res = await fetch(req, { cache:'no-cache' });
    if (res.ok) {
      await c.delete(req, { ignoreSearch:true });
      await c.put(req, res.clone()).catch(() => {});   // geen ruimte: aflezen werkt dan gewoon alleen met internet
      return res;
    }
    return (await c.match(req, { ignoreSearch:true })) || res;
  } catch (err) {
    const vorige = await c.match(req, { ignoreSearch:true });
    if (vorige) return vorige;
    throw err;
  }
}

// Alleen eigen bestanden: eerst netwerk (dan altijd de nieuwste versie), anders cache.
// Google-verzoeken (inloggen, Sheets, Drive) worden nooit onderschept.
self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  // De demo neemt geen ruimte in op het apparaat: demo.js en de demopagina worden niet bewaard
  if (url.pathname.endsWith('/demo.js')) return;
  if (/\/aflezen(-druk)?\.(js|bin)$/.test(url.pathname)) return e.respondWith(lezer(req));
  const bewaren = !url.searchParams.has('demo');
  e.respondWith(
    fetch(req, { cache:'no-cache' }).then(async res => {
      // Site even weg (storing, of tijdens een verhuizing van het adres): open de bewaarde app in plaats van een foutpagina
      if (res.status >= 400 && req.mode === 'navigate') return (await caches.match(req)) || (await caches.match('index.html')) || res;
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
