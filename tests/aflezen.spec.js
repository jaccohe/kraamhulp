// Aflezen met de camera. De camera wordt nagespeeld met een canvas; de twee foto's zijn uitsneden van een echte
// thermometer (35,2 °C) en een echte keukenweegschaal (551 g).
const path = require('path');
const { test, expect } = require('@playwright/test');
const { openApp } = require('./helpers');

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
const open = async (page, soort) => {
  await page.evaluate(t => onQuick(t), soort);
  await page.getByRole('button', { name:/Aflezen met de camera/ }).click();
};

test('thermometer live aflezen: pas na Klopt ingevuld, daarna aan te passen', async ({ page }) => {
  await camera(page, 'thermometer.jpg', [.52, .51], .6);
  const errors = await openApp(page);
  await open(page, 'temp');
  const klopt = page.locator('#aflezen .klopt');
  await expect(klopt).toHaveText('✓ Klopt: 35,2 °C', { timeout:20000 });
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
  await expect(page.locator('#aflezen .klopt')).toHaveText('✓ Klopt: 551 g', { timeout:20000 });
  await page.locator('#aflezen .klopt').click();
  await expect(page.locator('.afgelezen')).toContainText('Afgelezen: 551 g');
  await expect(page.locator('.afgelezen')).toContainText('anders dan verwacht');
  await expect(page.locator('#dlg').getByLabel(/Gewicht/)).toHaveValue('551');
  expect(errors).toEqual([]);
});

test('zonder schermpje in beeld wordt er niets ingevuld', async ({ page }) => {
  await camera(page, 'weegschaal.jpg', [.05, .1], .25);
  await openApp(page);
  await open(page, 'gewicht');
  await expect(page.locator('#aflezen .muted')).toContainText('Houd de cijfers');
  await page.waitForTimeout(4000);
  await expect(page.locator('#aflezen .klopt')).toBeDisabled();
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
