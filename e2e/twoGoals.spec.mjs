import { expect, test } from '@playwright/test'
import { goals, signIn } from './diary.mjs'
import { tab } from './menu.mjs'

// The service worker would take the made-up answers past the test in WebKit.
test.use({ serviceWorkers: 'block' })

const own = {
  ...goals,
  weight: 60,
  pace: 0.25,
  weightSince: '2026-12-09',
  about: { sex: 'f', born: 2005, height: 165, aim: 'lose' },
}

for (const width of [320, 390])
  test(`weight goal, food mark and private cycle setting at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 })
    await signIn(page, { own })
    await tab(page, 'Цель')
    const goal = page.locator('.weight-goal')
    const toggle = goal.getByRole('checkbox', { name: 'Учитывать цикл' })
    await expect(toggle).not.toBeChecked()
    await page.locator('.explain > summary').click()
    await expect(page.locator('.explain .norm-plate')).toBeVisible()
    for (const card of [goal, page.locator('.explain')])
      expect(await card.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
  })

test('the cycle setting is saved, remembered and can be taken back', async ({ page }) => {
  await signIn(page, { own })
  let saved = own
  await page.route('**/api/goals', (route) => {
    saved = { ...saved, ...route.request().postDataJSON() }
    return route.fulfill({ json: { goals: saved } })
  })
  await tab(page, 'Цель')
  const goal = page.locator('.weight-goal')
  const toggle = goal.getByRole('checkbox', { name: 'Учитывать цикл' })
  await toggle.click()
  await expect(toggle).toBeChecked()
  await expect(goal).toContainText('одинаковые дни с разницей в 28 дней')
  await tab(page, 'День')
  await tab(page, 'Цель')
  await expect(toggle).toBeChecked()
  expect(saved.about).toEqual({ ...own.about, cycle: true })
  await toggle.click()
  await expect(goal).not.toContainText('одинаковые дни с разницей в 28 дней')
  expect(saved.about.cycle).toBe(false)
})

test('a man does not see the cycle setting', async ({ page }) => {
  await signIn(page, { own: { ...own, about: { ...own.about, sex: 'm', height: 170 } } })
  await tab(page, 'Цель')
  await expect(page.locator('.weight-goal')).toContainText('Цель по весу')
  await expect(page.getByRole('checkbox', { name: 'Учитывать цикл' })).toHaveCount(0)
})
