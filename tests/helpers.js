// Gedeelde opzet: Google blokkeren en een logboek met één baby klaarzetten op het apparaat.
const DAY = 864e5;

function seedLog({ dagenOud = 5, log = [] } = {}) {
  return {
    'kh.sheetId': 'test-logboek',
    'kh.naam': 'Testouder',
    'kh.babyId': 'b1',
    'kh.cache.test-logboek': JSON.stringify({
      log,
      babies: [{ babyId: 'b1', naam: 'Noor', geboortemoment: new Date(Date.now() - dagenOud * DAY).toISOString(),
                 geboortegewicht: 3400, lengte: 50, geslacht: 'v', zwangerschap: '' }],
      babyRows: 1, set: {}, sheetName: 'Test logboek', canEdit: true, t: Date.now(),
    }),
  };
}

async function openApp(page, storage = seedLog(), { eigenLogin = false } = {}) {
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  await page.route(/accounts\.google\.com|apis\.google\.com/, route => route.abort());
  // Geen inlogserver, tenzij de test er zelf een nabootst (login.spec.js)
  if (!eigenLogin) await page.route('https://login.kraamhulp.online/**', route => route.abort());
  // Alleen bij de eerste keer laden vullen, zodat herladen de wachtrij niet wist
  await page.addInitScript(items => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.clear();
    for (const [k, v] of Object.entries(items)) localStorage.setItem(k, v);
  }, storage);
  await page.goto('/index.html');
  return errors;
}

const queued = page => page.evaluate(() => JSON.parse(localStorage.getItem('kh.queue.test-logboek') || '[]'));

module.exports = { DAY, seedLog, openApp, queued };
