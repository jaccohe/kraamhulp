// De echte inlogserver/api/index.mjs, met een nagebootst Google.
const { test, expect } = require('@playwright/test');

const APP = 'https://kraamhulp.online', SERVER = 'https://inlog.test/api', SCOPE = 'https://www.googleapis.com/auth/drive.file';
const env = { GOOGLE_CLIENT_SECRET: 'geheim' }, KENMERK = 'kenmerk-1234567890';
const echteFetch = globalThis.fetch;
let worker, antwoord, gevraagd;

test.beforeAll(async () => {
  worker = (await import('../inlogserver/api/index.mjs')).default;
  globalThis.fetch = async (url, opts) => {
    expect(url).toBe('https://oauth2.googleapis.com/token');
    gevraagd = Object.fromEntries(opts.body);
    return Response.json(antwoord[1], { status: antwoord[0] });
  };
});
test.afterAll(() => { globalThis.fetch = echteFetch; });

const get = (q, e = env) => worker.fetch(new Request(SERVER + q), e);
const token = (sessie, origin = APP) => worker.fetch(new Request(SERVER + '?token', { method: 'POST', headers: { Origin: origin }, body: JSON.stringify({ sessie }) }), env);
async function inloggen(a) {
  const url = new URL((await get('?start=' + KENMERK)).headers.get('location'));
  antwoord = a;
  const terug = new URL((await get(`?state=${url.searchParams.get('state')}&code=abc`)).headers.get('location'));
  return { url, terug, hash: new URLSearchParams(terug.hash.slice(1)) };
}

test('inloggen en vernieuwen', async () => {
  const { url, terug, hash } = await inloggen([200, { access_token: 'a', refresh_token: 'ververs-1', scope: SCOPE }]);
  expect(Object.fromEntries(url.searchParams)).toMatchObject({ access_type: 'offline', redirect_uri: SERVER, scope: SCOPE });
  expect(url.searchParams.get('prompt')).toContain('consent');
  expect(terug.origin + terug.search).toBe(APP + '?login=ok');
  expect(gevraagd).toMatchObject({ grant_type: 'authorization_code', code: 'abc', client_secret: 'geheim', redirect_uri: SERVER });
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

test('misbruik wordt geweigerd', async () => {
  const { url, hash } = await inloggen([200, { access_token: 'a', refresh_token: 'r', scope: SCOPE }]);
  expect((await token(hash.get('s'), 'https://kwaad.test')).status).toBe(403);
  expect((await token('A'.repeat(80))).status).toBe(401);
  expect((await token(url.searchParams.get('state'))).status).toBe(401);
  expect((await get('?state=x&code=y')).headers.get('location')).toBe(APP + '/?login=mislukt');
  expect((await get('?start=')).headers.get('location')).toBe(APP + '/?login=mislukt');
  const vreemd = await worker.fetch(new Request(SERVER + '?token', { method: 'OPTIONS', headers: { Origin: 'https://kwaad.test' } }), env);
  expect(vreemd.status).toBe(403);
  expect(vreemd.headers.get('access-control-allow-origin')).toBeNull();
});

test('zonder toestemming voor Drive of zonder vernieuwingssleutel geen sessie', async () => {
  expect((await inloggen([200, { access_token: 'a', refresh_token: 'r', scope: 'openid' }])).terug.href).toBe(APP + '/?login=toestemming');
  expect((await inloggen([200, { access_token: 'a', scope: SCOPE }])).terug.href).toBe(APP + '/?login=mislukt');
});

test('zonder geheim meldt de server dat hij niet klaar is', async () => {
  expect((await get('?status', {})).status).toBe(503);
  expect((await get('', {})).status).toBe(503);
  expect((await get('?start=' + KENMERK, {})).status).toBe(503);
  expect(await (await get('')).text()).toContain(SERVER);
});
