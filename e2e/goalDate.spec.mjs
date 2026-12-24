import { expect, test } from '@playwright/test'
import { december, goals, signIn } from './diary.mjs'
import { tab } from './menu.mjs'
import { days, shift } from '../src/day.js'
import { planOn } from '../src/deadline.js'
import { changeGoals } from '../src/goalChanges.js'

// The service worker would take the made-up answers past the test in WebKit.
test.use({ serviceWorkers: 'block' })

const dialog = (page) => page.getByRole('dialog')
const now = '2026-12-23'
const weigh = (date, kg) => ({ id: 'kg-' + date, type: 'weight', date, kg })
// She is made up: 160 cm, 70 kg, three trainings a week.
const her = {
  week: goals.week,
  weekSince: goals.weekSince,
  perWeek: 3,
  about: { sex: 'f', born: 2005, height: 160, aim: 'keep' },
}
const dated = {
  ...her,
  about: { ...her.about, aim: 'lose' },
  ...{ weight: 63, until: '2027-05-01', pace: 0.5745, weightSince: shift(now, -56) },
  ...{ kcal: 1530, protein: 115, fat: 60, carbs: 135 },
}

async function open(page, own, entries = [weigh('2026-12-22', 70)]) {
  await signIn(page, { own, entries })
  const saved = { ...own }
  // The answer is counted by the same code as on the server.
  await page.route('**/api/goals', (route) => {
    const patch = route.request().postDataJSON()
    const next = changeGoals({ ...saved }, { ...saved, ...patch }, patch, entries, now)
    for (const key of Object.keys(saved)) delete saved[key]
    Object.assign(saved, next)
    return route.fulfill({ json: { goals: { ...saved } } })
  })
  await tab(page, 'Цель')
  return saved
}
const extra = (page) =>
  page.evaluate(() =>
    Math.max(
      document.documentElement.scrollWidth - innerWidth,
      ...[...document.querySelectorAll('dialog .inner, .weight-goal, .way-card')].map(
        (e) => e.scrollWidth - e.clientWidth,
      ),
    ),
  )

for (const width of [320, 390])
  test(`63 kg by the first of May takes three taps on one screen at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 })
    const saved = await open(page, her)
    await page.getByRole('button', { name: 'Задать цель' }).click()
    const form = dialog(page)
    await expect(form.getByRole('heading', { name: 'Сейчас 70 кг' })).toBeVisible()
    // One: the weight under the finger.
    await form.getByRole('slider', { name: 'Цель на весах' }).fill('63')
    await expect(form.getByLabel('Желаемый вес, кг')).toHaveValue('63')
    // Two: by when. The way is there at once.
    await form.getByRole('button', { name: 'К маю' }).click()
    await expect(form.locator('.way-road')).toBeVisible()
    await expect(form.locator('.way-says')).toContainText('63 кг к 1 мая')
    await expect(form.locator('.way-says')).toContainText('Около 400 г в неделю, спокойно')
    await expect(form.locator('.way-norm > summary')).toContainText(/Норма 1.530 ккал в день/)
    expect(await extra(page)).toBeLessThanOrEqual(0)
    // Three.
    await form.getByRole('button', { name: 'Готово' }).click()
    await expect(form).toHaveCount(0)
    expect([saved.weight, saved.until, saved.about.aim, saved.kcal]).toEqual([
      ...[63, '2027-05-01', 'lose', 1530],
    ])
    expect(saved.pace).toBeCloseTo(0.57, 2)
    const goal = page.locator('.weight-goal')
    await expect(goal).toContainText('63 кг к 1 мая')
    await expect(goal).toContainText('Около 400 г в неделю, спокойно')
    await expect(goal).toContainText('Не хватает взвешиваний: 2')
    expect(await extra(page)).toBeLessThanOrEqual(0)
  })

test('the way follows the finger', async ({ page }) => {
  await open(page, her)
  await page.getByRole('button', { name: 'Задать цель' }).click()
  // The weight of today is kept until then.
  await dialog(page).getByRole('button', { name: 'До лета' }).click()
  await expect(dialog(page).locator('.way-says')).toContainText('Держать 70 кг до 1 июня')
  const road = () => dialog(page).locator('.way-road path').nth(3).getAttribute('d')
  const level = await road()
  await dialog(page).getByRole('button', { name: 'Цель на весах: меньше' }).click()
  await expect(dialog(page).locator('.way-says')).toContainText('69,5 кг к 1 июня')
  expect(await road()).not.toBe(level)
})

test('a date that is too early offers a later day and a possible weight', async ({ page }) => {
  const saved = await open(page, her)
  await page.getByRole('button', { name: 'Задать цель' }).click()
  const form = dialog(page)
  await form.getByLabel('Желаемый вес, кг').fill('63')
  await form.getByRole('button', { name: 'К марту' }).click()
  const early = form.locator('.way-early')
  await expect(early).toContainText('К 1 марта вышло бы слишком быстро')
  await expect(early.getByRole('button')).toHaveText(['63 кг к 11 апреля', '66 кг к 1 марта'])
  // It is not saved by accident.
  await form.getByRole('button', { name: 'Готово' }).click()
  await expect(form.getByRole('alert')).toContainText('Выбери другую дату или вес')
  expect(saved.until).toBeUndefined()
  await early.getByRole('button', { name: '66 кг к 1 марта' }).click()
  await expect(form.locator('.way-says')).toContainText('66 кг к 1 марта')
  await form.getByLabel('Желаемый вес, кг').fill('63')
  await early.getByRole('button', { name: '63 кг к 11 апреля' }).click()
  await expect(form.locator('.way-says')).toContainText('63 кг к 11 апреля')
  await form.getByRole('button', { name: 'Готово' }).click()
  await expect(form).toHaveCount(0)
  expect([saved.weight, saved.until]).toEqual([63, '2027-04-11'])
})

test('without trainings the lowest norm decides, and a low weight has its floor', async ({ page }) => {
  await open(page, { about: her.about, week: Array(7).fill(null) })
  await page.getByRole('button', { name: 'Задать цель' }).click()
  const form = dialog(page)
  await form.getByLabel('Желаемый вес, кг').fill('63')
  await form.getByRole('button', { name: 'К маю' }).click()
  await expect(form.locator('.way-early')).toContainText(/норма стала бы ниже 1.434 ккал/)
  await form.getByLabel('Желаемый вес, кг').fill('45')
  await form.getByRole('button', { name: 'Поставить 47,4 кг' }).click()
  await expect(form.getByLabel('Желаемый вес, кг')).toHaveValue('47,4')
})

test('the date is changed to an own day and deleted', async ({ page }) => {
  const saved = await open(page, dated, [weigh('2026-12-22', 70)])
  await page.getByRole('button', { name: 'Изменить цель' }).click()
  const form = dialog(page)
  await expect(form.getByRole('button', { name: 'К маю' })).toHaveAttribute('aria-pressed', 'true')
  await form.getByLabel('Своя дата').fill('2027-05-20')
  await expect(form.locator('.way-says')).toContainText('63 кг к 20 мая')
  await form.getByRole('button', { name: 'Готово' }).click()
  await expect(page.locator('.weight-goal')).toContainText('63 кг к 20 мая')
  expect(saved.until).toBe('2027-05-20')

  await page.getByRole('button', { name: 'Изменить цель' }).click()
  await form.getByRole('button', { name: 'Без даты' }).click()
  await expect(form.getByRole('group', { name: 'Темп' })).toBeVisible()
  await form.getByRole('button', { name: 'Готово' }).click()
  await expect(form).toHaveCount(0)
  expect([saved.until ?? null, saved.pace, saved.weight]).toEqual([null, 0.5, 63])
  await expect(page.locator('.weight-goal')).toContainText(/Примерно .* – /)
  await expect(page.locator('.way-card')).toHaveCount(0)
})

test('three weeks behind bring one new date, the norm stays', async ({ page }) => {
  // The weight has not moved for four weeks. No meals are written down, so the norm is not asked about.
  const stop = shift(now, -28)
  const kg = (date) => Math.round(planOn(dated, date < stop ? date : stop) * 10) / 10
  const items = days(shift(now, -56), 57).map((date) => weigh(date, kg(date)))
  const saved = await open(page, dated, items)
  const goal = page.locator('.weight-goal')
  await expect(goal).toContainText('Три недели вес идёт медленнее плана, это не страшно.')
  await expect(goal.locator('.way-key li')).toHaveCount(2)
  await expect(goal.getByRole('button', { name: /^Перенести на/ })).toHaveCount(1)
  await goal.getByRole('button', { name: /^Перенести на/ }).click()
  await expect(goal.getByRole('button', { name: /^Перенести на/ })).toHaveCount(0)
  expect(saved.until > '2027-05-01').toBe(true)
  expect(saved.kcal).toBe(1530)
})

test('the day of the goal has its own word and one new date', async ({ page }) => {
  const goal = page.locator('.weight-goal')
  const near = days(shift(now, -9), 10)
  const until = { ...dated, until: now }
  await open(
    page,
    until,
    near.map((date) => weigh(date, 64.1)),
  )
  await expect(goal).toContainText('Сегодня день цели. Осталось 1,1 кг, путь можно продолжить.')
  await expect(goal).not.toContainText('позади')
  await expect(goal.getByRole('button', { name: /^Перенести на/ })).toHaveCount(1)
  expect(await extra(page)).toBeLessThanOrEqual(0)
})

test('a goal reached before its day leads to a new goal', async ({ page }) => {
  await open(
    page,
    dated,
    days(shift(now, -9), 10).map((date) => weigh(date, 62.5)),
  )
  await expect(page.locator('.weight-goal')).toContainText('Цель достигнута.')
  await page.getByRole('button', { name: 'Выбрать новую цель' }).click()
  await expect(dialog(page).getByRole('heading', { name: 'Сейчас 62,5 кг' })).toBeVisible()
})

test('the word about the doctor is seen without opening the norm', async ({ page }) => {
  await open(page, dated)
  await page.getByRole('button', { name: 'Изменить цель' }).click()
  const says = dialog(page).getByText(
    'При болезни, беременности и приёме лекарств норму подбирает врач.',
  )
  await expect(says).toHaveCount(1)
  await expect(says).toBeVisible()
  expect(await extra(page)).toBeLessThanOrEqual(0)
})

test('the road, the helper and the story name the day of the goal', async ({ page }) => {
  const items = [
    ...december.filter((e) => e.type !== 'weight'),
    ...days(shift(now, -20), 21).map((date) => weigh(date, 70)),
  ]
  await open(page, { ...dated, weightSince: now }, items)
  await tab(page, 'Тело')
  await expect(page.getByRole('heading', { name: 'Путь к 1 мая' })).toBeVisible()
  await expect(page.locator('.summer')).toContainText('63 кг к 1 мая')

  await page.getByRole('button', { name: 'Помощник' }).click()
  const questions = dialog(page).getByRole('group', { name: 'Готовые вопросы' })
  await expect(questions.getByRole('button', { name: /к лету/ })).toHaveCount(0)
  await questions.getByRole('button').filter({ hasText: 'Успею ли я к 1 мая?' }).click()
  await expect(dialog(page).getByRole('region')).toContainText('63 кг к 1 мая')
  await dialog(page).getByRole('button', { name: 'Закрыть' }).click()

  await tab(page, 'Прогресс')
  await page.getByRole('button', { name: 'Итоги недели 14 – 20 декабря' }).click()
  const story = page.getByRole('dialog', { name: /^Итоги недели/ })
  const words = story.getByText('До цели 7 кг: 63 кг к 1 мая.')
  for (let i = 0; i < 6 && !(await words.count()); i++)
    await story.getByRole('button', { name: 'Дальше' }).click()
  await expect(words).toBeVisible()
})

test('a goal of the year after next is named with its year and one full stop', async ({ page }) => {
  const far = { ...dated, until: '2028-01-01', pace: 0.2 }
  const plate = page.locator('.explain')
  await open(page, far)
  await plate.locator('summary').click()
  await expect(plate.getByText('Норма под цель: 63 кг к 1 января 2028.', { exact: true })).toBeVisible()
  await page.evaluate(() => localStorage.setItem('gymd-lang', '"kk"'))
  await page.reload()
  await page.getByRole('navigation').getByRole('button', { name: 'Тамақ' }).click()
  await page.getByRole('group', { name: 'Тамақ' }).getByRole('button', { name: 'Мақсат' }).click()
  await plate.locator('summary').click()
  await expect(
    plate.getByText('Норма мына мақсатқа сай: 2028 жылғы 1 қаңтарға 63 кг.', { exact: true }),
  ).toBeVisible()
})

test('in Kazakh the goal reads as one language at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.addInitScript(() => localStorage.setItem('gymd-lang', '"kk"'))
  await signIn(page, { own: dated, entries: [weigh('2026-12-22', 70)] })
  await page.getByRole('navigation').getByRole('button', { name: 'Тамақ' }).click()
  await page.getByRole('group', { name: 'Тамақ' }).getByRole('button', { name: 'Мақсат' }).click()
  await expect(page.locator('.weight-goal')).toContainText('1 мамырға 63 кг')
  await expect(page.locator('.weight-goal')).toContainText('Аптасына шамамен 400 г, жайлы қарқын')
  await page.getByRole('button', { name: 'Өзгерту', exact: true }).click()
  await expect(dialog(page).locator('.way-says')).toContainText('1 мамырға 63 кг')
  await dialog(page).getByRole('button', { name: 'Наурызға' }).click()
  await expect(dialog(page).locator('.way-early')).toContainText(
    '1 наурызға үлгеру үшін қарқын тым жылдам',
  )
  expect(await extra(page)).toBeLessThanOrEqual(0)
})
