const { test, expect } = require('@playwright/test');
const { openApp, seedLog } = require('./helpers');

const bar = page => page.locator('#installbar');
// Chrome stuurt deze gebeurtenis zelf als de app te installeren is; hier bootsen we hem na.
const biedAan = (page, outcome = 'accepted') => page.evaluate(o => {
  const ev = new Event('beforeinstallprompt', { cancelable: true });
  ev.prompt = () => { window.gevraagd = (window.gevraagd || 0) + 1; };
  ev.userChoice = Promise.resolve({ outcome: o });
  window.dispatchEvent(ev);
}, outcome);

test('installatiebanner verschijnt bij eerste gebruik en blijft weg na wegklikken', async ({ page }) => {
  const errors = await openApp(page, {});
  await expect(bar(page)).toBeHidden();   // zolang de browser niets aanbiedt
  await biedAan(page);
  await expect(bar(page)).toContainText('Installeer Kraamhulp als app');
  await bar(page).getByRole('button', { name: 'Banner sluiten' }).click();
  await expect(bar(page)).toBeHidden();
  await page.reload();
  await biedAan(page);
  await expect(page.locator('.cta')).toBeVisible();
  await expect(bar(page)).toBeHidden();
  expect(errors).toEqual([]);
});

test('Installeren opent de vraag van de browser en daarna verdwijnt de banner', async ({ page }) => {
  const errors = await openApp(page);
  await biedAan(page);
  await expect(bar(page)).toBeVisible();
  await page.locator('#nav button[data-view="groei"]').click();
  await expect(bar(page)).toBeHidden();   // alleen op Vandaag
  await page.locator('#nav button[data-view="vandaag"]').click();
  await bar(page).getByRole('button', { name: 'Installeren' }).click();
  await expect(page.locator('#toast')).toContainText('wordt geïnstalleerd');
  await expect(bar(page)).toBeHidden();
  expect(await page.evaluate(() => window.gevraagd)).toBe(1);
  expect(errors).toEqual([]);
});

test('na wegklikken kan installeren nog via Instellingen', async ({ page }) => {
  await openApp(page, { ...seedLog(), 'kh.installWeg': '1' });
  await biedAan(page);
  await expect(bar(page)).toBeHidden();
  await page.locator('#nav button[data-view="instellingen"]').click();
  await page.locator('summary', { hasText: 'App installeren' }).click();
  await page.getByRole('button', { name: 'Installeren', exact: true }).click();
  expect(await page.evaluate(() => window.gevraagd)).toBe(1);
});

test('in de geïnstalleerde app is er geen banner', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
  await openApp(page);
  await biedAan(page);
  await expect(page.locator('#babyline')).toContainText('Noor');
  await expect(bar(page)).toBeHidden();
});

test.describe('iPhone', () => {
  test.use({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });
  test('banner legt Zet op beginscherm uit', async ({ page }) => {
    await openApp(page, {});
    await expect(bar(page)).toContainText('Zet op beginscherm');
    await expect(bar(page).getByRole('button', { name: 'Installeren' })).toHaveCount(0);
  });
});
