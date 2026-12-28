// Inzoomen op grafieken, met echte aanraakgebaren via Chromium (dus inclusief scrollen en zoomen door de browser zelf).
const { test, expect } = require('@playwright/test');
const { DAY, seedLog, openApp } = require('./helpers');

test.use({ hasTouch: true, isMobile: true });

const nu = Date.now();
const regel = (type, dagen, waarde, meer = {}) => ({ id: `${type}${dagen}`, type, tijdstip: new Date(nu - dagen * DAY).toISOString(), waarde: String(waarde),
  babyId: 'b1', status: 'actief', details: {}, ...meer });

function tweeling() {
  const log = [];
  for (let d = 1; d < 40; d += 3) log.push(regel('gewicht', d, 5400 - d * 45));
  for (let d = 0; d < 30; d++) log.push(regel('fles', d + 0.1, 60 + d), regel('plas', d + 0.12, ''), regel('temp', d + 0.13, 37 + (d % 5) / 10));
  log.sort((a, b) => b.tijdstip.localeCompare(a.tijdstip));
  const storage = seedLog({ dagenOud: 40, log }), cache = JSON.parse(storage['kh.cache.test-logboek']);
  cache.babies.push({ ...cache.babies[0], babyId: 'b2', naam: 'Sem' });
  cache.babyRows = 2;
  storage['kh.cache.test-logboek'] = JSON.stringify(cache);
  return storage;
}
const naarTab = (page, view) => page.locator(`button[data-view="${view}"]`).click();
const actief = page => page.locator('#babybar button.active');
const zoom = svg => svg.evaluate(el => el.zoom || null);

async function vingers(page, stappen, { halverwege } = {}) {
  const cdp = await page.context().newCDPSession(page);
  const stuur = (type, punten) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: punten.map(([x, y], id) => ({ x, y, id })) });
  const [van, tot] = stappen;
  await stuur('touchStart', van);
  for (let i = 1; i <= 8; i++) {
    await stuur('touchMove', van.map(([x, y], j) => [x + (tot[j][0] - x) * i / 8, y + (tot[j][1] - y) * i / 8]));
    if (i === 4 && halverwege) await halverwege();
  }
  await stuur('touchEnd', []);
  await cdp.detach();
}
// Spreidt twee vingers rond het midden van de grafiek, van 60 naar 60 * k pixels uit elkaar
async function knijp(page, svg, k = 3, opts) {
  await svg.evaluate(el => el.scrollIntoView({ block: 'center' }));
  const b = await svg.boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
  await vingers(page, [[[x - 30, y], [x + 30, y]], [[x - 30 * k, y], [x + 30 * k, y]]], opts);
  return { x, y, b };
}

test('groeicurve: inzoomen met twee vingers, schuiven met één, en weer terug', async ({ page }) => {
  const errors = await openApp(page, tweeling());
  await naarTab(page, 'groei');
  const svg = page.locator('svg[aria-label="Groeicurve gewicht"]'), voor = await svg.evaluate(el => el.outerHTML);
  const { x, y } = await knijp(page, svg);
  const z = await zoom(svg);
  expect(z.k).toBeCloseTo(3, 1);
  // de grafiek zoomt, niet de pagina, en er komt fijnere tekst op de assen
  expect(await page.evaluate(() => visualViewport.scale)).toBe(1);
  await expect(svg.locator('.z-as', { hasText: ',' }).first()).toBeVisible();
  // stippen blijven even groot en buiten het vlak staat niets
  expect(await svg.evaluate(el => [...el.querySelectorAll('.g-dot')].filter(d => d.getAttribute('visibility') !== 'hidden')
    .every(d => d.getAttribute('r') === '4' && d.getAttribute('cx') >= 33 && d.getAttribute('cx') <= 331))).toBe(true);
  // schuiven wisselt niet van baby
  await vingers(page, [[[x + 60, y]], [[x - 60, y + 5]]]);
  expect((await zoom(svg)).x).toBeLessThan(z.x - 50);
  await expect(actief(page)).toContainText('Noor');
  await page.getByRole('button', { name: 'Hele grafiek' }).click();
  expect(await zoom(svg)).toBeNull();
  await expect(page.locator('.zoomuit')).toHaveCount(0);
  // precies zoals hij was
  expect(await svg.evaluate(el => { el.querySelector('clipPath')?.remove(); el.classList.remove('zoomt'); el.removeAttribute('class'); return el.outerHTML; })).toBe(voor);
  // en vegen over de grafiek wisselt dan weer wel
  await vingers(page, [[[x + 90, y]], [[x - 90, y + 5]]]);
  await expect(actief(page)).toContainText('Sem');
  expect(errors).toEqual([]);
});

test('ingezoomd tikken kiest de meting onder je vinger', async ({ page }) => {
  await openApp(page, tweeling());
  await naarTab(page, 'groei');
  const svg = page.locator('svg[aria-label="Groeicurve gewicht"]');
  await knijp(page, svg, 3);
  const dot = svg.locator('.g-dot:not([visibility="hidden"])').first(), i = await dot.evaluate(el => [...el.parentNode.querySelectorAll('.g-dot')].indexOf(el));
  const b = await dot.boundingBox();
  await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
  // de eerste stip is het geboortegewicht, daarna de wegingen van oud naar nieuw
  const gram = i ? 5400 - (40 - 3 * i) * 45 : 3400;
  await expect(page.locator('.g-read').first()).toContainText(gram.toLocaleString('nl-NL'));
});

test('staafgrafiek: ingezoomd krijgen meer dagen een naam en telt een tik voor de goede dag', async ({ page }) => {
  await openApp(page, tweeling());
  await naarTab(page, 'tijdlijn');
  await page.getByRole('button', { name: 'Grafieken' }).click();
  await page.getByRole('button', { name: '30 dagen' }).click();
  const kaart = page.locator('section', { has: page.locator('svg[data-x$=" fles"]') }).last(), svg = kaart.locator('svg');
  await knijp(page, svg, 4);
  const dagen = await svg.evaluate(el => [...el.querySelectorAll('[data-dag]')].filter(t => t.getAttribute('visibility') !== 'hidden').map(t => +t.dataset.dag));
  expect(dagen.length).toBeGreaterThan(5);
  expect(dagen[1] - dagen[0]).toBe(1);
  const label = await svg.locator(`[data-dag="${dagen[3]}"]`).boundingBox(), b = await svg.boundingBox();
  await page.touchscreen.tap(label.x + label.width / 2, b.y + b.height * 0.6);
  await expect(svg.locator('path.b-sel')).toHaveAttribute('data-i', String(dagen[3]));
});

test('opnieuw tekenen houdt de grafiek ingezoomd, een andere periode of baby niet', async ({ page }) => {
  const errors = await openApp(page, tweeling());
  await naarTab(page, 'groei');
  const svg = page.locator('svg[aria-label="Groeicurve gewicht"]');
  // ook als dat midden in het gebaar gebeurt
  await knijp(page, svg, 3, { halverwege: () => page.evaluate(() => render()) });
  const z = await zoom(svg);
  expect(z.k).toBeCloseTo(3, 1);
  await page.evaluate(() => render());
  expect(await zoom(svg)).toEqual(z);
  await expect(page.getByRole('button', { name: 'Hele grafiek' })).toHaveCount(1);
  await page.getByRole('button', { name: '1 jaar' }).first().click();
  expect(await zoom(svg)).toBeNull();
  await knijp(page, svg, 3);
  await page.locator('#babybar button', { hasText: 'Sem' }).click();
  expect(await zoom(svg)).toBeNull();
  expect(errors).toEqual([]);
});

test('twee keer tikken zoomt in en weer uit, en over een ingezoomde tijdgrafiek kun je blijven scrollen', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 500 });
  await openApp(page, tweeling());
  await naarTab(page, 'tijdlijn');
  await page.getByRole('button', { name: 'Grafieken' }).click();
  const svg = page.locator('svg[aria-label^="Verloop van de temperatuur"]');
  await svg.evaluate(el => el.scrollIntoView({ block: 'center' }));
  const b = await svg.boundingBox(), dubbel = async () => { for (let i = 0; i < 2; i++) await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); };
  await dubbel();
  expect((await zoom(svg)).k).toBe(3);
  const voor = await page.evaluate(() => scrollY), z = await zoom(svg), m = (await svg.boundingBox());
  await vingers(page, [[[m.x + 150, m.y + 40]], [[m.x + 155, m.y + 140]]]);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeLessThan(voor - 50);
  expect(await zoom(svg)).toEqual(z);
  await page.waitForTimeout(400);
  const c = await svg.boundingBox();
  for (let i = 0; i < 2; i++) await page.touchscreen.tap(c.x + c.width / 2, c.y + 30);
  expect(await zoom(svg)).toBeNull();
});

test('elke grafiek in de demo laat zich inzoomen zonder kapotte coördinaten', async ({ page }) => {
  const errors = await openApp(page, {});
  await page.goto('/index.html?demo');
  await expect(page.locator('#nav')).toBeVisible();
  const fout = [], gezien = new Set();
  for (const baby of await page.locator('#babybar button').allTextContents()) {
    await page.locator('#babybar button', { hasText: baby.trim() }).first().click();
    for (const [view, mode] of [['vandaag'], ['tijdlijn', 'grafiek'], ['tijdlijn', 'ritme'], ['moeder'], ['groei']]) {
      const uit = await page.evaluate(([view, mode]) => {
        S.view = view; if (mode) S.tlMode = mode; render();
        return [...document.querySelectorAll('#view svg[data-vak]')].map(svg => {
          const wie = svg.getAttribute('aria-label').replace(/\d+/g, '#');
          for (const x of [-9999, -300, 0]) zoomZet(svg, { k: 4, x, y: -200 });
          const slecht = /NaN|undefined|Infinity/.test(svg.outerHTML);
          zoomTeken(svg, null);
          return { wie, slecht: slecht || svg.querySelectorAll('.z-as').length > 0 };
        });
      }, [view, mode]);
      for (const u of uit) { gezien.add(u.wie); if (u.slecht) fout.push(u.wie); }
    }
  }
  expect(fout).toEqual([]);
  expect(gezien.size).toBeGreaterThan(5);
  expect(errors).toEqual([]);
});

test('namen in de groeigrafiek van een drieling blijven naast hun stip', async ({ page }) => {
  const errors = await openApp(page, seedLog({ dagenOud: 5 }));
  await page.evaluate(() => {
    const d = new Date(Date.now() + 143 * 864e5), t = new Date().toISOString();   // 19 weken en 4 dagen
    S.babies = []; S.set = { uitgerekend: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, zwAantal: '3' };
    S.log = [333, 304].map((g, kind) => ({ id: 'e' + kind, type: 'echo', babyId: 'zwanger', tijdstip: t, aangemaakt: t, waarde: String(g), details: { kind }, status: 'actief' }));
    render();
  });
  const svg = page.locator('.echograf svg');
  await svg.evaluate(el => { el.scrollIntoView({ block: 'center' }); const [x, y] = ['cx', 'cy'].map(a => +el.querySelector('.g-dot').getAttribute(a)); zoomZet(el, { k: 6, x: 120 - 6 * x, y: 100 - 6 * y }); });
  const uit = await svg.evaluate(el => { const a = (e, n) => +e.getAttribute(n), dots = [...el.querySelectorAll('.g-dot')], n = [...el.querySelectorAll('.g-naam')].sort((p, q) => a(p, 'y') - a(q, 'y'));
    return n.map((t, i) => ({ zicht: t.getAttribute('visibility'), dx: a(t, 'x') - a(dots[i], 'cx'), dy: a(t, 'y') - a(dots[i], 'cy'), naam: t.textContent, y: a(t, 'y') })); });
  expect(uit.map(u => u.naam)).toEqual(['Baby A', 'Baby B']);
  for (const u of uit) { expect(u.zicht).toBeNull(); expect(u.dx).toBeCloseTo(8, 1); expect(Math.abs(u.dy)).toBeLessThan(12); }
  expect(uit[1].y - uit[0].y).toBeGreaterThanOrEqual(11.9);
  // stip uit beeld: naam ook
  await svg.evaluate(el => zoomZet(el, { k: 6, x: -9999, y: 0 }));
  expect(await svg.locator('.g-naam:not([visibility="hidden"])').count()).toBe(0);
  expect(errors).toEqual([]);
});

test('ver inzoomen haalt stippen van 304 en 310 gram uit elkaar, met dagen op de as', async ({ page }) => {
  const errors = await openApp(page, seedLog({ dagenOud: 5 }));
  await page.evaluate(() => {
    const d = new Date(Date.now() + 143 * 864e5), t = new Date().toISOString();   // 19 weken en 4 dagen
    S.babies = []; S.set = { uitgerekend: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, zwAantal: '3' };
    S.log = [333, 304, 310].map((g, kind) => ({ id: 'e' + kind, type: 'echo', babyId: 'zwanger', tijdstip: t, aangemaakt: t, waarde: String(g), details: { kind }, status: 'actief' }));
    render();
  });
  const svg = page.locator('.echograf svg');
  await svg.evaluate(el => { el.scrollIntoView({ block: 'center' }); const [x, y] = ['cx', 'cy'].map(a => +el.querySelectorAll('.g-dot')[2].getAttribute(a)); zoomZet(el, { k: 99, x: 150 - 40 * x, y: 110 - 40 * y }); });
  expect((await zoom(svg)).k).toBe(40);
  const ys = await svg.evaluate(el => [...el.querySelectorAll('.g-dot')].map(d => +d.getAttribute('cy')));
  expect(ys[1] - ys[2]).toBeGreaterThan(12);
  expect((ys[1] - ys[0]) / (ys[1] - ys[2])).toBeCloseTo(29 / 6, 1);   // de verhouding klopt nog
  await expect(svg.locator('.z-as', { hasText: /^19\+4$/ })).toHaveCount(1);
  await expect(svg.locator('.z-as', { hasText: /^0,3\d?$/ }).first()).toBeVisible();
  expect(errors).toEqual([]);
});
