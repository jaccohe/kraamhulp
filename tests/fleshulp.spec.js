// Fleshulp in het flesformulier: gewicht × ml per kilo ÷ voedingen.
const { test, expect } = require('@playwright/test');
const { DAY, seedLog, openApp, queued } = require('./helpers');

const dlg = page => page.locator('#dlg');
const reg = (id, type, waarde, dagen, extra = {}) => {
  const t = new Date(Date.now() - dagen * DAY).toISOString();
  return { id, tijdstip: t, babyId: 'b1', type, waarde, eenheid: '', details: {}, notitie: '', door: 'Testouder', aangemaakt: t, status: 'actief', ...extra };
};
const openHulp = async page => {
  await page.locator('.quick button[data-q="fles"]').click();
  // het formulier zet na 50 ms de cursor in het eerste veld; een timer die later is gezet en langer duurt, gaat pas daarna af
  await page.evaluate(() => new Promise(r => setTimeout(r, 60)));
  await dlg(page).getByRole('button', { name: /Hoeveel per fles/ }).click();
};
const mlkg = page => dlg(page).getByLabel('Ml per kilo per dag', { exact: true });
const keer = page => dlg(page).getByLabel('Voedingen per dag', { exact: true });

test('fleshulp rekent met de laatste weging en onthoudt de afspraak bij de fles', async ({ page }) => {
  const errors = await openApp(page, seedLog({ log: [reg('w2', 'gewicht', 3400, 1), reg('w1', 'gewicht', 3200, 3)] }));
  await openHulp(page);
  await expect(dlg(page)).toContainText('3.400 gram');
  // ml per kilo begint leeg: geen advies en geen uitkomst; voedingen volgt de ingestelde 3 uur
  await expect(mlkg(page)).toHaveValue('');
  await expect(keer(page)).toHaveValue('8');
  await expect(dlg(page).getByRole('button', { name: 'Ml per kilo per dag: meer' })).toBeDisabled();
  await expect(dlg(page).locator('.uitkomst')).toContainText('met de kraamverzorgende hebt afgesproken');
  await mlkg(page).fill('150');
  await expect(dlg(page).locator('.uitkomst')).toContainText('64 ml');
  await expect(dlg(page).locator('.uitkomst')).toContainText('510 ml per dag');
  await mlkg(page).press('Enter');   // slaat de fles niet op
  await expect(dlg(page)).toBeVisible();
  await dlg(page).getByRole('button', { name: 'Voedingen per dag: minder' }).click();
  await expect(dlg(page).locator('.uitkomst')).toContainText('73 ml');
  await dlg(page).getByRole('button', { name: '73 ml invullen' }).click();
  await expect(dlg(page).getByLabel('Hoeveelheid (ml)')).toHaveValue('73');
  expect(await queued(page)).toHaveLength(0);
  await dlg(page).getByRole('button', { name: 'Opslaan' }).click();
  await expect(page.locator('#toast')).toContainText('Fles opgeslagen');
  const rij = (await queued(page))[0].rows[0];
  expect(rij[4]).toBe(73);
  expect(JSON.parse(rij[6])).toMatchObject({ mlkg: 150, keer: 7 });
  await page.reload();
  await openHulp(page);
  await expect(mlkg(page)).toHaveValue('150');
  await expect(keer(page)).toHaveValue('7');
  expect(errors).toEqual([]);
});

test('fleshulp zonder weging, met foute invoer en per baby', async ({ page }) => {
  const seed = seedLog();
  const cache = JSON.parse(seed['kh.cache.test-logboek']);
  cache.babies.push({ babyId: 'b2', naam: 'Sem', geboortemoment: cache.babies[0].geboortemoment, geboortegewicht: '', lengte: '', geslacht: 'm', zwangerschap: '' });
  seed['kh.cache.test-logboek'] = JSON.stringify(cache);
  const errors = await openApp(page, seed);
  await openHulp(page);
  await expect(dlg(page)).toContainText('Geboortegewicht, want er is nog geen weging');
  await mlkg(page).fill('1500');
  await expect(dlg(page).locator('.uitkomst')).toHaveText('Controleer de ml per kilo.');
  await mlkg(page).fill('150');
  await keer(page).fill('0');
  await expect(dlg(page).locator('.uitkomst')).toContainText('heel aantal voedingen');
  await keer(page).fill('8');
  await dlg(page).getByRole('button', { name: 'Annuleren' }).click();
  await openHulp(page);
  await expect(mlkg(page)).toHaveValue('150');   // ook na annuleren nog ingevuld
  await dlg(page).getByRole('button', { name: 'Annuleren' }).click();
  await page.locator('#babybar').getByRole('button', { name: 'Sem' }).click();
  await openHulp(page);
  await expect(dlg(page)).toContainText('nog geen gewicht bekend');
  await expect(mlkg(page)).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('fleshulp past op een smal scherm, ook in nachtmodus', async ({ page }) => {
  await openApp(page);
  await openHulp(page);
  for (const thema of ['licht', 'nacht']) {
    await page.evaluate(t => setTheme(t), thema);
    await page.setViewportSize({ width: 320, height: 700 });
    expect(await dlg(page).evaluate(d => d.scrollWidth - d.clientWidth), thema).toBeLessThanOrEqual(0);
  }
});
