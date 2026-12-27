const { test, expect } = require('@playwright/test');
const { DAY, seedLog, openApp, queued } = require('./helpers');

const quick = (page, label) => page.locator(`.quick button[data-q="${label.toLowerCase().replace('.', '')}"]`);
const naarTab = (page, view) => page.locator(`button[data-view="${view}"]`).click();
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

test('begintijd van slaap achteraf volgt de duur, tot je hem zelf aanpast', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-26T09:37:00Z'));   // 10:37 in Nederland
  const errors = await openApp(page);
  await quick(page, 'Slaap').click();
  const duur = dlg(page).getByLabel(/duur/), begin = dlg(page).getByLabel('In slaap gevallen om');
  await expect(begin).toHaveValue('2026-12-26T10:37');
  await duur.pressSequentially('20');
  await expect(begin).toHaveValue('2026-12-26T10:17');
  await dlg(page).getByRole('button', { name: 'Opslaan' }).click();
  await expect(page.locator('#toast')).toContainText('Slaap opgeslagen');
  expect((await queued(page))[0].rows[0]).toContain('2026-12-26T09:17:00.000Z');
  // zelf aangepast: de duur verandert de tijd niet meer
  await quick(page, 'Slaap').click();
  await begin.fill('2026-12-26T08:00');
  await duur.fill('45');
  await expect(begin).toHaveValue('2026-12-26T08:00');
  expect(errors).toEqual([]);
});

test('ingevulde tijd klopt ook in de nacht dat de klok teruggaat', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-10-24T23:30:00Z'));   // 01:30 zomertijd
  await openApp(page);
  await quick(page, 'Slaap').click();
  await expect(dlg(page).getByLabel('In slaap gevallen om')).toHaveValue('2026-10-25T01:30');
});

test('invoervelden volgen het donkere thema, zodat het kalendericoon zichtbaar is', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await openApp(page);
  const schema = thema => page.evaluate(t => { document.documentElement.dataset.theme = t; return getComputedStyle(document.querySelector('#dlg')).colorScheme; }, thema);
  expect(await schema('auto')).toBe('dark');
  expect(await schema('dark')).toBe('dark');
  expect(await schema('light')).toBe('normal');
});

test('medicijn met interval waarschuwt bij een te vroege dosis', async ({ page }) => {
  const errors = await openApp(page);
  await naarTab(page, 'moeder');
  const moeder = page.locator('section.card', { has: page.locator('h2', { hasText: /^Moeder$/ }) });
  await moeder.getByRole('button', { name: /Medicijn/ }).click();
  await expect(dlg(page)).toContainText('Medicijn voor moeder');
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
  await naarTab(page, 'moeder');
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
  await naarTab(page, 'moeder');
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
  await naarTab(page, 'moeder');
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
  await expect(dlg(page)).not.toContainText('pijn 2/10');   // van de moeder: alleen op het tabblad Moeder
  await dlg(page).getByRole('button', { name: 'Sluiten' }).click();

  await page.evaluate(() => { window.print = () => {}; });
  await page.locator('#nav button[data-view="tijdlijn"]').click();
  await page.getByRole('button', { name: /Overzicht afdrukken/ }).click();
  await dlg(page).getByRole('button', { name: 'Maken' }).click();
  const print = page.locator('#print');
  await expect(print).toContainText('Medicijnen');
  await expect(print).not.toContainText(/moeder|pijn 2/i);
  // tekst uit notities wordt ge-escaped, niet als HTML uitgevoerd
  await expect(print.locator('b')).toHaveCount(0);
  await expect(print).toContainText("<b>'s avonds</b>");

  await naarTab(page, 'moeder');
  await page.getByRole('button', { name: /Overdracht/ }).click();
  await dlg(page).getByLabel('Periode').selectOption('4');
  await expect(dlg(page)).toContainText('pijn 2/10');
  await expect(dlg(page)).not.toContainText(/gespuugd|Vitamine X/);
  await dlg(page).getByRole('button', { name: 'Sluiten' }).click();
  await page.getByRole('button', { name: /Overzicht afdrukken/ }).click();
  await dlg(page).getByRole('button', { name: 'Maken' }).click();
  await expect(print).toContainText('Herstel en medicijnen');
  await expect(print).toContainText('pijn 2/10');
  await expect(print).not.toContainText(/Voedingen|Noor/);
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
  const naar = v => naarTab(page, v);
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
    await page.getByRole('button', { name: /Meer registreren/ }).click();
    await dlg(page).getByRole('button', { name: /Spugen/ }).click();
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

test('gewichtveld toont het gemiddelde voor de leeftijd als voorbeeld', async ({ page }) => {
  const errors = await openApp(page, seedLog({ dagenOud: 60 }));
  const voorbeeld = (dagen, extra = {}) => page.evaluate(([d, x]) => gewichtVoorbeeld({ geboortemoment: new Date(Date.now() - d * 864e5).toISOString(),
    geboortegewicht: 3400, geslacht: 'v', zwangerschap: '', ...x }), [dagen, extra]);
  const v = await voorbeeld(60), m = await voorbeeld(60, { geslacht: 'm' });
  expect(v).toBeGreaterThan(4500); expect(v).toBeLessThan(5300);
  expect(m).toBeGreaterThan(v);
  expect(Math.abs(await voorbeeld(60, { geslacht: '' }) - (v + m) / 2)).toBeLessThanOrEqual(10);
  expect(await voorbeeld(60, { zwangerschap: '30' })).toBeLessThan(v);
  expect(await voorbeeld(3)).toBe(3400);
  expect(await voorbeeld(3, { geboortegewicht: '' })).toBe(3420);
  expect(await voorbeeld(60, { geboortemoment: '' })).toBe(3400);
  expect(await voorbeeld(900)).toBe(12160);

  await page.getByRole('button', { name: /Meer registreren/ }).click();
  await dlg(page).getByRole('button', { name: /Gewicht/ }).click();
  const veld = dlg(page).getByLabel('Gewicht (gram)');
  await expect(veld).toHaveAttribute('placeholder', `bijv. ${v}`);
  await expect(veld).toHaveValue('');
  // Een eerdere datum kiezen past het voorbeeld aan
  const eerder = await page.evaluate(() => toLocalInput(new Date(Date.now() - 58 * 864e5)));
  await dlg(page).getByLabel('Tijdstip').fill(eerder);
  await dlg(page).getByLabel('Tijdstip').blur();
  await expect(veld).toHaveAttribute('placeholder', 'bijv. 3400');
  // Het voorbeeld wordt nooit vanzelf opgeslagen
  await dlg(page).getByRole('button', { name: 'Opslaan' }).click();
  await expect(dlg(page)).toBeVisible();
  expect(await queued(page)).toEqual([]);
  // Zwaarder dan 10 kg kan ook
  await veld.fill('10400');
  await dlg(page).getByRole('button', { name: 'Opslaan' }).click();
  await expect(page.locator('#toast')).toContainText('Gewicht opgeslagen');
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
  // de link in die e-mail is niet aan te tikken, dus de app vraagt hem zelf te sturen
  await expect(dlg(page)).toContainText('Gedeeld met partner@voorbeeld.nl. Stuur nu ook de link');
  await page.evaluate(() => { navigator.share = async d => { window.gedeeld = d.text; }; });
  await dlg(page).getByRole('button', { name: /Link sturen/ }).click();
  expect(await page.evaluate(() => gedeeld)).toContain('index.html?logboek=test-logboek ');
  expect(errors).toEqual([]);
});

test('gedeeld logboek openen: met een link meteen het juiste bestand, anders zoeken op Kraamhulp', async ({ page }) => {
  await page.route(/googleapis\.com/, route => route.abort());
  const storage = { 'kh.tok': JSON.stringify({ t: 'nep-token', exp: Date.now() + 36e5 }) };
  const errors = await openApp(page, storage);
  // de kiezer van Google nadoen: onthouden welke lijsten erin staan
  await page.evaluate(() => {
    window.kiezers = [];
    class DocsView { setMode() { return this; } setFileIds(x) { this.ids = x; return this; } setQuery(x) { this.zoek = x; return this; } }
    class PickerBuilder { constructor() { this.v = []; } addView(v) { this.v.push({ ...v }); return this; } build() { return { setVisible: () => kiezers.push(this.v) }; } }
    for (const k of ['setOAuthToken', 'setDeveloperKey', 'setAppId', 'setTitle', 'setCallback']) PickerBuilder.prototype[k] = function () { return this; };
    window.google = { picker: { DocsView, PickerBuilder, ViewId: {}, DocsViewMode: {}, Action: {} } };
    S.pickerReady = true;
  });
  const id = '1Rk_abcdefghijKLMNOPqrstuv-wx', open = () => page.getByRole('button', { name: 'Gedeeld logboek openen' }).click();
  for (const link of [`https://docs.google.com/spreadsheets/d/${id}/edit?usp=sharing`, `https://kraamhulp.online/?logboek=${id}`, `Kijk: https://drive.google.com/open?id=${id}&x=1`, id]) {
    await open();
    await dlg(page).getByLabel('Link naar het logboek').fill(link);
    await dlg(page).getByRole('button', { name: 'Openen', exact: true }).click();
    await expect(dlg(page)).toBeHidden();
    await expect.poll(() => page.evaluate(() => kiezers.pop())).toEqual([{ ids: id }]);
  }
  await open();
  await dlg(page).getByLabel('Link naar het logboek').fill('https://voorbeeld.nl/iets');
  await dlg(page).getByRole('button', { name: 'Openen', exact: true }).click();
  await expect(page.locator('#toast')).toContainText('geen link naar een logboek');
  await dlg(page).getByRole('button', { name: /Zoek in Google Drive/ }).click();
  await expect.poll(() => page.evaluate(() => kiezers.pop())).toEqual([{ zoek: 'Kraamhulp' }, {}]);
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

test('gekolfde melk per kant op Moeder en in de grafiek', async ({ page }) => {
  const errors = await openApp(page);
  await naarTab(page, 'moeder');
  const moeder = page.locator('section.card', { has: page.locator('h2', { hasText: /^Moeder$/ }) });
  await moeder.getByRole('button', { name: /Kolven/ }).click();
  await dlg(page).getByLabel('Links (ml)').fill('50');
  await dlg(page).getByLabel('Rechts (ml)').fill('70');
  await dlg(page).getByRole('button', { name: 'Opslaan' }).click();
  await expect(moeder).toContainText('Vandaag 120 ml gekolfd (1×: links 50 · rechts 70)');
  const kaart = page.locator('section.card', { has: page.locator('h2', { hasText: 'Gekolfd per dag' }) });
  await expect(kaart.locator('.readout')).toContainText('L 50 ml · R 70 ml');
  expect(errors).toEqual([]);
});

test('eigen herinnering: aanmaken, aan de beurt, afvinken en herhalen', async ({ page }) => {
  const errors = await openApp(page);
  await page.evaluate(() => { S.set.toonSlaap = 'ja'; S.set.toonHer = 'ja'; render(); });
  const kaart = () => page.locator('section.card', { has: page.locator('h2', { hasText: 'Herinneringen' }) });
  await kaart().getByRole('button', { name: '+ Nieuw' }).click();
  await dlg(page).getByLabel('Waaraan?').fill('Voeden');
  await dlg(page).getByLabel('Wanneer?').selectOption('1');
  await dlg(page).getByLabel('Herhalen').selectOption('3');
  await dlg(page).getByRole('button', { name: 'Opslaan' }).click();
  await expect(page.locator('#toast')).toContainText('Herinnering om');
  await expect(kaart()).toContainText('Voeden');
  await expect(kaart()).toContainText('elke 3 uur');
  // de herinnering staat in het logboek, maar niet in de tijdlijn
  const q = await queued(page);
  expect(q[0].rows[0][3]).toBe('herinnering');
  // een herinnering die al aan de beurt is, staat bovenaan met Gedaan
  await page.evaluate(() => { const e = S.log.find(x => x.type === 'herinnering'); e.details.om = new Date(Date.now() - 6e4).toISOString(); render(); });
  await expect(page.locator('#toast')).toContainText('⏰ Voeden');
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
  await page.locator('#gear').click();
  await page.locator('summary', { hasText: 'Onderdelen' }).click();
  await expect(page.getByLabel(/Slaapvoorspelling en ritme/)).toHaveValue('nee');
  await expect(page.getByLabel(/Eigen herinneringen/)).toHaveValue('nee');
  expect(errors).toEqual([]);
});

test('kolven met de timer en daarna ml per kant invullen', async ({ page }) => {
  const errors = await openApp(page);
  await naarTab(page, 'moeder');
  const moeder = page.locator('section.card', { has: page.locator('h2', { hasText: /^Moeder$/ }) });
  await moeder.getByRole('button', { name: /Kolven/ }).click();
  await dlg(page).getByRole('button', { name: '⏱ Timer starten' }).click();
  await expect(page.locator('#toast')).toContainText('Kolftimer gestart');
  const timer = page.locator('section.card', { has: page.locator('.timer') });
  await naarTab(page, 'vandaag');
  await expect(timer).toHaveCount(0);
  await expect(quick(page, 'Kolven')).toContainText('loopt nu');
  await naarTab(page, 'moeder');
  await expect(timer).toContainText('🥛 Kolven');
  await timer.getByRole('button', { name: '⏹ Klaar' }).click();
  await dlg(page).getByLabel('Links (ml)').fill('50');
  await dlg(page).getByLabel('Rechts (ml)').fill('70');
  await dlg(page).getByRole('button', { name: 'Opslaan' }).click();
  await expect(page.locator('#toast')).toContainText('Kolven opgeslagen');
  await expect(timer).toHaveCount(0);
  await naarTab(page, 'moeder');
  await expect(moeder).toContainText('Vandaag 120 ml gekolfd (1×: links 50 · rechts 70)');
  expect(errors).toEqual([]);
});

test('elke portie in de melkvoorraad krijgt een code met datum en volgnummer', async ({ page }) => {
  const errors = await openApp(page);
  await naarTab(page, 'moeder');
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
  await naarTab(page, 'groei');
  await page.getByRole('button', { name: 'Mijlpalen', exact: true }).click();
  await expect(page.locator('ul.list')).toContainText('Terug op geboortegewicht');
  expect(errors).toEqual([]);
});

test('mijlpalen: meer leeftijden automatisch en meer momenten om vast te leggen, per fase', async ({ page }) => {
  const errors = await openApp(page, seedLog({ dagenOud: 400 }));
  await naarTab(page, 'groei');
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

// ---- Vaccinaties ----
const metVaccinaties = (geboren, { zwangerschap = '', aan = true } = {}) => {
  const seed = seedLog(), k = 'kh.cache.test-logboek', c = JSON.parse(seed[k]);
  Object.assign(c.babies[0], { geboortemoment: geboren, zwangerschap });
  if (aan) c.set = { toonVac: 'ja' };
  return { ...seed, [k]: JSON.stringify(c) };
};
const vacKaart = page => page.locator('section.card', { has: page.locator('h2', { hasText: 'Vaccinaties' }) });

test('vaccinaties staan standaard uit', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-26T09:00:00Z'));
  const errors = await openApp(page, metVaccinaties('2026-11-13T09:00:00Z', { aan: false }));   // 6 weken: zou nu aan de beurt zijn
  await expect(page.locator('#babyline')).toContainText('Noor');
  await expect(page.locator('main')).not.toContainText('Vaccinaties');
  await naarTab(page, 'groei');
  await expect(page.getByRole('button', { name: 'Vaccinaties', exact: true })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('vaccinaties: van de regel op Vandaag naar het schema, afvinken en aanpassen', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-26T09:00:00Z'));
  const errors = await openApp(page, metVaccinaties('2026-11-13T09:00:00Z'));
  await page.locator('.vacregel .sigline').click();
  const rij = vacKaart(page).locator('.vit', { hasText: '6 tot 9 weken' });
  await expect(rij).toContainText('Tussen 25 december 2026 en 21 januari 2027');
  await expect(vacKaart(page).getByRole('button', { name: '5 maanden gehad' })).toHaveCount(0);   // nog lang niet aan de beurt
  await rij.getByRole('button', { name: '6 tot 9 weken gehad' }).click();
  await dlg(page).getByLabel('Tijdstip').fill('2027-01-05T10:00');
  await dlg(page).getByRole('button', { name: 'Opslaan' }).click();
  await expect(page.locator('#toast')).toContainText('al is geweest');
  await dlg(page).getByLabel('Tijdstip').fill('2026-12-25T10:00');
  await dlg(page).getByLabel(/Wat is er gegeven/).fill('Rotavirus, DKTP-Hib-HepB');
  await dlg(page).getByRole('button', { name: 'Opslaan' }).click();
  await expect(rij).toContainText('Gegeven op 25 december 2026');
  await rij.getByRole('button', { name: /bewerken/ }).click();
  await dlg(page).getByLabel('Wat is er gegeven?').fill('Rotavirus');
  await dlg(page).getByRole('button', { name: 'Opslaan' }).click();
  await expect(rij).not.toContainText('DKTP');
  await naarTab(page, 'vandaag');
  await expect(page.locator('.vacregel')).toHaveCount(0);
  await expect(page.locator('ul.list')).toContainText('Vaccinatie 6 tot 9 weken · Rotavirus');
  expect(errors).toEqual([]);
});

test('vaccinaties: de regel op Vandaag is weg te klikken en komt niet terug', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-26T09:00:00Z'));
  await openApp(page, metVaccinaties('2026-11-13T09:00:00Z'));
  await page.locator('.vacregel').getByRole('button', { name: /sluiten/ }).click();
  await expect(page.locator('.vacregel')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('#babyline')).toContainText('Noor');
  await expect(page.locator('.vacregel')).toHaveCount(0);
});

test('vaccinaties: schema volgt geboortedatum en zwangerschapsduur', async ({ page }) => {
  await openApp(page, metVaccinaties('2026-11-13T09:00:00Z'));
  const schema = (geboortemoment, zwangerschap = '') => page.evaluate(b => vacMomenten(b).map(m => [m.id, m.vaccins, m.wanneer]), { geboortemoment, zwangerschap });
  const winter = await schema('2026-11-13T09:00:00Z');
  expect(winter.map(x => x[0])).toEqual(['rsv', 'w6', 'm3', 'm5', 'm12', 'm14', 'm36']);
  expect(winter[0][2]).toContain('eerste 2 weken');
  expect(winter[1][1]).toBe('Rotavirus');
  expect(winter[2]).toEqual(['m3', 'Rotavirus, DKTP-Hib-HepB, Pneumokokken', 'rond 13 februari 2027']);
  expect((await schema('2026-11-13T09:00:00Z', 35))[1][1]).toBe('Rotavirus, DKTP-Hib-HepB');
  expect((await schema('2026-06-10T09:00:00Z'))[0][2]).toBe('in september of oktober 2026');
  expect((await schema('2026-11-30T09:00:00Z'))[2][2]).toBe('rond 28 februari 2027');
  expect((await schema('2024-06-10T09:00:00Z'))[0][0]).toBe('w6');   // RS-virus pas voor geboren vanaf april 2025
  expect(await schema('2023-06-10T09:00:00Z')).toEqual([]);
});

// ---- Indeling ----
const reg = (type, dagenGeleden, extra = {}) => {
  const t = new Date(Date.now() - dagenGeleden * DAY).toISOString();
  return { id: `${type}-${dagenGeleden}`, tijdstip: t, babyId: 'b1', type, waarde: '', eenheid: '', details: {}, notitie: '',
    door: 'Testouder', aangemaakt: t, status: 'actief', ...extra };
};
const reeks = (type, van, tot, extra) => Array.from({ length: tot - van + 1 }, (_, i) => reg(type, van + i + 0.01, extra));
const sorteer = log => log.sort((a, b) => b.tijdstip.localeCompare(a.tijdstip));
const knoppen = page => page.locator('.quick button[data-q]').evaluateAll(x => x.map(b => b.dataset.q));
const EERSTE_WEKEN = ['borst', 'fles', 'plas', 'poep', 'slaap', 'kolven', 'temp'];

test('knoppen tonen wanneer iets voor het laatst was', async ({ page }) => {
  const uur = 1 / 24;
  const errors = await openApp(page, seedLog({ log: sorteer([
    reg('borst', 2 * uur, { waarde: 15, details: { kant: 'links' } }), reg('fles', 5 * uur, { waarde: 60 }),
    reg('slaap', 3 * uur, { waarde: 120 }), reg('kolven', 4 * uur, { waarde: 80, babyId: 'moeder' }), reg('temp', 60 * uur, { waarde: 36.8 }),
  ]) }));
  await expect(quick(page, 'Borst')).toContainText(/links2u 0\dm/);
  await expect(quick(page, 'Fles')).toContainText(/60 ml5u 0\dm/);
  await expect(quick(page, 'Slaap')).toContainText(/wakker1u 0\dm/);
  await expect(quick(page, 'Kolven')).toContainText(/80 ml4u 0\dm/);
  await expect(quick(page, 'Temp.')).toContainText('36,8 °C2 dagen');
  await expect(quick(page, 'Plas').locator('small')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('ongebruikte knoppen gaan naar Meer en komen terug na gebruik; kolven blijft staan', async ({ page }) => {
  const errors = await openApp(page, seedLog({ dagenOud: 90, log: sorteer([
    ...reeks('borst', 0, 20, { waarde: 15, details: { kant: 'links' } }), ...reeks('plas', 0, 20), ...reeks('slaap', 0, 20, { waarde: 60 }),
    reg('fles', 8.5, { waarde: 60 }), reg('poep', 9.5),
  ]) }));
  expect(await knoppen(page)).toEqual(['borst', 'plas', 'slaap', 'kolven']);
  await page.getByRole('button', { name: /Meer registreren/ }).click();
  await dlg(page).getByRole('button', { name: /Fles/ }).click();
  await dlg(page).getByRole('button', { name: 'Opslaan' }).click();
  await expect(quick(page, 'Fles')).toBeVisible();
  expect(await knoppen(page)).toEqual(['borst', 'fles', 'plas', 'slaap', 'kolven']);
  expect(errors).toEqual([]);
});

test('de leeftijd bepaalt de knoppen, per baby bij verschillende leeftijden', async ({ page }) => {
  const storage = seedLog({ dagenOud: 20, log: sorteer([
    ...reeks('borst', 0, 18, { waarde: 15 }),
    ...reeks('fles', 0, 18, { waarde: 150, babyId: 'b2' }).map(e => ({ ...e, id: 'b2' + e.id })),
  ]) });
  const cache = JSON.parse(storage['kh.cache.test-logboek']);
  cache.babies.push({ ...cache.babies[0], babyId: 'b2', naam: 'Sem', geboortemoment: new Date(Date.now() - 400 * DAY).toISOString() });
  storage['kh.cache.test-logboek'] = JSON.stringify(cache);
  const errors = await openApp(page, storage);
  // eerste weken: vaste knoppen, ook als ze niet gebruikt zijn
  expect(await knoppen(page)).toEqual(EERSTE_WEKEN);
  await page.locator('#babybar button', { hasText: 'Sem' }).click();
  await expect(page.locator('.stats button')).toHaveCount(1);   // Sem: alleen voedingen worden bijgehouden
  expect(await knoppen(page)).toEqual(['fles', 'kolven']);
  await page.locator('#babybar button', { hasText: 'Noor' }).click();
  expect(await knoppen(page)).toEqual(EERSTE_WEKEN);
  expect(errors).toEqual([]);
});

test('wat ouders zelf vaak registreren krijgt een knop op Vandaag', async ({ page }) => {
  const errors = await openApp(page, seedLog({ dagenOud: 20, log: sorteer([
    ...reeks('medicijn', 1, 3, { details: { naam: 'Druppels' } }), ...reeks('spugen', 1, 2),
  ]) }));
  expect(await knoppen(page)).toEqual([...EERSTE_WEKEN, 'medicijn']);
  await page.getByRole('button', { name: /Meer registreren/ }).click();
  await expect(dlg(page).getByRole('button', { name: /Medicijn/ })).toHaveCount(0);
  await expect(dlg(page).getByRole('button', { name: /Spugen/ })).toBeVisible();
  expect(errors).toEqual([]);
});

test('een nieuw logboek van een oudere baby begint met de gewone knoppen', async ({ page }) => {
  await openApp(page, seedLog({ dagenOud: 100, log: sorteer(reeks('fles', 0, 4, { waarde: 150 })) }));
  expect(await knoppen(page)).toEqual(['borst', 'fles', 'plas', 'poep', 'slaap', 'kolven']);
});

test('wie slaap en luiers niet meer bijhoudt, ziet geen totalen die niet kloppen', async ({ page }) => {
  const errors = await openApp(page, seedLog({ dagenOud: 90, log: sorteer([
    ...reeks('fles', 0, 20, { waarde: 150 }), ...reeks('slaap', 12, 20, { waarde: 60 }), ...reeks('plas', 20, 40), ...reeks('poep', 20, 40),
    reg('slaap', 0.1, { waarde: 60 }), reg('temp', 10, { waarde: 38.4 }),
  ]) }));
  const vandaag = page.locator('section.card', { has: page.locator('h2', { hasText: /^Vandaag$/ }) });
  await expect(vandaag).toContainText('Voedingen');
  await expect(vandaag).not.toContainText('Slaap');
  await expect(vandaag).not.toContainText('Luiers');
  await expect(quick(page, 'Slaap')).toBeVisible();
  await expect(quick(page, 'Slaap')).not.toContainText('wakker');
  await expect(quick(page, 'Plas')).toHaveCount(0);
  await expect(page.locator('.signal.danger')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('in de eerste 6 weken blijven de luierwaarschuwing en koorts staan, ook als er weinig is ingevoerd', async ({ page }) => {
  const errors = await openApp(page, seedLog({ dagenOud: 20.5, log: sorteer([
    ...reeks('borst', 0, 18, { waarde: 15, details: { kant: 'links' } }), reg('plas', 18), reg('poep', 18), reg('temp', 4, { waarde: 38.4 }),
  ]) }));
  await expect(page.locator('.diaper')).toBeVisible();
  await expect(quick(page, 'Plas')).toBeVisible();
  await expect(page.locator('main .signal.danger')).toContainText('38,4 °C');
  await page.getByRole('button', { name: /aandachtspunt/ }).click();
  await expect(dlg(page)).toContainText('Te weinig luiers');
  expect(errors).toEqual([]);
});

test('alles van de moeder staat alleen op het tabblad Moeder; een stip wijst op koorts', async ({ page }) => {
  const m = { babyId: 'moeder' };
  const errors = await openApp(page, seedLog({ log: sorteer([reg('herstel', 0.05, { ...m, details: { temp: 38.5, bloed: 'veel' } }),
    reg('kolven', 0.06, { ...m, waarde: 80, details: { links: 40, rechts: 40 } }), reg('voorraad', 0.07, { ...m, waarde: 80, details: { plek: 'koelkast' } }),
    reg('medicijn', 0.08, { ...m, details: { naam: 'Paracetamol' } }), reg('plas', 0.09)]) }));
  const tab = page.locator('#nav button[data-view="moeder"]'), main = page.locator('main');
  const niets = () => expect(main).not.toContainText(/moeder|gekolfd|herstel|voorraad|paracetamol|bloedverlies|38,5/i);
  await expect(tab).toHaveClass(/let/);
  await niets();
  await expect(quick(page, 'Kolven')).toBeVisible();
  await page.getByRole('button', { name: /Meer registreren/ }).click();
  await dlg(page).getByRole('button', { name: /Medicijn/ }).click();
  await expect(dlg(page)).not.toContainText(/moeder/i);
  await expect(dlg(page).locator('datalist option[value="Paracetamol"]')).toHaveCount(0);
  await dlg(page).getByRole('button', { name: 'Annuleren' }).click();
  await naarTab(page, 'tijdlijn');
  for (const deel of ['Alles', 'Per dag', 'Grafieken']) {
    await page.getByRole('button', { name: deel, exact: true }).click();
    await niets();
  }
  await naarTab(page, 'moeder');
  await expect(main.locator('.signal.danger')).toContainText('38,5 °C');
  const lijst = page.locator('section.card', { has: page.locator('h2', { hasText: 'Registraties' }) });
  await expect(lijst.locator('li')).toHaveCount(4);
  await lijst.locator('li', { hasText: 'Paracetamol' }).click();
  await expect(dlg(page)).toContainText('Registratie bewerken');
  expect(errors).toEqual([]);
});

test('herinneringen voor de moeder staan alleen op Moeder', async ({ page }) => {
  const om = new Date(Date.now() - 6e4).toISOString(), m = { babyId: 'moeder' };
  const errors = await openApp(page, seedLog({ log: sorteer([
    reg('herinnering', 0.1, { ...m, details: { tekst: 'Kolven', om } }),
    reg('herinnering', 0.2, { ...m, details: { tekst: 'Vitamine D geven', om: new Date(Date.now() + 36e5).toISOString() } })]) }));
  await page.evaluate(() => { S.set.toonHer = 'ja'; render(); });
  const kaart = page.locator('section.card', { has: page.locator('h2', { hasText: 'Herinneringen' }) });
  await expect(kaart).toContainText('Vitamine D geven');
  await expect(kaart).not.toContainText('Kolven');
  const tab = page.locator('#nav button[data-view="moeder"]');
  await expect(tab).toHaveClass(/let/);
  await naarTab(page, 'moeder');
  await expect(kaart).not.toContainText('Vitamine D');
  await kaart.getByRole('button', { name: 'Gedaan' }).click();
  await expect(tab).not.toHaveClass(/let/);
  await kaart.getByRole('button', { name: '+ Nieuw' }).click();
  await dlg(page).getByLabel('Waaraan?').fill('Water drinken');
  await dlg(page).getByRole('button', { name: 'Opslaan' }).click();
  await expect(kaart).toContainText('Water drinken');
  await naarTab(page, 'vandaag');
  await expect(kaart).not.toContainText('Water drinken');
  expect(errors).toEqual([]);
});

test('meelezers zien nergens iets van de moeder', async ({ page }) => {
  const m = { babyId: 'moeder' };
  // halverwege levensdag 50: geen signaal over de luiers van de baby zelf
  const storage = seedLog({ dagenOud: 49.5, log: sorteer([reg('herstel', 0.05, { ...m, details: { temp: 38.5, bloed: 'veel' } }),
    reg('kolven', 0.06, { ...m, waarde: 80, details: { links: 40, rechts: 40 } }), reg('voorraad', 0.07, { ...m, waarde: 80, details: { plek: 'koelkast' } }),
    reg('medicijn', 0.08, { ...m, details: { naam: 'Paracetamol' } }), reg('plas', 0.09)]) });
  const cache = JSON.parse(storage['kh.cache.test-logboek']);
  cache.canEdit = false;
  storage['kh.cache.test-logboek'] = JSON.stringify(cache);
  const errors = await openApp(page, storage);
  await expect(page.locator('main')).toContainText('Alleen-lezen');
  await expect(page.locator('#nav button[data-view="moeder"]')).toBeHidden();
  await expect(page.locator('main .signal.danger')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /aandachtspunt/ })).toHaveCount(0);
  const niets = async el => { await expect(el).toContainText(/plas/i); await expect(el).not.toContainText(/kolven|gekolfd|herstel|voorraad|paracetamol|bloedverlies/i); };
  await niets(page.locator('main'));
  await page.getByRole('button', { name: /Overdracht/ }).click();
  await dlg(page).getByLabel('Periode').selectOption('24');
  await niets(dlg(page));
  await dlg(page).getByRole('button', { name: 'Sluiten' }).click();
  await naarTab(page, 'tijdlijn');
  await niets(page.locator('main'));
  for (const deel of ['Per dag', 'Grafieken']) { await page.getByRole('button', { name: deel }).click(); await niets(page.locator('main')); }
  await page.evaluate(() => { window.print = () => {}; printReport(7, 'b1'); });
  await niets(page.locator('#print'));
  // ook niet in de kopie op het apparaat
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('kh.cache.test-logboek')).log.map(e => e.type))).toEqual(['plas']);
  expect(errors).toEqual([]);
});

test('fles onthoudt de vorige soort en hoeveelheid; een portie uit de voorraad vult de ml in', async ({ page }) => {
  const errors = await openApp(page, seedLog({ log: [
    reg('fles', 0.1, { waarde: 75, details: { soort: 'kunstvoeding' } }),
    reg('voorraad', 0.2, { babyId: 'moeder', waarde: 110, details: { plek: 'koelkast' } }),
  ] }));
  await quick(page, 'Fles').click();
  await expect(dlg(page).getByLabel('Hoeveelheid (ml)')).toHaveValue('75');
  await expect(dlg(page).getByLabel('Soort')).toHaveValue('kunstvoeding');
  await expect(dlg(page).getByRole('button', { name: 'Opslaan' })).toBeFocused();   // geen toetsenbord
  await dlg(page).getByLabel('Uit de melkvoorraad').selectOption({ index: 1 });
  await expect(dlg(page).getByLabel('Hoeveelheid (ml)')).toHaveValue('110');
  await expect(dlg(page).getByLabel('Soort')).toHaveValue('afgekolfd');
  expect(errors).toEqual([]);
});

test('tikken op een totaal opent de grafiek', async ({ page }) => {
  const errors = await openApp(page, seedLog({ log: [reg('slaap', 0.05, { waarde: 60 }), reg('plas', 0.05)] }));
  await page.getByRole('button', { name: /^Luiers/ }).click();
  await expect(page.locator('[data-graf="luiers"]')).toBeInViewport();
  await naarTab(page, 'vandaag');
  await page.locator('.stats').getByRole('button', { name: /Slaap/ }).click();
  await expect(page.locator('[data-graf="slaap"]')).toBeInViewport();
  expect(errors).toEqual([]);
});

test('Vandaag past op smalle schermen, ook in nachtmodus', async ({ page }) => {
  await openApp(page);
  for (const thema of ['licht', 'nacht']) {
    await page.evaluate(t => setTheme(t), thema);
    for (const width of [320, 360, 412]) {
      await page.setViewportSize({ width, height: 800 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${thema} ${width}`).toBeLessThanOrEqual(0);
      await expect(page.locator('#gear')).toBeInViewport({ ratio: 1 });
    }
  }
});

test('horizontale tijdlijn bij Grafieken toont voedingen, luiers en slaap per dag', async ({ page }) => {
  const nu = new Date('2026-06-10T14:00:00+02:00').getTime();
  await page.clock.install({ time: nu });
  const op = (id, type, tijd, waarde = '') => ({ id, tijdstip: new Date(tijd).toISOString(), babyId: 'b1', type, waarde, eenheid: '', details: {}, notitie: '', door: 'Testouder', aangemaakt: new Date(tijd).toISOString(), status: 'actief' });
  const log = sorteer([
    op('a', 'borst', '2026-06-10T08:00:00+02:00', 15), op('b', 'plas', '2026-06-10T08:30:00+02:00'),
    // vóór 07:00 hoort bij de dag ervoor
    op('c', 'fles', '2026-06-10T05:00:00+02:00', 60), op('d', 'poep', '2026-06-09T12:00:00+02:00'),
  ]);
  const errors = await openApp(page, seedLog({ log }));
  await naarTab(page, 'tijdlijn');
  await page.getByRole('button', { name: 'Grafieken' }).click();
  const kaart = page.locator('section.card', { has: page.locator('h2', { hasText: /^Tijdlijn$/ }) });
  await expect(kaart.locator('.r-bg')).toHaveCount(7);
  await expect(kaart.locator('.readout')).toHaveText(/Sinds 07:00\s+1 voeding · 💧 1 · 💩 0$/);
  await expect(kaart.locator('.legend')).not.toContainText('Slaap');
  await kaart.locator('.b-hit').nth(1).click();
  await expect(kaart.locator('.readout')).toHaveText(/1 voeding · 💧 0 · 💩 1$/);
  await page.evaluate(e => { S.log.push(e); render(); }, op('s', 'slaap', '2026-06-10T09:00:00+02:00', 90));
  await expect(kaart.locator('.legend')).toContainText('Slaap');
  await expect(kaart.locator('.readout')).toContainText('😴 1u 30m');
  await expect(kaart.locator('.t-slaap')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('trendlijn in de staafgrafieken telt alleen volle dagen en vraagt genoeg dagen', async ({ page }) => {
  const nu = new Date('2026-06-10T14:00:00+02:00').getTime();
  await page.clock.install({ time: nu });
  // dag 0 is vandaag (1 voeding); daarvoor elke dag 6 voedingen, op de eerste dag maar 1
  const log = [];
  for (let d = 0; d <= 6; d++) for (let k = 0; k < (d === 0 || d === 6 ? 1 : 6); k++) {
    const t = new Date(nu - d * DAY - k * 36e5).toISOString();
    log.push({ id: `v${d}-${k}`, tijdstip: t, babyId: 'b1', type: 'fles', waarde: 60, eenheid: 'ml', details: {}, notitie: '', door: 'Testouder', aangemaakt: t, status: 'actief' });
  }
  const errors = await openApp(page, seedLog({ dagenOud: 20, log: sorteer(log) }));
  await naarTab(page, 'tijdlijn');
  await page.getByRole('button', { name: 'Grafieken' }).click();
  const lijn = page.locator('[data-graf="voedingen"] .b-trend');
  await expect(lijn).toHaveCount(1);
  // vijf volle dagen met elk 6 voedingen: een vlakke lijn, vandaag en de eerste dag trekken hem niet scheef
  const y = (await lijn.getAttribute('d')).slice(1).split('L').map(p => p.split(',')[1]);
  expect(new Set(y).size).toBe(1);
  await expect(page.locator('[data-graf="luiers"] .b-trend')).toHaveCount(0);
  // nog maar vier volle dagen: geen lijn en geen uitleg
  await page.evaluate(() => { S.log = S.log.filter(e => !/^v[56]-/.test(e.id)); render(); });
  await expect(page.locator('.b-trend')).toHaveCount(0);
  await expect(page.locator('.l-trend')).toHaveCount(0);
  await expect(page.locator('.trend')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('de trend noemt alleen een duidelijke richting en negeert een uitschieter', async ({ page }) => {
  const errors = await openApp(page);
  const uit = await page.evaluate(() => {
    const rij = w => w.map(x => ({ v: { a: x }, trend: { a: true } }));
    const lijn = w => trendLijn(rij(w), 'a').filter(p => Number.isInteger(p[0])).map(p => p[1]);
    const t = (w, ...r) => trendTekst(rij(w), 'a', ...r);
    return {
      op: t([100, 112, 118, 131, 140, 149, 161], 'ml'), neer: t([12, 12, 11, 11, 10, 10, 9, 9, 8, 8], '', true),
      vlak: t([8, 7, 8, 8, 9, 8, 7, 8]), wissel: t([100, 240, 90, 250, 120, 230, 100, 220], 'ml'),
      uitschieter: t([100, 102, 99, 300, 101, 100, 98, 102], 'ml'), weinig: t([1, 2, 3, 4]),
      lijn: Math.max(...lijn([100, 102, 99, 101, 300, 100, 98, 102, 101])),
      bocht: lijn([100, 120, 140, 160, 180, 200, 200, 200, 200, 200, 200, 200]),
    };
  });
  expect(uit.op).toBe('stijgt: elke dag ongeveer 10 ml meer');
  expect(uit.neer).toBe('daalt: elke week ongeveer 4 minder');
  expect(uit.vlak).toBe('blijft ongeveer gelijk');
  expect(uit.wissel).toBe('wisselt per dag, geen duidelijke richting');
  expect(uit.uitschieter).toBe('blijft ongeveer gelijk');
  expect(uit.weinig).toBeNull();
  // één dag van 300 trekt de lijn niet omhoog
  expect(uit.lijn).toBeLessThan(110);
  // de lijn buigt mee: eerst omhoog, daarna vlak
  expect(uit.bocht[4] - uit.bocht[0]).toBeGreaterThan(50);
  expect(Math.abs(uit.bocht[11] - uit.bocht[9])).toBeLessThan(5);
  expect(errors).toEqual([]);
});
