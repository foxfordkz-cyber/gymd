// The numbers of the next sets: a weight that goes up, a harder form with one tap, the way back after pain.
import { expect, test } from '@playwright/test'
import words from '../src/kk.js'
import { translator } from '../src/translate.js'
import { goals, signIn, today } from './diary.mjs'

test.use({ serviceWorkers: 'block' })
const kk = translator(words)
const LIFTS = [
  { name: 'Жим лёжа', sets: 3, reps: 8 },
  { name: 'Отжимания', sets: 3, reps: 12 },
  { name: 'Приседания', sets: 3, reps: 8 },
]
const own = {
  ...goals,
  week: goals.week.map((_, i) => (i === 2 ? { name: 'Всё тело', lifts: LIFTS } : null)),
}
const lift = (date, name, kg, reps) => ({
  id: date + name,
  type: 'workouts',
  date,
  name,
  setsData: Array(3).fill({ kg, reps, done: true }),
})
const before = [
  ...['2026-12-16', '2026-12-19'].flatMap((date, i) => [
    lift(date, 'Жим лёжа', 60, 9 + i),
    lift(date, 'Отжимания', 0, 15),
  ]),
  lift('2026-12-14', 'Приседания', 60, 8),
]
const pain = [{ id: 'pain', type: 'feeling', date: '2026-12-14', after: 'right', pain: 'knee' }]
const dialog = (page) => page.getByRole('dialog')
const why = (page) => dialog(page).locator('.lift-why')

async function open(page, name, say = (text) => text) {
  await signIn(page, { entries: before, own, feelings: structuredClone(pain) })
  await page.locator('.session-line', { hasText: say(name) }).click()
  await expect(dialog(page).getByRole('heading', { name: say(name), exact: true })).toBeVisible()
}
const fits = async (page) => {
  for (const width of [320, 360, 390]) {
    await page.setViewportSize({ width, height: 780 })
    const wide = await page.evaluate(() =>
      Math.max(
        ...[document.documentElement, ...document.querySelectorAll('.sheet, .lift-why, .lift-form')].map(
          (box) => box.scrollWidth - box.clientWidth,
        ),
      ),
    )
    expect(wide).toBeLessThanOrEqual(0)
  }
}

test('all sets came out: more weight, fewer repetitions and one sentence why', async ({ page }) => {
  await open(page, 'Жим лёжа')
  await expect(why(page)).toHaveText('Все подходы вышли, поэтому вес больше, а повторов меньше.')
  for (const n of [1, 2, 3]) {
    await expect(page.getByLabel('Вес, кг · подход ' + n)).toHaveAttribute('placeholder', '62,5')
    await expect(page.getByLabel('Повторы · подход ' + n)).toHaveAttribute('placeholder', '8')
  }
  await expect(dialog(page).locator('.hint svg')).toHaveCount(3)
  await fits(page)
  // The grey numbers are an offer: what is typed stays.
  await page.getByLabel('Вес, кг · подход 1').fill('60')
  await expect(page.getByLabel('Вес, кг · подход 1')).toHaveValue('60')
})

test('too many repetitions: one tap puts the harder form into the plan, today goes on', async ({
  page,
}) => {
  await open(page, 'Отжимания')
  await expect(why(page)).toContainText('пора на вариант сложнее: «Неравномерные отжимания»')
  const button = dialog(page).getByRole('button', { name: 'Поставить в план' })
  expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(44)
  await fits(page)
  const sent = page.waitForRequest((r) => r.url().endsWith('/api/goals') && r.method() === 'PUT')
  await button.click()
  const { week } = (await sent).postDataJSON()
  expect(week[2].lifts.map((l) => [l.name, l.sets, l.reps])).toEqual([
    ['Жим лёжа', 3, 8],
    ['Неравномерные отжимания', 4, 7],
    ['Приседания', 3, 8],
  ])
  await expect(why(page)).toContainText('Теперь в плане «Неравномерные отжимания», 4 × 7')
  await expect(button).toHaveCount(0)
  // The sets are still open with their numbers, and the training of today keeps its exercise.
  await expect(page.getByLabel('Повторы · подход 1')).toHaveAttribute('placeholder', '15')
  await dialog(page).getByRole('button', { name: 'Закрыть', exact: true }).click()
  await expect(page.locator('.session-line', { hasText: 'Отжимания' }).first()).toBeVisible()
  await expect(page.locator('.session-line', { hasText: 'Неравномерные' })).toHaveCount(0)
})

test('after pain the squat begins at half, in Kazakh too', async ({ page }) => {
  await open(page, 'Приседания')
  await expect(why(page)).toContainText('После боли начни примерно с половины веса')
  await expect(page.getByLabel('Вес, кг · подход 1')).toHaveAttribute('placeholder', '30')
  await page.addInitScript(() => {
    localStorage.setItem('gymd-lang', JSON.stringify('kk'))
    globalThis.untranslated = new Set()
  })
  for (const { name } of LIFTS) {
    await open(page, name, kk)
    await expect(why(page)).toContainText(/тәсіл|Қайталау|Ауырғаннан/)
    await fits(page)
    expect(await page.evaluate(() => [...globalThis.untranslated])).toEqual([])
  }
  expect(today).toBe('2026-12-23')
})
