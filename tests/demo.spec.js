// Demo zonder inloggen: index.html?demo met voorbeeldgegevens uit demo.js.
const { test, expect } = require('@playwright/test');
const { seedLog, openApp } = require('./helpers');

const opslag = page => page.evaluate(() => JSON.stringify(Object.entries(window.localStorage).sort()));
const naarTab = (page, view) => page.locator(`button[data-view="${view}"]`).click();

// Houdt bij welke verzoeken de pagina naar andere servers stuurt
function buiten(page) {
  const urls = [];
  page.on('request', r => { if (!r.url().startsWith('http://127.0.0.1:4173/')) urls.push(r.url()); });
  return urls;
}

test('demoknop op de startpagina opent drie baby’s met ruim 30 dagen gegevens', async ({ page }) => {
  const errors = await openApp(page, {});
  const verzoeken = [];
  page.on('request', r => verzoeken.push(r.url()));
  await expect(page.locator('.naardemo')).toBeVisible();
  expect(await page.evaluate(() => typeof demoGegevens)).toBe('undefined');   // pas ophalen na een tik
  await page.locator('.naardemo').click();
  await expect(page.locator('#demosituatie option:checked')).toHaveText('Drie baby’s en zwanger');
  await expect(page.locator('#dlg')).toBeHidden();   // geen vraag vooraf, ook niet om een naam
  await expect(page.locator('#babybar button')).toHaveText(['Fien', 'Mees', 'Saar', '🤰 Zwanger']);
  expect(verzoeken.some(u => u.includes('/demo.js'))).toBe(true);
  const dagen = await page.evaluate(() => S.babies.map(b => new Set(S.log.filter(e => e.babyId === b.babyId).map(e => new Date(e.tijdstip).toDateString())).size));
  for (const n of dagen) expect(n).toBeGreaterThanOrEqual(30);
  await page.locator('#banner button').click();
  await expect(page.locator('.hero h1')).toHaveText('Kraamapp');
  await expect(page.locator('#banner')).toBeHidden();
  expect(errors).toEqual([]);
});

test('demo laat het echte logboek met rust en stuurt niets naar buiten', async ({ page }) => {
  const errors = await openApp(page, { ...seedLog(), 'kh.queue.test-logboek': JSON.stringify([{ tab: 'Log', rows: [['x', new Date().toISOString(), 'b1', 'plas']] }]) });
  await expect(page.locator('#babyline')).toContainText('Noor');
  const voor = await opslag(page), urls = buiten(page);
  await page.goto('/index.html?demo');
  await page.locator('.quick button[data-q="plas"]').click();
  await expect(page.locator('#toast')).toContainText('Plas opgeslagen voor Fien');
  await page.locator('#toast button').click();
  await page.locator('#babybar button', { hasText: 'Mees' }).click();
  await naarTab(page, 'instellingen');
  await page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('online')); });
  await page.locator('summary', { hasText: 'Tijd tussen voedingen' }).click();
  await page.getByLabel('Tijd tussen voedingen (uur)').fill('4');
  await page.locator('form', { hasText: 'Tijd tussen voedingen (uur)' }).getByRole('button', { name: 'Opslaan' }).click();
  await expect(page.locator('#toast')).toContainText('opgeslagen');
  await page.locator('summary', { hasText: 'Logboek' }).click();
  await expect(page.getByRole('button', { name: '👥 Logboek delen' })).toHaveCount(0);
  expect(await opslag(page)).toBe(voor);
  expect(urls).toEqual([]);
  await page.locator('#banner button').click();
  await expect(page.locator('#babyline')).toContainText('Noor');
  expect(errors).toEqual([]);
});

test('demo laat zien dat ongebruikte knoppen naar Meer gaan en terugkomen', async ({ page }) => {
  await openApp(page, {});
  await page.goto('/index.html?demo');
  const knoppen = () => page.locator('.quick button[data-q]').evaluateAll(l => l.map(b => b.dataset.q));
  const kies = naam => page.locator('#babybar button', { hasText: naam }).click();
  expect(await knoppen()).toEqual(['borst', 'fles', 'plas', 'poep', 'slaap', 'kolven', 'temp']);
  await kies('Saar');
  expect(await knoppen()).toEqual(['fles', 'kolven', 'hapje', 'medicijn']);
  await expect(page.locator('.stats')).not.toContainText('Slaap');
  await expect(page.locator('.stats')).not.toContainText('Luiers');
  await kies('Mees');
  expect(await knoppen()).toEqual(['borst', 'plas', 'poep', 'slaap', 'kolven']);
  await expect(page.locator('main')).toContainText('staat een knop onder Meer');
  await page.locator('.quick .meer').click();
  await page.locator('#dlg').getByRole('button', { name: 'Fles' }).click();
  await page.getByLabel('Hoeveelheid (ml)').fill('90');
  await page.locator('#dlg').getByRole('button', { name: 'Opslaan' }).click();
  await expect(page.locator('.quick button[data-q="fles"]')).toBeVisible();
});

test('demo opent rustig, en extra onderdelen hebben gegevens als je ze aanzet', async ({ page }) => {
  const errors = await openApp(page, {});
  await page.goto('/index.html?demo');
  const kies = naam => page.locator('#babybar button', { hasText: naam }).click();
  for (const naam of ['Fien', 'Mees', 'Saar']) {
    await kies(naam);
    await expect(page.locator('main > .card').nth(0)).toContainText('Volgende voeding');
    await expect(page.locator('main > .card').nth(1)).toContainText('Registreren voor ' + naam);
  }
  await page.evaluate(() => { Object.assign(S.set, { vitD: 'ja', toonSlaap: 'ja', toonHer: 'ja' }); render(); });
  await expect(page.locator('main')).toContainText('Vitamine D');
  await expect(page.locator('main')).toContainText('Consultatiebureau bellen');
  await expect(page.locator('main')).not.toContainText('Slaap · Saar');   // slaap wordt niet meer bijgehouden
  await kies('Mees');
  await expect(page.locator('main')).toContainText('Slaap · Mees');
  expect(errors).toEqual([]);
});

for (const [naam, tijd] of [['ochtend', '2026-12-26T08:30:00Z'], ['nacht', '2027-03-28T02:10:00Z'], ['avond', '2027-07-01T18:45:00Z']])
  test(`demo: alle schermen gevuld en geen waarschuwingen (${naam})`, async ({ page }) => {
    await page.clock.setFixedTime(new Date(tijd));
    const errors = await openApp(page, {});
    await page.goto('/index.html?demo');
    await expect(page.locator('#babybar button')).toHaveCount(4);
    expect(await page.evaluate(() => [...S.babies.flatMap(b => signals(b.babyId)), ...moederSignals()].filter(x => x.lvl !== 'info').map(x => x.txt))).toEqual([]);
    expect(await page.evaluate(() => S.log.filter(e => new Date(e.tijdstip) > Date.now()).length)).toBe(0);
    await page.evaluate(() => { S.set.toonSlaap = 'ja'; });   // Ritme staat standaard uit
    await naarTab(page, 'tijdlijn');
    for (const knop of ['Per dag', 'Ritme', 'Grafieken']) await page.getByRole('button', { name: knop, exact: true }).click();
    await page.getByRole('button', { name: '30 dagen' }).click();
    await expect(page.locator('.trend').first()).toBeVisible();
    await naarTab(page, 'moeder');
    await expect(page.locator('main')).toContainText('Melkvoorraad');
    await naarTab(page, 'groei');
    await expect(page.locator('.chart svg').first()).toBeVisible();
    await page.getByRole('button', { name: /Mijlpalen/ }).click();
    await expect(page.locator('main')).toContainText('Terug op geboortegewicht');
    await page.getByRole('button', { name: 'Vaccinaties', exact: true }).click();
    await expect(page.locator('main')).toContainText('6 tot 9 weken');
    expect(errors).toEqual([]);
  });

test('demo: alle drie de baby’s hadden na elkaar koorts, en Vandaag blijft rustig', async ({ page }) => {
  const errors = await openApp(page, {});
  await page.goto('/index.html?demo');
  for (const naam of ['Fien', 'Mees', 'Saar']) {
    await page.locator('#babybar button', { hasText: naam }).click();
    await expect(page.locator('main')).toContainText('Registreren voor ' + naam);
    await expect(page.locator('#tempverloop')).toHaveCount(0);
  }
  await naarTab(page, 'tijdlijn');
  await page.getByRole('button', { name: 'Grafieken', exact: true }).click();
  const kaart = page.locator('.card', { hasText: 'Temperatuur van alle baby’s' });
  await expect(kaart.locator('p', { hasText: 'hoogste' })).toHaveText([/^Saar: .*38,9 °C$/, /^Mees: .*38,5 °C$/, /^Fien: .*38,3 °C$/]);
  expect(errors).toEqual([]);
});

test.describe('met service worker', () => {
  test.use({ serviceWorkers: 'allow' });
  test('de demo wordt niet op het apparaat bewaard', async ({ page }) => {
    await page.context().route(/google\.com|login\.kraamapp\.nl/, route => route.abort());
    await page.goto('/index.html');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.goto('/index.html?demo');
    await expect(page.locator('#babybar button')).toHaveCount(4);
    const urls = await page.evaluate(async () => (await Promise.all((await caches.keys()).map(async k => (await (await caches.open(k)).keys()).map(r => r.url)))).flat());
    expect(urls.length).toBeGreaterThan(0);
    expect(urls.filter(u => u.includes('demo'))).toEqual([]);
  });
});

test('gekozen periode bij Groei geldt altijd, per baby', async ({ page }) => {
  const errors = await openApp(page, {});
  await page.goto('/index.html?demo');
  const kies = naam => page.locator('#babybar').getByRole('button', { name: naam }).click();
  const actief = tekst => expect(page.locator('main .seg button.active', { hasText: /maanden|jaar/ })).toHaveText(tekst);
  const kpi = page.locator('main .kpi').first(), stippen = page.locator('main .g-dot');
  await naarTab(page, 'groei');
  await kies('Saar');
  await actief('1 jaar');   // beginstand past bij de leeftijd
  const getal = await kpi.textContent(), alle = await stippen.count();
  await page.getByRole('button', { name: '3 maanden', exact: true }).click();
  await actief('3 maanden');
  await expect(kpi).toHaveText(getal);   // blijft over de laatste meting gaan
  const n = await stippen.count();
  expect(n).toBeGreaterThan(0);
  expect(n).toBeLessThan(alle);
  // Niets buiten het grafiekvlak (x van 34 tot 330)
  for (const x of await stippen.evaluateAll(els => els.map(e => Number(e.getAttribute('cx'))))) {
    expect(x).toBeGreaterThanOrEqual(34);
    expect(x).toBeLessThanOrEqual(330);
  }
  await kies('Fien');
  await actief('3 maanden');   // eigen beginstand
  await page.getByRole('button', { name: '2 jaar', exact: true }).click();
  await actief('2 jaar');
  await kies('Saar');
  await actief('3 maanden');   // keuze per baby onthouden
  expect(errors).toEqual([]);
});

test.describe('tikken op de groeigrafieken', () => {
  test.use({ hasTouch: true, isMobile: true });
  test('een tik toont de dichtstbijzijnde meting', async ({ page }) => {
    const errors = await openApp(page, {});
    await page.goto('/index.html?demo');
    await naarTab(page, 'groei');
    const lees = page.locator('main .g-read'), gekozen = page.locator('main .g-sel');
    for (const graf of ['Gewicht', 'Lengte', 'Hoofd', 'Gewicht/lengte']) {
      await page.locator('main .seg').getByRole('button', { name: graf, exact: true }).click();
      await expect(lees).toContainText('Tik op een stip');
      const svg = page.locator('main .chart svg');
      await svg.scrollIntoViewIfNeeded();
      // laatste meting: zelfde waarde en SD als boven de grafiek, ook als je er een stukje naast tikt
      const p = await page.locator('main .g-dot').last().evaluate(d => { const r = d.getBoundingClientRect(), s = d.ownerSVGElement.getBoundingClientRect();
        return { x: r.x + r.width / 2 - s.x + 14, y: r.y + r.height / 2 - s.y }; });
      const plek = () => svg.evaluate(e => e.getBoundingClientRect().y - e.closest('.card').getBoundingClientRect().y);   // los van scrollen
      const hoogte = await plek();
      await svg.tap({ position: p });
      const [waarde, sd] = await page.locator('main .kpi strong').allTextContents();
      await expect(lees).toContainText(waarde);
      await expect(lees).toContainText(sd);
      await expect(gekozen).toHaveCount(1);
      expect(await plek()).toBeCloseTo(hoogte, 0);   // grafiek verspringt niet
    }
    // helemaal links onderin: de eerste dagen
    await page.locator('main .seg').getByRole('button', { name: 'Lengte', exact: true }).click();
    await page.locator('main .chart svg').tap({ position: { x: 36, y: 200 } });
    await expect(lees).toContainText('geboorte');
    await expect(gekozen).toHaveCount(1);
    expect(errors).toEqual([]);
  });
});

for (const [keuze, namen, bellen, weken] of [['Eén baby', ['Noor'], 'moment dat jullie hebben afgesproken', '39 weken en 2 dagen'],
  ['Tweeling', ['Noor', 'Sem'], 'Bij een meerling bel je meteen', '37 weken en 2 dagen'], ['Drieling', ['Noor', 'Sem', 'Liv'], 'Vóór 37 weken bel je bij weeën altijd direct', '33 weken en 3 dagen']])
test(`oefenbevalling: zelf tikken van de eerste wee tot de terugblik (${keuze})`, async ({ page }) => {
  const errors = await openApp(page, {});
  const voor = await opslag(page), urls = buiten(page);
  await page.goto('/index.html?demo=zwanger');
  await page.getByRole('button', { name: 'Oefen de bevalling' }).click();
  const p = page.locator('#oefen'), dlg = page.locator('#dlg'), view = page.locator('#view'), opslaan = () => dlg.getByRole('button', { name: 'Opslaan' }).click();
  await expect(view).toContainText('39 weken en 2 dagen');   // standaard één baby
  await p.getByRole('button', { name: keuze }).click();
  await expect(p).toContainText('De eerste wee');
  await expect(view).toContainText(weken);
  await page.locator('.weeknop').click();
  await expect(p).toContainText('zakt weg');
  await page.waitForTimeout(1600);   // een dubbele tik telt niet
  await page.locator('.weeknop').click();
  await expect(p).toContainText('2 uur later');
  await expect(page.locator('.weestaafjes .wee-blok')).toHaveCount(15);   // de eerste wee is langer dan 2 uur geleden
  await p.getByRole('button', { name: 'Verder' }).click();
  await expect(p).toContainText(bellen);
  await page.locator('.oefendoel a.knop').click();
  await expect(page.locator('#toast')).toHaveText('Oefenen: er wordt niet gebeld');
  await p.getByRole('button', { name: 'Verder' }).click();
  for (const [kop, cm] of [['In het ziekenhuis', 4], ['3 uur later', 10]]) {
    await expect(p).toContainText(kop);
    await view.getByRole('button', { name: 'Meting of notitie ziekenhuis' }).click();
    await expect(dlg.locator('.oefenhint')).toContainText(`kies ${cm} centimeter`);
    await dlg.getByRole('button', { name: `Ontsluiting (centimeter): ${cm}`, exact: true }).click();
    await opslaan();
    if (cm !== 4) continue;
    await expect(p).toContainText('De vliezen breken');
    await view.getByRole('button', { name: 'Vliezen zijn gebroken' }).click();
    await page.getByLabel('Kleur van het vruchtwater').selectOption('helder');
    await opslaan();
  }
  await expect(p).toContainText(/(Ze zijn|De baby is) er!/);
  await view.getByRole('button', { name: /(De baby’s zijn|Baby is) geboren/ }).click();
  if (keuze === 'Drieling') await expect(dlg.locator('h3').nth(2).locator('xpath=..')).toHaveText('Baby C (Liv)Meisje · laatste echo ongeveer 2.080 gram');
  await opslaan();
  await expect(p).toContainText('Terugkijken');
  await page.locator('nav [data-view="moeder"]').click();
  await expect(p).toContainText('Zo ging de bevalling');
  const terug = page.locator('#bevalverloop');
  if (namen.length > 1) for (const n of namen) { await expect(terug).toContainText(`${n} geboren`); await expect(terug).toContainText(`baby ${'ABC'[namen.indexOf(n)]} op de echo`); }
  for (const n of namen) await expect(page.locator('header').getByRole('button', { name: n })).toBeVisible();
  await expect(terug).not.toContainText('Fien');
  await expect(terug.locator('.wee-blok')).toHaveCount(16);
  await expect(terug.locator('.g-dot')).toHaveCount(2);
  await p.getByRole('button', { name: 'Klaar' }).click();
  await expect(page.getByRole('button', { name: 'Oefen de bevalling' })).toBeVisible();   // terug in de gewone demo
  await expect(p).toHaveCount(0);
  expect(await opslag(page)).toBe(voor);
  expect(urls).toEqual([]);
  expect(errors).toEqual([]);
});

test('snelkoppeling Demo op het app-icoon opent de demo en laat het eigen logboek met rust', async ({ page }) => {
  const { shortcuts } = await (await page.request.get('/manifest.webmanifest')).json();
  const plek = shortcuts.findIndex(x => x.short_name === 'Demo');
  expect(plek).toBeGreaterThanOrEqual(0);
  expect(plek).toBeLessThan(3);   // Chrome op Android toont er maar drie
  for (const s of shortcuts) expect((await page.request.get('/' + s.icons[0].src)).ok()).toBe(true);
  await openApp(page, seedLog());
  // zonder het tijdstip waarop de app het eigen logboek voor het laatst bewaarde: dat verandert bij elke start
  const eigen = async () => (await opslag(page)).replace(/\\"t\\":\d+/, '');
  const eerst = await eigen();
  await page.goto('/' + shortcuts[plek].url.slice(2));
  await expect(page.locator('#demosituatie option:checked')).toHaveText('Drie baby’s en zwanger');
  await expect(page.locator('#babybar button').first()).toHaveText('Fien');
  await page.getByRole('button', { name: 'Stop demo' }).click();
  await expect(page.locator('#banner')).toBeHidden();
  expect(await eigen()).toBe(eerst);
});

test('groei met echo’s: de sprong bij een te vroege geboorte wordt uitgelegd', async ({ page }) => {
  await openApp(page, {}); await page.goto('/?demo');
  await naarTab(page, 'groei');
  await page.getByRole('button', { name: 'Met echo’s' }).click();
  await expect(page.locator('.echogroei')).toContainText('Die is bij een te vroeg geboren baby groter');
  await expect(page.locator('.echogroei .g-open')).toHaveCount(8);
  await expect(page.locator('.echogroei')).toContainText('groeicurve van de WHO voor meisjes');
  await expect(page.locator('.echogroei')).toContainText('bij de laatste 8% onder het gemiddelde');
});

test('gezinssituatie kiezen in de demobalk: de keuze wordt onthouden, de rest van het apparaat blijft gelijk', async ({ page }) => {
  const errors = await openApp(page, seedLog());
  const voor = await opslag(page), urls = buiten(page);
  await page.goto('/index.html?demo=zwanger');
  const keuze = page.getByLabel('Gezinssituatie in de demo'), namen = () => page.evaluate(() => S.babies.map(b => b.naam)), balk = page.locator('#babybar button:visible');
  await expect(keuze).toHaveValue('alles');
  expect(await opslag(page)).toBe(voor);   // zonder keuze wordt er niets bewaard
  // zwanger van een drieling: alleen de zwangerschap, met groeiecho's per baby en zonder waarschuwingen
  await keuze.selectOption('Zwanger van een drieling');
  await expect(page.locator('#babyline')).toHaveText('31 weken en 4 dagen zwanger');
  await expect(balk).toHaveCount(0);
  await expect(page.locator('.echograf .g-baby')).toHaveCount(3);
  await expect(page.locator('.echograf .g-dot')).toHaveCount(18);
  await expect(page.locator('#view .signal.danger')).toHaveCount(0);
  // onthouden: ook na opnieuw openen, en alleen de keuze zelf staat op het apparaat
  await page.goto('/index.html?demo');
  await expect(keuze).toHaveValue('zwanger3');
  await expect(page.locator('#babyline')).toHaveText('31 weken en 4 dagen zwanger');
  expect(await page.evaluate(() => { const k = window.localStorage.getItem('kh.demo'); window.localStorage.removeItem('kh.demo'); return k; })).toBe('zwanger3');
  expect(await opslag(page)).toBe(voor);
  // oefenen: de echo's van de tweeling, niet die van de drieling, en daarna terug in dezelfde situatie
  await page.getByRole('button', { name: 'Oefen de bevalling' }).click();
  await expect(keuze).toBeHidden();
  await page.locator('#oefen').getByRole('button', { name: 'Tweeling' }).click();
  expect(await page.evaluate(() => zwLog('echo').length)).toBe(8);
  await page.locator('#oefen').getByRole('button', { name: 'Stoppen' }).click();
  await expect(keuze).toHaveValue('zwanger3');
  // de andere situaties
  await keuze.selectOption('Zwanger van één baby');
  await expect(page.locator('#babyline')).toHaveText('29 weken en 5 dagen zwanger');
  await expect(page.locator('.echograf .g-dot')).toHaveCount(3);
  await keuze.selectOption('Zwanger van een tweeling');
  await expect(page.locator('.echograf .g-baby')).toHaveCount(2);
  for (const [naam, babys] of [['Eén baby', ['Fien']], ['Tweeling geboren', ['Fien', 'Mees']], ['Drieling geboren', ['Fien', 'Mees', 'Saar']]]) {
    await keuze.selectOption(naam);
    await expect(page.locator('#babyline')).toContainText('Fien');
    expect(await namen()).toEqual(babys);
    await expect(balk).toHaveText(babys.length > 1 ? babys : []);
    await expect(page.locator('#view .signal')).toHaveCount(0);
    expect(await page.evaluate(() => S.babies.every(b => b.geboortemoment.slice(0, 10) === S.babies[0].geboortemoment.slice(0, 10) && echosVan(b).pts.length === 8
      && new Set(S.log.filter(e => e.babyId === b.babyId).map(e => new Date(e.tijdstip).toDateString())).size >= 30))).toBe(true);
  }
  await keuze.selectOption('Drie baby’s en zwanger');
  await expect(balk).toHaveText(['Fien', 'Mees', 'Saar', '🤰 Zwanger']);
  expect(urls).toEqual([]);
  expect(errors).toEqual([]);
});
