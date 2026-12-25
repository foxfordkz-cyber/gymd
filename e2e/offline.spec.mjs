import { expect, test } from '@playwright/test'
import { goals, signIn } from './diary.mjs'
import { tab } from './menu.mjs'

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

// A page of the diary and something that only its own file can draw there.
const pages = [
  ['План', '.page-plan .habits'],
  ['Зал', '.page-gym .body-map'],
  ['Еда', '.page-food .food-keys'],
  ['Цель', '.page-aim .aim-choice'],
  ['Деньги', '.page-money .protein'],
  ['Тело', '.page-body .card'],
  ['Прогресс', '.page-progress .card'],
  ['Календарь', '.page-calendar .month-head'],
]

test('offline every screen opens, also one that was never opened before', async ({ page, context }) => {
  await signIn(page)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
  await context.setOffline(true)
  await page.reload()
  for (const [name, thing] of pages) {
    await tab(page, name)
    await expect(page.locator(thing).first(), name).toBeVisible()
  }
  await page.getByRole('button', { name: 'Помощник' }).click()
  await expect(page.locator('.helper-tiles')).toBeVisible()
  await page.locator('dialog .modal-heading > button').last().click()
  await page.getByRole('button', { name: 'Добавить запись' }).click()
  await expect(page.locator('dialog .tape-body')).toBeVisible()
  await page.locator('.add-meal').click()
  await expect(page.locator('dialog .shelf-foods button').first()).toBeVisible()
})

test.describe('with a slow answer', () => {
  // In WebKit an installed worker takes the request past `page.route`.
  test.use({ serviceWorkers: 'block' })

  test('a set is ticked with the tap, a refusal takes the tick back', async ({ page }) => {
    const day = { name: 'Ноги', lifts: [{ name: 'Приседания', sets: 3, reps: 8 }] }
    await signIn(page, { own: { ...goals, week: Array(7).fill(day) } })
    const slow = Promise.withResolvers()
    await page.route('**/api/entries', async (route) => {
      await slow.promise
      await route.fulfill({ status: 400, json: { error: 'Проверь запись.' } })
    })
    await page.locator('.session .primary').first().click()
    const tick = page.locator('.lift .tick').first()
    await expect(tick).toHaveAttribute('aria-pressed', 'false')
    await page.locator('.lift .done').click()
    await expect(tick).toHaveAttribute('aria-pressed', 'true')
    slow.resolve()
    await expect(page.locator('.lift').getByRole('alert')).toContainText('Проверь запись.')
    await expect(tick).toHaveAttribute('aria-pressed', 'false')
  })

  test('the card about rest is drawn together with the day', async ({ page }) => {
    const slow = Promise.withResolvers()
    const asked = Promise.withResolvers()
    await page.route(/\/assets\/results-.*\.js$/, async (route) => {
      asked.resolve()
      await slow.promise
      await route.continue()
    })
    const felt = { id: 'felt', type: 'feeling', date: '2026-12-23', pain: 'shoulder' }
    await signIn(page, { feelings: [felt] })
    await asked.promise
    await expect(page.locator('.page-day .columns')).toHaveCount(0)
    slow.resolve()
    await expect(page.locator('.rest-offer')).toBeVisible()
    await expect(page.locator('.page-day .columns')).toBeVisible()
  })
})

test('files of a build are kept for a year, a missing one is not kept', async ({ request }) => {
  const [script] = /\/assets\/index-[^"]+\.js/.exec(await (await request.get('/')).text())
  const kept = async (path) => {
    const response = await request.get(path)
    return [response.status(), response.headers()['cache-control']]
  }
  expect(await kept(script)).toEqual([200, 'public, max-age=31536000, immutable'])
  expect(await kept('/assets/index-nothing.js')).toEqual([404, 'no-store'])
  for (const path of ['/', '/sw.js', '/start.js']) expect(await kept(path)).toEqual([200, 'no-cache'])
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
  async function without(page, most, name = 'index') {
    const seen = { loads: 0 }
    page.on('request', (request) => request.isNavigationRequest() && seen.loads++)
    await page.route(new RegExp(`/assets/${name}-.*\\.js$`), (route) =>
      seen.loads <= most ? route.fulfill({ status: 404, body: '' }) : route.continue(),
    )
    return seen
  }

  for (const name of ['index', 'first', 'react'])
    test(`the page comes back by itself when its script was not there yet, ${name}`, async ({
      page,
    }) => {
      const seen = await without(page, 1, name)
      await page.goto('/')
      await expect(page.getByText('Обновляю сайт…')).toBeVisible()
      await expect(page.getByRole('heading', { name: 'С возвращением' })).toBeVisible()
      expect(seen.loads).toBe(2)
      // The next start counts its attempts from the beginning.
      expect(await page.evaluate(() => sessionStorage.length)).toBe(0)
    })

  test('a screen that was not there yet opens the site again', async ({ page }) => {
    let there = false
    await page.route(/\/assets\/food-.*\.js$/, (route) =>
      there ? route.continue() : route.fulfill({ status: 404, body: '' }),
    )
    await signIn(page)
    await tab(page, 'Еда')
    await expect(page.getByText('Обновляю сайт…')).toBeVisible()
    there = true
    // The site has opened again, on the day.
    await expect(page.locator('main.page-day .hero')).toBeVisible()
    await tab(page, 'Еда')
    await expect(page.locator('.page-food .micro')).toBeVisible()
    await expect(page.locator('#start')).toHaveCount(0)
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
