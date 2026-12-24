import { expect, test } from '@playwright/test'
import { diary, down, he, hers, she, steady, work } from '../tests/made-up/summer.mjs'
import { signIn } from './diary.mjs'
import { tab } from './menu.mjs'

test.use({ serviceWorkers: 'block' })

test('dumbbells stand on the racks, one more for every training', async ({ page }) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const monday = work('2026-12-21', hers, (l) => l.reps)
  await page.setViewportSize({ width: 320, height: 640 })
  await signIn(page, { own: she, entries: [...diary(she, down), ...monday] })
  await expect(page.locator('.bell')).toHaveCount(4)
  await expect(page.locator('.bell:not(.ghost)')).toHaveCount(1)
  await expect(page.locator('.ground-figure .figure').first()).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
  expect(errors).toEqual([])
})

test('ready sets and the shelf fit a person without weights, the others are a tap away', async ({
  page,
}) => {
  await signIn(page, { own: he, entries: diary(he, steady) })
  await tab(page, 'Зал')
  const kinds = page.getByRole('group', { name: 'Чем заниматься' })
  await expect(kinds.getByRole('button', { name: 'Без веса' })).toHaveAttribute('aria-pressed', 'true')
  const sets = page.locator('.program')
  await expect(sets).toHaveCount(3)
  await kinds.getByRole('button', { name: 'С весом' }).click()
  await expect(sets).toHaveCount(3)
  await expect(sets.nth(1)).toContainText('6 упражнений')
  await kinds.getByRole('button', { name: 'Без веса' }).click()
  await sets.nth(1).click()
  await expect(page.locator('.session')).toContainText('Вис на турнике')

  const legs = page.locator('.library').getByRole('group', { name: 'Группа мышц' })
  await legs.getByRole('button', { name: 'Плечи' }).click()
  // The first tile is the push-up from the diary, the shelf of the shoulders begins after it.
  await expect(page.locator('.library .pose').nth(1)).toContainText('Отжимания уголком')
})
