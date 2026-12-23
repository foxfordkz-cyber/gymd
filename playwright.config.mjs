import { defineConfig, devices } from '@playwright/test'
import { baseURL } from './e2e/settings.mjs'

// These phones run in Chromium. CHROMIUM_PATH points to an already installed browser.
const phone = (name) => ({
  ...devices[name],
  browserName: 'chromium',
  defaultBrowserType: 'chromium',
  launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined },
})

export default defineConfig({
  testDir: 'e2e',
  testMatch: '*.spec.mjs',
  timeout: 30000,
  expect: { timeout: 8000 },
  forbidOnly: !!process.env.CI,
  workers: 2,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: { baseURL, locale: 'ru-RU', trace: 'retain-on-failure', actionTimeout: 10000 },
  projects: [
    { name: 'iphone', testIgnore: 'accounts.spec.mjs', use: phone('iPhone 13') },
    { name: 'pixel', testIgnore: 'accounts.spec.mjs', use: phone('Pixel 7') },
    { name: 'accounts', testMatch: 'accounts.spec.mjs', use: phone('iPhone 13') },
    // The engine behind Safari, built by Playwright for Linux. It is not Safari on an iPhone.
    { name: 'webkit', testIgnore: 'accounts.spec.mjs', use: devices['iPhone 13'] },
    { name: 'webkit-accounts', testMatch: 'accounts.spec.mjs', use: devices['iPhone 13'] },
  ],
  webServer: {
    command: 'node e2e/server.mjs',
    url: baseURL,
    timeout: 180000,
    reuseExistingServer: !process.env.CI,
  },
})
