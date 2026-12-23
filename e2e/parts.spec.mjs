import { expect, test } from '@playwright/test'
import { goals, signIn } from './diary.mjs'
import { tab } from './menu.mjs'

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

async function openDay(page, planned = day) {
  const saved = [],
    entries = []
  await signIn(page, { entries, own: { ...goals, week: Array(7).fill(planned) } })
  await page.route('**/api/entries', (route) => {
    const body = route.request().postDataJSON()
    saved.push(body)
    entries.push({ ...body, id: String(saved.length), version: 1 })
    return route.fulfill({ json: { entry: entries.at(-1) } })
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

// A warm-up, two exercises for a time and cardio stand in one training.
const mixed = {
  name: 'Кор',
  lifts: [
    part('warm', 'Разминка', 10),
    { name: 'Планка', sets: 3, reps: 40, sec: true },
    { name: 'Поза ворона', sets: 3, reps: 10, sec: true, volume: '3 × 10–30 сек' },
    part('cardio', 'Беговая дорожка', 20),
  ],
}
const row = (page, name) => page.locator('.session-line', { hasText: name })

test('parts have minutes and a tick, exercises for a time have the countdown', async ({ page }) => {
  const saved = await openDay(page, mixed)
  await expect(page.locator('.session-line.planned small')).toHaveText([
    '10 мин',
    '3 × 40 сек',
    '3 × 10–30 сек',
    '20 мин',
  ])
  await row(page, 'Беговая дорожка').locator('.go').click()
  await expect(dialog(page).getByRole('button', { name: 'Запустить таймер' })).toBeVisible()
  await dialog(page).getByRole('button', { name: 'Закрыть' }).click()
  await row(page, 'Планка').locator('.go').click()
  await expect(dialog(page).getByRole('button', { name: 'Засечь' })).toBeVisible()
  await dialog(page).getByRole('button', { name: 'Закрыть' }).click()
  await page.getByRole('button', { name: 'Сделано · Беговая дорожка' }).click()
  await expect(row(page, 'Беговая дорожка')).toHaveCount(1)
  await expect(row(page, 'Беговая дорожка')).not.toHaveClass(/planned/)
  expect(saved.map(({ name, minutes, setsData }) => [name, minutes, setsData])).toEqual([
    ['Беговая дорожка', 20, undefined],
  ])
  // The list of exercises opens this record and does not begin a second one.
  await openTreadmill(page)
  await expect(dialog(page).getByLabel('Минуты')).toHaveValue('20')
  await expect(dialog(page).getByRole('button', { name: 'Засечь' })).toHaveCount(0)
})

async function openTreadmill(page) {
  await tab(page, 'Зал')
  await page.locator('.pose-go', { hasText: 'Беговая дорожка' }).click()
}
for (const name of ['Беговая дорожка', 'Бег на дорожке'])
  test(`a run started from the list of exercises closes the planned «${name}»`, async ({ page }) => {
    const saved = await openDay(page, { name: 'Кардио', lifts: [part('cardio', name, 15)] })
    await openTreadmill(page)
    // The planned minutes are the target when the names are the same.
    const target = name === 'Беговая дорожка' ? '15:00' : '20:00'
    await expect(dialog(page).getByRole('button', { name: 'Ввести время' })).toContainText(target)
    await dialog(page).getByRole('button', { name: 'Подход 1 готов' }).click()
    await dialog(page).getByRole('button', { name: 'Закрыть' }).click()
    await tab(page, 'День')
    await expect(page.locator('.session-line')).toHaveCount(1)
    await expect(page.locator('.session-line.planned')).toHaveCount(0)
    expect(saved).toHaveLength(1)
    expect([saved[0].name, saved[0].sec, saved[0].setsData.length]).toEqual(['Беговая дорожка', true, 1])
  })
