// Balkje boven het temperatuurveld: laag, normaal, iets hoog en koorts, met dezelfde grenzen als de waarschuwingen.
const { test, expect } = require('@playwright/test');
const { seedLog, openApp } = require('./helpers');

const balk = page => page.locator('#dlg .tempbalk');
const veld = page => page.locator('#dlg').getByLabel(/Temperatuur/);
// Boven welk vak staat het streepje?
const vak = page => balk(page).evaluate(el => {
  const m = parseFloat(el.querySelector('.baan b').style.left) / 100, r = el.querySelector('.baan').getBoundingClientRect(), x = r.left + m * r.width;
  return [...el.querySelectorAll('.baan i')].find(i => { const v = i.getBoundingClientRect(); return x >= v.left - 2 && x <= v.right + 2; }).className;
});

test('balkje beweegt mee met de ingevulde temperatuur', async ({ page }) => {
  const errors = await openApp(page);
  await page.evaluate(() => onQuick('temp'));
  await expect(balk(page).getByRole('status')).toHaveText('Normaal is 36,5 tot 37,5 °C');
  await expect(balk(page).locator('.baan b')).toBeHidden();
  for (const [t, zone, tekst] of [['35,9', 'laag', 'laag'], ['36,5', null, 'normaal'], ['37,0', 'normaal', 'normaal'], ['37,5', null, 'normaal'],
    ['37,8', 'hoog', 'iets hoog'], ['38', null, 'koorts'], ['39,2', 'koorts', 'koorts'], ['42', 'koorts', 'koorts']]) {
    await veld(page).fill(t);
    await expect(balk(page).getByRole('status')).toContainText(`°C: ${tekst}`);
    if (zone) expect(await vak(page)).toBe(zone);
  }
  await expect(balk(page)).toContainText('Neem direct contact op');
  // half ingevuld of onmogelijk: geen oordeel
  for (const t of ['3', '368', '']) {
    await veld(page).fill(t);
    await expect(balk(page).locator('.baan b')).toBeHidden();
  }
  expect(errors).toEqual([]);
});

test('balkje volgt de grenzen van Instellingen en staat ook bij bewerken', async ({ page }) => {
  const nu = new Date().toISOString(), opslag = seedLog({ log: [
    { id: 't1', tijdstip: nu, babyId: 'b1', type: 'temp', waarde: 36.2, eenheid: '°C', details: {}, notitie: '', door: 'Testouder', aangemaakt: nu, status: 'actief' }] });
  const log = JSON.parse(opslag['kh.cache.test-logboek']);
  log.set = { tempMin: 36, tempMax: 38.2 };
  opslag['kh.cache.test-logboek'] = JSON.stringify(log);
  const errors = await openApp(page, opslag);
  await page.evaluate(() => openEdit(S.log.find(e => e.id === 't1')));
  await expect(balk(page).getByRole('status')).toHaveText('36,2 °C: normaal');
  // vanaf 38 °C is het altijd koorts, ook met een hogere bovengrens
  await expect(balk(page).locator('.baan .hoog')).toHaveCount(0);
  await page.locator('#dlg').getByLabel('Waarde (°C)').fill('38,1');
  await expect(balk(page).getByRole('status')).toContainText('38,1 °C: koorts');
  expect(errors).toEqual([]);
});

test('balkje bij Herstel moeder heeft eigen grenzen, los van die van de baby', async ({ page }) => {
  const errors = await openApp(page);
  await page.evaluate(() => onQuick('herstel'));
  const status = balk(page).getByRole('status');
  await expect(status).toHaveText('Normaal is 35 tot 37,5 °C');
  // 36,2 is voor de baby laag, voor de moeder normaal
  for (const [t, tekst] of [['34,6', 'laag'], ['36,2', 'normaal'], ['37,8', 'iets hoog'], ['38', 'koorts']]) {
    await veld(page).fill(t);
    await expect(status).toContainText(`°C: ${tekst}`);
  }
  await expect(status).toContainText('Neem contact op met je verloskundige of huisarts');
  expect(errors).toEqual([]);
});

// Grafiek: alleen als er iets te volgen is. metingen: [uren geleden, temperatuur]
const met = (metingen, opties = {}, moeder = false) => seedLog({ dagenOud: 60, ...opties, log: metingen.map(([uur, t], i) => {
  const tijd = new Date(Date.now() - uur * 36e5).toISOString();
  return { id: 'm' + i, tijdstip: tijd, babyId: moeder ? 'moeder' : 'b1', type: moeder ? 'herstel' : 'temp', waarde: t, eenheid: '°C',
    details: moeder ? { temp: t } : {}, notitie: '', door: 'Testouder', aangemaakt: tijd, status: 'actief' };
}).sort((a, b) => b.tijdstip.localeCompare(a.tijdstip)) });
const grafiek = page => page.locator('#tempverloop');

for (const [naam, metingen, opties, stippen] of [
  ['weinig gemeten en normaal', [[2, 36.9], [80, 37], [200, 36.8]], {}, 0],
  ['eerste afwijkende meting, nog niets te vergelijken', [[1, 38.2], [200, 36.8]], {}, 0],
  ['koorts, met de meting van de dag ervoor', [[1, 38.2], [4, 38.6], [20, 37], [200, 36.8]], {}, 3],
  ['te laag', [[1, 36.1], [5, 36.8]], {}, 2],
  ['weer normaal, maar nog geen 2 dagen', [[3, 37], [40, 38.4], [44, 38.1]], {}, 3],
  ['al 2 dagen normaal', [[3, 37], [30, 37.1], [50, 38.4]], {}, 0],
  ['opeens vaker gemeten', [[1, 37.1], [6, 37.2], [12, 37], [150, 36.9]], {}, 3],
  ['altijd al vaak gemeten', Array.from({ length: 24 }, (_, i) => [i * 8 + 1, 37]), {}, 0],
  ['kraamtijd: vaak meten is gewoon', [[1, 37.1], [6, 37.2], [12, 37]], { dagenOud: 3 }, 0],
]) test(`temperatuurgrafiek: ${naam}`, async ({ page }) => {
  const errors = await openApp(page, met(metingen, opties));
  await expect(page.locator('#view .card').first()).toBeVisible();
  await expect(grafiek(page)).toHaveCount(stippen ? 1 : 0);
  await expect(grafiek(page).locator('.g-dot')).toHaveCount(stippen);
  expect(errors).toEqual([]);
});

test('temperatuurgrafiek: tikken toont de meting, verwijderde metingen tellen niet mee', async ({ page }) => {
  const errors = await openApp(page, met([[1, 38.2], [4, 38.6], [20, 37]]));
  await expect(grafiek(page)).toContainText('38,2 °C · 1u 0m geleden · hoogste 38,6 °C');
  await grafiek(page).locator('.g-dot').nth(1).click();
  await expect(grafiek(page).locator('.readout')).toContainText('38,6 °C · koorts');
  await page.evaluate(() => { S.log.filter(e => e.waarde > 38).forEach(e => { e.status = 'verwijderd'; }); render(); });
  await expect(grafiek(page)).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('temperatuurgrafiek van de moeder staat alleen op Moeder', async ({ page }) => {
  // 36,1 is voor de moeder normaal
  const errors = await openApp(page, met([[1, 38.3], [9, 37.9], [20, 36.1]], {}, true));
  await expect(page.locator('#view .card').first()).toBeVisible();
  await expect(grafiek(page)).toHaveCount(0);
  await page.locator('#nav [data-view="moeder"]').click();
  await expect(grafiek(page).locator('.g-dot')).toHaveCount(3);
  await expect(grafiek(page)).not.toContainText('laagste');
  await grafiek(page).getByRole('button', { name: '+ Meting' }).click();
  await expect(page.locator('#dlg')).toContainText('Herstel');
  expect(errors).toEqual([]);
});

test('Grafieken: temperatuur van alle baby’s op één tijdlijn, met wie wanneer verhoging had', async ({ page }) => {
  const opslag = met([[24 * 2, 37], [24 * 6, 38.4], [24 * 7, 37.9], [24 * 50, 38.1]]), log = JSON.parse(opslag['kh.cache.test-logboek']);
  log.babies.push({ ...log.babies[0], babyId: 'b2', naam: 'Tim' });
  log.log.push(...[[24 * 9, 38.8], [24 * 11, 37]].map(([uur, t], i) => { const tijd = new Date(Date.now() - uur * 36e5).toISOString();
    return { ...log.log[0], id: 't' + i, babyId: 'b2', waarde: t, tijdstip: tijd, aangemaakt: tijd }; }));
  log.log.sort((a, b) => b.tijdstip.localeCompare(a.tijdstip));
  opslag['kh.cache.test-logboek'] = JSON.stringify(log);
  const errors = await openApp(page, opslag);
  await page.evaluate(() => goGraf('temperatuur'));
  const kaart = page.locator('[data-graf="temperatuur"]');
  await expect(kaart.locator('.g-dot.k0')).toHaveCount(3);
  await expect(kaart.locator('.g-dot.k1')).toHaveCount(2);
  // Tim eerst, daarna Noor
  await expect(kaart.locator('.line').filter({ hasText: 'hoogste' })).toHaveText([/^Tim: .*38,8 °C$/, /^Noor: .* tot .*38,4 °C$/]);
  await kaart.locator('.g-dot.k1').last().click();
  expect(await kaart.locator('.g-dot.vaag').evaluateAll(l => l.every(d => d.classList.contains('k0')) && l.length)).toBe(3);   // de andere baby vager
  await expect(kaart.locator('.readout')).toContainText('Tim 38,8 °C · koorts');
  await kaart.getByRole('button', { name: 'Alles' }).click();
  await expect(kaart.locator('.g-dot')).toHaveCount(6);
  expect(errors).toEqual([]);
});

test('Grafieken: temperatuur bij één baby, en niet zonder metingen', async ({ page }) => {
  const errors = await openApp(page, met([[24 * 45, 37]]));
  await page.evaluate(() => goGraf('temperatuur'));
  const kaart = page.locator('[data-graf="temperatuur"]');
  await expect(kaart.getByRole('button', { name: '3 maanden' })).toHaveClass('active');   // niets in de laatste 30 dagen
  await expect(kaart).toContainText('Geen verhoging in deze periode');
  await kaart.getByRole('button', { name: '1 week' }).click();
  await expect(kaart).toContainText('Geen metingen in deze periode');
  await page.evaluate(() => { S.log = []; render(); });
  await expect(kaart).toHaveCount(0);
  expect(errors).toEqual([]);
});
