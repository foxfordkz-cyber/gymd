import { expect, test } from '@playwright/test'
import { tab } from './menu.mjs'

test.use({ serviceWorkers: 'block' })

test('a training that runs past midnight keeps its rest timer and its evening', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-23T23:58:00') })
  await page.goto('/')
  await page.getByRole('button', { name: 'Попробовать демо без входа' }).click()
  await tab(page, 'Зал')
  await page
    .getByRole('button', { name: /^Планка/ })
    .last()
    .click()
  const sheet = page.getByRole('dialog')
  await sheet.getByRole('button', { name: 'Засечь' }).click()
  await page.clock.fastForward(150000)
  await sheet
    .getByRole('region', { name: 'Засечь время' })
    .getByRole('button', { name: 'Записать подход' })
    .click()
  const rest = sheet.getByRole('region', { name: 'Отдых' })
  await expect(rest).toContainText('Дальше подход 2 из 3')
  await rest.getByRole('button', { name: 'К подходам' }).click()
  await sheet.getByRole('button', { name: 'Закрыть' }).click()

  // The next exercise belongs to the same training, an hour and a half later the new day opens.
  const day = page.locator('button.date')
  await page.clock.fastForward(180000)
  await expect(day).toContainText('23 декабря')
  await expect(page.locator('.session-line', { hasText: 'Планка' })).toBeVisible()
  await page.clock.fastForward(5400000)
  await page.clock.fastForward(61000)
  await expect(day).toContainText('24 декабря')
})
