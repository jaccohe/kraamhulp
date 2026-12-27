// De echte inlogserver/index.php onder php -S, met een nagebootst Google.
const { test, expect } = require('@playwright/test');
const crypto = require('crypto');
const { spawn } = require('child_process');
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path');

const APP = 'https://app.test', APP2 = 'https://nieuw.test', PORT = 4174, GPORT = 4175, SERVER = `http://127.0.0.1:${PORT}/`;
const SCOPE = 'https://www.googleapis.com/auth/drive.file', KENMERK = 'kenmerk-1234567890';
let php, google, dir, antwoord, gevraagd;
const config = geheim => fs.writeFileSync(path.join(dir, 'config.php'),
  `<?php return ['client_id'=>'cid','client_secret'=>'${geheim}','app_url'=>'${APP}/','app_url_2'=>'${APP2}/','server_url'=>'${SERVER}'];`);

test.describe.configure({ mode: 'serial' });
test.beforeAll(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kh-'));
  fs.copyFileSync(path.join(__dirname, '../inlogserver/index.php'), path.join(dir, 'index.php'));
  google = http.createServer((req, res) => {
    let b = ''; req.on('data', d => b += d).on('end', () => {
      gevraagd = Object.fromEntries(new URLSearchParams(b));
      res.writeHead(antwoord[0], { 'Content-Type': 'application/json' }).end(JSON.stringify(antwoord[1]));
    });
  }).listen(GPORT, '127.0.0.1');
  php = spawn('php', ['-d', 'opcache.enable=0', '-S', `127.0.0.1:${PORT}`, '-t', dir],
    { env: { ...process.env, KH_TEST_GOOGLE: `http://127.0.0.1:${GPORT}` }, stdio: 'ignore' });
  await expect.poll(() => fetch(SERVER + '?status').then(r => r.status, () => 0)).toBe(503);   // nog zonder config.php
  config('geheim');
});
test.afterAll(() => { php?.kill(); google?.close(); fs.rmSync(dir, { recursive: true, force: true }); });

const get = q => fetch(SERVER + q, { redirect: 'manual' });
const token = (sessie, origin = APP) => fetch(SERVER + '?token', { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify({ sessie }) });
async function inloggen(a, extra = '') {
  const url = new URL((await get('?start=' + KENMERK + extra)).headers.get('location'));
  antwoord = a;
  const terug = new URL((await get(`?state=${url.searchParams.get('state')}&code=abc`)).headers.get('location'));
  return { url, terug, hash: new URLSearchParams(terug.hash.slice(1)) };
}

test('inloggen en vernieuwen', async () => {
  const { url, terug, hash } = await inloggen([200, { access_token: 'a', refresh_token: 'ververs-1', scope: SCOPE }]);
  expect(Object.fromEntries(url.searchParams)).toMatchObject({ access_type: 'offline', redirect_uri: SERVER, scope: SCOPE });
  expect(url.searchParams.get('prompt')).toContain('consent');
  expect(terug.origin + terug.pathname + terug.search).toBe(APP + '/?login=ok');
  expect(gevraagd).toMatchObject({ grant_type: 'authorization_code', code: 'abc', client_secret: 'geheim', redirect_uri: SERVER });
  // PKCE: de code bij het inwisselen past bij de afdruk van het begin en is onderweg niet te lezen
  expect(url.searchParams.get('code_challenge_method')).toBe('S256');
  expect(crypto.createHash('sha256').update(gevraagd.code_verifier).digest('base64url')).toBe(url.searchParams.get('code_challenge'));
  expect(url.href).not.toContain(gevraagd.code_verifier);
  expect(hash.get('k')).toBe(KENMERK);
  expect(hash.get('s')).not.toContain('ververs-1');

  antwoord = [200, { access_token: 'vers', expires_in: 3599 }];
  const t = await token(hash.get('s'));
  expect(await t.json()).toEqual({ access_token: 'vers', expires_in: 3599 });
  expect(gevraagd).toMatchObject({ grant_type: 'refresh_token', refresh_token: 'ververs-1' });
  expect(t.headers.get('access-control-allow-origin')).toBe(APP);

  antwoord = [500, {}];   // storing bij Google is geen uitlog, een ingetrokken toegang wel
  expect((await token(hash.get('s'))).status).toBe(502);
  antwoord = [400, { error: 'invalid_grant' }];
  expect((await token(hash.get('s'))).status).toBe(401);
});

test('app op twee adressen: terug naar het adres waar de inlog begon, een vreemd adres telt niet', async () => {
  const goed = [200, { access_token: 'a', refresh_token: 'r', scope: SCOPE }];
  const { terug, hash } = await inloggen(goed, '&app=' + encodeURIComponent(APP2));
  expect(terug.origin).toBe(APP2);
  antwoord = [200, { access_token: 'vers', expires_in: 3599 }];
  for (const o of [APP, APP2]) {   // een sessie van het ene adres werkt ook op het andere
    const t = await token(hash.get('s'), o);
    expect(t.status).toBe(200);
    expect(t.headers.get('access-control-allow-origin')).toBe(o);
  }
  expect((await inloggen(goed, '&app=https://kwaad.test')).terug.origin).toBe(APP);
});

test('misbruik wordt geweigerd', async () => {
  const { url, hash } = await inloggen([200, { access_token: 'a', refresh_token: 'r', scope: SCOPE }]);
  expect((await token(hash.get('s'), 'https://kwaad.test')).status).toBe(403);
  expect((await token('A'.repeat(80))).status).toBe(401);
  expect((await token(undefined)).status).toBe(401);
  expect((await token(url.searchParams.get('state'))).status).toBe(401);
  expect((await get('?state=x&code=y')).headers.get('location')).toBe(APP + '/?login=mislukt');
  expect((await get('?start=')).headers.get('location')).toBe(APP + '/?login=mislukt');
  const vreemd = await fetch(SERVER + '?token', { method: 'OPTIONS', headers: { Origin: 'https://kwaad.test' } });
  expect(vreemd.status).toBe(403);
  expect(vreemd.headers.get('access-control-allow-origin')).toBeNull();
});

test('zonder toestemming voor Drive of zonder vernieuwingssleutel geen sessie', async () => {
  expect((await inloggen([200, { access_token: 'a', refresh_token: 'r', scope: 'openid' }])).terug.href).toBe(APP + '/?login=toestemming');
  expect((await inloggen([200, { access_token: 'a', scope: SCOPE }])).terug.href).toBe(APP + '/?login=mislukt');
});

test('zolang het geheim niet is ingevuld meldt de server dat hij niet klaar is', async () => {
  config('PLAK_HIER_HET_CLIENT_SECRET');
  expect((await get('?status')).status).toBe(503);
  expect((await get('?start=' + KENMERK)).status).toBe(503);
});
