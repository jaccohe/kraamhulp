// Stand Zwanger: vóór de geboorte alleen weken, groei, weeën, vliezen en bellen; na de geboorte de gewone app.
const { test, expect } = require('@playwright/test');
const { DAY, openApp, queued } = require('./helpers');

const MIN = 6e4;
const datum = dagen => { const d = new Date(Date.now() + dagen * DAY); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
let nr = 0;
const zw = (type, minGeleden, waarde = '', details = {}, status = 'actief') => { const t = new Date(Date.now() - minGeleden * MIN).toISOString();
  return { id: 'z' + ++nr, tijdstip: t, babyId: 'zwanger', type, waarde, eenheid: '', details, notitie: '', door: 'Testouder', aangemaakt: t, status }; };
const opslag = ({ over = 28, set = {}, log = [], canEdit = true } = {}) => ({
  'kh.sheetId': 'test-logboek', 'kh.naam': 'Testouder',
  'kh.cache.test-logboek': JSON.stringify({ log, babies: [], babyRows: 0, set: over == null ? {} : { uitgerekend: datum(over), ...set }, sheetName: 'Test', canEdit, t: Date.now() }),
});
// Google Sheets nadoen voor wat niet via de wachtrij gaat
const zonderGoogle = page => page.evaluate(() => { window.gestuurd = []; api = async (url, o) => { gestuurd.push([decodeURIComponent(url), o?.body]); return {}; }; });
const kaart = (page, kop) => page.locator('#view .card').filter({ has: page.locator('h2', { hasText: new RegExp(`^${kop}$`) }) });

test('leeg logboek: Nog zwanger zet de stand aan', async ({ page }) => {
  const errors = await openApp(page, opslag({ over: null }));
  await zonderGoogle(page);
  await page.getByRole('button', { name: 'Nog zwanger' }).click();
  await page.getByRole('button', { name: 'Opslaan' }).click();
  await expect(page.locator('#toast')).toContainText('Controleer de uitgerekende datum');
  await page.getByLabel('Uitgerekende datum').fill(datum(26));
  await page.getByRole('button', { name: 'Opslaan' }).click();
  await expect(page.locator('#babyline')).toHaveText('36 weken en 2 dagen zwanger');
  await expect(kaart(page, 'Zwanger')).toContainText('nog 26 dagen');
  await expect(kaart(page, 'Groei')).toContainText('Gemiddeld bij 36 weken');
  await expect(kaart(page, 'Groei')).toContainText('ongeveer 2,7 kg');
  await expect(kaart(page, 'Groei')).toContainText('tussen 2,4 kg en 3,2 kg');
  await expect(page.locator('#nav')).toBeHidden();
  expect(await page.evaluate(() => JSON.parse(gestuurd[0][1]).values.find(r => r[0] === 'uitgerekend')[1])).toBe(datum(26));
  // Instellingen heeft geen babyonderdelen, en je kunt terug
  await page.locator('#gear').click();
  await expect(page.locator('summary', { hasText: 'Tijd tussen voedingen' })).toHaveCount(0);
  await page.getByRole('button', { name: '‹ Terug' }).click();
  await expect(kaart(page, 'Weeën')).toBeVisible();
  expect(errors).toEqual([]);
});

test('weeëntimer: starten, stoppen, dubbele tik en verwijderen', async ({ page }) => {
  await page.clock.install();
  const errors = await openApp(page, opslag({ over: 5 }));
  const knop = page.locator('.weeknop');
  await knop.click();
  await expect(knop).toHaveText('Wee is voorbij');
  await knop.click();   // dubbele tik telt niet
  await expect(knop).toHaveText('Wee is voorbij');
  await page.reload();   // de timer loopt door als de app dicht is geweest
  await page.clock.runFor(50000);
  await knop.click();
  await expect(knop).toHaveText('Wee begint');
  const w = await page.evaluate(() => S.log[0]);
  expect(w.status).toBe('actief'); expect(w.babyId).toBe('zwanger');
  expect(w.waarde).toBeGreaterThanOrEqual(49); expect(w.waarde).toBeLessThan(60);
  expect((await queued(page)).map(q => q.tab)).toEqual(['Log', 'Bewerkingen']);
  // vergeten te stoppen: de app vraagt hoelang het duurde
  await page.clock.runFor(5000);
  await knop.click();
  await page.clock.runFor(6 * MIN);
  await knop.click();
  await page.getByLabel('Duur in seconden').fill('65');
  await page.getByRole('button', { name: 'Opslaan' }).click();
  await expect(kaart(page, 'Weeën').locator('li').first()).toContainText('1 min 05');
  await page.clock.runFor(5000);
  await knop.click();
  await page.getByRole('button', { name: 'Toch geen wee' }).click();
  await expect(kaart(page, 'Weeën').locator('li')).toHaveCount(2);
  expect(errors).toEqual([]);
});

test('gemiddelden van het afgelopen uur en of ze sneller komen', async ({ page }) => {
  const t = [[200, 90], [70, 40], [60, 40], [50, 40], [40, 50], [35, 50], [30, 60], [25, 60]];
  const errors = await openApp(page, opslag({ over: 5, log: t.map(([m, s]) => zw('wee', m, s)) }));
  const s = await page.evaluate(() => weeStats());
  expect(s.n).toBe(5);   // precies een uur geleden telt niet meer mee
  expect(s.duur).toBe(52);
  expect(Math.round(s.tussen)).toBe(375);
  await expect(kaart(page, 'Weeën')).toContainText('eerst om de 10 minuten, nu om de 5');
  await expect(page.locator('.signal.danger')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('direct bellen: kleur van het vruchtwater en vóór 37 weken', async ({ page }) => {
  const errors = await openApp(page, opslag({ over: 5, set: { belNummer: '06-1234 5678', belWie: 'ziekenhuis' } }));
  const invullen = async kleur => {
    await page.getByLabel('Kleur van het vruchtwater').selectOption(kleur);
    await page.getByRole('button', { name: 'Opslaan' }).click();
  };
  await page.getByRole('button', { name: 'Vliezen zijn gebroken' }).click();
  await invullen('helder');
  await expect(kaart(page, 'Vliezen gebroken')).toContainText('nog niet ingedaald');
  await expect(page.locator('.signal.danger')).toHaveCount(0);
  await kaart(page, 'Vliezen gebroken').locator('li').click();
  await invullen('groen');
  await expect(page.locator('.signal.danger')).toContainText('Bel het ziekenhuis direct');
  await expect(page.locator('a.knop').first()).toHaveAttribute('href', 'tel:0612345678');
  // vóór 37 weken: altijd bellen, ook bij helder vruchtwater en bij weeën
  await page.evaluate(([d]) => { S.set.uitgerekend = d; S.log = []; render(); }, [datum(22)]);
  await expect(page.locator('.signal.danger')).toHaveCount(0);
  await page.locator('.weeknop').click();
  await expect(page.locator('.signal.danger')).toContainText('Weeën vóór 37 weken');
  await page.evaluate(([d]) => { S.set.uitgerekend = d; render(); }, [datum(21)]);
  await expect(page.locator('.signal.danger')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('drieling: echo per baby, geen gemiddelde, en in één keer geboren', async ({ page }) => {
  const errors = await openApp(page, opslag({ over: 42, set: { zwAantal: '3', zwNamen: 'Fien, Mees' }, log: [zw('wee', 3, '', {}, 'lopend')] }));
  await zonderGoogle(page);
  await expect(kaart(page, 'Groei')).not.toContainText('ongeveer');
  await page.getByRole('button', { name: 'Gewicht van de echo invullen' }).click();
  await expect(page.getByLabel('Welke baby?').locator('option')).toHaveText(['Fien', 'Mees', 'Baby C']);
  await page.getByLabel('Welke baby?').selectOption('2');
  await page.getByLabel('Gewicht (gram)').fill('1850');
  await page.getByRole('button', { name: 'Opslaan' }).click();
  await expect(kaart(page, 'Groei')).toContainText('Baby C: 1.850 gram');
  await expect(kaart(page, 'Groei')).toContainText('15 tot 20% afwijken');
  await page.getByRole('button', { name: 'De baby’s zijn geboren' }).click();
  await page.getByRole('button', { name: 'Opslaan' }).click();
  await expect(page.locator('#toast')).toContainText('naam van Baby C');
  await page.getByLabel('Naam').nth(2).fill('Saar');
  await page.getByLabel('Geboortegewicht').first().fill('1900');
  await page.getByRole('button', { name: 'Opslaan' }).click();
  await expect(page.locator('#babybar button')).toHaveText(['Fien', 'Mees', 'Saar']);
  await expect(page.locator('#nav')).toBeVisible();
  await expect(page.locator('.timer')).toHaveCount(0);
  expect(await page.evaluate(() => S.babies.map(b => [b.zwangerschap, b.geboortegewicht]))).toEqual([[34, 1900], [34, ''], [34, '']]);
  // het echogewicht staat niet in de groeigrafiek, wel terug te lezen bij Moeder
  expect(await page.evaluate(() => S.babies.flatMap(b => growthPoints(b, 'wgt')).length)).toBe(1);
  await page.locator('[data-view="moeder"]').click();
  await page.locator('summary', { hasText: 'Zwangerschap en bevalling' }).click();
  await expect(page.locator('#view')).toContainText('Echo Baby C · ongeveer 1.850 g');
  expect(errors).toEqual([]);
});

test('geboorte van één baby, met ongedaan maken', async ({ page }) => {
  const errors = await openApp(page, opslag({ over: -2, set: { zwNamen: 'Noor' } }));
  await zonderGoogle(page);
  await expect(kaart(page, 'Zwanger')).toContainText('2 dagen geleden');
  await page.getByRole('button', { name: 'Baby is geboren' }).click();
  await page.getByRole('button', { name: 'Opslaan' }).click();
  await expect(page.locator('#babyline')).toContainText('Noor');
  await expect(page.locator('.quick button[data-q="borst"]')).toBeVisible();
  expect(await page.evaluate(() => S.babies[0].zwangerschap)).toBe('');
  await page.locator('#toast button').click();
  await expect(kaart(page, 'Zwanger')).toBeVisible();
  expect(errors).toEqual([]);
});

test('meelezer ziet weken en groei, niet de weeën', async ({ page }) => {
  const errors = await openApp(page, opslag({ over: 5, canEdit: false, log: [zw('wee', 10, 50), zw('vliezen', 5, '', { kleur: 'groen' })] }));
  await expect(kaart(page, 'Zwanger')).toBeVisible();
  await expect(page.locator('.weeknop, .signal, a.knop')).toHaveCount(0);
  expect(await page.evaluate(() => S.log.length)).toBe(0);
  expect(errors).toEqual([]);
});

test('demo van de zwangerschap', async ({ page }) => {
  const errors = await openApp(page, {});
  await page.goto('/index.html?demo=zwanger');
  await expect(page.locator('#babyline')).toHaveText('38 weken en 3 dagen zwanger');
  await expect(kaart(page, 'Weeën')).toContainText('sneller op elkaar');
  expect(errors).toEqual([]);
});
