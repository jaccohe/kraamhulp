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
