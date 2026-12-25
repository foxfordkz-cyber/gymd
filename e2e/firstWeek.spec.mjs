import { expect, test } from '@playwright/test'
import words from '../src/kk.js'
import { calendar } from '../src/kkDates.js'
import { translator } from '../src/translate.js'
import { signIn } from './diary.mjs'
import { tab } from './menu.mjs'

// What two people met in their first week with the diary.
test.use({ serviceWorkers: 'block' })
const kk = translator({ ...calendar, ...words })
const dialog = (page) => page.getByRole('dialog')
const extra = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
// WALK_SHOTS=folder keeps a picture of every step.
const shot = async (page, name) => {
  if (!process.env.WALK_SHOTS) return
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${process.env.WALK_SHOTS}/${name}.png` })
}

for (const width of [320, 390])
  test(`the invitation stays when the language is chosen, ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 740 })
    const code = 'made-up-invitation-code'
    await page.goto('/#invite=' + code)
    const kazakh = page.getByRole('button', { name: 'Қазақша' })
    // Seen without scrolling, before anything is typed.
    await expect(kazakh).toBeInViewport({ ratio: 1 })
    // Inside the margin of the page, also on the narrowest phone.
    const key = await kazakh.boundingBox()
    expect(key.x + key.width).toBeLessThanOrEqual(width - 20)
    expect(await extra(page)).toBeLessThanOrEqual(0)
    await shot(page, `sign-${width}`)
    await kazakh.click()
    await expect(page.locator('html')).toHaveAttribute('lang', 'kk')
    await expect(page.getByLabel(kk('Код приглашения'))).toHaveValue(code)
    await expect(page.getByRole('button', { name: kk('Создать дневник') })).toBeVisible()
    // The code does not stay in the address.
    expect(new URL(page.url()).hash).toBe('')
    expect(await extra(page)).toBeLessThanOrEqual(0)
    await shot(page, `sign-kazakh-${width}`)
  })

test('a day at home asks for no weight and its last exercise leads to the result', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-23T10:00:00'))
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Попробовать демо без входа' }).click()
  await tab(page, 'План')
  await page.getByRole('button', { name: 'Вставить план от ИИ' }).click()
  await page.evaluate(
    (text) => Object.defineProperty(navigator, 'clipboard', { value: { readText: async () => text } }),
    `**Дүйсенбі (зал): Аяқ**
1. Штангамен отырып-тұру – 4 × 8

**Сәрсенбі (үй): Бүкіл дене**
1. Отырып-тұру – 3 × 15
2. Бөксе көпірі – 3 × 15`,
  )
  await dialog(page).getByRole('button', { name: 'Вставить из буфера' }).click()
  await expect(dialog(page).getByLabel('Название тренировки 2')).toHaveValue('Дома: Всё тело')
  await shot(page, 'home-plan')
  await dialog(page)
    .getByRole('button', { name: /^Поставить в неделю/ })
    .click()
  await page.locator('.plan-day').nth(2).click()
  await dialog(page).getByRole('button', { name: 'Тренироваться по нему сегодня' }).click()
  for (const [i, name] of ['Приседания без веса', 'Ягодичный мост'].entries()) {
    if (!i) await page.locator('.session-line').first().getByRole('button').first().click()
    await expect(dialog(page).getByRole('heading', { name }).first()).toBeVisible()
    await expect(dialog(page).getByLabel(/^Вес, кг/)).toHaveCount(0)
    await shot(page, 'home-lift-' + i)
    for (const n of [1, 2, 3]) {
      await dialog(page)
        .getByRole('button', { name: `Подход ${n} готов` })
        .click()
      const rest = page.locator('.rest-screen').getByRole('button', { name: 'Закончить отдых' })
      if (n < 3) await rest.click()
    }
    await shot(page, 'home-done-' + i)
    await dialog(page)
      .getByRole('button', { name: i ? 'Итог тренировки' : 'Следующее упражнение' })
      .click()
  }
  await expect(dialog(page)).toContainText('Как прошла тренировка?')
  await shot(page, 'home-result')
  expect(await extra(page)).toBeLessThanOrEqual(0)
})

test('700 kilograms are asked about again', async ({ page }) => {
  const sent = []
  await signIn(page)
  await page.route('**/api/entries/**', (route) => sent.push(route.request().url()) && route.abort())
  await page.locator('.measure.weight').click()
  const field = dialog(page).getByLabel('Вес, кг', { exact: true })
  await field.fill('700')
  await dialog(page)
    .getByRole('button', { name: /^(?:Сохранить|Добавить)$/ })
    .click()
  await expect(dialog(page).getByRole('alert')).toContainText('В поле «Вес» нужно число от 25 до 400.')
  await shot(page, 'weight-700')
  expect(sent).toEqual([])
})

test('what is eaten often stands above the advice', async ({ page }) => {
  await signIn(page)
  await tab(page, 'Еда')
  const top = async (name) => (await page.getByRole('heading', { name }).boundingBox()).y
  expect(await top('Часто ешь')).toBeLessThan(await top(/^Что съесть/))
  await page.getByRole('heading', { name: 'Часто ешь' }).evaluate((el) => el.scrollIntoView())
  await shot(page, 'food')
})

test('the days of two people are named in Kazakh', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('gymd-lang', '"kk"'))
  await page.setViewportSize({ width: 320, height: 640 })
  await signIn(page, { shared: ['workouts'] })
  const days = page.locator('.together li').first().locator('.mate-days i')
  await expect(days).toHaveText(['дс', 'сс', 'ср', 'бс', 'жм', 'сб', 'жс'])
  await page.locator('.together').scrollIntoViewIfNeeded()
  await shot(page, 'together-kazakh')
  expect(await extra(page)).toBeLessThanOrEqual(0)
})
