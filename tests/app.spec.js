const { test, expect } = require('@playwright/test');
const { DAY, seedLog, openApp, queued } = require('./helpers');

const quick = (page, label) => page.locator('.quick button', { hasText: new RegExp(`^\\S+\\s*${label}$`) }).first();
const dlg = page => page.locator('#dlg');

test('startpagina laadt zonder fouten', async ({ page }) => {
  const errors = await openApp(page, {});
  await expect(page.locator('.hero h1')).toHaveText('Kraamhulp');
  await expect(page.locator('.cta')).toBeVisible();
  expect(errors).toEqual([]);
});

test('plasluier registreren werkt offline en komt in de wachtrij', async ({ page }) => {
  const errors = await openApp(page);
  await expect(page.locator('#babyline')).toContainText('Noor');
  await quick(page, 'Plas').click();
  await expect(page.locator('#toast')).toContainText('Plas opgeslagen');
  await expect(page.locator('#sync')).toContainText('1 nog te versturen');
  const q = await queued(page);
  expect(q).toHaveLength(1);
  expect(q[0].tab).toBe('Log');
  expect(q[0].rows[0][3]).toBe('plas');
  // na herladen staat de registratie er nog
  await page.reload();
  await expect(page.locator('#sync')).toContainText('1 nog te versturen');
  await expect(page.locator('ul.list').first()).toContainText('Plasluier');
  expect(errors).toEqual([]);
});

test('slaap starten en stoppen met de timer', async ({ page }) => {
  const errors = await openApp(page);
  await quick(page, 'Slaap').click();
  await dlg(page).getByRole('button', { name: 'Slaapt nu' }).click();
  await expect(page.locator('#toast')).toContainText('Slaap gestart');
  const wakker = page.getByRole('button', { name: '⏰ Wakker' });
  await expect(wakker).toBeVisible();
  await expect(page.locator('.stats').first()).toContainText('slaapt nu');
  await wakker.click();
  await expect(page.locator('#toast')).toContainText('Slaap gestopt');
  await expect(wakker).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('slaap achteraf invoeren telt mee in Vandaag en de grafiek', async ({ page }) => {
  const errors = await openApp(page);
  await quick(page, 'Slaap').click();
  await dlg(page).getByLabel(/duur/).fill('90');
  await dlg(page).getByLabel('In slaap gevallen om').fill(new Date(Date.now() + 36e5 - new Date().getTimezoneOffset() * 6e4 - 2 * 36e5).toISOString().slice(0, 11) + '00:30');
  await dlg(page).getByRole('button', { name: 'Opslaan' }).click();
  await expect(page.locator('#toast')).toContainText('Slaap opgeslagen');
  await page.locator('#nav button[data-view="tijdlijn"]').click();
  await page.getByRole('button', { name: 'Grafieken' }).click();
  await expect(page.locator('h2', { hasText: 'Slaap (uren)' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('medicijn met interval waarschuwt bij een te vroege dosis', async ({ page }) => {
  const errors = await openApp(page);
  const moeder = page.locator('section.card', { has: page.locator('h2', { hasText: /^Moeder$/ }) });
  await moeder.getByRole('button', { name: /Medicijn/ }).click();
  await expect(dlg(page).getByLabel('Voor')).toHaveValue('moeder');
  await dlg(page).getByLabel('Medicijn').fill('Paracetamol');
  await dlg(page).getByLabel('Dosis (optioneel)', { exact: true }).fill('500 mg');
  await dlg(page).getByLabel(/Minimaal aantal uur/).fill('6');
  await dlg(page).getByRole('button', { name: 'Opslaan' }).click();
  await expect(moeder).toContainText('Paracetamol: laatste dosis');
  await expect(moeder).toContainText('volgende niet vóór');

  // tweede dosis meteen erna: de app vraagt om bevestiging; annuleren houdt het formulier open
  await moeder.getByRole('button', { name: /Medicijn/ }).click();
  await dlg(page).getByLabel('Medicijn').fill('Paracetamol');
  let msg = '';
  page.once('dialog', d => { msg = d.message(); d.dismiss(); });
  await dlg(page).getByRole('button', { name: 'Opslaan' }).click();
  await expect.poll(() => msg).toContain('kan de volgende pas om');
  await expect(dlg(page)).toBeVisible();
  expect((await queued(page)).length).toBe(1);
  expect(errors).toEqual([]);
});

test('koorts bij de moeder geeft een signaal', async ({ page }) => {
  const errors = await openApp(page);
  const moeder = page.locator('section.card', { has: page.locator('h2', { hasText: /^Moeder$/ }) });
  await moeder.getByRole('button', { name: /Herstel/ }).click();
  await dlg(page).getByLabel(/Temperatuur/).fill('38,4');
  await dlg(page).getByLabel(/Pijn/).selectOption('3');
  await dlg(page).getByRole('button', { name: 'Opslaan' }).click();
  await expect(moeder.locator('.signal.danger')).toContainText('38,4 °C');
  await expect(moeder).toContainText('pijn 3/10');
  expect(errors).toEqual([]);
});

test('gekolfde melk gaat de voorraad in en kan worden gegeven', async ({ page }) => {
  const errors = await openApp(page);
  const moeder = page.locator('section.card', { has: page.locator('h2', { hasText: /^Moeder$/ }) });
  await moeder.getByRole('button', { name: /Kolven/ }).click();
  await dlg(page).getByLabel('Links (ml)').fill('60');
  await dlg(page).getByLabel('Rechts (ml)').fill('40');
  await dlg(page).getByLabel(/Bewaren/).selectOption('koelkast');
  await dlg(page).getByRole('button', { name: 'Opslaan' }).click();
  const voorraad = page.locator('section.card', { has: page.locator('h2', { hasText: 'Melkvoorraad' }) });
  await expect(voorraad).toContainText('100 ml');
  await expect(voorraad).toContainText(/nog (71|72)u|nog 3 dagen|nog 2 dagen/);   // 3 dagen houdbaar in de koelkast
  await voorraad.getByRole('button', { name: 'Geven' }).click();
  await expect(dlg(page).getByLabel('Hoeveelheid (ml)')).toHaveValue('100');
  await dlg(page).getByRole('button', { name: 'Opslaan' }).click();
  await expect(page.locator('#toast')).toContainText('uit de voorraad');
  await expect(voorraad).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('melk over datum wordt gemarkeerd en is niet meer te geven', async ({ page }) => {
  const oud = new Date(Date.now() - 4 * DAY).toISOString();
  const errors = await openApp(page, seedLog({ log: [
    { id: 'v1', tijdstip: oud, babyId: 'moeder', type: 'voorraad', waarde: 80, eenheid: 'ml', details: { plek: 'koelkast' },
      notitie: '', door: 'Testouder', aangemaakt: oud, status: 'actief' },
  ] }));
  const voorraad = page.locator('section.card', { has: page.locator('h2', { hasText: 'Melkvoorraad' }) });
  await expect(voorraad).toContainText('Over datum');
  await expect(voorraad.getByRole('button', { name: 'Geven' })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('overdracht en afdrukoverzicht tonen de nieuwe registraties', async ({ page }) => {
  const t = new Date(Date.now() - 36e5).toISOString();
  const e = (id, type, extra) => ({ id, tijdstip: t, babyId: 'b1', type, waarde: '', eenheid: '', details: {}, notitie: '',
    door: 'Testouder', aangemaakt: t, status: 'actief', ...extra });
  const errors = await openApp(page, seedLog({ log: [
    e('s1', 'slaap', { waarde: 75 }),
    e('p1', 'spugen', { details: { hoeveel: 'beetje' }, notitie: "na de fles <b>'s avonds</b>" }),
    e('m1', 'medicijn', { details: { naam: 'Vitamine X', dosis: '1 druppel' } }),
    e('h1', 'herstel', { babyId: 'moeder', details: { pijn: '2', bloed: 'normaal' } }),
  ] }));
  await page.getByRole('button', { name: /Overdracht/ }).click();
  await dlg(page).getByLabel('Periode').selectOption('4');
  await expect(dlg(page)).toContainText('1u 15m geslapen');
  await expect(dlg(page)).toContainText('1× gespuugd');
  await expect(dlg(page)).toContainText('Vitamine X 1 druppel');
  await expect(dlg(page)).toContainText('pijn 2/10');
  await dlg(page).getByRole('button', { name: 'Sluiten' }).click();

  await page.evaluate(() => { window.print = () => {}; });
  await page.locator('#nav button[data-view="tijdlijn"]').click();
  await page.getByRole('button', { name: /Overzicht afdrukken/ }).click();
  await dlg(page).getByRole('button', { name: 'Maken' }).click();
  const print = page.locator('#print');
  await expect(print).toContainText('Medicijnen');
  await expect(print).toContainText('herstel en medicijnen');
  // tekst uit notities wordt ge-escaped, niet als HTML uitgevoerd
  await expect(print.locator('b')).toHaveCount(0);
  await expect(print).toContainText("<b>'s avonds</b>");
  expect(errors).toEqual([]);
});

test('minder gebruikte registraties staan achter Meer', async ({ page }) => {
  const errors = await openApp(page);
  await expect(quick(page, 'Medicijn')).toHaveCount(0);
  await page.getByRole('button', { name: /Meer registreren/ }).click();
  await dlg(page).getByRole('button', { name: /Gewicht/ }).click();
  await expect(dlg(page).locator('h2')).toContainText('Gewicht');
  await dlg(page).getByRole('button', { name: 'Annuleren' }).click();
  expect(errors).toEqual([]);
});

test('instellingen zijn ingeklapt en blijven open als je terugkomt', async ({ page }) => {
  const errors = await openApp(page);
  const naar = v => page.locator(`#nav button[data-view="${v}"]`).click();
  const grenzen = () => page.locator('details', { has: page.locator('summary', { hasText: 'Signaalgrenzen' }) });
  await naar('instellingen');
  await expect(grenzen().getByRole('button', { name: 'Opslaan' })).toBeHidden();
  await grenzen().locator('summary').click();
  await expect(grenzen().getByRole('button', { name: 'Opslaan' })).toBeVisible();
  await naar('vandaag');
  await naar('instellingen');
  await expect(grenzen()).toHaveAttribute('open', '');
  expect(errors).toEqual([]);
});

test('een waarschuwing is een kleine regel die je kunt openen; koorts blijft groot', async ({ page }) => {
  const errors = await openApp(page);
  for (let i = 0; i < 2; i++) {
    await quick(page, 'Spugen').click();
    await dlg(page).getByLabel('Hoeveel?').selectOption('met kracht');
    await dlg(page).getByRole('button', { name: 'Opslaan' }).click();
  }
  await expect(page.locator('main > section .signal')).toHaveCount(0);
  await page.getByRole('button', { name: /aandachtspunt/ }).click();
  await expect(dlg(page)).toContainText('met kracht gespuugd');
  await dlg(page).getByRole('button', { name: 'Sluiten' }).click();

  await quick(page, 'Temp.').click();
  await dlg(page).getByLabel(/Temperatuur/).fill('38,2');
  await dlg(page).getByRole('button', { name: 'Opslaan' }).click();
  await expect(page.locator('main .signal.danger')).toContainText('38,2 °C');
  expect(errors).toEqual([]);
});

test('hoofdomtrek registreren en de grafieken hoofdomtrek en gewicht naar lengte', async ({ page }) => {
  const t = new Date(Date.now() - 36e5).toISOString();
  const e = (id, type, waarde) => ({ id, tijdstip: t, babyId: 'b1', type, waarde, eenheid: '', details: {}, notitie: '',
    door: 'Testouder', aangemaakt: t, status: 'actief' });
  const errors = await openApp(page, seedLog({ dagenOud: 20, log: [e('w1', 'gewicht', 3900), e('l1', 'lengte', 53)] }));
  await page.getByRole('button', { name: /Meer registreren/ }).click();
  await dlg(page).getByRole('button', { name: /Hoofdomtrek/ }).click();
  await dlg(page).getByLabel('Hoofdomtrek (cm)').fill('36,8');
  await dlg(page).getByRole('button', { name: 'Opslaan' }).click();
  await expect(page.locator('#toast')).toContainText('Hoofdomtrek opgeslagen');

  await page.locator('#nav button[data-view="groei"]').click();
  await page.getByRole('button', { name: 'Hoofd', exact: true }).click();
  const hoofd = page.locator('section.card', { has: page.locator('h2', { hasText: 'Hoofdomtrek' }) });
  await expect(hoofd).toContainText('36,8 cm');
  await expect(hoofd.locator('.kpi')).toContainText('SD');
  await expect(hoofd.locator('.ginfo')).toContainText('Wat zie je?');
  await expect(hoofd.locator('.ginfo')).toContainText('Hoe gaat het?');
  await page.getByRole('button', { name: 'Gewicht/lengte', exact: true }).click();
  const wfh = page.locator('section.card', { has: page.locator('h2', { hasText: 'Gewicht naar lengte' }) });
  await expect(wfh.locator('.kpi')).toContainText('3.900 g');
  await expect(wfh.locator('.kpi')).toContainText('bij 53 cm');
  await expect(wfh.locator('.kpi')).toContainText('SD');
  expect(errors).toEqual([]);
});

test('keuzeknoppen op Groei passen op smalle schermen', async ({ page }) => {
  const errors = await openApp(page);
  await page.locator('#nav button[data-view="groei"]').click();
  await expect(page.getByRole('button', { name: 'Gewicht/lengte', exact: true })).toBeVisible();
  for (const width of [320, 360, 412]) {
    await page.setViewportSize({ width, height: 800 });
    const buiten = await page.locator('.seg').evaluateAll(rijen => rijen.flatMap(rij => [...rij.children]
      .filter(b => b.scrollWidth > b.clientWidth || b.getBoundingClientRect().right > rij.getBoundingClientRect().right + 1)
      .map(b => b.textContent)));
    expect(buiten, `schermbreedte ${width}`).toEqual([]);
  }
  expect(errors).toEqual([]);
});

test('vitamines per baby afvinken bij een tweeling, ook zonder inlog wisselen', async ({ page }) => {
  const DAG = 864e5, geb = new Date(Date.now() - 10 * DAG).toISOString();
  const storage = seedLog({ dagenOud: 10 });
  const cache = JSON.parse(storage['kh.cache.test-logboek']);
  cache.babies.push({ babyId: 'b2', naam: 'Sem', geboortemoment: geb, geboortegewicht: 3200, lengte: 49, geslacht: 'm', zwangerschap: '' });
  cache.babyRows = 2;
  cache.set = { vitD: 'ja', vitK: 'ja' };
  storage['kh.cache.test-logboek'] = JSON.stringify(cache);
  const errors = await openApp(page, storage);
  await page.getByRole('button', { name: 'Vitamine D gegeven aan Sem' }).click();
  await expect(page.locator('#toast')).toContainText('afgevinkt voor Sem');
  const q = await queued(page);
  expect(q[0].rows[0][2]).toBe('b2');
  expect(q[0].rows[0][3]).toBe('vitamine');
  await expect(page.getByRole('button', { name: 'Vitamine D gegeven aan Noor' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Vitamine D gegeven aan Sem' })).toHaveCount(0);
  await expect(page.locator('#babybar')).toBeVisible();
  expect(errors).toEqual([]);
});

test('vitamines staan standaard uit', async ({ page }) => {
  const errors = await openApp(page, seedLog({ dagenOud: 10 }));
  await expect(quick(page, 'Plas')).toBeVisible();
  await expect(page.locator('section.card', { has: page.locator('h2', { hasText: 'Vitamines' }) })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('logboek van een ander account geeft een duidelijke melding met keuzes', async ({ page }) => {
  await page.route(/googleapis\.com/, route => route.fulfill({ status: 404, contentType: 'application/json',
    body: JSON.stringify({ error: { message: 'File not found: test-logboek.' } }) }));
  const storage = seedLog();
  storage['kh.tok'] = JSON.stringify({ t: 'nep-token', exp: Date.now() + 36e5 });
  const errors = await openApp(page, storage);
  await page.evaluate(() => loadOrFail());
  await expect(page.locator('main')).toContainText('nog geen toegang tot het logboek');
  await expect(page.getByRole('button', { name: 'Dit logboek openen' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ander gedeeld logboek kiezen' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Uitloggen en ander account kiezen' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('logboek delen met alleen een e-mailadres', async ({ page }) => {
  const posts = [];
  // de rest van Google is onbereikbaar (de app werkt dan met de kopie op het apparaat)
  await page.route(/googleapis\.com/, route => route.abort());
  await page.route(/googleapis\.com\/drive\/v3\/files\/test-logboek\/permissions/, async route => {
    if (route.request().method() === 'POST') { posts.push({ url: route.request().url(), body: route.request().postDataJSON() }); return route.fulfill({ json: { id: 'p1' } }); }
    return route.fulfill({ json: { permissions: [{ type: 'user', role: 'owner', emailAddress: 'ik@voorbeeld.nl', displayName: 'Ik' }] } });
  });
  const storage = seedLog();
  storage['kh.tok'] = JSON.stringify({ t: 'nep-token', exp: Date.now() + 36e5 });
  const errors = await openApp(page, storage);
  await page.evaluate(() => { S.view = 'instellingen'; render(); });
  await page.locator('summary', { hasText: 'Logboek' }).click();
  await page.getByRole('button', { name: /Logboek delen/ }).click();
  await expect(dlg(page)).toContainText('eigenaar');
  await dlg(page).getByLabel(/E-mailadres/).fill('partner@voorbeeld.nl');
  await dlg(page).getByRole('button', { name: 'Delen' }).click();
  await expect(page.locator('#toast')).toContainText('Gedeeld met partner@voorbeeld.nl');
  expect(posts).toHaveLength(1);
  expect(posts[0].body).toEqual({ type: 'user', role: 'writer', emailAddress: 'partner@voorbeeld.nl' });
  expect(posts[0].url).toContain('sendNotificationEmail=true');
  expect(decodeURIComponent(posts[0].url)).toContain('index.html?logboek=test-logboek');
  expect(errors).toEqual([]);
});

test('link uit de deelmail toont een uitnodiging om het logboek te openen', async ({ page }) => {
  await page.route(/accounts\.google\.com|apis\.google\.com/, route => route.abort());
  await page.addInitScript(() => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.clear();
    localStorage.setItem('kh.tok', JSON.stringify({ t: 'nep-token', exp: Date.now() + 36e5 })); } });
  await page.goto('/index.html?logboek=1Rk_abcdefghijKLMNOP');
  await expect(page.locator('section.card', { hasText: 'Uitnodiging' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Logboek openen', exact: true })).toBeVisible();
  expect(page.url()).not.toContain('logboek=');
  expect(await page.evaluate(() => localStorage.getItem('kh.uitnodiging'))).toBe('1Rk_abcdefghijKLMNOP');
  await page.getByRole('button', { name: 'Niet nu' }).click();
  await expect(page.locator('section.card', { hasText: 'Uitnodiging' })).toHaveCount(0);
});

test('gekolfde melk per kant op Vandaag en in de grafiek', async ({ page }) => {
  const errors = await openApp(page);
  const moeder = page.locator('section.card', { has: page.locator('h2', { hasText: /^Moeder$/ }) });
  await moeder.getByRole('button', { name: /Kolven/ }).click();
  await dlg(page).getByLabel('Links (ml)').fill('50');
  await dlg(page).getByLabel('Rechts (ml)').fill('70');
  await dlg(page).getByRole('button', { name: 'Opslaan' }).click();
  await expect(moeder).toContainText('Vandaag 120 ml gekolfd (1×: links 50 · rechts 70)');
  await page.locator('#nav button[data-view="tijdlijn"]').click();
  await page.getByRole('button', { name: 'Grafieken' }).click();
  const kaart = page.locator('section.card', { has: page.locator('h2', { hasText: 'Gekolfd door moeder' }) });
  await expect(kaart.locator('.readout')).toContainText('L 50 ml · R 70 ml');
  expect(errors).toEqual([]);
});

test('eigen herinnering: aanmaken, aan de beurt, afvinken en herhalen', async ({ page }) => {
  const errors = await openApp(page);
  await page.evaluate(() => { S.set.toonSlaap = 'ja'; S.set.toonHer = 'ja'; render(); });
  const kaart = () => page.locator('section.card', { has: page.locator('h2', { hasText: 'Herinneringen' }) });
  await kaart().getByRole('button', { name: '+ Nieuw' }).click();
  await dlg(page).getByLabel('Waaraan?').fill('Kolven');
  await dlg(page).getByLabel('Wanneer?').selectOption('1');
  await dlg(page).getByLabel('Herhalen').selectOption('3');
  await dlg(page).getByRole('button', { name: 'Opslaan' }).click();
  await expect(page.locator('#toast')).toContainText('Herinnering om');
  await expect(kaart()).toContainText('Kolven');
  await expect(kaart()).toContainText('elke 3 uur');
  // de herinnering staat in het logboek, maar niet in de tijdlijn
  const q = await queued(page);
  expect(q[0].rows[0][3]).toBe('herinnering');
  // een herinnering die al aan de beurt is, staat bovenaan met Gedaan
  await page.evaluate(() => { const e = S.log.find(x => x.type === 'herinnering'); e.details.om = new Date(Date.now() - 6e4).toISOString(); render(); });
  await expect(page.locator('#toast')).toContainText('⏰ Kolven');
  await expect(kaart()).toContainText('Nu (gepland');
  await kaart().getByRole('button', { name: 'Gedaan' }).click();
  await expect(page.locator('#toast')).toContainText('Volgende keer');
  await expect(kaart()).not.toContainText('Nu (gepland');
  await page.locator('#nav button[data-view="tijdlijn"]').click();
  await expect(page.locator('main')).toContainText('Geen registraties gevonden');
  expect(errors).toEqual([]);
});

test('slaapvoorspelling na een slaapje en het ritme met patroon en dagplan', async ({ page }) => {
  const sliep = new Date(Date.now() - 2 * 36e5).toISOString();
  const errors = await openApp(page, seedLog({ dagenOud: 20, log: [
    { id: 's1', tijdstip: sliep, babyId: 'b1', type: 'slaap', waarde: 90, eenheid: 'min', details: {}, notitie: '', door: 'Testouder', aangemaakt: sliep, status: 'actief' },
  ] }));
  await page.evaluate(() => { S.set.toonSlaap = 'ja'; S.set.toonHer = 'ja'; render(); });
  const slaap = page.locator('section.card', { has: page.locator('h2', { hasText: /^Slaap$/ }) });
  // wakker sinds 30 min, wakkertijd bij 0–6 weken is 45–60 min
  await expect(slaap).toContainText('Wakker sinds');
  await expect(slaap).toContainText('Volgende slaapje tussen');
  await expect(slaap).toContainText('0–6 weken: 45–60 min');
  await slaap.getByRole('button', { name: 'Ritme' }).click();
  await expect(page.locator('h2', { hasText: 'Patroon' })).toBeVisible();
  await expect(page.locator('.bars svg[aria-label="Slaap en voedingen per dag"]')).toBeVisible();
  const plan = page.locator('section.card', { has: page.locator('h2', { hasText: 'Dagritme' }) });
  await expect(plan).toContainText('07:00');
  await expect(plan).toContainText('Bedritueel');
  await expect(plan).toContainText('voed je op verzoek');
  expect(errors).toEqual([]);
});

test('slaap, ritme en herinneringen staan standaard uit en zijn aan te zetten', async ({ page }) => {
  const errors = await openApp(page);
  await expect(page.locator('h2', { hasText: 'Herinneringen' })).toHaveCount(0);
  await expect(page.locator('h2', { hasText: /^Slaap$/ })).toHaveCount(0);
  await page.locator('#nav button[data-view="tijdlijn"]').click();
  await expect(page.getByRole('button', { name: 'Ritme' })).toHaveCount(0);
  await page.locator('#nav button[data-view="instellingen"]').click();
  await page.locator('summary', { hasText: 'Onderdelen' }).click();
  await expect(page.getByLabel(/Slaapvoorspelling en ritme/)).toHaveValue('nee');
  await expect(page.getByLabel(/Eigen herinneringen/)).toHaveValue('nee');
  expect(errors).toEqual([]);
});

test('kolven met de timer en daarna ml per kant invullen', async ({ page }) => {
  const errors = await openApp(page);
  const moeder = page.locator('section.card', { has: page.locator('h2', { hasText: /^Moeder$/ }) });
  await moeder.getByRole('button', { name: /Kolven/ }).click();
  await dlg(page).getByRole('button', { name: '⏱ Timer starten' }).click();
  await expect(page.locator('#toast')).toContainText('Kolftimer gestart');
  const timer = page.locator('section.card', { has: page.locator('.timer') });
  await expect(timer).toContainText('Moeder · 🥛 Kolven');
  await timer.getByRole('button', { name: '⏹ Klaar' }).click();
  await dlg(page).getByLabel('Links (ml)').fill('50');
  await dlg(page).getByLabel('Rechts (ml)').fill('70');
  await dlg(page).getByRole('button', { name: 'Opslaan' }).click();
  await expect(page.locator('#toast')).toContainText('Kolven opgeslagen');
  await expect(timer).toHaveCount(0);
  await expect(moeder).toContainText('Vandaag 120 ml gekolfd (1×: links 50 · rechts 70)');
  expect(errors).toEqual([]);
});

test('elke portie in de melkvoorraad krijgt een code met datum en volgnummer', async ({ page }) => {
  const errors = await openApp(page);
  const moeder = page.locator('section.card', { has: page.locator('h2', { hasText: /^Moeder$/ }) });
  const d = new Date(), code = n => `${d.getDate()}-${d.getMonth() + 1} #${n}`;
  for (const ml of ['60', '80']) {
    await moeder.getByRole('button', { name: /Voorraad/ }).click();
    await dlg(page).getByLabel('Hoeveelheid (ml)').fill(ml);
    await dlg(page).getByRole('button', { name: 'Opslaan' }).click();
  }
  await expect(page.locator('#toast')).toContainText(`Schrijf op het zakje: ${code(2)} · 80 ml`);
  const voorraad = page.locator('section.card', { has: page.locator('h2', { hasText: 'Melkvoorraad' }) });
  await expect(voorraad.locator('.code')).toHaveText([code(1), code(2)]);
  expect(errors).toEqual([]);
});

test('mijlpaalmelding op Vandaag is weg te klikken en blijft in de lijst Mijlpalen', async ({ page }) => {
  const t = new Date(Date.now() - 36e5).toISOString();
  const w = { id: 'w1', tijdstip: t, babyId: 'b1', type: 'gewicht', waarde: 3450, eenheid: 'g', details: {}, notitie: '',
    door: 'Testouder', aangemaakt: t, status: 'actief' };
  const errors = await openApp(page, seedLog({ log: [w] }));
  const melding = page.locator('section.card', { hasText: 'Noor: terug op geboortegewicht!' });
  await expect(melding).toBeVisible();
  await melding.getByRole('button', { name: 'Melding sluiten' }).click();
  await expect(page.getByText('Noor: terug op geboortegewicht!')).toHaveCount(0);
  // na herladen blijft hij weg
  await page.reload();
  await expect(page.locator('#babyline')).toContainText('Noor');
  await expect(page.getByText('Noor: terug op geboortegewicht!')).toHaveCount(0);
  // in de lijst Mijlpalen staat hij nog
  await page.locator('#nav button[data-view="tijdlijn"]').click();
  await page.getByRole('button', { name: 'Mijlpalen', exact: true }).click();
  await expect(page.locator('ul.list')).toContainText('Terug op geboortegewicht');
  expect(errors).toEqual([]);
});

test('mijlpalen: meer leeftijden automatisch en meer momenten om vast te leggen, per fase', async ({ page }) => {
  const errors = await openApp(page, seedLog({ dagenOud: 400 }));
  await page.locator('#nav button[data-view="tijdlijn"]').click();
  await page.getByRole('button', { name: 'Mijlpalen', exact: true }).click();
  const lijst = page.locator('ul.list');
  for (const t of ['2 weken oud', '1 maand oud', '100 dagen oud', '9 maanden oud', '1 jaar oud!']) await expect(lijst).toContainText(t);
  const vast = page.locator('section.card', { has: page.locator('h2', { hasText: 'Vastleggen' }) });
  await expect(vast.locator('h3')).toHaveText(['Eerste weken', 'Eerste maanden', 'Later', 'Bijzondere momenten']);
  await vast.getByRole('button', { name: /Eerste tandje/ }).click();
  await dlg(page).getByRole('button', { name: 'Vastleggen' }).click();
  await expect(lijst).toContainText('Eerste tandje');
  await expect(vast.getByRole('button', { name: /Eerste tandje/ })).toHaveCount(0);
  expect(errors).toEqual([]);
});
