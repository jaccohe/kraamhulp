// Ingelogd blijven: de app met een nagebootste inlogserver en Google Sheets.
const { test, expect } = require('@playwright/test');
const { seedLog, openApp, queued } = require('./helpers');

const APP = 'http://127.0.0.1:4173';
const cors = { 'Access-Control-Allow-Origin': APP, 'Access-Control-Allow-Credentials': 'true', 'Access-Control-Allow-Headers': 'X-Requested-With' };

// token: functie die bij elke aanvraag [status, antwoord] geeft
async function mock(page, { klaar = true, token = () => [200, { access_token: 'nieuw', expires_in: 3600 }] } = {}) {
  const calls = { token: 0, uit: 0, start: 0, sheets: [] };
  await page.route('https://login.kraamhulp.online/**', route => {
    const r = route.request(), q = new URL(r.url()).search;
    if (r.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    if (q === '?start') { calls.start++; return route.fulfill({ status: 302, headers: { Location: APP + '/index.html?login=ok' } }); }
    if (q === '?status') return route.fulfill({ status: klaar ? 200 : 503, headers: cors, json: { klaar } });
    if (q === '?uit') { calls.uit++; return route.fulfill({ headers: cors, json: { ok: true } }); }
    calls.token++;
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
  const errors = await openApp(page, { ...seedLog(), 'kh.auth': '1', 'kh.sessie': '1', 'kh.tok': tok('oud', -1000) }, { eigenLogin: true });
  await expect.poll(() => calls.sheets.length).toBeGreaterThanOrEqual(2);
  expect(new Set(calls.sheets)).toEqual(new Set(['Bearer nieuw']));
  expect(calls.token).toBe(1);
  await expect(page.locator('#banner')).toBeHidden();
  await page.locator('.quick button', { hasText: 'Plas' }).first().click();
  await expect.poll(async () => (await queued(page)).length).toBe(0);
  expect(errors).toEqual([]);
});

test('door Google geweigerde sleutel wordt vernieuwd en het verzoek herhaald', async ({ page }) => {
  const calls = await mock(page);
  await openApp(page, { ...seedLog(), 'kh.sessie': '1', 'kh.tok': tok('ingetrokken', 36e5) }, { eigenLogin: true });
  await expect.poll(() => calls.sheets.filter(a => a === 'Bearer nieuw').length).toBeGreaterThanOrEqual(2);
  await expect(page.locator('#banner')).toBeHidden();
});

test('ingetrokken sessie: opnieuw verbinden gaat via de inlogserver', async ({ page }) => {
  const calls = await mock(page, { token: n => n === 1 ? [401, {}] : [200, { access_token: 'nieuw', expires_in: 3600 }] });
  await openApp(page, { ...seedLog(), 'kh.sessie': '1' }, { eigenLogin: true });
  await expect(page.locator('#banner')).toContainText('verlopen');
  expect(await sessie(page)).toBeNull();
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: 'Opnieuw verbinden' }).click();
  await expect.poll(() => calls.sheets.length).toBeGreaterThanOrEqual(2);
  expect(calls.start).toBe(1);
  expect(await sessie(page)).toBe('1');
  expect(page.url()).toBe(APP + '/index.html');
});

test('slecht bereik: geen uitlog en geen melding, registratie blijft bewaard', async ({ page }) => {
  await mock(page, { token: () => [0] });
  await openApp(page, { ...seedLog(), 'kh.sessie': '1' }, { eigenLogin: true });
  await page.locator('.quick button', { hasText: 'Plas' }).first().click();
  await expect(page.locator('#sync')).toContainText('1 nog te versturen');
  expect(await sessie(page)).toBe('1');
  expect(await queued(page)).toHaveLength(1);
});

test('nieuwe gebruiker logt in via de inlogserver', async ({ page }) => {
  const calls = await mock(page);
  await openApp(page, {}, { eigenLogin: true });
  await page.getByRole('button', { name: 'Inloggen met Google' }).click();
  await expect(page.getByText('Er is nog geen logboek gekoppeld')).toBeVisible();
  expect(calls.start).toBe(1);
});

test('inlogserver niet ingesteld: de app wacht op de gewone Google-login', async ({ page }) => {
  const calls = await mock(page, { klaar: false });
  await openApp(page, {}, { eigenLogin: true });
  await page.waitForTimeout(300);
  await expect(page.locator('.cta')).toBeDisabled();   // Google zelf is in de tests geblokkeerd
  expect(calls.start).toBe(0);
});

test('uitloggen wist de sessie op dit apparaat', async ({ page }) => {
  const calls = await mock(page);
  await openApp(page, { ...seedLog(), 'kh.sessie': '1' }, { eigenLogin: true });
  await expect.poll(() => calls.sheets.length).toBeGreaterThanOrEqual(2);
  await page.evaluate(() => logout());
  await expect(page.locator('.hero h1')).toBeVisible();
  expect(calls.uit).toBe(1);
  expect(await sessie(page)).toBeNull();
});
