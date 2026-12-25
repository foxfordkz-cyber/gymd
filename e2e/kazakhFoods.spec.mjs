import { expect, test } from '@playwright/test'
import words from '../src/kk.js'
import { calendar } from '../src/kkDates.js'
import { translator } from '../src/translate.js'
import { signIn, today } from './diary.mjs'

// A made-up day whose meals are named in Kazakh.
test.use({ serviceWorkers: 'block' })
const kk = translator({ ...calendar, ...words })
const meal = (name, fields, i) => ({ id: 'kk-' + i, type: 'meals', date: today, name, ...fields })
const entries = [
  ['Сүзбе бал қосылған', { meal: 'Завтрак', grams: 220, kcal: 236, protein: 21, fat: 5, carbs: 28 }],
  ['Сүт қосылған шай', { meal: 'Завтрак', grams: 250, kcal: 40, protein: 2, fat: 2, carbs: 3 }],
  ['Тауық қосылған қарақұмық', { meal: 'Обед', grams: 350, kcal: 430, protein: 53, fat: 7, carbs: 40 }],
  ['Чурчхела', { meal: 'Перекус', grams: 200, kcal: 150, protein: 8, fat: 8, carbs: 9 }],
].map(([name, fields], i) => meal(name, fields, i))
const button = (page, name, options) => page.getByRole('button', { name: kk(name), ...options })
const extra = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await page.addInitScript(() => localStorage.setItem('gymd-lang', '"kk"'))
  await signIn(page, { entries })
  await button(page.getByRole('navigation'), 'Еда', { exact: true }).click()
})

test('meals named in Kazakh are counted for the vitamins, an unknown one is named', async ({ page }) => {
  const panel = page.locator('.micro')
  await panel.locator('summary').first().click()
  await expect(panel.locator('.micro-grid button')).toHaveCount(18)
  const how = panel.locator('.micro-how')
  await how.locator('summary').click()
  const line = (name) => how.locator('p').filter({ hasText: name + ':' })
  await expect(line('Сүзбе бал қосылған')).toContainText(/сүзбе 2% .*бал /)
  await expect(line('Сүт қосылған шай')).toContainText(/сүт 3,25% .*шай /)
  await expect(line('Тауық қосылған қарақұмық')).toContainText(/тауық филесі .*қарақұмық /)
  await expect(how).toContainText('Танылмады және есептелмеді: Чурчхела.')
  expect(await extra(page)).toBeLessThanOrEqual(0)
})

test('the shelf finds a food by the Kazakh name that it shows', async ({ page }) => {
  await button(page, 'Собрать').click()
  const sheet = page.getByRole('dialog')
  for (const [typed, name] of [
    ['сүз', 'Творог'],
    ['тауықтың', 'Куриное филе'],
    ['жапырақты салат', 'Салат листовой'],
    ['тары', 'Пшено'],
  ]) {
    await sheet.getByLabel(kk('Найти продукт')).fill(typed)
    await sheet.getByRole('button', { name: kk('Положить: ' + name), exact: true }).click()
  }
  await expect(sheet.getByRole('list', { name: kk('На тарелке') }).getByRole('listitem')).toHaveCount(4)
  expect(await extra(page)).toBeLessThanOrEqual(0)
})
