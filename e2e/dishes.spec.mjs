import { expect, test } from '@playwright/test'
import { signIn, today } from './diary.mjs'

// The drawings of dishes have a file of their own, src/later/dishes.js. The first two lie in the first file.
const meal = (id, name) => ({
  ...{ id, type: 'meals', date: today, meal: 'Обед', name },
  ...{ kcal: 600, protein: 30, fat: 20, carbs: 60 },
})
const entries = [meal('m1', 'Гречка с курицей'), meal('m2', 'Манты')]
const file = /\/assets\/dishes-.*\.js$/
const food = (page) => page.locator('.food-line .day-plate .served')
// The knob on the cover of a plate, it is drawn when there is nothing better.
const knob = 'circle[r="4.5"]'

test.describe('without the stored site', () => {
  test.use({ serviceWorkers: 'block' })

  test('a dish comes to the plate a moment later and nothing on the day moves', async ({ page }) => {
    const slow = Promise.withResolvers()
    await page.route(file, async (route) => {
      await slow.promise
      await route.continue()
    })
    // In WebKit the page has loaded only when this file is there too, so nobody waits for that here.
    const opened = signIn(page, { entries })
    // Not even a shadow lies on the plate where the dish is still missing.
    await expect(food(page)).toHaveCount(2)
    const places = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('.page-day .card, .day-plate')].map((it) => {
          const { x, y, width, height } = it.getBoundingClientRect()
          return [x, y, width, height].map(Math.round).join(' ')
        }),
      )
    // The numbers and the bars have come to rest.
    await page.waitForTimeout(1000)
    const before = await places()
    expect(before.length).toBeGreaterThan(3)
    slow.resolve()
    await opened
    await expect(food(page)).toHaveCount(3)
    await expect(food(page).last().locator('path').first()).toBeVisible()
    await expect(food(page).locator(knob)).toHaveCount(0)
    expect(await places()).toEqual(before)
  })

  test('without the file the cover of a plate stands for a dish and the day stays', async ({ page }) => {
    await page.route(file, (route) => route.fulfill({ status: 404, body: '' }))
    let loads = 0
    page.on('request', (request) => request.isNavigationRequest() && loads++)
    await signIn(page, { entries })
    await expect(food(page)).toHaveCount(3)
    await expect(food(page).last().locator(knob)).toHaveCount(1)
    await expect(page.locator('#start')).toHaveCount(0)
    expect(loads).toBe(1)
  })
})

test('offline a dish has its drawing on the shelf and on the plate', async ({ page, context }) => {
  await signIn(page)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
  await context.setOffline(true)
  await page.reload()
  await page.getByRole('button', { name: 'Добавить запись' }).click()
  await page.locator('.add-meal').click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Найти продукт').fill('манты')
  const button = dialog.getByRole('button', { name: 'Положить: Манты' })
  await expect(button.locator('svg path').first()).toBeVisible()
  await expect(button.locator(knob)).toHaveCount(0)
  await button.click()
  await expect(dialog.locator('.builder-top .served path').first()).toBeVisible()
  await expect(dialog.locator('.builder-top').locator(knob)).toHaveCount(0)
})
