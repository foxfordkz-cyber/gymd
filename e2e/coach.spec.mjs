import { expect, test } from '@playwright/test'
import { all, diary, down, he, her, last, she, steady } from '../tests/made-up/summer.mjs'
import { signIn } from './diary.mjs'
import { tab } from './menu.mjs'

test.use({ serviceWorkers: 'block' })
const card = (page) => page.getByRole('region', { name: 'Что дальше' })
const his = { own: he, entries: diary(he, steady) }
const falls = (kcal) => [66, 65, 64, 63, 62].map((kg) => ({ ...her, kg, food: [7, kcal, 90] }))
// What the page sent to be saved. The answer is what a server would keep.
async function saves(page, own) {
  const sent = []
  await page.route('**/api/goals', (route) => {
    sent.push(route.request().postDataJSON())
    return route.fulfill({ json: { goals: { ...own, ...sent.at(-1) } } })
  })
  return sent
}
// Everything of the card stays inside it and nothing covers its neighbour.
const inside = (page, name) =>
  page.evaluate((name) => {
    const box = document.querySelector(name).getBoundingClientRect()
    const out = [
      ...document.querySelectorAll(name + ' :is(h2, h3, p, b, small, dd, button, li)'),
    ].filter((el) => {
      const r = el.getBoundingClientRect()
      return r.width && (r.left < box.left - 1 || r.right > box.right + 1 || r.bottom > box.bottom + 1)
    })
    return [document.documentElement.scrollWidth - innerWidth, ...out.map((el) => el.textContent)]
  }, name)

test('the first card says one thing, its button does it and the answer stays', async ({ page }) => {
  await signIn(page, his)
  const sent = await saves(page, he)
  await tab(page, 'Тело')
  await expect(page.locator('main .card').first()).toHaveClass(/coach/)
  await expect(card(page).locator('.coach-verdict')).toHaveText(/^Тренировки по плану, белка хватает/)
  await expect(card(page).locator('.coach-sign')).toHaveCount(3)
  await expect(card(page).getByRole('button')).toHaveCount(1)
  await card(page)
    .getByRole('button', { name: /^Поднять до 3 × 14/ })
    .click()
  await expect(card(page).getByText('Сделано, следующий шаг через неделю')).toBeVisible()
  await expect(card(page).getByRole('button')).toHaveCount(0)
  expect(sent).toHaveLength(1)
  const lift = sent[0].week.flatMap((day) => day?.lifts ?? []).find((l) => l.name === 'Выпады без веса')
  expect([lift.sets, lift.reps]).toEqual([3, 14])
  // The changed plan does not bring a second step in the same week.
  await page.reload()
  await tab(page, 'Тело')
  await expect(card(page).getByText('Сделано, следующий шаг через неделю')).toBeVisible()
  // One card on one page: the charts start with the charts.
  await tab(page, 'Прогресс')
  await expect(card(page)).toHaveCount(0)
})

test('a save that fails says so and the button stays', async ({ page }) => {
  await signIn(page, his)
  await page.route('**/api/goals', (route) =>
    route.fulfill({ status: 500, json: { error: 'Не получилось сохранить.' } }),
  )
  await tab(page, 'Тело')
  await card(page).getByRole('button').click()
  await expect(card(page).getByRole('alert')).toHaveText('Не получилось сохранить.')
  await expect(card(page).getByRole('button')).toBeEnabled()
})

test('on Monday one line on the day opens the week, its page before the last has the step', async ({
  page,
}) => {
  await signIn(page, {
    own: he,
    entries: diary(he, all(steady, { food: [7, 2620, 95] })),
  })
  await expect(page.locator('.story-card')).toHaveCount(0)
  await page.clock.setFixedTime(new Date('2026-12-21T10:00:00'))
  await page.reload()
  const line = 'Тренировки по плану, а белка мало: 95 г в день вместо 135.'
  await expect(page.locator('.story-card')).toContainText(line)
  await expect(page.locator('main .coach')).toHaveCount(0)
  await page.locator('.story-card').click()
  const story = page.getByRole('dialog', { name: 'Итоги недели 14 – 20 декабря' })
  const next = story.getByRole('button', { name: 'Дальше' })
  while (!(await story.locator('.coach-verdict').count())) await next.click()
  await expect(story.getByRole('heading')).toHaveText(line)
  await expect(story.locator('.story-bars i')).toHaveCount(
    (await story.locator('.story-bars .past').count()) + 2,
  )
  // The dish with protein opens as a filled form, nothing is saved by itself.
  await story.getByRole('button', { name: 'Записать в дневник' }).click()
  await expect(story).toHaveCount(0)
  await expect(page.getByRole('dialog').getByLabel('Блюдо')).toHaveValue('Творог 5%')
})

test('a loss that is too fast is never praised, all of it fits a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  for (const [kcal, said] of [
    [1400, /^Вес уходит слишком быстро/],
    // So little food for weeks: one calm sentence, no numbers.
    [1200, /^Еды уже несколько недель намного меньше нормы: покажи дневник врачу[^\d]+$/],
  ]) {
    await signIn(page, { own: she, entries: diary(she, falls(kcal)) })
    await tab(page, 'Тело')
    await expect(card(page).locator('.coach-verdict')).toHaveText(said)
    await expect(page.locator('.summer')).toContainText('по такому темпу прогноз не строю')
    await expect(page.locator('.summer')).not.toContainText('К 1 июня')
    expect(await inside(page, '.coach')).toEqual([0])
    expect(await inside(page, '.summer')).toEqual([0])
  }
})

test('the way to summer shows the plan, the weight and an honest range', async ({ page }) => {
  await signIn(page, { own: she, entries: diary(she, down) })
  await tab(page, 'Тело')
  const road = page.locator('.summer')
  await expect(road).toContainText(/До 1 июня 2\d\s+недел/)
  await expect(road.locator('dd').last()).toHaveText(/^58–\d\d(,\d)? кг$/)
  await expect(road.locator('.summer-key li')).toHaveText(['План', 'Вес', 'Неделя с рекордом'])
  await expect(road).toContainText('Расчёт приблизительный')
})

test('one training of three: the step opens the day of the next one', async ({ page }) => {
  const two = steady.map((week, n) => (n > 2 ? { ...week, train: [1] } : week))
  await signIn(page, { own: he, entries: diary(he, two) })
  await tab(page, 'Тело')
  await expect(card(page).locator('.coach-verdict')).toHaveText(/^Отмечено 1 из 3\sтренировок/)
  await expect(card(page).locator('.coach-sign').first()).toContainText('1 из 3')
  await card(page).getByRole('button').click()
  await expect(page.getByRole('heading', { level: 1 })).not.toHaveText('Прогресс')
})

test('an empty diary is asked for a goal and judged in nothing', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await signIn(page, { entries: [], own: {} })
  await tab(page, 'Тело')
  await expect(card(page).locator('.coach-verdict')).toHaveText(/^Сначала нужна цель/)
  await expect(card(page).locator('.low')).toHaveCount(0)
  expect(await inside(page, '.coach')).toEqual([0])
  await card(page).getByRole('button', { name: 'Выбрать цель' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
})

for (const [lang, width] of [
  ['ru', 320],
  ['kk', 320],
  ['ru', 390],
])
  test(`a missed week: one question, one tap, no reproach at ${width} px: ${lang}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 })
    await page.addInitScript((lang) => localStorage.setItem('gymd-lang', JSON.stringify(lang)), lang)
    const [progress, body, question, ill, step] =
      lang === 'ru'
        ? ['Прогресс', 'Тело', 'Что помешало?', 'Болезнь', /догонять ничего не нужно/]
        : ['Прогресс', 'Дене', 'Не кедергі болды?', 'Ауру', /қуып жетудің қажеті жоқ/]
    await signIn(page, { own: he, entries: diary(he, last(steady, { train: [] })), feelings: [] })
    const sent = []
    page.on('request', (r) => r.url().endsWith('/api/feeling') && sent.push(r.postDataJSON()))
    await page.getByRole('navigation').getByRole('button', { name: progress }).click()
    await page.getByRole('group', { name: progress }).getByRole('button', { name: body }).click()
    const reasons = page.locator('.coach').getByRole('group', { name: question })
    await expect(reasons.getByRole('button')).toHaveCount(3)
    for (const button of await reasons.getByRole('button').all()) {
      const { height, width, x } = await button.boundingBox()
      expect(Math.min(height, width)).toBeGreaterThanOrEqual(44)
      const picture = await button.locator('svg').boundingBox()
      expect(picture.x + picture.width).toBeLessThanOrEqual(x + width)
    }
    expect(await inside(page, '.coach')).toEqual([0])
    await reasons.getByRole('button', { name: ill, exact: true }).click()
    await expect(reasons).toHaveCount(0)
    await expect(page.locator('.coach .coach-verdict')).toHaveText(step)
    expect(sent).toEqual([{ date: '2026-12-14', missed: 'ill' }])
    expect(await inside(page, '.coach')).toEqual([0])
  })
