// Aflezen met de camera. De camera wordt nagespeeld met een canvas; de twee foto's zijn uitsneden van een echte
// thermometer (35,2 °C) en een echte keukenweegschaal (551 g).
const path = require('path');
const { test, expect } = require('@playwright/test');
const { openApp, seedLog } = require('./helpers');

// Speelt een foto af als camerabeeld, met een beetje beweging. midden: het midden van de cijfers, breed: hoe ver ingezoomd.
async function camera(page, naam, midden, breed) {
  await page.route('**/nep-camera.jpg', r => r.fulfill({ path:path.join(__dirname, naam) }));
  await page.addInitScript(([mx, my, b]) => {
    navigator.mediaDevices.getUserMedia = async () => {
      const foto = new Image();
      foto.src = '/nep-camera.jpg';
      await foto.decode();
      const c = document.createElement('canvas'), w = foto.width * b;
      c.width = c.height = 720;
      let n = 0;
      const teken = () => {
        n++;
        const x = c.getContext('2d');
        x.fillStyle = '#ccc';
        x.fillRect(0, 0, 720, 720);
        x.drawImage(foto, foto.width * mx - w / 2 + Math.sin(n / 9) * w * .02, foto.height * my - w / 2, w, w, 0, 0, 720, 720);
      };
      teken();
      window.camera = setInterval(teken, 40);
      const s = c.captureStream(25);
      window.sporen = s.getTracks();
      return s;
    };
  }, [...midden, breed]);
}
// Tekent een bloeddrukmeter met verzonnen getallen onder elkaar, in streepjescijfers, met eenheden en een hartje ernaast
function meterTekenen(getallen) {
  const c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = c.height = 900;
  x.fillStyle = '#e9e9ea'; x.fillRect(0, 0, 900, 900);
  x.fillStyle = '#b9c2b4'; x.fillRect(220, 100, 470, 690);
  const SEG = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
  const regel = (t, rechts, boven, hoog) => [...String(t)].reverse().forEach((n, i) => {
    const b = hoog * .5, d = hoog * .13, l = rechts - b - i * hoog * .68, m = boven + hoog / 2;
    const vak = { a:[l, boven, b, d], g:[l, m - d / 2, b, d], d:[l, boven + hoog - d, b, d], f:[l, boven, d, hoog / 2], e:[l, m, d, hoog / 2], b:[l + b - d, boven, d, hoog / 2], c:[l + b - d, m, d, hoog / 2] };
    x.fillStyle = '#23282a';
    for (const s of SEG[n]) x.fillRect(vak[s][0] + 1, vak[s][1] + 1, vak[s][2] - 2, vak[s][3] - 2);
  });
  regel(getallen[0], 650, 130, 175); regel(getallen[1], 650, 370, 175); regel(getallen[2], 650, 620, 125);
  x.fillStyle = '#23282a';
  x.font = '26px sans-serif'; x.fillText('mmHg', 430, 340);
  x.font = '60px sans-serif'; x.fillText('♥', 330, 720);
  return c;
}
async function meterCamera(page, getallen) {
  await page.addInitScript(`${meterTekenen}
    window.getallen = ${JSON.stringify(getallen)};
    navigator.mediaDevices.getUserMedia = async () => {
      const c = document.createElement('canvas'); c.width = c.height = 720;
      let n = 0;
      const teken = () => c.getContext('2d').drawImage(meterTekenen(window.getallen), Math.sin(n++ / 9) * 12, 0, 720, 720);
      teken(); setInterval(teken, 60);
      return c.captureStream(20);
    };`);
}
const open = async (page, soort) => {
  await page.evaluate(t => onQuick(t), soort);
  await page.getByRole('button', { name:/Aflezen met de camera/ }).click();
};

test('thermometer live aflezen: een afwijkende waarde pas na een tik ingevuld, daarna aan te passen', async ({ page }) => {
  await camera(page, 'thermometer.jpg', [.52, .51], .6);
  const errors = await openApp(page);
  await open(page, 'temp');
  const klopt = page.locator('#aflezen .klopt');
  await expect(klopt).toHaveText('Toch invullen: 35,2 °C', { timeout:20000 });
  await expect(page.locator('#dlg').getByLabel(/Temperatuur/)).toHaveValue('');
  await klopt.click();
  await expect(page.locator('.afgelezen')).toContainText('Afgelezen: 35,2 °C');
  await expect(page.locator('#dlg').getByLabel(/Temperatuur/)).toHaveValue('35,2');
  await expect(page.locator('.afgelezen canvas')).toBeVisible();
  await expect(page.locator('#aflezen')).toHaveCount(0);
  expect(await page.evaluate(() => sporen.every(t => t.readyState === 'ended'))).toBe(true);
  // nog niets opgeslagen: dat doet de gebruiker zelf
  expect(await page.evaluate(() => localStorage.getItem('kh.queue.test-logboek'))).toBeFalsy();
  await page.getByRole('button', { name:'Iets hoger' }).click();
  await expect(page.locator('#dlg').getByLabel(/Temperatuur/)).toHaveValue('35,3');
  await page.getByRole('button', { name:'Iets lager' }).click();
  await expect(page.locator('#dlg').getByLabel(/Temperatuur/)).toHaveValue('35,2');
  await page.locator('#dlg').getByRole('button', { name:'Opslaan' }).click();
  await expect(page.locator('#toast')).toContainText('Temperatuur opgeslagen');
  expect(errors).toEqual([]);
});

test('weegschaal aflezen van een foto, met waarschuwing bij een onverwacht gewicht', async ({ page }) => {
  await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('nee', 'NotAllowedError'); }; });
  const errors = await openApp(page);
  await open(page, 'gewicht');
  await expect(page.locator('#aflezen [role=status]')).toContainText('niet toegestaan');
  await page.locator('#aflezen input[type=file]').setInputFiles(path.join(__dirname, 'weegschaal.jpg'));
  const foto = page.locator('#aflezen .beeld canvas');
  await expect(foto).toBeVisible();
  const vak = await foto.boundingBox();
  await foto.click({ position:{ x:vak.width * .59, y:vak.height * .52 } });
  await expect(page.locator('#aflezen .klopt')).toHaveText('Toch invullen: 551 g', { timeout:20000 });
  await page.locator('#aflezen .klopt').click();
  await expect(page.locator('.afgelezen')).toContainText('Afgelezen: 551 g');
  await expect(page.locator('.afgelezen')).toContainText('anders dan verwacht');
  await expect(page.locator('#dlg').getByLabel(/Gewicht/)).toHaveValue('551');
  expect(errors).toEqual([]);
});

test('een meting binnen de verwachting wordt direct ingevuld, maar niet opgeslagen', async ({ page }) => {
  await camera(page, 'thermometer.jpg', [.52, .51], .6);
  const st = seedLog(), log = JSON.parse(st['kh.cache.test-logboek']);
  log.set = { tempMin:35, tempMax:37.5 };
  const errors = await openApp(page, { ...st, 'kh.cache.test-logboek':JSON.stringify(log) });
  await open(page, 'temp');
  await expect(page.locator('#dlg').getByLabel(/Temperatuur/)).toHaveValue('35,2', { timeout:20000 });
  await expect(page.locator('#aflezen')).toHaveCount(0);
  await expect(page.locator('.afgelezen')).toContainText('Vergelijk het met het schermpje');
  expect(await page.evaluate(() => sporen.every(t => t.readyState === 'ended'))).toBe(true);
  expect(await page.evaluate(() => localStorage.getItem('kh.queue.test-logboek'))).toBeFalsy();
  expect(errors).toEqual([]);
});

test('ook een gewicht binnen de verwachting wordt live direct ingevuld', async ({ page }) => {
  await camera(page, 'weegschaal.jpg', [.59, .52], 1.1);
  const st = seedLog(), log = JSON.parse(st['kh.cache.test-logboek']);
  log.babies[0].geboortegewicht = 560;
  await openApp(page, { ...st, 'kh.cache.test-logboek':JSON.stringify(log) });
  await open(page, 'gewicht');
  await expect(page.locator('#dlg').getByLabel(/Gewicht/)).toHaveValue('551', { timeout:20000 });
  await expect(page.locator('#aflezen')).toHaveCount(0);
});

test('zonder schermpje in beeld wordt er niets ingevuld', async ({ page }) => {
  await camera(page, 'weegschaal.jpg', [.05, .1], .25);
  await openApp(page);
  await open(page, 'gewicht');
  await expect(page.locator('#aflezen .muted')).toContainText('Houd de cijfers');
  await page.waitForTimeout(4000);
  await expect(page.locator('#aflezen .klopt')).toBeHidden();
  await page.locator('#aflezen').getByRole('button', { name:'Sluiten' }).click();
  await expect(page.locator('#dlg').getByLabel(/Gewicht/)).toHaveValue('');
});

test('gelezen tekens worden alleen een waarde als die kan kloppen', async ({ page }) => {
  await openApp(page);
  await page.addScriptTag({ url:'/aflezen.js' });
  const w = (soort, t) => page.evaluate(([s, x]) => KHAflezen.interpreteer(s, x)?.waarde ?? null, [soort, t]);
  for (const [soort, t, uit] of [
    ['temp', '36.8', 36.8], ['temp', '368', 36.8], ['temp', '36.85', 36.85], ['temp', '3.68', null], ['temp', '98.6', null], ['temp', '3', null], ['temp', '36.8.', null],
    ['gewicht', '3.450', 3450], ['gewicht', '3450', 3450], ['gewicht', '3.45', 3450], ['gewicht', '3450.5', 3451], ['gewicht', '12.4', 12400],
    ['gewicht', '34.50', null], ['gewicht', '5', null], ['gewicht', '0.000', null], ['gewicht', '345', null], ['gewicht', '551', 551], ['gewicht', '', null],
  ]) expect(await w(soort, t), `${soort} ${t}`).toBe(uit);
});

test('de verwachte waarde helpt met de komma, maar verandert of verbergt nooit wat er staat', async ({ page }) => {
  await openApp(page);
  await page.addScriptTag({ url:'/aflezen.js' });
  const w = (soort, t, v) => page.evaluate(([s, x, y]) => KHAflezen.interpreteer(s, x, y), [soort, t, v]);
  const v = { min:5000, max:6000 };
  expect(await w('gewicht', '551', v)).toMatchObject({ waarde:5510, uit:'5,51 kg', geenKomma:true });
  expect(await w('gewicht', '5510', v)).toMatchObject({ waarde:5510, vreemd:false });
  expect(await w('gewicht', '4.200', v)).toMatchObject({ waarde:4200, vreemd:true });
  expect(await w('gewicht', '551', { min:3000, max:4000 })).toMatchObject({ waarde:551, vreemd:true });
  expect(await w('temp', '39.4', { min:36.5, max:37.5 })).toMatchObject({ waarde:39.4, vreemd:true });
  expect(await w('temp', '35.2', { min:36.5, max:37.5 })).toMatchObject({ waarde:35.2, vreemd:true });
  // de app zelf: 5 dagen oud, geboren met 3400 gram
  expect(await page.evaluate(() => afleesVerwachting('gewicht'))).toEqual({ min:2992, max:expect.closeTo(3972, 0) });
});

test('snelle en gewone rekenwijze lezen hetzelfde', async ({ page }) => {
  await openApp(page);
  await page.addScriptTag({ url:'/aflezen.js' });
  const r = await page.evaluate(async () => {
    await KHAflezen.laad();
    const i = new Image();
    i.src = '/tests/thermometer.jpg';
    await i.decode();
    const c = document.createElement('canvas');
    c.width = 120; c.height = 48;
    const x = c.getContext('2d');
    x.drawImage(i, 200, 145, 340, 136, 0, 0, 120, 48);
    const d = x.getImageData(0, 0, 120, 48).data, g = new Float32Array(5760).map((_, n) => d[n * 4]);
    return [KHAflezen.snel(), KHAflezen.lees(g), KHAflezen.lees(g, true)];
  });
  expect(r[0]).toBe(true);
  expect(r[1].tekst).toMatch(/\d/);
  expect(r[1].tekst).toBe(r[2].tekst);
  expect(r[1].zeker).toBeCloseTo(r[2].zeker, 3);
});

test.describe('zonder internet', () => {
  test.use({ serviceWorkers:'allow' });
  test('aflezen werkt na het eerste gebruik ook offline, ook na een nieuwe versie van de app', async ({ page, context }) => {
    await page.goto('/privacy.html');
    await page.evaluate(async () => {
      await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller) await new Promise(ok => navigator.serviceWorker.addEventListener('controllerchange', ok, { once:true }));
    });
    const status = u => page.evaluate(x => fetch(x).then(r => r.status, () => 0), u);
    expect(await status('/aflezen.js?v=1')).toBe(200);
    expect(await status('/aflezen.bin?v=1')).toBe(200);
    expect(await status('/aflezen.bin?v=2')).toBe(200);
    // de oude versie is vervangen, niet erbij gekomen
    expect(await page.evaluate(async () => (await (await caches.open('kraamhulp-aflezen')).keys()).map(r => new URL(r.url).pathname + new URL(r.url).search).sort()))
      .toEqual(['/aflezen.bin?v=2', '/aflezen.js?v=1']);
    await context.setOffline(true);
    expect(await status('/aflezen.js?v=1')).toBe(200);
    expect(await status('/aflezen.js?v=3')).toBe(200);
    expect(await status('/aflezen.bin?v=3')).toBe(200);
    expect(await status('/demo.js')).toBe(0);
  });

  // Zonder ooit af te lezen: installeren, internet uit, en dan de app openen en een thermometer aflezen
  test('na installeren staat alles offline klaar, zonder installatie blijft de lezer weg', async ({ page, context }) => {
    test.slow();
    const bewaard = () => page.evaluate(async () => (await (await caches.open('kraamhulp-aflezen')).keys()).length);
    await openApp(page);
    await page.waitForFunction(() => navigator.serviceWorker.controller);
    await page.waitForTimeout(4000);
    expect(await bewaard()).toBe(0);
    await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
    await expect.poll(bewaard).toBe(3);
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('#babyline')).toContainText('Noor');
    await open(page, 'temp');
    await page.locator('#aflezen input[type=file]').setInputFiles(path.join(__dirname, 'thermometer.jpg'));
    const foto = page.locator('#aflezen .beeld canvas');
    const vak = await foto.boundingBox();
    await foto.click({ position:{ x:vak.width * .52, y:vak.height * .51 } });
    await expect(page.locator('#aflezen .klopt')).toHaveText('Toch invullen: 35,2 °C', { timeout:20000 });
    await page.goto('/privacy.html');
    await expect(page.locator('h1').first()).toHaveText('Privacybeleid');
  });
});

test('bloeddrukmeter live aflezen: drie getallen direct in de juiste velden, niet opgeslagen', async ({ page }) => {
  await meterCamera(page, [118, 76, 82]);
  const errors = await openApp(page);
  await page.evaluate(() => openBloeddruk());
  await page.getByRole('button', { name:/Aflezen met de camera/ }).click();
  const dlg = page.locator('#dlg');
  await expect(dlg.getByLabel(/^Bovendruk/)).toHaveValue('118', { timeout:20000 });
  await expect(dlg.getByLabel(/^Onderdruk/)).toHaveValue('76');
  await expect(dlg.getByLabel(/^Hartslag/)).toHaveValue('82');
  await expect(page.locator('#aflezen')).toHaveCount(0);
  await expect(page.locator('.afgelezen')).toContainText('Afgelezen: 118/76, hartslag 82');
  await expect(page.locator('.afgelezen canvas')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('kh.queue.test-logboek'))).toBeFalsy();
  expect(errors).toEqual([]);
});

test('een hoge bloeddruk wordt getoond en pas na een tik ingevuld', async ({ page }) => {
  await meterCamera(page, [152, 97, 88]);
  await openApp(page);
  await page.evaluate(() => openBloeddruk());
  await page.getByRole('button', { name:/Aflezen met de camera/ }).click();
  const klopt = page.locator('#aflezen .klopt');
  await expect(klopt).toHaveText('Toch invullen: 152/97, hartslag 88', { timeout:20000 });
  await expect(page.locator('#dlg').getByLabel(/^Bovendruk/)).toHaveValue('');
  await klopt.click();
  await expect(page.locator('#dlg').getByLabel(/^Bovendruk/)).toHaveValue('152');
  await expect(page.locator('#dlg').getByLabel(/^Onderdruk/)).toHaveValue('97');
  await expect(page.locator('.afgelezen')).toContainText('anders dan verwacht');
});

test('bloeddrukmeter aflezen van een foto, met een tik op het middelste getal', async ({ page }) => {
  await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('nee', 'NotAllowedError'); }; });
  await openApp(page);
  const url = await page.evaluate(`(${meterTekenen})([124, 81, 73]).toDataURL('image/png')`);
  await page.evaluate(() => openBloeddruk());
  await page.getByRole('button', { name:/Aflezen met de camera/ }).click();
  await page.locator('#aflezen input[type=file]').setInputFiles({ name:'meter.png', mimeType:'image/png', buffer:Buffer.from(url.split(',')[1], 'base64') });
  await expect(page.locator('#aflezen [role=status]')).toContainText('middelste van de drie');
  const foto = page.locator('#aflezen .beeld canvas'), vak = await foto.boundingBox();
  await foto.click({ position:{ x:vak.width * .6, y:vak.height * .51 } });
  await expect(page.locator('#dlg').getByLabel(/^Hartslag/)).toHaveValue('73', { timeout:20000 });
  await expect(page.locator('#dlg').getByLabel(/^Bovendruk/)).toHaveValue('124');
});

test('bloeddrukmeter: zonder drie getallen of bij een onmogelijke meting geen waarde', async ({ page }) => {
  await openApp(page);
  await page.addScriptTag({ url:'/aflezen.js' });
  const w = t => page.evaluate(x => KHAflezen.interpreteer('bloeddruk', x, DRUK_VERWACHT), t);
  expect(await w('118/76/82')).toEqual({ waarde:{ boven:118, onder:76, pols:82 }, uit:'118/76, hartslag 82', vreemd:false });
  for (const t of ['140/80/82', '120/90/82', '85/60/82', '118/76/130']) expect(await w(t), t).toMatchObject({ vreemd:true });
  for (const t of ['76/118/82', '118/76', '118/76/20', '118']) expect(await w(t), t).toBe(null);
  // twee regels in beeld: niet te zeggen welk getal wat is
  const lees = await page.evaluate(`(async () => { ${meterTekenen}
    await KHAflezen.laad('bloeddruk');
    const c = meterTekenen([118, 76, 82]), vlak = [185, 85, 540, 720], heel = KHAflezen.drieRijen(c, vlak)?.tekst;
    const x = c.getContext('2d'); x.fillStyle = '#b9c2b4'; x.fillRect(220, 110, 470, 230);
    return [heel, KHAflezen.drieRijen(c, vlak)?.tekst ?? null]; })()`);
  expect(lees).toEqual(['118/76/82', null]);
});
