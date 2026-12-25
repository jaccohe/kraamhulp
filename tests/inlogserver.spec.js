// De echte inlogserver/index.php onder php -S, met een nagebootst Google.
const { test, expect } = require('@playwright/test');
const { spawn } = require('child_process');
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path');

const APP = 'https://app.test', PORT = 4174, GPORT = 4175, URL_ = `http://127.0.0.1:${PORT}/`;
const SCOPE = 'https://www.googleapis.com/auth/drive.file';
let php, google, dir, antwoord, gevraagd;

test.describe.configure({ mode: 'serial' });
test.beforeAll(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kh-'));
  fs.copyFileSync(path.join(__dirname, '../inlogserver/index.php'), path.join(dir, 'index.php'));
  fs.writeFileSync(path.join(dir, 'config.php'), `<?php return ['client_id'=>'cid','client_secret'=>'geheim','app_url'=>'${APP}/','server_url'=>'${URL_}'];`);
  google = http.createServer((req, res) => {
    let b = ''; req.on('data', d => b += d).on('end', () => {
      gevraagd = Object.fromEntries(new URLSearchParams(b));
      res.writeHead(antwoord[0], { 'Content-Type': 'application/json' }).end(JSON.stringify(antwoord[1]));
    });
  }).listen(GPORT, '127.0.0.1');
  php = spawn('php', ['-S', `127.0.0.1:${PORT}`, '-t', dir], { env: { ...process.env, KH_TEST_GOOGLE: `http://127.0.0.1:${GPORT}` }, stdio: 'ignore' });
  await expect.poll(() => fetch(URL_ + '?status').then(r => r.status, () => 0)).toBe(200);
});
test.afterAll(() => { php?.kill(); google?.close(); fs.rmSync(dir, { recursive: true, force: true }); });

const get = (q, cookie = '') => fetch(URL_ + q, { redirect: 'manual', headers: { cookie } });
const post = (q, cookie = '', h = {}) => fetch(URL_ + q, { method: 'POST', headers: { cookie, Origin: APP, 'X-Requested-With': 'XmlHttpRequest', ...h } });
const cookieVan = (res, naam) => res.headers.getSetCookie().find(c => c.startsWith(naam + '=') && !/=deleted|=;/.test(c));
const paar = c => c.split(';')[0];

async function inloggen(tokenAntwoord) {
  const start = await get('?start');
  const url = new URL(start.headers.get('location'));
  const staat = paar(cookieVan(start, '__Host-kh_staat'));
  antwoord = tokenAntwoord;
  return { url, terug: await get(`?state=${url.searchParams.get('state')}&code=abc`, staat) };
}

test('inloggen, vernieuwen en uitloggen', async () => {
  const { url, terug } = await inloggen([200, { access_token: 'a', refresh_token: 'ververs-1', scope: SCOPE }]);
  expect(url.searchParams.get('access_type')).toBe('offline');
  expect(url.searchParams.get('prompt')).toContain('consent');
  expect(url.searchParams.get('redirect_uri')).toBe(URL_);
  expect(terug.headers.get('location')).toBe(APP + '/?login=ok');
  expect(gevraagd).toMatchObject({ grant_type: 'authorization_code', code: 'abc', client_secret: 'geheim' });
  const c = cookieVan(terug, '__Host-kh_sessie');
  expect(c).toMatch(/secure/i); expect(c).toMatch(/httponly/i); expect(c).toMatch(/samesite=strict/i);
  expect(c).not.toContain('ververs-1');

  antwoord = [200, { access_token: 'vers', expires_in: 3599 }];
  const t = await post('?token', paar(c));
  expect(await t.json()).toEqual({ access_token: 'vers', expires_in: 3599 });
  expect(gevraagd).toMatchObject({ grant_type: 'refresh_token', refresh_token: 'ververs-1' });
  expect(t.headers.get('access-control-allow-origin')).toBe(APP);
  expect(t.headers.get('access-control-allow-credentials')).toBe('true');
  expect(cookieVan(t, '__Host-kh_sessie')).toBeTruthy();

  // storing bij Google wist de sessie niet, een ingetrokken toegang wel
  antwoord = [500, {}];
  const storing = await post('?token', paar(c));
  expect(storing.status).toBe(502); expect(storing.headers.getSetCookie()).toEqual([]);
  antwoord = [400, { error: 'invalid_grant' }];
  const weg = await post('?token', paar(c));
  expect(weg.status).toBe(401); expect(weg.headers.getSetCookie()[0]).toMatch(/^__Host-kh_sessie=/);
  expect((await post('?uit', paar(c))).headers.getSetCookie()[0]).toMatch(/1970/);
});

test('misbruik wordt geweigerd', async () => {
  expect((await post('?token', '', { Origin: 'https://kwaad.test' })).status).toBe(403);
  expect((await post('?token', '', { 'X-Requested-With': '' })).status).toBe(403);
  expect((await post('?token', '__Host-kh_sessie=' + 'A'.repeat(80))).status).toBe(401);
  expect((await post('?token')).status).toBe(401);
  expect((await get('?state=x&code=y', '__Host-kh_staat=z')).headers.get('location')).toBe(APP + '/?login=mislukt');
  const vreemd = await fetch(URL_ + '?token', { method: 'OPTIONS', headers: { Origin: 'https://kwaad.test' } });
  expect(vreemd.status).toBe(403); expect(vreemd.headers.get('access-control-allow-origin')).toBeNull();
});

test('zonder toestemming voor Drive of zonder vernieuwingssleutel geen sessie', async () => {
  const a = (await inloggen([200, { access_token: 'a', refresh_token: 'r', scope: 'openid' }])).terug;
  expect(a.headers.get('location')).toBe(APP + '/?login=toestemming');
  const b = (await inloggen([200, { access_token: 'a', scope: SCOPE }])).terug;
  expect(b.headers.get('location')).toBe(APP + '/?login=mislukt');
  for (const r of [a, b]) expect(cookieVan(r, '__Host-kh_sessie')).toBeFalsy();
});
