import { defineConfig, devices } from '@playwright/test'
import chromium from './playwright.config.mjs'
import { secureURL } from './e2e/settings.mjs'

// The same tests in Playwright's own WebKit build. It is not Safari on an iPhone.
// WebKit drops the Secure session cookie on plain http://localhost, so this run uses HTTPS
// with the self-signed certificate that Wrangler creates.
const iphone = devices['iPhone 13']

export default defineConfig({
  ...chromium,
  use: { ...chromium.use, baseURL: secureURL, ignoreHTTPSErrors: true },
  projects: [
    { name: 'webkit', testIgnore: 'accounts.spec.mjs', use: iphone },
    { name: 'webkit-accounts', testMatch: 'accounts.spec.mjs', use: iphone },
  ],
  webServer: {
    ...chromium.webServer,
    command: 'node e2e/server.mjs https',
    url: secureURL,
    ignoreHTTPSErrors: true,
  },
})
