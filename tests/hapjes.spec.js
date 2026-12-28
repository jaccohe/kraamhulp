// Hapjes en allergenen: registreren, overzicht bij Groei, reacties en vanaf welke leeftijd.
const { test, expect } = require('@playwright/test');
const { DAY, seedLog, openApp, queued } = require('./helpers');

const dlg = page => page.locator('#dlg');
const hapje = (id, dagen, details) => { const t = new Date(Date.now() - dagen * DAY).toISOString();
  return { id, tijdstip: t, babyId: 'b1', type: 'hapje', waarde: '', eenheid: '', details, notitie: '', door: 'Testouder', aangemaakt: t, status: 'actief' }; };
const knop = page => page.locator('.quick button[data-q="hapje"]');
const chip = (page, naam) => dlg(page).getByRole('button', { name: naam, exact: true });
const meer = page => dlg(page).locator('.meervelden summary').click();
const opslaan = page => dlg(page).getByRole('button', { name: 'Opslaan' }).click();
const naarHapjes = async page => { await page.locator('#nav [data-view="groei"]').click(); await page.getByRole('button', { name: 'Hapjes', exact: true }).click(); };
const kaart = (page, titel) => page.locator('section.card', { has: page.locator('h2', { hasText: new RegExp(`^${titel}$`) }) });

test('hapje registreren: allergeen herkend, mijlpaal aangeboden en overzicht bij Groei', async ({ page }) => {
  const errors = await openApp(page, seedLog({ dagenOud: 160 }));
  await knop(page).click();
  await opslaan(page);
  await expect(page.locator('#toast')).toContainText('Vul in wat je baby at');
  await dlg(page).getByLabel(/^Wat\?/).fill('Banaan, pindakaas');
  await expect(chip(page, 'Pinda')).toBeHidden();   // allergenen staan op de achtergrond
  await expect(dlg(page).locator('.meervelden summary')).toContainText('(pinda)');
  await meer(page);
  await expect(chip(page, 'Pinda')).toHaveAttribute('aria-pressed', 'true');
  await expect(chip(page, 'Melk')).toHaveAttribute('aria-pressed', 'false');
  await dlg(page).getByRole('button', { name: /: Lekker$/ }).click();
  await opslaan(page);
  const rij = (await queued(page)).find(q => q.tab === 'Log').rows[0];
  expect(rij[3]).toBe('hapje');
  expect(JSON.parse(rij[6])).toEqual({ wat: 'Banaan, pindakaas', allergenen: 'pinda', smaak: 'Lekker' });
  await page.locator('#toast button', { hasText: 'Ook als mijlpaal' }).click();
  await expect(dlg(page).locator('h2')).toContainText('Eerste hapje');
  await dlg(page).getByRole('button', { name: 'Vastleggen' }).click();
  await naarHapjes(page);
  await expect(kaart(page, 'Hapjes')).toContainText('2 verschillende soorten');
  await expect(kaart(page, 'Allergenen en reacties').locator('.vit')).toBeHidden();
  await kaart(page, 'Allergenen en reacties').locator('summary').click();
  await expect(kaart(page, 'Allergenen en reacties').locator('.vit')).toContainText('Pinda1×');
  await expect(kaart(page, 'Allergenen en reacties')).toContainText('Nog niet geregistreerd: ei, melk');
  expect(errors).toEqual([]);
});

test('een reactie achteraf toevoegen geeft uitleg, een signaal en later een herinnering', async ({ page }) => {
  const errors = await openApp(page, seedLog({ dagenOud: 200, log: [hapje('h1', 0.02, { wat: 'Roerei', allergenen: 'ei' })] }));
  await naarHapjes(page);
  await kaart(page, 'Hapjes').locator('.hapjerij').click();
  await dlg(page).locator('li').click();
  await chip(page, 'Rode vlekken of bulten').click();
  await expect(dlg(page).locator('.signal')).toContainText('huisarts');
  await chip(page, 'Benauwd, hees of hoesten').click();
  await expect(dlg(page).locator('.signal.danger')).toContainText('Bel direct 112');
  await chip(page, 'Benauwd, hees of hoesten').click();
  await opslaan(page);
  await expect(dlg(page)).toBeHidden();
  await expect(kaart(page, 'Hapjes').locator('.vit', { hasText: 'Roerei' })).toContainText('Reactie');
  await page.locator('#nav [data-view="vandaag"]').click();
  await page.locator('.sigline', { hasText: 'aandachtspunt' }).click();
  await expect(dlg(page)).toContainText('Reactie na Roerei');
  await dlg(page).getByRole('button', { name: 'Sluiten' }).click();
  await knop(page).click();
  await dlg(page).getByLabel(/^Wat\?/).fill('omelet');
  await expect(dlg(page).locator('.signal')).toContainText('was er een reactie na Roerei');
  expect(errors).toEqual([]);
});

test('zelf gekozen allergenen blijven staan als je verder typt', async ({ page }) => {
  await openApp(page, seedLog({ dagenOud: 160 }));
  await knop(page).click();
  const wat = dlg(page).getByLabel(/^Wat\?/);
  await meer(page);
  await wat.fill('yoghurt');
  await chip(page, 'Melk').click();   // uit
  await chip(page, 'Soja').click();   // aan
  await wat.fill('yoghurt, zalm');
  for (const [naam, aan] of [['Melk', 'false'], ['Soja', 'true'], ['Vis', 'true']]) await expect(chip(page, naam)).toHaveAttribute('aria-pressed', aan);
  await wat.fill('honing');
  await expect(dlg(page).locator('.signal')).toContainText('tot 1 jaar');
  await wat.fill('honingmeloen');
  await expect(dlg(page).locator('.signal')).toHaveCount(0);
});

test('allergenen herkennen zonder valse treffers', async ({ page }) => {
  await openApp(page);
  const uit = await page.evaluate(() => Object.fromEntries(['prei', 'pindakaas', 'ei', 'kokosmelk', 'boerenkaas', 'pannenkoek', 'brood met notenpasta', 'nootmuskaat', 'aardbei', 'sojayoghurt', 'boterham', 'hummus', 'havermelk'].map(x => [x, herkenAllergenen(x).join()])));
  expect(uit).toEqual({ prei: '', pindakaas: 'pinda', ei: 'ei', kokosmelk: '', boerenkaas: 'melk', pannenkoek: 'ei,melk,gluten', 'brood met notenpasta': 'gluten,noten',
    nootmuskaat: '', aardbei: '', sojayoghurt: 'soja', boterham: 'gluten', hummus: 'sesam', havermelk: 'gluten' });
});

for (const [dagenOud, log, opVandaag, inMeer] of [[60, [], false, false], [130, [], true, false], [300, [], false, true], [300, [hapje('h1', 2, { wat: 'Peer' })], true, false]])
  test(`knop Hapje bij ${dagenOud} dagen${log.length ? ' met een recent hapje' : ''}`, async ({ page }) => {
    await openApp(page, seedLog({ dagenOud, log }));
    await expect(page.locator('.quick button[data-q="fles"], .quick .meer').first()).toBeVisible();
    await expect(knop(page)).toHaveCount(opVandaag ? 1 : 0);
    await page.locator('.quick .meer').click();
    await expect(dlg(page).getByRole('button', { name: /Hapje/ })).toHaveCount(inMeer ? 1 : 0);
  });

test('hapjes staan in de overdracht en op het afdrukoverzicht, en alles past op een smal scherm', async ({ page }) => {
  const errors = await openApp(page, seedLog({ dagenOud: 200, log: [hapje('h1', 0.05, { wat: 'Zalm <b>x</b>', allergenen: 'vis', reactie: 'overgeven' })] }));
  await page.getByRole('button', { name: /Overdracht/ }).click();
  await dlg(page).getByLabel('Periode').selectOption('4');
  await expect(dlg(page)).toContainText('Zalm');
  await expect(dlg(page)).toContainText('reactie: overgeven');
  await dlg(page).getByRole('button', { name: 'Sluiten' }).click();
  await page.evaluate(() => { window.print = () => {}; printReport(7, 'b1'); });
  await expect(page.locator('#print')).toContainText('Allergenen');
  await expect(page.locator('#print b')).toHaveCount(0);
  await naarHapjes(page);
  await page.setViewportSize({ width: 320, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole('button', { name: /Hapje toevoegen/ }).click();
  await meer(page);
  expect(await dlg(page).locator('.tikrij button').evaluateAll(l => l.filter(b => b.scrollWidth > b.clientWidth + 1).map(b => b.textContent))).toEqual([]);
  expect(errors).toEqual([]);
});
