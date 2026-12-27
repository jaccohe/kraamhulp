// Verhuizing van kraamhulp.online naar kraamapp.nl: de pagina op het oude adres en het overnemen in de app.
const { test, expect } = require('@playwright/test');
const fs = require('fs'), path = require('path');
const { queued } = require('./helpers');

const OUD = 'https://kraamhulp.online', NIEUW = 'https://kraamapp.nl', wortel = path.join(__dirname, '..');
const rij = id => ({ tab: 'Log', rows: [[id, new Date().toISOString(), 'b1', 'plas', '', '', '{}', '', 'Testouder', new Date().toISOString(), '']] });
const oud = {
  'kh.sheetId': 'test-logboek', 'kh.sessie': 'S1', 'kh.auth': '1', 'kh.naam': 'Testouder', 'kh.theme': 'dark',
  'kh.tok': '{"t":"oud","exp":1}', 'kh.cache.test-logboek': '{"log":[]}', 'kh.queue.test-logboek': JSON.stringify([rij('r1')]),
};

// Beide adressen nagebootst; alles van buiten (ook Google en de inlogserver) is dicht
async function adressen(page, { nieuwBereikbaar = true } = {}) {
  await page.route('**/*', route => {
    const u = new URL(route.request().url());
    if (u.origin === OUD) return route.fulfill({ contentType: 'text/html', body: fs.readFileSync(path.join(wortel, 'oud-adres/verhuisd.html')) });
    const f = path.join(wortel, u.pathname === '/' ? 'index.html' : u.pathname);
    if (u.origin === NIEUW && nieuwBereikbaar && fs.existsSync(f)) return route.fulfill({ path: f });
    return route.abort();
  });
}
async function vulOud(page, items) {
  await page.route(OUD + '/leeg', r => r.fulfill({ contentType: 'text/html', body: 'leeg' }));
  await page.goto(OUD + '/leeg');
  await page.evaluate(x => { for (const [k, v] of Object.entries(x)) localStorage.setItem(k, v); }, items);
}
const naarNieuw = page => page.waitForURL(u => u.origin === NIEUW && !u.hash);
const lees = (page, k) => page.evaluate(x => localStorage.getItem(x), k);

test('inlog, logboek, instellingen en niet-verstuurde registraties gaan mee', async ({ page }) => {
  await adressen(page);
  await vulOud(page, oud);
  await page.goto(OUD + '/');
  await naarNieuw(page);
  expect(page.url()).toBe(NIEUW + '/');
  for (const k of ['kh.sheetId', 'kh.sessie', 'kh.naam', 'kh.theme']) expect(await lees(page, k)).toBe(oud[k]);
  expect(await lees(page, 'kh.tok')).toBeNull();
  expect((await queued(page)).map(x => x.rows[0][0])).toEqual(['r1']);
  expect(await page.evaluate(() => S.sheetId)).toBe('test-logboek');
});

test('oude app nog eens openen: niets dubbel, wel wat er nieuw bij kwam, en uitgelogd blijft uitgelogd', async ({ page }) => {
  await adressen(page);
  await vulOud(page, oud);
  await page.goto(OUD + '/');
  await naarNieuw(page);
  await page.evaluate(() => { for (const k of ['kh.sessie', 'kh.auth', 'kh.sheetId', 'kh.queue.test-logboek']) localStorage.removeItem(k); });
  await vulOud(page, { 'kh.queue.test-logboek': JSON.stringify([rij('r1'), rij('r2')]) });
  await page.goto(OUD + '/');
  await naarNieuw(page);
  expect((await queued(page)).map(x => x.rows[0][0])).toEqual(['r2']);
  expect(await lees(page, 'kh.sessie')).toBeNull();
  expect(await lees(page, 'kh.sheetId')).toBeNull();
});

test('gedeelde links en snelkoppelingen blijven werken', async ({ page }) => {
  await adressen(page);
  await page.goto(OUD + '/?logboek=gedeeld-logboek-1');
  await naarNieuw(page);
  await expect.poll(() => lees(page, 'kh.uitnodiging')).toBe('gedeeld-logboek-1');
  await page.goto(OUD + '/privacy.html');
  await page.waitForURL(NIEUW + '/privacy.html');
});

test('gegevens van een ander adres worden geweigerd, ook via het oude adres', async ({ page }) => {
  await adressen(page);
  const kwaad = '#verhuis=' + encodeURIComponent(JSON.stringify({ 'kh.sheetId': 'vreemd-logboek', 'kh.sessie': 'X' }));
  await page.goto(NIEUW + '/' + kwaad, { referer: 'https://kwaad.test/' });
  await naarNieuw(page);
  expect(await lees(page, 'kh.sheetId')).toBeNull();
  await page.goto(OUD + '/' + kwaad);
  await naarNieuw(page);
  expect(await lees(page, 'kh.sheetId')).toBeNull();
});

test('nieuwe adres niet bereikbaar: blijven staan en niets kwijt', async ({ page }) => {
  await adressen(page, { nieuwBereikbaar: false });
  await vulOud(page, oud);
  await page.goto(OUD + '/');
  await expect(page.getByRole('button', { name: 'Opnieuw proberen' })).toBeVisible();
  expect(await lees(page, 'kh.queue.test-logboek')).toBe(oud['kh.queue.test-logboek']);
});

test.describe('site even weg tijdens de verhuizing', () => {
  test.use({ serviceWorkers: 'allow' });
  test('de bewaarde app opent in plaats van een foutpagina', async ({ browser }) => {
    const http = require('http');
    let weg = false, verhuisd = false;
    const server = http.createServer((q, r) => {
      const p = new URL(q.url, 'http://x').pathname, f = path.join(wortel, p === '/' ? 'index.html' : p);
      if (verhuisd && p === '/') return r.writeHead(200, { 'Content-Type': 'text/html' }).end(fs.readFileSync(path.join(wortel, 'oud-adres/verhuisd.html')));
      if (weg || !fs.existsSync(f)) return r.writeHead(404, { 'Content-Type': 'text/html' }).end('GitHub 404');
      r.writeHead(200, { 'Content-Type': { '.html': 'text/html', '.js': 'text/javascript' }[path.extname(f)] || 'application/octet-stream' }).end(fs.readFileSync(f));
    });
    await new Promise(ok => server.listen(0, '127.0.0.1', ok));
    const context = await browser.newContext({ serviceWorkers: 'allow' }), page = await context.newPage();
    await context.route(/google|kraamhulp\.online|kraamapp\.nl/, r => r.abort());
    try {
      const url = `http://127.0.0.1:${server.address().port}/`;
      await page.goto(url);
      await expect.poll(() => page.evaluate(async () => !!navigator.serviceWorker.controller && !!(await caches.match('index.html')))).toBe(true);
      weg = true;
      await page.goto(url + '?actie=plas');
      await expect(page.locator('.hero h1')).toBeVisible();
      verhuisd = true;   // en zodra de doorstuurpagina er staat, houdt de bewaarde app hem niet tegen
      await page.goto(url + '?actie=plas');
      await expect(page).toHaveTitle('Kraamhulp heet nu Kraamapp');
    } finally { await context.close(); server.close(); }
  });
});
