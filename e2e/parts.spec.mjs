import { expect, test } from '@playwright/test'
import { goals, signIn } from './diary.mjs'

test.use({ serviceWorkers: 'block' })
const dialog = (page) => page.getByRole('dialog')
const part = (kind, name, minutes, note) => ({
  part: kind,
  name,
  sets: 1,
  reps: 1,
  minutes,
  volume: minutes + ' мин',
  ...(note && { note }),
})
const day = {
  name: 'Кардио',
  lifts: [part('warm', 'Разминка', 10), part('cardio', 'Кардио', 20, 'Пульс до 130')],
}

async function openDay(page) {
  const saved = []
  await signIn(page, { entries: [], own: { ...goals, week: Array(7).fill(day) } })
  await page.route('**/api/entries', (route) => {
    const body = route.request().postDataJSON()
    saved.push(body)
    return route.fulfill({ json: { entry: { ...body, id: String(saved.length), version: 1 } } })
  })
  return saved
}
const later = async (page, minutes) =>
  page.clock.setFixedTime(new Date((await page.evaluate(() => Date.now())) + minutes * 60000))

test('the timer of a warm-up survives a closed page and writes the real minutes', async ({ page }) => {
  const saved = await openDay(page)
  const line = page.locator('.session-line.planned', { hasText: 'Разминка' }).locator('.go')
  await line.click()
  await expect(dialog(page).getByLabel('Минуты')).toHaveValue('10')
  await dialog(page).getByRole('button', { name: 'Запустить таймер' }).click()
  const timer = dialog(page).getByRole('timer')
  await expect(timer).toContainText('10:00')
  await later(page, 7)
  await expect(timer).toContainText('3:00')

  // The page is opened anew, the time went on.
  await page.reload()
  await line.click()
  await expect(timer).toContainText('3:00')
  await dialog(page).getByRole('button', { name: 'Пауза' }).click()
  await later(page, 5)
  await dialog(page).getByRole('button', { name: 'Свернуть' }).click()
  await dialog(page).getByRole('button', { name: 'Таймер · 3:00' }).click()
  await dialog(page).getByRole('button', { name: 'Записать 7 мин' }).click()
  await expect(dialog(page)).toHaveCount(0)
  expect(saved.map(({ name, minutes }) => [name, minutes])).toEqual([['Разминка', 7]])

  // Nothing is left of the timer.
  expect(await page.evaluate(() => localStorage.getItem('gymd-part-timer'))).toBeNull()
})

test('a kind of cardio changes the drawing and the name of the record', async ({ page }) => {
  const saved = await openDay(page)
  await expect(page.locator('.track .flag')).not.toHaveCount(0)
  await page.locator('.session-line.planned', { hasText: 'Пульс до 130' }).locator('.go').click()
  await expect(dialog(page)).toContainText('Пульс до 130')
  await dialog(page).getByRole('button', { name: 'Велотренажёр' }).click()
  await expect(dialog(page).locator('.mv-wheel')).toBeVisible()
  await dialog(page).getByRole('button', { name: 'Больше минут' }).click()
  await expect(dialog(page).getByLabel('Минуты')).toHaveValue('25')
  await dialog(page).getByRole('button', { name: 'Сделано' }).click()
  await expect(dialog(page)).toHaveCount(0)
  expect(saved.map(({ name, minutes }) => [name, minutes])).toEqual([['Велотренажёр', 25]])
})
