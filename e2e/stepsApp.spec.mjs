import { devices, expect, test } from '@playwright/test'
import { signIn } from './diary.mjs'
import { tab } from './menu.mjs'

const key = 'gymd_steps_' + '0123456789abcdef'.repeat(4)
const android = devices['Pixel 7'].userAgent
const iphone = devices['iPhone 13'].userAgent
const app = 'io.github.foxfordkz_cyber.gymd'
const wide = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

// Answers for the keys and writes down where the page wanted to go. No app is installed here.
async function start(page, { lang = 'ru', ...more } = {}) {
  const made = []
  await page.addInitScript((lang) => {
    localStorage.setItem('gymd-lang', JSON.stringify(lang))
    globalThis.untranslated = new Set()
    globalThis.went = []
    navigation.addEventListener('navigate', ({ destination: { url } }) => {
      if (url.startsWith('intent:')) globalThis.went.push(url)
    })
  }, lang)
  await signIn(page, more)
  await page.route('**/api/steps/keys', (route) => {
    const request = route.request()
    if (request.method() === 'GET') return route.fulfill({ json: { keys: [] } })
    made.push(request.postDataJSON())
    const device = { id: 'a1b2c3d4-0000-4000-8000-000000000000', name: 'Android', created: 0 }
    return route.fulfill({ json: { device, key } })
  })
  return made
}

test.describe('Android', () => {
  // In WebKit the service worker's requests pass by page.route.
  test.use({ userAgent: android, serviceWorkers: 'block' })

  test('one tap makes one key and hands it to the app and to nobody else', async ({ page, baseURL }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    const made = await start(page, { stepsApp: true })
    await tab(page, 'Тело')
    const card = page.locator('.steps-card')
    await card.getByRole('button', { name: 'Подключить телефон' }).click()
    await expect.poll(() => page.evaluate(() => globalThis.went.length)).toBe(1)
    const [link] = await page.evaluate(() => globalThis.went)
    const { host, protocol } = new URL(baseURL)
    expect(link).toBe(
      `intent://${host}/steps-app#key=${key}#Intent;scheme=${protocol.slice(0, -1)};package=${app};` +
        `S.browser_fallback_url=${encodeURIComponent(`${baseURL}/steps-app#key=${key}`)};end`,
    )
    expect(made).toEqual([{ name: 'Android' }])
    expect(await wide(page)).toBe(0)
    // The manual way stays one tap away.
    await card.getByRole('button', { name: 'Другой способ' }).click()
    const sheet = page.getByRole('dialog')
    await expect(sheet.getByRole('button', { name: 'Подключить телефон' })).toBeVisible()
    await expect(sheet.getByRole('button', { name: 'Создать ключ' })).toBeVisible()
    await expect(sheet.getByRole('heading', { name: 'iPhone' })).toBeVisible()
  })

  test('the button is there in Kazakh too', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await start(page, { stepsApp: true, lang: 'kk' })
    await page.getByRole('navigation').getByRole('button', { name: 'Прогресс' }).click()
    await page.getByRole('group', { name: 'Прогресс' }).getByRole('button', { name: 'Дене' }).click()
    const card = page.locator('.steps-card')
    await expect(card.getByRole('button', { name: 'Телефонды қосу' })).toBeVisible()
    await card.getByRole('button', { name: 'Басқа тәсіл' }).click()
    await expect(page.getByRole('dialog').getByText('Android қолданбасы')).toBeVisible()
    expect(await page.evaluate(() => [...globalThis.untranslated])).toEqual([])
    expect(await wide(page)).toBe(0)
  })

  test('a refusal is shown next to the button', async ({ page }) => {
    await start(page, { stepsApp: true })
    await page.route('**/api/steps/keys', (route) =>
      route.fulfill({ status: 409, json: { error: 'Уже есть пять ключей. Сначала отзови один.' } }),
    )
    await tab(page, 'Тело')
    const card = page.locator('.steps-card')
    await card.getByRole('button', { name: 'Подключить телефон' }).click()
    await expect(card.getByRole('alert')).toContainText('Уже есть пять ключей')
    expect(await page.evaluate(() => globalThis.went)).toEqual([])
  })

  test('without the fingerprint in the settings nothing new appears', async ({ page }) => {
    await start(page)
    await tab(page, 'Тело')
    await page.locator('.steps-card').getByRole('button', { name: 'Подключить телефон' }).click()
    await expect(page.getByRole('dialog').getByRole('button', { name: 'Создать ключ' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Другой способ' })).toHaveCount(0)
  })
})

test.describe('iPhone', () => {
  test.use({ userAgent: iphone, serviceWorkers: 'block' })
  test('an iPhone is offered the Shortcuts and not the app', async ({ page }) => {
    await start(page, { stepsApp: true })
    await tab(page, 'Тело')
    await page.locator('.steps-card').getByRole('button', { name: 'Подключить телефон' }).click()
    const sheet = page.getByRole('dialog')
    await expect(sheet.getByRole('heading', { name: 'iPhone' })).toBeVisible()
    await expect(sheet.getByRole('button', { name: 'Подключить телефон' })).toHaveCount(0)
  })
})

for (const [lang, title, download, start] of [
  ['ru', 'Шаги приходят сами', 'Скачать приложение', 'Открыть приложение'],
  ['kk', 'Қадам өзі келеді', 'Қолданбаны жүктеу', 'Қолданбаны ашу'],
])
  test(`without the app the link shows how to get it, ${lang}`, async ({ page, baseURL }) => {
    await page.addInitScript((lang) => localStorage.setItem('gymd-lang', JSON.stringify(lang)), lang)
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 640 })
      await page.goto('/steps-app#key=' + key)
      // The key must not stay where a screenshot or a shared address would show it.
      await expect.poll(() => page.url()).toBe(baseURL + '/steps-app')
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(title)
      await expect(page.getByRole('link', { name: download })).toHaveAttribute('href', '/gymd-steps.apk')
      const open = page.getByRole('link', { name: start })
      await expect(open).toHaveAttribute(
        'href',
        new RegExp(`^intent://[^#]+/steps-app#key=${key}#Intent;`),
      )
      for (const link of await page.getByRole('link').all())
        expect((await link.boundingBox()).height).toBeGreaterThanOrEqual(44)
      expect(await wide(page)).toBe(0)
      // One language at a time.
      const text = await page.locator('body').innerText()
      expect(/[әғқңөұү]/i.test(text)).toBe(lang === 'kk')
      await page.reload()
      await expect(open).toBeVisible()
      await expect(page.getByRole('status')).toBeHidden()
      await page.evaluate((hash) => (location.hash = hash), 'key=' + key)
      await expect(page.getByRole('status')).toBeVisible()
      await page.evaluate(() => sessionStorage.clear())
    }
  })

test('the Worker names the certificate of the app', async ({ request }) => {
  const response = await request.get('/.well-known/assetlinks.json')
  expect(response.status()).toBe(200)
  expect(response.headers()['content-type']).toContain('application/json')
  const [{ target }] = await response.json()
  expect(target.package_name).toBe(app)
  expect(target.sha256_cert_fingerprints).toEqual([Array(32).fill('AB').join(':')])
})
