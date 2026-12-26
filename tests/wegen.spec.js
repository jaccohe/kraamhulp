// Wegen voor en na de borstvoeding: standaard uit, het verschil in gram is ongeveer het aantal ml.
const { test, expect } = require('@playwright/test');
const { seedLog, openApp, queued } = require('./helpers');

const dlg = page => page.locator('#dlg');
const weging = (id, urenTerug, details, waarde = '') => {
  const t = new Date(Date.now() - urenTerug * 36e5).toISOString();
  return { id, tijdstip: t, babyId: 'b1', type: 'weging', waarde, eenheid: 'ml', details, notitie: '', door: 'Testouder', aangemaakt: t, status: 'actief' };
};
const metWegen = (log = []) => {
  const seed = seedLog({ log }), c = JSON.parse(seed['kh.cache.test-logboek']);
  c.set = { toonWegen: 'ja' };
  seed['kh.cache.test-logboek'] = JSON.stringify(c);
  return seed;
};
const borst = page => page.locator('.quick button[data-q="borst"]').click();

test('wegen staat standaard uit', async ({ page }) => {
  await openApp(page, seedLog({ log: [weging('w', 1, { voor: 3300 })] }));
  await expect(page.getByRole('button', { name: 'Weeg na' })).toHaveCount(0);
  await borst(page);
  await expect(dlg(page).getByRole('button', { name: /Start links/ })).toBeVisible();
  await expect(dlg(page).getByRole('button', { name: /wegen/i })).toHaveCount(0);
});

test('wegen: voor, voeden, na en later aanpassen', async ({ page }) => {
  const errors = await openApp(page, metWegen([weging('oud', 5, { voor: 3300, na: 3350 }, 50)]));
  await borst(page);
  await dlg(page).getByRole('button', { name: /Eerst wegen/ }).click();
  await dlg(page).getByLabel('Gewicht voor (gram)', { exact: true }).fill('3370');
  await dlg(page).getByRole('button', { name: 'Opslaan' }).click();
  await expect(dlg(page)).toContainText('Voor het voeden gewogen: 3.370 g');
  await dlg(page).getByRole('button', { name: /Start links/ }).click();
  await page.reload();   // het gewicht blijft bewaard
  await page.getByRole('button', { name: /Stop$/ }).click();
  await page.getByRole('button', { name: 'Weeg na' }).click();
  const na = dlg(page).getByLabel(/^Na \(gram\)$/);
  await na.fill('3360');
  await expect(dlg(page)).toContainText('Weeg opnieuw');
  await dlg(page).getByRole('button', { name: 'Opslaan' }).click();
  await expect(dlg(page)).toBeVisible();
  await na.fill('3411');
  await dlg(page).getByRole('button', { name: 'Na (gram): meer' }).click();
  await expect(dlg(page)).toContainText('42 ml');
  await expect(dlg(page)).toContainText('92 ml bij 2 gewogen voedingen');
  await dlg(page).getByRole('button', { name: 'Opslaan' }).click();
  await expect(page.locator('#toast')).toContainText('Ongeveer 42 ml');
  await expect(page.getByRole('button', { name: 'Weeg na' })).toHaveCount(0);
  // geen gewichtsregistratie, dus niet in de groeigrafiek
  const rijen = (await queued(page)).flatMap(q => q.rows);
  expect(rijen.some(r => r[3] === 'gewicht')).toBe(false);
  await page.locator('#nav [data-view="tijdlijn"]').click();
  await page.locator('li', { hasText: '3.370 → 3.412 g' }).click();
  await na.fill('3400');
  await dlg(page).getByRole('button', { name: 'Opslaan' }).click();
  await expect(page.locator('#view')).toContainText('ongeveer 30 ml (3.370 → 3.400 g)');
  expect(errors).toEqual([]);
});

test('wegen: een weging van langer dan drie uur geleden staat niet meer open', async ({ page }) => {
  await openApp(page, metWegen([weging('w', 4, { voor: 3300 })]));
  await expect(page.locator('.quick')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Weeg na' })).toHaveCount(0);
});
