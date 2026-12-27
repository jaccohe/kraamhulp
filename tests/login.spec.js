// Ingelogd blijven: de app met een nagebootste inlogserver en Google Sheets.
const { test, expect } = require('@playwright/test');
const { seedLog, openApp, queued } = require('./helpers');

const APP = 'http://127.0.0.1:4173';
const cors = { 'Access-Control-Allow-Origin': APP, 'Access-Control-Allow-Headers': 'Content-Type' };
const SERVER = 'https://inlog.test/api';

// token: functie die bij elke aanvraag [status, antwoord] geeft
async function mock(page, { klaar = true, terug = k => `?login=ok#k=${k}&s=S1`, token = () => [200, { access_token: 'nieuw', expires_in: 3600 }] } = {}) {
  const calls = { token: 0, sessies: [], start: 0, sheets: [] };
  // de app met de inlogserver ingevuld
  await page.route(/127\.0\.0\.1:4173\/index\.html/, async route => {
    const res = await route.fetch();
    await route.fulfill({ response: res, body: (await res.text()).replace(/const LOGIN_SERVER = '[^']*'/, `const LOGIN_SERVER = '${SERVER}'`) });
  });
  await page.route(SERVER + '**', route => {
    const r = route.request(), q = new URL(r.url()).search;
    if (r.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    if (q.startsWith('?start=')) { calls.start++; 
      // geen 302: Playwright onderschept de pagina na een omleiding niet meer
      return route.fulfill({ contentType: 'text/html', body: `<script>location.replace(${JSON.stringify(APP + '/index.html' + terug(new URLSearchParams(q).get('start')))})</script>` }); }
    if (q === '?status') return route.fulfill({ status: klaar ? 200 : 503, headers: cors, json: { klaar } });
    calls.token++; calls.sessies.push(r.postDataJSON().sessie);
    const [status, json] = token(calls.token);
    return status ? route.fulfill({ status, headers: cors, json }) : route.abort();
  });
  await page.route(/(sheets|www)\.googleapis\.com/, route => {
    const r = route.request(), auth = r.headers().authorization;
    calls.sheets.push(auth);
    if (auth === 'Bearer ingetrokken') return route.fulfill({ status: 401, json: {} });
    if (r.url().includes('/drive/')) return route.fulfill({ json: { name: 'Test logboek', capabilities: { canEdit: true } } });
    if (r.method() === 'POST') return route.fulfill({ json: {} });
    return route.fulfill({ json: { valueRanges: [{}, {}, { values: [['babyId', 'naam'], ['b1', 'Noor']] }, {}] } });
  });
  return calls;
}
const tok = (t, ms) => JSON.stringify({ t, exp: Date.now() + ms });
const sessie = page => page.evaluate(() => localStorage.getItem('kh.sessie'));

test('verlopen sleutel wordt vanzelf vernieuwd, één keer, zonder melding', async ({ page }) => {
  const calls = await mock(page);
  const errors = await openApp(page, { ...seedLog(), 'kh.auth': '1', 'kh.sessie': 'S1', 'kh.tok': tok('oud', -1000) });
  await expect.poll(() => calls.sheets.length).toBeGreaterThanOrEqual(2);
  expect(new Set(calls.sheets)).toEqual(new Set(['Bearer nieuw']));
  expect(calls.sessies).toEqual(['S1']);
  await expect(page.locator('#banner')).toBeHidden();
  await page.locator('.quick button', { hasText: 'Plas' }).first().click();
  await expect.poll(async () => (await queued(page)).length).toBe(0);
  expect(errors).toEqual([]);
});

test('door Google geweigerde sleutel wordt vernieuwd en het verzoek herhaald', async ({ page }) => {
  const calls = await mock(page);
  await openApp(page, { ...seedLog(), 'kh.sessie': 'S1', 'kh.tok': tok('ingetrokken', 36e5) });
  await expect.poll(() => calls.sheets.filter(a => a === 'Bearer nieuw').length).toBeGreaterThanOrEqual(2);
  await expect(page.locator('#banner')).toBeHidden();
});

test('ingetrokken sessie: opnieuw verbinden gaat via de inlogserver', async ({ page }) => {
  const calls = await mock(page, { token: n => n === 1 ? [401, {}] : [200, { access_token: 'nieuw', expires_in: 3600 }] });
  await openApp(page, { ...seedLog(), 'kh.sessie': 'S1' });
  await expect(page.locator('#banner')).toContainText('verlopen');
  expect(await sessie(page)).toBeNull();
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: 'Opnieuw verbinden' }).click();
  await expect.poll(() => calls.sheets.length).toBeGreaterThanOrEqual(2);
  expect(calls.start).toBe(1);
  expect(await sessie(page)).toBe('S1');
  expect(page.url()).toBe(APP + '/index.html');
});

test('slecht bereik: geen uitlog en geen melding, registratie blijft bewaard', async ({ page }) => {
  await mock(page, { token: () => [0] });
  await openApp(page, { ...seedLog(), 'kh.sessie': 'S1' });
  await page.locator('.quick button', { hasText: 'Plas' }).first().click();
  await expect(page.locator('#sync')).toContainText('1 nog te versturen');
  expect(await sessie(page)).toBe('S1');
  expect(await queued(page)).toHaveLength(1);
});

test('nieuwe gebruiker logt in via de inlogserver', async ({ page }) => {
  const calls = await mock(page);
  await openApp(page, {});
  await page.getByRole('button', { name: 'Inloggen met Google' }).click();
  await expect(page.getByText('Er is nog geen logboek gekoppeld')).toBeVisible();
  expect(calls.start).toBe(1);
});

test('een inlog die niet op dit apparaat is begonnen wordt geweigerd', async ({ page }) => {
  await mock(page, { terug: () => '?login=ok#k=vreemd&s=S2' });
  await openApp(page, {});
  await page.getByRole('button', { name: 'Inloggen met Google' }).click();
  await expect(page.locator('#toast')).toContainText('niet gelukt');
  expect(await sessie(page)).toBeNull();
});

test('inlogserver niet ingesteld: de app wacht op de gewone Google-login', async ({ page }) => {
  const calls = await mock(page, { klaar: false });
  await openApp(page, {});
  await page.waitForTimeout(300);
  await expect(page.locator('.cta')).toBeDisabled();   // Google zelf is in de tests geblokkeerd
  expect(calls.start).toBe(0);
});

test('uitloggen wist de sessie op dit apparaat', async ({ page }) => {
  const calls = await mock(page);
  await openApp(page, { ...seedLog(), 'kh.sessie': 'S1' });
  await expect.poll(() => calls.sheets.length).toBeGreaterThanOrEqual(2);
  await page.evaluate(() => logout());
  await expect(page.locator('.hero h1')).toBeVisible();
  expect(await sessie(page)).toBeNull();
});

// Google Drive nadoen: welke logboeken mag de app met dit account openen?
async function drive(page, files, open = files.map(f => f.id)) {
  await page.route(/www\.googleapis\.com\/drive\/v3\/files/, route => {
    const u = new URL(route.request().url()), id = u.pathname.split('/files/')[1];
    if (!id) return route.fulfill({ json: { files } });
    return open.includes(id) ? route.fulfill({ json: { id, name: 'Kraamhulp – Logboek', capabilities: { canEdit: true } } })
      : route.fulfill({ status: 404, json: { error: { message: 'File not found' } } });
  });
}
const gedeeld = { id: 'test-logboek', name: 'Kraamhulp – Logboek', ownedByMe: false, owners: [{ displayName: 'Daan' }] };

test('opnieuw inloggen: het gedeelde logboek gaat vanzelf weer open, zonder link', async ({ page }) => {
  await mock(page);
  await drive(page, [], ['test-logboek']);   // ook als de lijst van Google hem niet noemt
  const errors = await openApp(page, { ...seedLog(), 'kh.sessie': 'S1' });
  await expect(page.locator('#nav')).toBeVisible();
  await page.evaluate(() => logout());
  await expect(page.locator('.hero h1')).toBeVisible();
  expect(await page.evaluate(() => [localStorage.getItem('kh.sheetId'), localStorage.getItem('kh.vorige')])).toEqual([null, 'test-logboek']);
  await page.locator('.cta').click();
  await expect(page.locator('#nav')).toBeVisible();
  expect(await page.evaluate(() => S.sheetId)).toBe('test-logboek');
  expect(errors).toEqual([]);
});

test('ander account of nieuw apparaat: bekende logboeken als knop, anders de gewone keuzes', async ({ page }) => {
  await mock(page);
  await drive(page, [gedeeld, { ...gedeeld, id: 'eigen-logboek', ownedByMe: true }]);
  const errors = await openApp(page, { 'kh.sessie': 'S1' });
  await expect(page.getByRole('button', { name: 'Gedeeld door Daan' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Van jou' })).toBeVisible();
  expect(await page.evaluate(() => S.sheetId)).toBeNull();   // zelf kiezen
  await page.getByRole('button', { name: 'Gedeeld door Daan' }).click();
  await expect(page.locator('#nav')).toBeVisible();
  expect(await page.evaluate(() => S.sheetId)).toBe('test-logboek');
  expect(errors).toEqual([]);
});

test('vorige logboek niet meer te openen met dit account: geen foutmelding, wel een knop', async ({ page }) => {
  await mock(page);
  await drive(page, []);
  const errors = await openApp(page, { 'kh.sessie': 'S1', 'kh.vorige': 'weg-logboek' });
  await expect(page.getByRole('button', { name: 'Vorige logboek openen' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Nieuw logboek maken' })).toBeVisible();
  await expect(page.locator('.signal')).toHaveCount(0);
  expect(await page.evaluate(() => S.sheetId)).toBeNull();
  expect(errors).toEqual([]);
});

test('rechtstreeks inloggen bij Google: een antwoord van een andere aanvraag telt niet', async ({ page }) => {
  await openApp(page);
  const probeer = geef => page.evaluate(async g => {
    S.tokenClient = { requestAccessToken(o) { this.callback({ access_token: 'x', expires_in: 3600, state: g ?? o.state }); } };
    return requestToken().then(() => 'ok', e => e.message);
  }, geef);
  expect(await probeer('vreemd')).toContain('hoort niet');
  expect(await page.evaluate(() => S.token)).toBeNull();
  expect(await probeer(null)).toBe('ok');
});
