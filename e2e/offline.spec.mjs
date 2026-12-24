import { expect, test } from '@playwright/test'

test('the installed app opens without a network and never stores diary data', async ({
  page,
  context,
}) => {
  await page.goto('/')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'С возвращением' })).toBeVisible()
  const stored = await page.evaluate(async () => {
    const names = await caches.keys()
    const lists = await Promise.all(names.map(async (name) => (await caches.open(name)).keys()))
    return { names, paths: lists.flat().map((request) => new URL(request.url).pathname) }
  })
  expect(stored.names).toHaveLength(1)
  expect(stored.paths).toContain('/')
  expect(stored.paths.filter((path) => path.startsWith('/api/'))).toEqual([])

  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('alert')).toContainText('Нет связи')
  await context.setOffline(false)
  await page.getByRole('button', { name: 'Повторить' }).click()
  await expect(page.getByRole('heading', { name: 'С возвращением' })).toBeVisible()
})

test('a text shared from another app waits on this phone for the sign-in', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
  const waits = page.getByText('Отправленное из другого приложения откроется после входа.')
  await expect(waits).toHaveCount(0)
  // The system sends the same form when somebody chooses Gymd under «Поделиться».
  await page.evaluate(() => {
    const form = document.createElement('form')
    Object.assign(form, { method: 'POST', action: '/share', enctype: 'multipart/form-data' })
    const field = document.createElement('textarea')
    Object.assign(field, { name: 'text', value: 'Хурма, 150 г, 105 ккал' })
    form.append(field)
    document.body.append(form)
    form.submit()
  })
  await expect(waits).toBeVisible()
  expect(new URL(page.url()).search).toBe('')
  const kept = await page.evaluate(async () => (await caches.match('/shared')).json())
  expect(kept.text).toBe('Хурма, 150 г, 105 ккал')
})

test('the manifest and icons are complete', async ({ request }) => {
  const manifest = await (await request.get('/manifest.webmanifest')).json()
  expect(manifest.display).toBe('standalone')
  expect(manifest.icons.some((icon) => icon.purpose === 'maskable')).toBe(true)
  for (const src of [...manifest.icons.map((icon) => icon.src), '/apple-touch-icon.png']) {
    const response = await request.get(src)
    expect(response.status(), src).toBe(200)
    expect(response.headers()['content-type']).toContain('image/')
  }
})

test.describe('right after a deploy', () => {
  test.use({ serviceWorkers: 'block' })

  // The script is missing on the first `most` loads of the page. WebKit asks for it twice on each load.
  async function without(page, most) {
    const seen = { loads: 0 }
    page.on('request', (request) => request.isNavigationRequest() && seen.loads++)
    await page.route(/\/assets\/index-.*\.js$/, (route) =>
      seen.loads <= most ? route.fulfill({ status: 404, body: '' }) : route.continue(),
    )
    return seen
  }

  test('the page comes back by itself when its script was not there yet', async ({ page }) => {
    const seen = await without(page, 1)
    await page.goto('/')
    await expect(page.getByText('Обновляю сайт…')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'С возвращением' })).toBeVisible()
    expect(seen.loads).toBe(2)
    // The next start counts its attempts from the beginning.
    expect(await page.evaluate(() => sessionStorage.length)).toBe(0)
  })

  test('a script that never comes does not reload the page for ever', async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem('gymd-start', '5'))
    const seen = await without(page, Infinity)
    await page.goto('/')
    await expect(page.getByText('Сайт не загрузился. Обнови страницу.')).toBeVisible()
    await page.waitForTimeout(3000)
    expect(seen.loads).toBe(1)
  })
})
