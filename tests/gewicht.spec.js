// Gewichtsgrafiek op Vandaag: alleen zolang de baby onder het geboortegewicht zit.
const { test, expect } = require('@playwright/test');
const { seedLog, openApp } = require('./helpers');

// regels: [uren geleden, type, waarde]
const met = (regels, opties = {}) => seedLog({ dagenOud: 5, ...opties, log: regels.map(([uur, type, waarde], i) => {
  const tijd = new Date(Date.now() - uur * 36e5).toISOString();
  return { id: 'r' + i, tijdstip: tijd, babyId: 'b1', type, waarde, eenheid: '', details: {}, notitie: '', door: 'Testouder', aangemaakt: tijd, status: 'actief' };
}).sort((a, b) => b.tijdstip.localeCompare(a.tijdstip)) });

for (const [naam, regels, aantal, opties] of [
  ['onder het geboortegewicht', [[20, 'gewicht', 3230], [60, 'gewicht', 3180]], 3],
  ['weer op het geboortegewicht', [[2, 'gewicht', 3400], [60, 'gewicht', 3180]], 0],
  ['oude weging na 6 weken', [[24 * 50, 'gewicht', 3180]], 0, { dagenOud: 60 }],
]) test(`gewicht ${naam}: ${aantal ? 'grafiek' : 'geen grafiek'}`, async ({ page }) => {
  const errors = await openApp(page, met(regels, opties));
  await expect(page.locator('#view .card').first()).toBeVisible();
  await expect(page.locator('#gewichtverloop .g-dot')).toHaveCount(aantal);
  if (aantal) await expect(page.locator('#gewichtverloop')).toContainText('3.230 g');
  expect(errors).toEqual([]);
});
