// Vegen om van baby te wisselen, met echte aanraakgebaren via Chromium (dus inclusief scrollen door de browser).
const { test, expect } = require('@playwright/test');
const { DAY, seedLog, openApp } = require('./helpers');

test.use({ hasTouch: true, isMobile: true });

function drieling() {
  const storage = seedLog({ dagenOud: 10 });
  const cache = JSON.parse(storage['kh.cache.test-logboek']);
  const geboortemoment = new Date(Date.now() - 10 * DAY).toISOString();
  for (const [babyId, naam] of [['b2', 'Sem'], ['b3', 'Lot']])
    cache.babies.push({ babyId, naam, geboortemoment, geboortegewicht: 3200, lengte: 49, geslacht: 'm', zwangerschap: '' });
  cache.babyRows = 3;
  storage['kh.cache.test-logboek'] = JSON.stringify(cache);
  return storage;
}

async function sleepVinger(page, [x1, y1], [x2, y2], { halverwege } = {}) {
  const cdp = await page.context().newCDPSession(page);
  const stuur = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  await stuur('touchStart', x1, y1);
  for (let i = 1; i <= 8; i++) {
    await stuur('touchMove', x1 + (x2 - x1) * i / 8, y1 + (y2 - y1) * i / 8);
    if (i === 4 && halverwege) await halverwege();
  }
  await stuur('touchEnd');
  await cdp.detach();
}
const links = (page, opts) => sleepVinger(page, [300, 500], [120, 510], opts);
const rechts = (page, opts) => sleepVinger(page, [120, 500], [300, 510], opts);
const actief = page => page.locator('#babybar button.active');
const naarTab = (page, view) => page.locator(`button[data-view="${view}"]`).click();

test('naar links vegen gaat naar de volgende baby, naar rechts terug, en niet rond', async ({ page }) => {
  const errors = await openApp(page, drieling());
  await rechts(page);
  await expect(actief(page)).toHaveText('Noor');
  await links(page);
  await expect(actief(page)).toHaveText('Sem');
  await expect(page.locator('#babyline')).toContainText('Sem');
  await expect(page.locator('#veegnaam')).toHaveText('Sem');
  await links(page);
  await expect(actief(page)).toHaveText('Lot');
  await links(page);
  await expect(actief(page)).toHaveText('Lot');
  await rechts(page);
  await expect(actief(page)).toHaveText('Sem');
  // alles staat weer op zijn plek en er is niets per ongeluk geregistreerd
  await expect(page.locator('#veegnaam')).toBeHidden();
  await expect(page.locator('body')).not.toHaveClass(/veegt/);
  expect(await page.evaluate(() => [$('view').style.transform, S.log.length, $('dlg').open])).toEqual(['', 0, false]);
  expect(errors).toEqual([]);
});

test('vegen werkt ook op Tijdlijn en Groei, niet op Moeder en Instellingen', async ({ page }) => {
  await openApp(page, drieling());
  for (const [view, naam] of [['tijdlijn', 'Sem'], ['groei', 'Lot']]) {
    await naarTab(page, view);
    await links(page);
    await expect(actief(page)).toHaveText(naam);
  }
  for (const view of ['moeder', 'instellingen']) {
    await naarTab(page, view);
    await rechts(page);
    await expect(actief(page)).toHaveText('Lot');
  }
});

test('scrollen, een korte veeg, de schermrand en een open formulier wisselen niet', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 500 });
  await openApp(page, drieling());
  await sleepVinger(page, [250, 400], [170, 200]);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(50);
  await sleepVinger(page, [250, 300], [210, 300]);
  await sleepVinger(page, [408, 300], [150, 300]);
  await expect(actief(page)).toHaveText('Noor');
  await page.evaluate(() => { scrollTo(0, 0); onQuick('fles'); });
  await expect(page.locator('#dlg')).toBeVisible();
  await sleepVinger(page, [300, 250], [120, 255]);
  await expect(actief(page)).toHaveText('Noor');
});

test('vegen gaat goed als het scherm intussen ververst', async ({ page }) => {
  await openApp(page, drieling());
  await links(page, { halverwege: () => page.evaluate(() => render()) });
  await expect(actief(page)).toHaveText('Sem');
  expect(await page.evaluate(() => $('view').style.transform)).toBe('');
});

test('met één baby doet vegen niets', async ({ page }) => {
  const errors = await openApp(page);
  await links(page);
  await expect(page.locator('#babyline')).toContainText('Noor');
  await expect(page.locator('#veegnaam')).toBeHidden();
  expect(errors).toEqual([]);
});
