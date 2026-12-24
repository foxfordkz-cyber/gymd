import { expect, test } from '@playwright/test'
import { goals, signIn } from './diary.mjs'
import { tab } from './menu.mjs'
import { norm } from '../src/norms.js'

test.use({ serviceWorkers: 'block' })

const dialog = (page) => page.getByRole('dialog')

// The diary answers and remembers what was saved last.
async function open(page, own = {}, entries = []) {
  await signIn(page, { own, entries })
  const saved = { ...own }
  await page.route('**/api/goals', (route) => {
    Object.assign(saved, route.request().postDataJSON())
    return route.fulfill({ json: { goals: { ...saved } } })
  })
  await page.route('**/api/entries', (route) => {
    entries.push({ id: 'new-weight', ...route.request().postDataJSON() })
    return route.fulfill({ json: { entry: entries.at(-1) } })
  })
  return saved
}
async function about(page, sex, age, height, kg) {
  await dialog(page).getByRole('button', { name: sex }).click()
  await dialog(page).getByLabel('Возраст').fill(age)
  await dialog(page).getByLabel('Рост, см').fill(height)
  await dialog(page).getByLabel('Вес, кг').fill(kg)
  await dialog(page).getByRole('button', { name: 'Дальше' }).click()
}

test('an empty diary shows five first steps that tick themselves', async ({ page }) => {
  await open(page)
  await expect(page.getByRole('heading', { level: 1, name: 'С чего начать' })).toBeVisible()
  await expect(page.locator('.first-road')).toContainText('0 из 5')
  await expect(page.locator('.hero')).toHaveCount(0)

  // One form answers three of them.
  await page.getByRole('button', { name: /^Цель и норма/ }).click()
  await about(page, 'Мужской', '21', '175', '60')
  await dialog(page).getByRole('button', { name: 'Вторник' }).click()
  await dialog(page).getByRole('button', { name: 'Дальше' }).click()
  await dialog(page).getByLabel('Желаемый вес, кг').fill('66')
  await dialog(page).getByRole('button', { name: 'Готово' }).click()
  await expect(page.locator('.plan-day.busy').first()).toBeVisible()
  await tab(page, 'День')
  await expect(page.locator('.first-road')).toContainText('3 из 5')
  await expect(
    page.locator('.first-steps').getByRole('button', { name: /^Цель и норма\s*есть/ }),
  ).toBeDisabled()
  await expect(page.locator('.hero')).toBeVisible()

  await page.getByRole('button', { name: 'Скрыть первые шаги' }).click()
  await expect(page.locator('.first-steps')).toHaveCount(0)
  await page.reload()
  await expect(page.locator('.hero')).toBeVisible()
  await expect(page.locator('.first-steps')).toHaveCount(0)
})

test('the page of the goal asks what the person wants and offers a number', async ({ page }) => {
  const saved = await open(page)
  await tab(page, 'Цель')
  await page.getByRole('button', { name: /^Похудеть/ }).click()
  await about(page, 'Женский', '20', '165', '70')
  await dialog(page).getByRole('button', { name: 'Дальше' }).click()
  await expect(dialog(page).getByLabel('Желаемый вес, кг')).toHaveValue('66')
  await expect(dialog(page).getByText('Число для примера, поставь своё.')).toBeVisible()
  await dialog(page).getByLabel('Желаемый вес, кг').fill('64')
  await expect(dialog(page).getByText('Число для примера, поставь своё.')).toHaveCount(0)
  await dialog(page).getByRole('button', { name: 'Готово' }).click()
  await expect(dialog(page)).toHaveCount(0)
  expect(saved.weight).toBe(64)
  expect(saved.about.aim).toBe('lose')
  await tab(page, 'Цель')
  await expect(page.getByRole('heading', { name: 'Цель по весу' })).toBeVisible()
  await expect(page.locator('.aim-choice')).toHaveCount(0)
})

test('the forecast of a goal is the pace that the norm really gives', async ({ page }) => {
  await open(page)
  await tab(page, 'Цель')
  await page.getByRole('button', { name: /^Похудеть/ }).click()
  await about(page, 'Женский', '35', '158', '90')
  await dialog(page).getByRole('button', { name: 'Дальше' }).click()
  await dialog(page).getByLabel('Желаемый вес, кг').fill('70')
  await dialog(page).getByRole('button', { name: '0,5%', exact: true }).click()
  await expect(dialog(page)).toContainText('По плану −450 г/нед.')
  // 0.7 % would be 630 g, but the norm stops at 1552 kcal.
  await dialog(page).getByRole('button', { name: '0,7%', exact: true }).click()
  await expect(dialog(page)).toContainText('При этой норме около −530 г/нед.')
  await expect(dialog(page)).toContainText('цель примерно к')
  await expect(dialog(page)).not.toContainText('−630')
})

test('a changed plan changes a norm from the formula and says so', async ({ page }) => {
  const at = (trainings) => norm({ ...goals.about, age: 24, kg: 71.5, trainings })
  const { kcal, protein, fat, carbs } = at(4)
  // One training more than usual: from four a week on the day costs more energy.
  const week = goals.week.with(0, goals.week[1])
  const weight = { id: 'kg', type: 'weight', date: '2026-12-22', kg: 71.5 }
  const saved = await open(page, { ...goals, week, kcal, protein, fat, carbs }, [weight])
  await tab(page, 'План')
  await page.locator('.plan-day.busy').first().click()
  await dialog(page).getByRole('button', { name: 'Сделать днём отдыха' }).click()
  await expect(page.getByText(/Норма теперь \d\s\d{3} ккал/)).toBeVisible()
  expect(saved.kcal).toBe(at(3).kcal)
  expect(saved.kcal).toBeLessThan(kcal)
})

test('the norm asks for the age that is missing and does not go on without it', async ({ page }) => {
  const week = [null, { name: 'Дома', lifts: [] }, null, null, null, null, null]
  await open(page, { about: { sex: 'm', height: 184 }, week }, [
    { id: 'w', type: 'weight', date: '2026-12-01', kg: 64 },
  ])
  await tab(page, 'Еда')
  await page.getByRole('button', { name: 'Цель', exact: true }).click()
  await page.getByRole('button', { name: /^Набрать мышцы/ }).click()
  const age = dialog(page).getByLabel('Возраст')
  // A grey number looked like an answer.
  await expect(age).toHaveValue('')
  await expect(age).not.toHaveAttribute('placeholder', /./)
  await dialog(page).getByRole('button', { name: 'Дальше' }).click()
  await expect(dialog(page).getByRole('alert')).toHaveText('Впиши возраст')
  // Paragraphs of a sheet are grey, on the black box nobody could read them.
  await expect(dialog(page).getByText('Впиши возраст')).toHaveCSS('color', 'rgb(255, 255, 255)')
  await expect(age).toBeFocused()
  await age.fill('20')
  await expect(dialog(page).getByRole('alert')).toHaveCount(0)
  await dialog(page).getByRole('button', { name: 'Дальше' }).click()
  await expect(dialog(page).getByRole('heading', { name: 'Сейчас 64 кг' })).toBeVisible()
})

test('the first minutes go on without the norm at the second tap', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: /^Цель и норма/ }).click()
  await dialog(page).getByLabel('Рост, см').fill('184')
  await dialog(page).getByRole('button', { name: 'Дальше' }).click()
  await expect(dialog(page).getByRole('alert')).toContainText('Впиши возраст')
  await dialog(page).getByRole('button', { name: 'Дальше без нормы' }).click()
  await expect(dialog(page).getByRole('heading', { name: 'В какие дни тренируешься' })).toBeVisible()
})
