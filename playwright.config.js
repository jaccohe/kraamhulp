// Playwright-tests voor Kraamhulp: draaien de echte index.html via een simpele webserver,
// zonder Google (die scripts worden geblokkeerd) en met een logboek dat al op het apparaat staat.
const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: 'tests',
  timeout: 30000,
  // Tests staan los van elkaar en draaien naast elkaar, op GitHub op alle kernen
  fullyParallel: true,
  workers: process.env.CI ? '100%' : undefined,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    locale: 'nl-NL',
    timezoneId: 'Europe/Amsterdam',
    serviceWorkers: 'block',
    viewport: { width: 412, height: 915 },
    trace: 'off',
  },
  webServer: {
    command: 'python3 -m http.server 4173 --bind 127.0.0.1',
    url: 'http://127.0.0.1:4173/index.html',
    reuseExistingServer: !process.env.CI,
  },
});
