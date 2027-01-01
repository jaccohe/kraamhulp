// Stand Zwanger: vóór de geboorte alleen weken, groei, weeën, vliezen en bellen; na de geboorte de gewone app.
const { test, expect } = require('@playwright/test');
const { DAY, openApp, queued } = require('./helpers');

const MIN = 6e4;
const datum = dagen => { const d = new Date(Date.now() + dagen * DAY); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
let nr = 0;
const zw = (type, minGeleden, waarde = '', details = {}, status = 'actief') => { const t = new Date(Date.now() - minGeleden * MIN).toISOString();
  return { id: 'z' + ++nr, tijdstip: t, babyId: 'zwanger', type, waarde, eenheid: '', details, notitie: '', door: 'Testouder', aangemaakt: t, status }; };
const opslag = ({ over = 28, set = {}, log = [], canEdit = true, babies = [] } = {}) => ({
  'kh.sheetId': 'test-logboek', 'kh.naam': 'Testouder',
  'kh.cache.test-logboek': JSON.stringify({ log, babies, babyRows: babies.length, set: over == null ? {} : { uitgerekend: datum(over), ...set }, sheetName: 'Test', canEdit, t: Date.now() }),
});
// Google Sheets nadoen voor wat niet via de wachtrij gaat
const zonderGoogle = page => page.evaluate(() => { window.gestuurd = []; api = async (url, o) => { gestuurd.push([decodeURIComponent(url), o?.body]); return {}; }; });
const naarBevalling = page => page.getByRole('button', { name: 'Weeën of vliezen gebroken?' }).click();
const kaart = (page, kop) => page.locator('#view .card').filter({ has: page.locator('h2', { hasText: new RegExp(`^${kop}$`) }) });

test('leeg logboek: Nog zwanger zet de stand aan', async ({ page }) => {
  const errors = await openApp(page, opslag({ over: null }));
  await zonderGoogle(page);
  await page.getByRole('button', { name: 'Nog zwanger' }).click();
  await page.getByRole('button', { name: 'Opslaan' }).click();
  await expect(page.locator('#toast')).toContainText('Controleer de uitgerekende datum');
  await page.getByLabel('Uitgerekende datum').fill(datum(26));
  await page.getByRole('button', { name: 'Opslaan' }).click();
  await expect(page.locator('#babyline')).toHaveText('36 weken en 2 dagen zwanger');
  await expect(kaart(page, 'Zwanger')).toContainText('nog 26 dagen');
  await expect(kaart(page, 'Groei')).toContainText('Gemiddeld bij 36 weken');
  await expect(kaart(page, 'Groei')).toContainText('ongeveer 2,8 kg');
  await expect(kaart(page, 'Groei')).toContainText('tussen 2,4 kg en 3,3 kg');
  await expect(page.locator('#nav')).toBeHidden();
  expect(await page.evaluate(() => JSON.parse(gestuurd[0][1]).values.find(r => r[0] === 'uitgerekend')[1])).toBe(datum(26));
  // Instellingen heeft geen babyonderdelen, en je kunt terug
  await page.locator('#gear').click();
  await expect(page.locator('summary', { hasText: 'Tijd tussen voedingen' })).toHaveCount(0);
  await page.getByRole('button', { name: '‹ Terug' }).click();
  await expect(kaart(page, 'Weeën')).toHaveCount(0);   // pas na het schuiven of de knop
  await naarBevalling(page);
  await expect(kaart(page, 'Weeën')).toBeVisible();
  expect(errors).toEqual([]);
});

test('weeëntimer: starten, stoppen, dubbele tik en verwijderen', async ({ page }) => {
  await page.clock.install();
  const errors = await openApp(page, opslag({ over: 5 }));
  const knop = page.locator('.weeknop');
  await naarBevalling(page);
  await knop.click();
  await expect(knop).toHaveText('Wee is voorbij');
  await knop.click();   // dubbele tik telt niet
  await expect(knop).toHaveText('Wee is voorbij');
  await page.reload();   // de timer loopt door als de app dicht is geweest
  await page.clock.runFor(50000);
  await knop.click();
  await expect(knop).toHaveText('Wee begint');
  const w = await page.evaluate(() => S.log[0]);
  expect(w.status).toBe('actief'); expect(w.babyId).toBe('zwanger');
  expect(w.waarde).toBeGreaterThanOrEqual(49); expect(w.waarde).toBeLessThan(60);
  expect((await queued(page)).map(q => q.tab)).toEqual(['Log', 'Bewerkingen']);
  // vergeten te stoppen: de app vraagt hoelang het duurde
  await page.clock.runFor(5000);
  await knop.click();
  await page.clock.runFor(6 * MIN);
  await knop.click();
  await page.getByLabel('Duur in seconden').fill('65');
  await page.getByRole('button', { name: 'Opslaan' }).click();
  await expect(kaart(page, 'Weeën').locator('li')).toHaveCount(0);   // de lijst komt pas als je erom vraagt
  await page.getByRole('button', { name: 'Toon alle 2 weeën' }).click();
  await expect(kaart(page, 'Weeën').locator('li').first()).toContainText('Duurde 1 min 5 sec');
  await page.clock.runFor(5000);
  await knop.click();
  await page.getByRole('button', { name: 'Toch geen wee' }).click();
  await expect(kaart(page, 'Weeën').locator('li')).toHaveCount(2);
  expect(errors).toEqual([]);
});

test('gemiddelden van het afgelopen uur en of ze sneller komen', async ({ page }) => {
  const t = [[200, 90], [70, 40], [60, 40], [50, 40], [40, 50], [35, 50], [30, 60], [25, 60]];
  const errors = await openApp(page, opslag({ over: 5, log: t.map(([m, s]) => zw('wee', m, s)) }));
  const s = await page.evaluate(() => weeStats());
  expect(s.n).toBe(5);   // precies een uur geleden telt niet meer mee
  expect(s.duur).toBe(52);
  expect(Math.round(s.tussen)).toBe(375);
  await expect(kaart(page, 'Weeën')).toContainText('eerst om de 10 minuten, nu om de 5');
  // in gewone zinnen, met uitleg die open blijft als het scherm opnieuw wordt getekend
  await expect(page.locator('#weecijfers')).toContainText('5 weeën. Er begint er gemiddeld één om de 6 minuten. Een wee duurt gemiddeld 52 sec.');
  await page.getByRole('button', { name: /Toon alle \d+ weeën/ }).click();
  await expect(kaart(page, 'Weeën').locator('li').first()).toContainText('Begon 5 minuten na de vorige');
  await expect(page.locator('#weeuitleg')).not.toHaveAttribute('open');
  await page.locator('#weeuitleg summary').click();
  await expect(page.locator('#weeuitleg')).toContainText('Hoger is langer');
  await page.evaluate(() => { S.set.belAfspraak = 'Bel bij een uur lang om de 4 minuten'; render(); });
  await expect(page.locator('#weeuitleg')).toHaveAttribute('open');
  await expect(page.locator('#view').getByText('Bel bij een uur lang om de 4 minuten')).toHaveCount(1);   // niet dubbel
  await expect(page.locator('.signal.danger')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('weeën: welk patroon het is, en bellen gaat altijd voor', async ({ page }) => {
  const errors = await openApp(page, opslag({ over: 5 }));
  const oordeel = page.locator('.weeoordeel');
  const zet = (t, set = {}) => page.evaluate(([log, set]) => { Object.assign(S.set, set); S.log = log; render(); }, [t.map(([m, s]) => zw('wee', m, s)).reverse(), set]);
  const om = (stap, n, sec, klaar = 2) => Array.from({ length: n }, (_, i) => [klaar + stap * (n - 1 - i), sec]);
  await zet(om(5, 13, 60));
  await expect(oordeel).toContainText('op gang is. Bel nu');
  await zet(om(5, 6, 58));
  await expect(oordeel).toContainText('past bij ontsluitingsweeën');
  await expect(oordeel).toContainText('als dit een uur zo doorgaat');
  await expect(oordeel.locator('.wee-blok')).toHaveCount(6);
  await expect(oordeel).toContainText('58 sec · om de 5 minuten · 2 per 10 min · regelmatig');
  await zet([[1, 60]]);   // één wee: nog geen tijd ertussen
  await expect(oordeel.locator('.wee-blok')).toHaveCount(1);
  await expect(oordeel).not.toContainText('Laatste drie');
  await zet([[50, 35], [38, 30], [33, 40], [14, 35], [6, 30]]);
  await expect(oordeel).toContainText('nog geen duidelijk patroon');
  await expect(oordeel).toContainText('als je twijfelt');   // nooit alleen geruststellen
  await zet([[12, 40], [4, 40]]);
  await expect(oordeel).toContainText('te weinig weeën');
  await expect(oordeel).toContainText('als je twijfelt');
  await zet(om(5, 6, 58, 45));
  await expect(oordeel).toContainText('meer dan een half uur geleden');
  await expect(oordeel).toContainText('als je twijfelt');
  await zet(om(5, 6, 58, 180));
  await expect(oordeel).toHaveCount(0);
  // meerling en vóór 37 weken: het advies om te bellen staat bovenaan, en nergens dat je kunt wachten
  await zet(om(5, 6, 58), { zwAantal: '3' });
  await expect(oordeel.locator('p').first()).toContainText('meteen bij pijnlijke of regelmatige weeën');
  await expect(oordeel).not.toContainText('een uur zo doorgaat');
  await zet([[50, 35], [38, 30], [33, 40], [14, 35], [6, 30]], { uitgerekend: datum(40), zwAantal: '1' });
  await expect(oordeel.locator('p').first()).toContainText('Vóór 37 weken: bel');
  expect(errors).toEqual([]);
});

test('tijdlijn van eerste wee tot geboorte, met eigen tijden', async ({ page }) => {
  const errors = await openApp(page, opslag({ over: 5, log: [zw('wee', 40, 35), zw('wee', 25, 30), zw('wee', 12, 40)] }));
  const lijn = page.locator('#bevaltijdlijn');
  await expect(lijn.locator('.fasen button')).toHaveText(['Begin', 'Ontsluiting', 'Persen', 'Geboorte']);
  await expect(lijn).toContainText('Eerste wee');
  await expect(lijn).toContainText('40 min geleden');
  await expect(lijn.locator('.nu')).toHaveCount(0);   // bij het begin niet zeggen waar je bent, dat zou onterecht geruststellen
  await page.evaluate(log => { S.log = log; render(); }, [zw('vliezen', 20, '', { kleur: 'helder' }), ...[2, 7, 12, 17, 22].map(m => zw('wee', m, 60))]);
  await expect(lijn.locator('.nu')).toHaveText('Ontsluiting');
  await expect(lijn).not.toContainText('Jullie weeën passen nu hierbij');   // uitleg pas na een tik
  await lijn.getByRole('button', { name: 'Ontsluiting' }).click();
  await expect(lijn).toContainText('Jullie weeën passen nu hierbij');
  await lijn.getByRole('button', { name: 'Ontsluiting' }).click();
  await expect(lijn).not.toContainText('Jullie weeën passen nu hierbij');
  await expect(lijn).toContainText('Vliezen gebroken');
  await lijn.getByRole('button', { name: 'Geboorte' }).click();
  await expect(lijn).toContainText('15 tot 30 minuten');
  await expect(lijn).not.toContainText('keizersnede');
  await page.evaluate(() => { S.set.zwAantal = '3'; render(); });
  await expect(lijn).toContainText('verschilt per ziekenhuis');
  await lijn.getByRole('button', { name: 'Begin' }).click();
  await expect(lijn).toContainText('Bij een meerling bel je nu al');
  expect(errors).toEqual([]);
});

test('meting in het ziekenhuis: één tik per getal, grafiek vanaf twee metingen, wijzigen en verwijderen', async ({ page }) => {
  const errors = await openApp(page, opslag({ over: 5 }));
  const lijn = page.locator('#bevaltijdlijn'), dlg = page.locator('#dlg'), opslaan = () => dlg.getByRole('button', { name: 'Opslaan' }).click();
  const open = () => lijn.getByRole('button', { name: 'Meting of notitie ziekenhuis' }).click();
  const tik = (veld, n) => dlg.getByRole('button', { name: `${veld}: ${n}`, exact: true }).click();
  const CM = 'Ontsluiting (centimeter)', PER10 = 'Weeën per 10 minuten (van het CTG)';
  const noteer = async cm => { await open(); await tik(CM, cm); await opslaan(); };
  await naarBevalling(page);
  await open();
  await opslaan();
  await expect(page.locator('#toast')).toContainText('Tik een getal aan');
  await tik(CM, 4);
  await tik(CM, 4);   // nog een keer: weer leeg
  await tik(CM, 3);
  await tik(PER10, 2);
  await opslaan();
  await expect(lijn.locator('.cms')).toContainText('3 cm · 2 weeën per 10 min');
  await expect(lijn.locator('.nu')).toHaveCount(0);   // onder 5 cm zegt de app niet in welke fase je bent
  await expect(lijn.locator('.klaar')).toHaveText('Begin');   // er is ontsluiting, dus het begin is geweest
  await expect(lijn.locator('svg')).toHaveCount(0);
  await noteer(6);
  await expect(lijn.locator('.nu')).toHaveText('Ontsluiting');
  await expect(lijn.locator('svg .g-dot')).toHaveCount(2);
  await noteer(10);
  await expect(lijn.locator('.nu')).toHaveText('Persen');
  await lijn.getByRole('button', { name: 'Persen' }).click();
  await expect(lijn).toContainText('persdrang');
  await expect(lijn.locator('.klaar')).toHaveText(['Begin', 'Ontsluiting']);
  // alleen een notitie: verandert niets aan de fase
  await open();
  await page.getByLabel('Notitie').fill('Over 2 uur weer onderzoek');
  await opslaan();
  await expect(lijn.locator('.cms')).toContainText('Over 2 uur weer onderzoek');
  await expect(lijn.locator('.nu')).toHaveText('Persen');
  // de eerste meting staat na het openen nog aangetikt
  await lijn.locator('.cms button').last().click();
  await expect(dlg.locator('.tikrij .aan')).toHaveText(['3', '2']);
  await dlg.getByRole('button', { name: 'Annuleren' }).click();
  page.on('dialog', d => d.accept());
  await lijn.locator('.cms button', { hasText: '10 cm' }).click();
  await dlg.getByRole('button', { name: 'Verwijderen' }).click();
  await expect(lijn.locator('.cms button')).toHaveCount(3);
  await expect(lijn.locator('.nu')).toHaveText('Ontsluiting');
  expect((await queued(page)).length).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('terugblik op de bevalling: volgorde, duur en één grafiek', async ({ page }) => {
  const errors = await openApp(page, opslag({ over: null, babies: [
    { babyId: 'a', naam: 'Fien', geboortemoment: new Date(Date.now() - 3000 * MIN).toISOString(), geboortegewicht: 1900 },
    { babyId: 'b', naam: 'Mees', geboortemoment: new Date(Date.now() - 2990 * MIN).toISOString(), geboortegewicht: '' }],
    log: [zw('ontsluiting', 3060, 8, {}, 'actief'), zw('vliezen', 3200, '', { kleur: 'helder' }), zw('ontsluiting', 3240, 4, { per10: 3 }),
      ...[3300, 3310, 3320, 3340, 3360].map(m => zw('wee', m, 50)), zw('wee', 3000 + 3 * 1440, 30), zw('bloeddruk', 5000, 120, { onder: 70 })] }));
  await page.locator('[data-view="moeder"]').click();
  const t = page.locator('#bevalverloop');
  await t.locator('summary').click();
  await expect(t).toContainText('tot de eerste baby 6u 0m, en tot de laatste 6u 10m');   // de voorwee van dagen eerder telt niet mee
  await expect(t.locator('li .txt > div:first-child')).toHaveText([/Eerste wee/, '4 cm · 3 weeën per 10 min', /Vliezen gebroken, vruchtwater helder/, '8 cm', 'Fien geboren', 'Mees geboren']);
  await expect(t.locator('svg .wee-blok')).toHaveCount(5);
  await expect(t.locator('svg .g-dot')).toHaveCount(2);
  await page.evaluate(() => render());
  await expect(t.locator('svg')).toBeVisible();   // blijft open
  // zonder iets van de bevalling is er geen terugblik
  await page.evaluate(() => { S.log = S.log.filter(e => e.type === 'bloeddruk'); render(); });
  await expect(t).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('direct bellen: kleur van het vruchtwater en vóór 37 weken', async ({ page }) => {
  const errors = await openApp(page, opslag({ over: 5, set: { belNummer: '06-1234 5678', belWie: 'ziekenhuis' } }));
  const invullen = async kleur => {
    await page.getByLabel('Kleur van het vruchtwater').selectOption(kleur);
    await page.getByRole('button', { name: 'Opslaan' }).click();
  };
  await naarBevalling(page);
  await page.getByRole('button', { name: 'Vliezen zijn gebroken' }).click();
  await invullen('helder');
  await expect(kaart(page, 'Vliezen gebroken')).toContainText('nog niet ingedaald');
  await expect(page.locator('.signal.danger')).toHaveCount(0);
  await kaart(page, 'Vliezen gebroken').locator('li').click();
  await invullen('groen');
  await expect(page.locator('.signal.danger')).toContainText('Bel het ziekenhuis direct');
  await expect(page.locator('a.knop').first()).toHaveAttribute('href', 'tel:0612345678');
  // vóór 37 weken: altijd bellen, ook bij helder vruchtwater en bij weeën
  await page.evaluate(([d]) => { S.set.uitgerekend = d; S.log = []; render(); }, [datum(22)]);
  await expect(page.locator('.signal.danger')).toHaveCount(0);
  await page.locator('.weeknop').click();   // de balk staat nog op Bevalling
  await expect(page.locator('.signal.danger')).toContainText('Weeën vóór 37 weken');
  await page.evaluate(([d]) => { S.set.uitgerekend = d; render(); }, [datum(21)]);
  await expect(page.locator('.signal.danger')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('drieling: echo per baby, eigen gemiddelde, en in één keer geboren', async ({ page }) => {
  const errors = await openApp(page, opslag({ over: 42, set: { zwAantal: '3', zwNamen: 'Fien, Mees' }, log: [zw('wee', 3, '', {}, 'lopend')] }));
  await zonderGoogle(page);
  await expect(kaart(page, 'Groei')).toHaveCount(0);   // tijdens de bevalling achter een knop
  await page.locator('#zwmeer').click();
  await expect(kaart(page, 'Groei')).toContainText('Gemiddeld bij 34 weken, per baby');
  await expect(kaart(page, 'Groei')).toContainText('ongeveer 2,1 kg');
  await expect(kaart(page, 'Groei')).toContainText('123 drielingen');
  await page.getByRole('button', { name: 'Geschat gewicht van groeiecho' }).click();
  await expect(page.getByLabel('Welke baby?').locator('option')).toHaveText(['Baby A (Fien)', 'Baby B (Mees)', 'Baby C']);
  await page.getByLabel('Welke baby?').selectOption('2');
  await page.getByLabel('Geschat gewicht (gram)').fill('1850');
  await page.getByRole('button', { name: 'Opslaan' }).click();
  await expect(kaart(page, 'Groei')).toContainText('Baby C: geschat op 1.850 gram');
  await expect(kaart(page, 'Groei')).toContainText('15 tot 20% afwijken');
  await page.getByRole('button', { name: 'De baby’s zijn geboren' }).click();
  await expect(page.locator('#dlg h3')).toHaveText(['Baby A (Fien)', 'Baby B (Mees)', 'Baby C']);   // de letter van de echo blijft te herkennen
  await expect(page.locator('#dlg h3').nth(2).locator('xpath=..')).toContainText('Laatste echo ongeveer 1.850 gram');
  await page.getByRole('button', { name: 'Opslaan' }).click();
  await expect(page.locator('#toast')).toContainText('naam van Baby C');
  await page.getByLabel('Naam').nth(2).fill('Saar');
  await page.getByLabel('Geboortegewicht').first().fill('1900');
  await page.getByRole('button', { name: 'Opslaan' }).click();
  await expect(page.locator('#babybar button')).toHaveText(['Fien', 'Mees', 'Saar']);
  await expect(page.locator('#nav')).toBeVisible();
  await expect(page.locator('.timer')).toHaveCount(0);
  expect(await page.evaluate(() => S.babies.map(b => [b.zwangerschap, b.geboortegewicht]))).toEqual([[34, 1900], [34, ''], [34, '']]);
  // het echogewicht staat niet in de groeigrafiek, wel terug te lezen bij Moeder
  expect(await page.evaluate(() => S.babies.flatMap(b => growthPoints(b, 'wgt')).length)).toBe(1);
  await page.locator('[data-view="moeder"]').click();
  await page.locator('summary', { hasText: 'Zwangerschap en bevalling' }).click();
  await expect(page.locator('#view')).toContainText('Groeiecho Baby C · geschat op 1.850 g');
  expect(errors).toEqual([]);
});

test('groeigrafiek van de groeiecho’s: vanaf de eerste echo, met gemiddelde bij één baby', async ({ page }) => {
  const echo = (weekGeleden, g, kind = 0) => zw('echo', weekGeleden * 7 * 1440, g, { kind });
  const errors = await openApp(page, opslag({ over: 28, log: [echo(2, 2380)] }));   // 36 weken
  const g = page.locator('.echograf');
  await expect(kaart(page, 'Groei')).toContainText('geschat op 2.380 gram');
  // één echo: een stip bij de gemiddelde lijn, nog geen verloop, en minstens 12 weken in beeld
  await expect(g.locator('.g-dot')).toHaveCount(1);
  await expect(g.locator('.g-mid, .g-band1')).toHaveCount(2);
  await expect(g.locator('.g-baby')).toHaveCount(0);
  await expect(g.locator('.g-lbl', { hasText: /^28$/ })).toHaveCount(1);
  await page.evaluate(() => { S.log = []; render(); });
  await expect(g).toHaveCount(0);
  await page.evaluate(l => { S.log = l.sort(byTimeDesc); render(); }, [echo(2, 2380), echo(6, 1450)]);
  await expect(g.locator('.g-dot')).toHaveCount(2);
  await expect(g.locator('.g-mid, .g-band1')).toHaveCount(2);
  await expect(g.locator('.g-een')).toHaveCount(0);
  // de stip van 34 weken ligt vlak bij het gemiddelde (2377 g), dus op de lijn
  const [dot, mid] = await g.evaluate(el => { const d = [...el.querySelectorAll('.g-dot')].pop(), m = el.querySelector('.g-mid').getAttribute('d').match(/[\d.]+,[\d.]+/g).map(p => p.split(',').map(Number));
    return [[+d.getAttribute('cx'), +d.getAttribute('cy')], m]; });
  const punt = mid.find(p => Math.abs(p[0] - dot[0]) < 0.2);
  expect(Math.abs(punt[1] - dot[1])).toBeLessThan(2);
  await g.locator('.g-dot').last().click();
  await expect(g.locator('.readout')).toContainText('2.380 gram');
  await expect(g.locator('.readout')).toContainText('Op het gemiddelde (2.377 gram)');
  // een echo in de lijst is aan te passen, ook een oudere
  await kaart(page, 'Groei').locator('li').last().click();
  await expect(page.getByLabel('Geschat gewicht (gram)')).toHaveValue('1450');
  await page.getByRole('button', { name: 'Annuleren' }).click();
  // drieling: een lijn per baby, met cijfers van drielingen tot 34 weken, namen niet over elkaar
  await page.evaluate(l => { S.set.zwAantal = '3'; S.log = l.sort(byTimeDesc); render(); }, [echo(6, 1300, 0), echo(6, 1290, 1), echo(6, 1280, 2), echo(2, 1900, 0), echo(2, 1890, 1), echo(2, 1880, 2)]);
  await expect(g.locator('.g-baby')).toHaveCount(3);
  await expect(g.locator('.g-mid, .g-band1')).toHaveCount(2);
  await expect(g.locator('.legend')).toContainText('Gemiddelde drieling');
  // ter vergelijking de lijn van één baby, in dezelfde weken
  await expect(g.locator('.g-een')).toHaveCount(1);
  await expect(g.locator('.legend')).toContainText('Gemiddelde van één baby');
  await g.locator('.g-dot').last().click({ force:true });   // de stippen van deze echo liggen op elkaar; elke stip hoort bij week 34
  await expect(g.locator('.readout')).toContainText('9% onder het gemiddelde van een drieling (2.077 gram), 20% onder dat van één baby (2.377 gram)');
  const y = await g.locator('.g-naam').evaluateAll(l => l.map(t => +t.getAttribute('y')).sort((a, b) => a - b));
  expect(y.length).toBe(3);
  for (let i = 1; i < 3; i++) expect(y[i] - y[i - 1]).toBeGreaterThanOrEqual(11.9);
  // vierling: geen gemiddelde, dus pas een grafiek als er een verloop is
  await page.evaluate(l => { S.set.zwAantal = '4'; S.log = l; render(); }, [echo(2, 1500, 0), echo(2, 1490, 1)]);
  await expect(g).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('verwachte lijn past bij het aantal baby’s', async ({ page }) => {
  const errors = await openApp(page, opslag({ over: 56, set: { zwAantal: '2' } }));   // 32 weken
  await zonderGoogle(page);
  const groei = kaart(page, 'Groei');
  await expect(groei).toContainText('De meeste baby’s van een tweeling wegen dan tussen 1,6 kg en 2,1 kg. Bij een zwangerschap van één baby is het gemiddelde 2 kg.');
  expect(await page.evaluate(() => zwRef().rows.find(r => r[0] === 32)[2])).toBe(1815);
  // de placenta vul je in bij het aantal baby's, alleen bij een tweeling of drieling
  await expect(groei.locator('.seg')).toHaveCount(0);
  await page.getByRole('button', { name: 'Wijzigen' }).first().click();
  const dlg = page.locator('#dlg'), placenta = dlg.getByLabel(/^Placenta/), aantal = dlg.getByLabel('Aantal baby’s');
  await expect(placenta).toHaveValue('');
  await aantal.selectOption('4');
  await expect(placenta).toBeHidden();
  await aantal.selectOption('2');
  await placenta.selectOption({ label: 'Samen één placenta' });
  await dlg.getByRole('button', { name: 'Opslaan' }).click();
  await expect(dlg).toBeHidden();
  expect(await page.evaluate(() => [S.set.zwPlacenta, zwRef().rows.find(r => r[0] === 32)[2]])).toEqual(['gedeeld', 1738]);
  await page.getByRole('button', { name: 'Wijzigen' }).first().click();
  await expect(placenta).toHaveValue('gedeeld');
  await aantal.selectOption('1');   // geen tweeling meer: de keuze vervalt
  await expect(placenta).toBeHidden();
  await dlg.getByRole('button', { name: 'Opslaan' }).click();
  await expect(dlg).toBeHidden();
  expect(await page.evaluate(() => S.set.zwPlacenta)).toBe('');
  // na de laatste week met cijfers blijft die week staan, met uitleg
  await page.evaluate(([d]) => { S.set.zwAantal = '3'; S.set.uitgerekend = d; render(); }, [datum(28)]);
  await expect(groei).toContainText('Gemiddeld bij 34 weken');
  await expect(groei).toContainText('Na 34 weken zijn er geen cijfers');
  await expect(groei.locator('.seg')).toHaveCount(0);
  await page.evaluate(() => { S.set.zwAantal = '4'; render(); });
  await expect(groei).toContainText('geen betrouwbare gemiddelden');
  await expect(groei).not.toContainText('ongeveer');
  // één baby: P50 gelijk aan de gepubliceerde tabel van Hadlock
  expect(await page.evaluate(() => [20, 28, 36, 40].map(w => EFW.find(r => r[0] === w)[2]))).toEqual([331, 1210, 2813, 3619]);
  // alle reeksen lopen op, met P10 < P50 < P90
  expect(await page.evaluate(() => [EFW, EFW_WHO.v, EFW_WHO.m, EFW_EIGEN, EFW_GEDEELD, EFW_DRIE, EFW_DRIE_EIGEN, EFW_DRIE_GEDEELD].every(t => t.every((r, i) => r[1] < r[2] && r[2] < r[3] && (!i || (r[0] === t[i - 1][0] + 1 && r[2] > t[i - 1][2])))))).toBe(true);
  expect(errors).toEqual([]);
});

test('geboorte van één baby, met ongedaan maken', async ({ page }) => {
  const errors = await openApp(page, opslag({ over: -2, set: { zwNamen: 'Noor' } }));
  await zonderGoogle(page);
  await expect(kaart(page, 'Zwanger')).toContainText('2 dagen geleden');
  await page.getByRole('button', { name: 'Baby is geboren' }).click();
  await page.getByRole('button', { name: 'Opslaan' }).click();
  await expect(page.locator('#babyline')).toContainText('Noor');
  await expect(page.locator('.quick button[data-q="borst"]')).toBeVisible();
  expect(await page.evaluate(() => S.babies[0].zwangerschap)).toBe('');
  await page.locator('#toast button').click();
  await expect(kaart(page, 'Zwanger')).toBeVisible();
  expect(errors).toEqual([]);
});

test('geslacht per baby al tijdens de zwangerschap', async ({ page }) => {
  const errors = await openApp(page, opslag({ over: 28, set: { zwAantal: '2', zwNamen: 'Noor' } }));
  await zonderGoogle(page);
  const dlg = page.locator('#dlg'), set = () => page.evaluate(() => S.set.zwGeslacht);
  await expect(page.locator('#zwgeslacht')).toHaveText('Baby A (Noor)');
  await page.getByRole('button', { name: 'Wijzigen' }).first().click();
  await expect(dlg.getByLabel(/^Geslacht/)).toHaveCount(4);
  await expect(dlg.locator('label:visible', { hasText: /^Geslacht/ })).toHaveCount(2);
  await dlg.getByLabel(/^Namen/).fill('Noor, Bram');
  await dlg.getByLabel('Geslacht van Bram').selectOption('m');
  await dlg.getByRole('button', { name: 'Opslaan' }).click();
  await expect(page.locator('#zwgeslacht')).toHaveText('Baby A (Noor) · Baby B (Bram): jongen');
  expect(await set()).toBe(',m');
  // staat klaar bij de geboorte, en komt terug bij ongedaan maken
  await page.getByRole('button', { name: 'De baby’s zijn geboren' }).click();
  await expect(dlg.getByLabel(/^Geslacht/).nth(0)).toHaveValue('');
  await expect(dlg.getByLabel(/^Geslacht/).nth(1)).toHaveValue('m');
  await dlg.getByRole('button', { name: 'Opslaan' }).click();
  await expect(page.locator('#babybar')).toContainText('Bram');
  expect(await page.evaluate(() => [S.babies.map(b => b.geslacht), S.set.zwGeslacht])).toEqual([['', 'm'], '']);
  await page.locator('#toast button').click();
  await expect(page.locator('#zwgeslacht')).toHaveText('Baby A (Noor) · Baby B (Bram): jongen');
  // één baby zonder naam; een meelezer ziet het niet
  await page.evaluate(() => { Object.assign(S.set, { zwAantal: '1', zwNamen: '', zwGeslacht: 'v' }); render(); });
  await expect(page.locator('#zwgeslacht')).toHaveText('Het wordt een meisje');
  await page.evaluate(() => { S.canEdit = false; render(); });
  await expect(page.locator('#zwgeslacht')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('bloeddruk: invullen, verloop en advies om te bellen', async ({ page }) => {
  const druk = (uur, b, o) => zw('bloeddruk', uur * 60, b, { onder: o });
  const errors = await openApp(page, opslag({ over: 56, log: [druk(24 * 21, 112, 70), druk(30, 150, 95)] }));   // 32 weken
  await zonderGoogle(page);
  const k = page.locator('#zwdruk'), dlg = page.locator('#dlg'), sig = page.locator('.signal.danger');
  await expect(sig).toHaveCount(0);   // een hoge meting van langer dan een etmaal geleden
  await expect(k.locator('.g-dot')).toHaveCount(4);
  const vul = async (b, o, pols = '') => {
    await k.getByRole('button', { name: 'Bloeddruk invullen' }).click();
    await page.evaluate(() => new Promise(r => setTimeout(r, 60)));   // tot het formulier de cursor heeft gezet
    await dlg.getByLabel(/^Bovendruk/).fill(b);
    await dlg.getByLabel(/^Onderdruk/).fill(o);
    await dlg.getByLabel(/^Hartslag/).fill(pols);
    await dlg.getByRole('button', { name: 'Opslaan' }).click();
  };
  await vul('70', '115');   // omgedraaid
  await expect(page.locator('#toast')).toContainText('Controleer de bloeddruk');
  await dlg.getByRole('button', { name: 'Annuleren' }).click();
  await vul('139', '89', '800');
  await expect(page.locator('#toast')).toContainText('Controleer de hartslag');
  await dlg.getByRole('button', { name: 'Annuleren' }).click();
  await vul('139', '89', '84');
  await expect(k.locator('li')).toHaveCount(3);
  await expect(k.locator('li').first()).toContainText('139/89 · hartslag 84');
  await expect(k).toContainText('Gemiddeld is nu ongeveer 118/75, met een hartslag rond 90.');
  await expect(sig).toHaveCount(0);
  const zet = (b, o) => page.evaluate(([b, o]) => { const e = zwLog('bloeddruk')[0]; e.waarde = b; e.details = { onder: o }; render(); }, [b, o]);
  await zet(140, 80);
  await expect(sig).toContainText('Bel vandaag nog je verloskundige');
  await zet(120, 90);
  await expect(sig).toContainText('Bel vandaag nog je verloskundige');
  await zet(150, 110);
  await expect(sig).toContainText('veel te hoog. Bel je verloskundige direct');
  await k.locator('.g-dot').nth(0).click({ force: true });
  await expect(k.locator('.readout')).toContainText('112/70');
  await expect(k.locator('.readout')).toContainText('Gemiddeld rond 117/73');   // 29 weken
  expect(await page.evaluate(() => [11, 12, 19, 40, 41].map(w => drukGem(w)))).toEqual([null, [114, 70], [113, 69], [121, 78], null]);
  // bewerken en verwijderen
  page.on('dialog', d => d.accept());
  await k.locator('li').first().click();
  await dlg.getByRole('button', { name: 'Verwijderen' }).click();
  await expect(k.locator('li')).toHaveCount(2);
  await expect(sig).toHaveCount(0);
  await page.evaluate(() => { S.canEdit = false; render(); });   // meelezer
  await expect(k).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('klachten: noteren, en bellen bij klachten waar dat voor geldt', async ({ page }) => {
  const errors = await openApp(page, opslag({ over: 170, log: [zw('klacht', 60, '', { soort: 'Hoofdpijn' })] }));   // 15 weken en 5 dagen
  await zonderGoogle(page);
  const k = page.locator('#zwklacht'), dlg = page.locator('#dlg'), sig = page.locator('.signal.danger');
  await expect(k.locator('li')).toHaveText(/Hoofdpijn/);
  await expect(sig).toHaveCount(0);   // hoofdpijn telt pas vanaf 20 weken
  await k.getByRole('button', { name: 'Klacht noteren' }).click();
  await dlg.getByLabel('Waar heb je last van?').selectOption('Iets anders');
  await dlg.getByRole('button', { name: 'Opslaan' }).click();
  await expect(page.locator('#toast')).toContainText('Schrijf bij de notitie');
  await dlg.getByLabel(/^Notitie/).fill('Kramp in mijn kuit');
  await dlg.getByRole('button', { name: 'Opslaan' }).click();
  await expect(k.locator('li').first()).toContainText('Kramp in mijn kuit');
  await expect(sig).toHaveCount(0);
  await k.locator('li').first().click();   // bewerken
  await dlg.getByLabel('Waar heb je last van?').selectOption('Bloedverlies');
  await dlg.getByRole('button', { name: 'Opslaan' }).click();
  await expect(sig).toContainText('Je noteerde: bloedverlies. Wacht niet af. Bel je verloskundige direct');
  await page.evaluate(d => { S.set.uitgerekend = d; render(); }, datum(100));   // 25 weken en 5 dagen
  await expect(sig).toContainText('hoofdpijn');
  await page.evaluate(() => { S.canEdit = false; render(); });
  await expect(k).toHaveCount(0);
  await expect(sig).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('tweede zwangerschap: Zwanger naast de naam van je kind, in hetzelfde logboek', async ({ page }) => {
  const mees = { babyId: 'b1', naam: 'Mees', geboortemoment: new Date(Date.now() - 500 * DAY).toISOString(), geboortegewicht: 3400, lengte: 50, geslacht: 'm', zwangerschap: '' };
  // weeën en vliezen van de vorige zwangerschap mogen niet bij de nieuwe tellen
  const errors = await openApp(page, opslag({ over: null, babies: [mees], log: [zw('vliezen', 500 * 1440, '', { kleur: 'groen' }), zw('wee', 500 * 1440 + 60, 50)] }));
  await zonderGoogle(page);
  await expect(page.locator('#babybar')).toBeHidden();
  await page.locator('#gear').click();
  await page.locator('summary', { hasText: 'Babyprofiel' }).click();
  await page.getByRole('button', { name: '🤰 Zwanger' }).click();
  await page.getByLabel('Uitgerekende datum').fill(datum(5));
  await page.getByRole('button', { name: 'Opslaan' }).last().click();
  await expect(page.locator('#babybar button')).toHaveText(['Mees', '🤰 Zwanger']);
  await expect(page.locator('#babybar .active')).toHaveText('🤰 Zwanger');
  await expect(page.locator('.signal.danger')).toHaveCount(0);
  await expect(kaart(page, 'Weeën').locator('li')).toHaveCount(0);
  await expect(page.locator('#nav')).toBeHidden();
  await page.getByLabel('Week bekijken').fill('45');
  await page.locator('.weeknop').click();
  // de gewone app voor Mees blijft werken, en de keuze blijft staan na herladen
  await page.locator('#babybar button', { hasText: 'Mees' }).click();
  await expect(page.locator('#babybar')).toContainText('Zwanger ⏱️');
  await expect(page.locator('#nav')).toBeVisible();
  await page.locator('.quick button[data-q="plas"]').click();
  expect(await page.evaluate(() => S.log.find(e => e.type === 'plas').babyId)).toBe('b1');
  await page.locator('#babybar button', { hasText: 'Zwanger' }).click();
  await page.reload();
  await expect(page.locator('#babybar .active')).toContainText('Zwanger');
  await zonderGoogle(page);
  // geboren: de tweede baby komt erbij, de stand Zwanger verdwijnt
  await page.getByRole('button', { name: 'Baby is geboren' }).click();
  await page.getByLabel('Naam').fill('Noor');
  await page.getByRole('button', { name: 'Opslaan' }).click();
  await expect(page.locator('#babybar button')).toHaveText(['Mees', 'Noor']);
  await expect(page.locator('#babybar .active')).toHaveText('Noor');
  const [url, body] = await page.evaluate(() => gestuurd[0]);
  expect(url).toContain('values:batchUpdate');   // baby en instellingen samen
  expect(JSON.parse(body).data[0].values.map(r => r[1])).toEqual(['naam', 'Mees', 'Noor']);
  expect(JSON.parse(body).data[1].values.find(r => r[0] === 'uitgerekend')[1]).toBe('');
  // vergissing: terug naar zwanger, Mees blijft
  await page.locator('#toast button').click();
  await expect(page.locator('#babybar button')).toHaveText(['Mees', '🤰 Zwanger']);
  expect(await page.evaluate(() => S.babies.map(b => b.naam))).toEqual(['Mees']);
  // uitzetten
  page.on('dialog', d => d.accept());
  await page.locator('#gear').click();
  await page.getByRole('button', { name: 'Stand Zwanger uitzetten' }).click();
  await expect(page.locator('#babybar')).toBeHidden();
  await expect(page.locator('#babyline')).toContainText('Mees');
  expect(errors).toEqual([]);
});

test('meelezer ziet weken en groei, niet de weeën', async ({ page }) => {
  const errors = await openApp(page, opslag({ over: 5, canEdit: false, log: [zw('wee', 10, 50), zw('vliezen', 5, '', { kleur: 'groen' })] }));
  await expect(kaart(page, 'Zwanger')).toBeVisible();
  await expect(page.locator('.weeknop, .signal, a.knop')).toHaveCount(0);
  expect(await page.evaluate(() => S.log.length)).toBe(0);
  expect(errors).toEqual([]);
});

test('demo van de zwangerschap', async ({ page }) => {
  const errors = await openApp(page, {});
  await page.goto('/index.html?demo=zwanger');
  await expect(page.locator('#babyline')).toHaveText('37 weken en 2 dagen zwanger');
  await expect(page.locator('.echograf .g-baby')).toHaveCount(2);   // een tweeling, met de lijn van één baby erbij
  await expect(page.locator('.echograf .g-een')).toHaveCount(1);
  // tweeling: de grafiek stopt bij 37 weken, niet bij 40
  expect(await page.locator('.echograf .g-lbl').allTextContents()).not.toContain('40');
  await expect(kaart(page, 'Weeën')).toHaveCount(0);
  await naarBevalling(page);
  await expect(kaart(page, 'Weeën')).toContainText('sneller op elkaar');
  // wisselen tussen de baby's en de zwangerschap; bij de baby's staat er niets van de zwangerschap
  await page.locator('#babybar button', { hasText: 'Fien' }).click();
  await expect(page.locator('#babyline')).toContainText('Fien');
  await page.locator('[data-view="moeder"]').click();
  // alleen de terugblik op de bevalling van Fien, niets van de zwangerschap die nu loopt
  const terug = page.locator('#bevalverloop');
  await terug.locator('summary').click();
  await expect(terug).toContainText('Fien geboren');
  await expect(terug.locator('svg .g-dot')).toHaveCount(3);
  await expect(terug).not.toContainText('3 cm');
  await page.locator('#babybar button', { hasText: 'Zwanger' }).click();
  await expect(page.locator('.weeknop')).toBeVisible();
  expect(errors).toEqual([]);
});

test('per trimester: balk met weken, planning met datums en gereedschap dat past bij de week', async ({ page }) => {
  const errors = await openApp(page, opslag({ over: 280 - 60 }));   // 8 weken en 4 dagen
  await zonderGoogle(page);
  const trim = page.locator('#zwtrim'), balk = page.getByLabel('Week bekijken');
  await expect(trim.locator('.seg .active')).toHaveText('1e trimester');
  await expect(page.locator('.zwfruit')).toHaveText('Nu: je baby is ongeveer zo groot als een blauwe bes, 1 cm.');
  await expect(trim.locator('li', { hasText: 'Foliumzuur' }).locator('.zwnu')).toHaveText('nu');
  await expect(trim.locator('li', { hasText: 'Termijnecho' }).locator('.zwnu')).toHaveCount(0);
  await expect(kaart(page, 'Weeën')).toHaveCount(0);
  await expect(kaart(page, 'Vliezen gebroken')).toHaveCount(0);
  await expect(page.locator('#view')).toContainText('verlies je vruchtwater');
  await expect(page.locator('#view')).not.toContainText('minder beweging');
  // schuiven: ander fruit en het trimester schuift mee
  await balk.fill('30');
  await expect(page.locator('.zwfruit')).toHaveText('Bij 30 weken: je baby is ongeveer zo groot als een kool, 40 cm.');
  await expect(trim.locator('.seg .active')).toHaveText('3e trimester');
  await expect(trim).toContainText('Begin zwangerschapsverlof');
  await page.getByRole('button', { name: 'Terug naar nu' }).click();
  await expect(trim.locator('.seg .active')).toHaveText('1e trimester');
  await trim.getByRole('button', { name: '2e trimester' }).click();
  await expect(page.locator('.zwfruit')).toContainText('Bij 13 weken');
  await expect(trim).toContainText('20 wekenecho');
  // vaste datums: uitgerekend op 1 juli 2027, dus 22 weken op 25 februari
  const plan = n => page.evaluate(n => { S.set.uitgerekend = '2027-07-01'; S.set.zwAantal = n; return Object.fromEntries(zwPlanning().map(p => [p[2], [p[0], p[1]]])); }, n);
  const een = await plan('1'), twee = await plan('2');
  expect(een['13 wekenecho']).toEqual([87, 101]);
  expect(een['20 wekenecho']).toEqual([126, 147]);
  expect(een['Griepprik']).toEqual([154, 158]);   // tot en met 1 maart
  expect(een['Begin zwangerschapsverlof']).toEqual([238, 252]);
  expect(twee['Begin zwangerschapsverlof']).toEqual([210, 224]);
  // werk bij een meerling: NVAB-richtlijn, vanaf het begin en vanaf 20 tot 24 weken
  expect(een['Minder werken bespreken']).toBeUndefined();
  expect(twee['Werk aanpassen']).toEqual([28, 139]);
  expect(twee['Minder werken bespreken']).toEqual([140, 168]);
  await page.evaluate(() => { S.set.uitgerekend = '2027-10-10'; });   // 22 weken valt na het griepseizoen
  expect(await page.evaluate(() => zwPlanning().some(p => p[2] === 'Griepprik'))).toBe(false);
  expect(errors).toEqual([]);
});

test('per trimester bij een meerling: eigen teksten en planning, ook per placenta', async ({ page }) => {
  const errors = await openApp(page, opslag({ over: 70, set: { zwAantal: '2' } }));   // 30 weken
  await zonderGoogle(page);
  const trim = page.locator('#zwtrim'), zet = set => page.evaluate(set => { Object.assign(S.set, set); render(); }, set);
  const plan = () => page.evaluate(() => Object.fromEntries(zwPlanning().map(p => [p[2], [p[0] / 7, p[1] / 7]])));
  await expect(trim).toContainText('Een tweeling wordt gemiddeld rond deze week geboren');
  // de balk loopt tot de gemiddelde week van de geboorte, plus het stukje Bevalling
  const balk = page.getByLabel('Week bekijken');
  await expect(balk).toHaveAttribute('max', '44');
  await expect(page.locator('#zwgemiddeld')).toContainText('rond 37 weken geboren');
  await expect(trim).not.toContainText('klossen');
  await expect(trim).toContainText('eigen placenta’s. Delen ze er een?');
  expect((await plan())['Bevalling']).toEqual([37, 38]);
  await expect(page.locator('#view')).toContainText('wordt je buik opeens veel dikker of strak gespannen');
  await zet({ zwPlacenta: 'eigen' });
  await expect(trim).not.toContainText('Delen ze er een?');
  await zet({ zwPlacenta: 'gedeeld' });
  await expect(trim).toContainText('Meestal elke 2 weken, omdat ze een placenta delen');
  expect((await plan())['Bevalling']).toEqual([36, 37]);
  await zet({ zwAantal: '3', zwPlacenta: '' });
  await expect(trim).toContainText('Rond week 34');
  await expect(balk).toHaveAttribute('max', '41');
  await expect(trim).toContainText('Een drieling wordt vaak met een keizersnede geboren');
  expect((await plan())['Bevalling']).toBeUndefined();
  await zet({ zwAantal: '1' });   // één baby: niets van meerlingen
  await expect(trim).toContainText('Vanaf week 37');
  await expect(balk).toHaveAttribute('max', '47');
  await expect(page.locator('#zwgemiddeld')).toHaveCount(0);
  expect(Object.keys(await plan()).some(k => /placenta|echo’s|Bevalling|Ziekenhuistas/.test(k))).toBe(false);
  await expect(page.locator('#view')).not.toContainText('buik opeens veel dikker');
  expect(errors).toEqual([]);
});

test('weeën en vliezen: pas bij Bevalling op de balk, en altijd zodra het begonnen is', async ({ page }) => {
  const errors = await openApp(page, opslag({ over: 14 }));   // 38 weken
  const balk = page.getByLabel('Week bekijken'), wee = kaart(page, 'Weeën'), vliezen = page.getByRole('button', { name: 'Vliezen zijn gebroken' });
  await expect(wee).toHaveCount(0);
  await expect(vliezen).toHaveCount(0);
  await expect(page.locator('#naarbev')).toBeVisible();
  await balk.fill('45');
  await expect(page.locator('#naarbev')).toBeHidden();
  await expect(page.locator('.zwfruit')).toContainText('Bevalling: houd je weeën bij');
  await expect(wee).toBeVisible();
  await expect(vliezen).toBeVisible();
  await expect(page.locator('#zwtrim')).toHaveCount(0);
  await balk.fill('20');
  await expect(wee).toHaveCount(0);
  await expect(page.locator('#zwtrim .seg .active')).toHaveText('2e trimester');
  await balk.fill('45');
  await page.locator('.weeknop').click();
  await expect(balk).toHaveCount(0);   // begonnen: alleen wat je nu nodig hebt
  await expect(page.locator('#zwtrim')).toHaveCount(0);
  await expect(page.locator('.weeknop')).toBeInViewport();
  await page.locator('#zwmeer').click();
  await balk.fill('20');   // de weeën blijven staan, één keer
  await expect(wee).toHaveCount(1);
  await expect(page.locator('#zwtrim')).toBeVisible();
  await balk.fill('45');
  await expect(wee).toHaveCount(1);
  await expect(page.locator('#naarbev')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('na de geboorte: echo’s en wegingen in één grafiek, en of de baby bijtrekt', async ({ page }) => {
  const echo = (dagen, g, kind) => zw('echo', dagen * 1440, g, { kind });
  const errors = await openApp(page, opslag({ over: 28, set: { zwAantal: '2', zwNamen: 'Fien, Mees' }, log: [echo(28, 1900, 0), echo(28, 1500, 1), echo(7, 2400, 0), echo(7, 2000, 1)] }));   // 36 weken
  await zonderGoogle(page);
  await page.getByRole('button', { name: 'De baby’s zijn geboren' }).click();
  for (const [i, g] of [2500, 2100].entries()) {
    await page.getByLabel('Geboortegewicht').nth(i).fill(String(g));
    await page.getByLabel('Geslacht').nth(i).selectOption('v');
  }
  await page.getByRole('button', { name: 'Opslaan' }).click();
  await expect(page.locator('#babybar button')).toHaveText(['Fien', 'Mees']);
  // elke baby krijgt de eigen echo's
  expect(await page.evaluate(() => S.babies.map(b => echosVan(b).pts.map(p => p.y)))).toEqual([[1.9, 2.4], [1.5, 2]]);
  expect(await page.evaluate(() => echosVan(S.babies[0]).geboren)).toBe(252);
  // Mees 6 weken later: eerst 20% onder het gemiddelde, daarna 5%
  await page.evaluate(() => {
    const b = S.babies[1], t0 = Date.now() - 42 * 864e5, ref = refFor(b, 'wgt');
    const schuif = t0 - new Date(b.geboortemoment);
    for (const e of S.log) if (e.type === 'echo') e.tijdstip = new Date(new Date(e.tijdstip).getTime() + schuif).toISOString();
    const d = S.set['echo_' + b.babyId].split('|'); d[0] = toLocalInput(new Date(new Date(d[0] + 'T12:00').getTime() + schuif)).slice(0, 10); S.set['echo_' + b.babyId] = d.join('|');
    b.geboortemoment = new Date(t0).toISOString();
    for (const [dag, f] of [[14, 0.8], [40, 0.95]]) S.log.push({ id:'w' + dag, babyId:b.babyId, type:'gewicht', status:'actief', details:{}, tijdstip:new Date(t0 + dag * 864e5).toISOString(), waarde:Math.round(refVal(ref, lmsAt(ref.tab, dag / 365.25), 0) * 1000 * f) });
    S.log.sort(byTimeDesc); S.babyId = b.babyId; S.view = 'groei'; render();
  });
  await expect(page.locator('.echogroei')).toHaveCount(0);   // apart, dus pas na een tik
  await page.getByRole('button', { name: 'Met echo’s' }).click();
  const g = page.locator('.echogroei');
  await expect(g.locator('.g-open')).toHaveCount(2);
  await expect(g.locator('.g-dot:not(.g-open)')).toHaveCount(3);
  await expect(g).toContainText('20% onder het gemiddelde');
  await expect(g).toContainText('Mees trekt dus bij');
  await g.locator('.g-open').first().click();
  await expect(g.locator('.readout')).toContainText('Geschat bij de echo');
  await page.getByRole('button', { name: 'Lengte', exact: true }).click();   // alleen bij gewicht
  await expect(page.getByRole('button', { name: 'Met echo’s' })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('aftellen bij een meerling: naar de gemiddelde week, met de uitgerekende datum eronder', async ({ page }) => {
  const errors = await openApp(page, opslag({ over: 130, set: { zwAantal: '3' } }));   // 21 weken en 3 dagen
  const tel = page.locator('#zwgemiddeld'), zet = (dagen, n) => page.evaluate(([d, n]) => { S.set.uitgerekend = d; S.set.zwAantal = n; render(); }, [datum(dagen), n]);
  await expect(page.locator('#view')).toContainText('21 weken en 3 dagen');
  await expect(tel).toContainText('Gemiddeld nog 88 dagen, rond');
  await expect(tel).toContainText('Een drieling wordt gemiddeld rond 34 weken geboren');
  await expect(tel).toContainText('Uitgerekend (40 weken): ');
  await expect(page.locator('#view')).not.toContainText('130');
  await zet(130, '2');
  await expect(tel).toContainText('Gemiddeld nog 109 dagen');
  await zet(43, '3');
  await expect(tel).toContainText('Gemiddeld nog 1 dag,');
  await zet(42, '3');
  await expect(tel).toContainText('Gemiddeld is vandaag de dag');
  await zet(39, '3');
  await expect(tel).toContainText('Al 3 dagen langer dan gemiddeld');
  await zet(130, '1');   // één baby: zoals het was
  await expect(tel).toHaveCount(0);
  await expect(page.locator('#view')).toContainText('nog 130 dagen');
  expect(errors).toEqual([]);
});

test('drieling: eigen cijfers al vanaf 14 weken, in tekst en grafiek', async ({ page }) => {
  const errors = await openApp(page, opslag({ over: 143, set: { zwAantal: '3' }, log: [zw('echo', 0, 333, { kind: 0 }), zw('echo', 0, 304, { kind: 1 })] }));   // 19 weken en 4 dagen
  const groei = kaart(page, 'Groei'), g = page.locator('.echograf');
  await expect(groei).toContainText('Gemiddeld bij 19 weken, per baby');
  const begin = sel => g.locator(sel).evaluate(el => Number(el.getAttribute('d').match(/^M([\d.]+)/)[1]));
  const stip = Number(await g.locator('.g-dot').first().getAttribute('cx'));
  for (const lijn of ['.g-mid', '.g-band1', '.g-een']) expect(await begin(lijn)).toBeLessThan(stip);
  await g.locator('.g-dot').first().click({ force: true });   // de stippen liggen bijna op elkaar
  await expect(g.locator('.g-read')).toContainText('1% boven het gemiddelde van een drieling (329 gram), 9% boven dat van één baby (306 gram). 8 van de 10 baby’s: 282 tot 381 gram');
  await expect(groei.locator('ul.list small')).toContainText(['1% boven het gemiddelde van een drieling', '8% onder het gemiddelde van een drieling']);
  // precies op de dag; na de laatste week niets; bij één baby zonder extra tekst
  const uit = await page.evaluate(d => { S.set.uitgerekend = d; const nu = Date.now(), t = w => nu - w * 6048e5;
    const a = [echoVerschil(985, nu), echoVerschil(300, t(20))]; S.set.zwAantal = '1'; a.push(echoVerschil(1210, nu)); S.set.zwAantal = '4'; a.push(echoVerschil(1210, nu)); S.set.zwAantal = '3'; return a; }, datum(84));
  expect(uit).toEqual(['14% onder het gemiddelde van een drieling (1.142 gram), 19% onder dat van één baby (1.210 gram). 8 van de 10 baby’s: 940 tot 1.310 gram', '', 'op het gemiddelde (1.210 gram). 8 van de 10 baby’s: 1.013 tot 1.407 gram', '']);
  await page.evaluate(d => { S.set.uitgerekend = d; S.log = []; render(); }, datum(200));
  await expect(groei).toContainText('Vanaf 14 weken zie je hier');
  expect(errors).toEqual([]);
});

test('tikken op een baby in de grafiek maakt de andere vager, nog eens tikken niet meer', async ({ page }) => {
  const log = [[333, 304, 310], [180, 150, 170]].flatMap((g, i) => g.map((v, kind) => zw('echo', i * 21 * 1440, v, { kind })));
  const errors = await openApp(page, opslag({ over: 143, set: { zwAantal: '3' }, log }));
  const g = page.locator('.echograf'), stip = g.locator('.g-dot.k0').last();
  await g.evaluate(el => el.scrollIntoView({ block: 'center' }));   // de stippen liggen bijna op elkaar, vandaar force
  const vaag = () => g.evaluate(el => [...new Set([...el.querySelectorAll('.vaag')].map(x => x.dataset.baby))].sort().join());
  await stip.click({ force: true });
  expect(await vaag()).toBe('1,2');
  // lijn, eigen lijn, twee stippen, naam en legenda van baby B en C
  await expect(g.locator('.vaag')).toHaveCount(12);
  await expect(g.locator('.g-read')).toContainText('Baby A');
  await stip.click({ force: true });
  expect(await vaag()).toBe('');
  // ook via de naam onder de grafiek
  const knop = g.getByRole('button', { name: 'Baby B' });
  await knop.click();
  expect(await vaag()).toBe('0,2');
  await expect(knop).toHaveAttribute('aria-pressed', 'true');
  await g.getByRole('button', { name: 'Baby C' }).click();
  expect(await vaag()).toBe('0,1');
  await g.getByRole('button', { name: 'Baby C' }).click();
  expect(await vaag()).toBe('');
  expect(errors).toEqual([]);
});

test('drieling: de lijn past zich aan of er een placenta wordt gedeeld', async ({ page }) => {
  const errors = await openApp(page, opslag({ over: 48, set: { zwAantal: '3' }, log: [zw('echo', 0, 1900, { kind: 0 })] }));   // 33 weken en 1 dag
  await zonderGoogle(page);
  const groei = kaart(page, 'Groei'), dlg = page.locator('#dlg'), placenta = dlg.getByLabel(/^Placenta/);
  const kies = async label => {
    await page.getByRole('button', { name: 'Wijzigen' }).first().click();
    await placenta.selectOption({ label });
    await dlg.getByRole('button', { name: 'Opslaan' }).click();
    await expect(dlg).toBeHidden();
  };
  const p50 = () => page.evaluate(() => [19, 20, 34].map(w => zwRef().rows.find(r => r[0] === w)[2]));
  expect(await p50()).toEqual([291, 358, 2077]);
  await expect(page.locator('#view')).toContainText('Weet je of er baby’s een placenta delen?');
  await kies('Ieder een eigen placenta');
  expect(await p50()).toEqual([291, 360, 2155]);
  await expect(page.locator('#view')).not.toContainText('Weet je of er baby’s een placenta delen?');
  await kies('Twee of drie baby’s delen een placenta');
  expect(await p50()).toEqual([291, 364, 2051]);
  await expect(groei.locator('.legend')).toContainText('Gemiddelde drieling, gedeelde placenta');
  await expect(groei).toContainText('aangepast voor een gedeelde placenta met een tweede onderzoek');
  await expect(page.locator('#view')).toContainText('Vaak elke 2 weken, omdat er baby’s een placenta delen');
  expect(errors).toEqual([]);
});

test('één baby met bekend geslacht: lijn van de WHO, met Hadlock gestippeld; een meelezer ziet dat niet', async ({ page }) => {
  const errors = await openApp(page, opslag({ over: 28, set: { zwGeslacht: 'v' }, log: [zw('echo', 7 * 1440, 2400, { kind: 0 })] }));   // echo bij 35 weken
  const groei = kaart(page, 'Groei'), legenda = groei.locator('.legend');
  // tabel 14 en 15; volgens de tekst van het artikel is een meisje bij 37 weken 84 gram lichter
  expect(await page.evaluate(() => ['v', 'm'].map(g => EFW_WHO[g].find(r => r[0] === 37)))).toEqual([[37, 2493, 2917, 3357], [37, 2591, 3001, 3432]]);
  await expect(groei).toContainText('groeicurve van de WHO voor meisjes');
  await expect(legenda).toContainText('Gemiddeld meisje');
  // Hadlock staat uit tot je erop tikt
  await expect(groei.locator('.g-een')).toBeHidden();
  await groei.locator('.g-dot').click();
  await expect(groei.locator('.readout')).not.toContainText('Hadlock');
  await legenda.getByRole('button', { name: /Hadlock/ }).click();
  await expect(groei.locator('.g-een')).not.toHaveClass(/uit/);
  await groei.locator('.g-dot').click();
  await expect(groei.locator('.readout')).toContainText('3% onder het gemiddelde (2.481 gram), 8% onder dat van Hadlock (2.595 gram)');
  await page.evaluate(() => { S.set.zwGeslacht = 'm'; render(); });
  await expect(legenda).toContainText('Gemiddelde jongen');
  await page.evaluate(() => { S.canEdit = false; render(); });
  await expect(page.locator('#view')).not.toContainText(/jongen|WHO/);
  expect(await page.evaluate(() => zwRef().naam)).toBe('Gemiddelde baby');
  await page.evaluate(() => { S.canEdit = true; S.set.zwGeslacht = ''; render(); });
  await expect(legenda).toContainText('Gemiddelde baby');
  await expect(groei.locator('.g-een')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('plek en eigen lijn: volgt, afbuigen pas na twee echo’s, en langzaam achterblijven valt op', async ({ page }) => {
  const errors = await openApp(page, opslag({ over: 28, set: { zwGeslacht: 'v' } }));
  // stand bij een reeks plekken (SD) om de 3 weken vanaf week 20
  const stand = (zs, stap = 3) => page.evaluate(([zs, stap]) => { const rij = EFW_WHO.v;
    return eigenLijn(zs.map((z, i) => ({ x: 20 + i * stap, y: gewichtOp(rijOp(rij, 20 + i * stap), z) })), rij).stand; }, [zs, stap]);
  expect(await stand([0.3])).toBe('wacht');
  expect(await stand([0.3, -1], 1)).toBe('wacht');   // te kort na elkaar
  expect(await stand([-1.5, -1.4, -1.6])).toBe('volgt');   // klein, maar op de eigen lijn
  expect(await stand([0, -0.8])).toBe('lager');
  expect(await stand([0, -0.8, 0.1])).toBe('volgt');
  expect(await stand([0, -0.8, 0.8])).toBe('hoger');
  expect(await stand([0, -0.8, -0.8])).toBe('omlaag');
  expect(await stand([0, 0.8, 0.8])).toBe('omhoog');
  expect(await stand([0, -0.2, -0.4, -0.6, -0.8])).toBe('omlaag');   // de lijn schuift niet mee
  expect(await stand([-1.6, -2.2, -2.3])).toBe('omlaag');   // ook onder P10
  expect(await page.evaluate(() => { const r = [30, 1296, 1489, 1699]; return [plekVan(r, 1296), plekVan(r, 1699), gewichtOp(r, plekVan(r, 1400))].map(v => +v.toFixed(2)); })).toEqual([-1.28, 1.28, 1400]);
  // op het scherm bij een drieling: per baby, en de eigen lijn pas na een tik
  const echo = (weken, g, kind) => zw('echo', weken * 7 * 1440, g, { kind });
  await page.evaluate(l => { Object.assign(S.set, { zwAantal: '3', zwGeslacht: '' }); S.log = l.sort(byTimeDesc); render(); },
    [echo(14, 540, 0), echo(10, 1000, 0), echo(6, 1500, 0), echo(14, 560, 1), echo(10, 880, 1), echo(6, 1250, 1), echo(6, 1300, 2)]);
  const groei = kaart(page, 'Groei');
  await expect(groei.locator('.plek b')).toHaveText(['Baby A', 'Baby B', 'Baby C']);
  await expect(groei.locator('.plek dd').nth(1)).toHaveText('→ volgt de eigen lijn');
  await expect(groei.locator('.plek dd').nth(3)).toContainText('↘ buigt omlaag');
  await expect(groei.locator('.plek dd').nth(5)).toContainText('vanaf twee echo’s');
  await expect(groei.locator('.g-eigen:visible')).toHaveCount(0);
  await groei.locator('.legend button', { hasText: 'Baby B' }).click();
  expect(await groei.locator('.g-eigen').evaluateAll(l => l.filter(e => getComputedStyle(e).display !== 'none').map(e => e.dataset.baby))).toEqual(['1']);
  expect(errors).toEqual([]);
});

test('elke dag een feitje of een tip, passend bij de week en het aantal baby’s', async ({ page }) => {
  const errors = await openApp(page, opslag({ over: 280 - 60 }));
  await zonderGoogle(page);
  await expect(page.locator('#zwdag h2')).toHaveText(/^(✨ Leuk feitje|💡 Tip van de dag)$/);
  const r = await page.evaluate(() => {
    const uit = { leeg: [], niets: {}, gat: 99, zelfde: zwVanDeDag(100).tekst === zwVanDeDag(100).tekst };
    for (const n of [1, 2, 3, 4]) for (const lezer of [false, true]) {
      const laatst = {};
      for (let d = 0; d <= 300; d++) {
        const v = zwVanDeDag(d, n, lezer);
        if (!v) { if (!lezer && d >= 28) uit.niets[n] = (uit.niets[n] || 0) + 1; continue; }   // liever niets dan steeds hetzelfde
        const { tekst } = v;
        if (!tekst || /[{}|]|undefined/.test(tekst) || (n > 1 && /\bje baby\b(?!’)/i.test(tekst))) uit.leeg.push([n, d, tekst]);
        if (d >= 28 && laatst[tekst] != null) uit.gat = Math.min(uit.gat, d - laatst[tekst]);
        if (d >= 28) laatst[tekst] = d;
      }
    }
    uit.lezer = Array.from({ length: 300 }, (_, d) => zwVanDeDag(d, 1, true)?.kop || '').some(k => k.includes('Tip'));
    return uit;
  });
  expect(r.leeg).toEqual([]);
  expect(r.niets).toEqual({});   // elke dag een kaart
  expect(r.zelfde).toBe(true);
  expect(r.gat).toBeGreaterThanOrEqual(7);   // niet binnen een week hetzelfde
  expect(r.lezer).toBe(false);   // een meelezer krijgt geen tips
  expect(await page.evaluate(() => [zwVanDeDag(140, 1).tekst, zwVanDeDag(140, 2).kop])).toEqual(['Je bent vandaag precies op de helft: 20 weken. Hoera!', expect.not.stringContaining('Bijzondere')]);
  // elke tekst is onderbouwd, en de bron staat in de README
  const readme = require('fs').readFileSync(require('path').join(__dirname, '../README.md'), 'utf8');
  const bronnen = await page.evaluate(() => ZW_DAGELIJKS.map(x => x[4] || x[3]));
  expect(bronnen.filter(b => !readme.includes('`' + b + '`'))).toEqual([]);
  // past bij de periode: niets over een pasgeboren baby in het begin, niets over misselijkheid aan het eind
  const tussen = (a, b) => page.evaluate(([a, b]) => Array.from({ length: b - a }, (_, i) => zwVanDeDag(a + i, 1, false)?.tekst).join(' '), [a, b]);
  expect(await tussen(28, 190)).not.toMatch(/pasgeboren|naast je hebben/i);
  expect(await tussen(196, 290)).not.toMatch(/foliumzuur|extra calcium|vliesjes/i);
  // altijd positief
  expect((await page.evaluate(() => ZW_DAGELIJKS.map(x => x[3]))).filter(x => /risico|kans op|overl|dood|vergiftiging|infectie|ziekenhuis|niet te veel|schrik/i.test(x))).toEqual([]);
  // de griepprik alleen in het griepseizoen
  const griep = uit => page.evaluate(uit => { S.set.uitgerekend = uit; return Array.from({ length: 120 }, (_, i) => zwVanDeDag(155 + i, 1, false)?.tekst).join(' ').includes('griepprik'); }, uit);
  const oud = await page.evaluate(() => S.set.uitgerekend);
  expect([await griep('2027-02-01'), await griep('2027-08-20')]).toEqual([true, false]);
  await page.evaluate(oud => { S.set.uitgerekend = oud; }, oud);
  // tijdens de bevalling staat het er niet
  await page.evaluate(() => { S.log.push({ id: 'v', type: 'vliezen', babyId: 'zwanger', status: 'actief', tijdstip: new Date().toISOString(), details: { kleur: 'helder' } }); render(); });
  await expect(page.locator('#zwdag')).toHaveCount(0);
  expect(errors).toEqual([]);
});
