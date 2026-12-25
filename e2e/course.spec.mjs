import { expect, test } from '@playwright/test'
import words from '../src/kk.js'
import { calendar } from '../src/kkDates.js'
import { translator } from '../src/translate.js'
import { weeksShown } from '../tests/plans/weeksShown.mjs'
import { goals, signIn, today } from './diary.mjs'
import { tab } from './menu.mjs'

// A plan that changes from week to week: the paste, the way through its weeks, the big screen.
test.use({ serviceWorkers: 'block' })
const kk = translator({ ...calendar, ...words })
const dialog = (page) => page.getByRole('dialog')
const { text } = weeksShown.find(({ id }) => id === 'kk-three-days')
const wide = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

// The answers of the server for the goals and the records, kept as long as the page is tested.
async function open(page, { own = goals, entries = [] } = {}) {
  const state = { goals: structuredClone(own), saved: [], entries }
  await signIn(page, { entries, own: state.goals })
  await page.route('**/api/goals', (route) => {
    const patch = route.request().postDataJSON()
    Object.assign(state.goals, patch)
    for (const key of Object.keys(patch)) if (patch[key] == null) delete state.goals[key]
    return route.fulfill({ json: { goals: state.goals } })
  })
  await page.route('**/api/entries', (route) => {
    const body = route.request().postDataJSON()
    state.saved.push(body)
    entries.push({ ...body, id: 'saved-' + state.saved.length, version: 1 })
    return route.fulfill({ json: { entry: entries.at(-1) } })
  })
  return state
}

const part = (kind, name, minutes, more) => ({
  part: kind,
  name,
  sets: 1,
  reps: 1,
  minutes,
  volume: minutes + ' мин',
  ...more,
})
const treadmill = (minutes, up) =>
  part('cardio', 'Беговая дорожка', minutes, {
    stages: [
      { sec: 120, kmh: [5], up: [2] },
      { sec: (minutes - 4) * 60, kmh: [5.5, 6], up },
      { sec: 120, kmh: [5], up: [0] },
    ],
  })
const warm = part('warm', 'Разминка', 10, {
  stages: [
    { sec: 180, kmh: [5], up: [0] },
    { sec: 240, kmh: [5.5], up: [2, 3] },
    { sec: 180, kmh: [5.5, 6], up: [4] },
  ],
})
const cool = part('cool', 'Растяжка', 2, {
  moves: [
    { name: 'Икры', sec: 30, sides: 2 },
    { name: 'Круги тазом', reps: 10 },
  ],
})
const line = (from, to, lift) => ({ from, to, lift })
const legs = { name: 'Ноги', lifts: [{ name: 'Приседания', sets: 3, reps: 8 }] }
const course = (more) => ({
  since: today,
  week: 1,
  weeks: 4,
  kinds: [
    {
      name: 'А',
      days: [2],
      lines: [
        line(1, 4, warm),
        line(1, 1, treadmill(15, [5, 6])),
        line(2, 2, treadmill(20, [6, 7])),
        line(3, 4, treadmill(22, [7, 8])),
        line(1, 4, cool),
      ],
    },
  ],
  note: 'Не держись за поручни. Дыши ровно',
  ...more,
})
// Only Wednesday, which is today.
const wednesday = (more) => ({
  ...goals,
  perWeek: 1,
  week: [null, null, legs, null, null, null, null],
  weekSince: '2026-11-01',
  course: course(more),
})
const trained = (date) => ({
  id: 'trained-' + date,
  type: 'workouts',
  date,
  name: 'Приседания',
  setsData: [{ kg: 60, reps: 8, done: true }],
})

for (const lang of ['ru', 'kk'])
  test(`one paste, one look and one tap put the plan into the week, ${lang}`, async ({ page }) => {
    const say = lang === 'kk' ? kk : (x) => x
    if (lang === 'kk') {
      await page.addInitScript(() => {
        localStorage.setItem('gymd-lang', '"kk"')
        globalThis.untranslated = new Set()
      })
    }
    const state = await open(page)
    await page
      .getByRole('navigation')
      .getByRole('button', { name: say('Тренировки'), exact: true })
      .click()
    await page.getByRole('button', { name: say('Вставить план от ИИ') }).click()
    await dialog(page).getByLabel(say('Или любой план текстом')).fill(text)
    await dialog(page)
      .getByRole('button', { name: say('Разобрать план') })
      .click()
    await expect(dialog(page).getByRole('heading', { name: say('План на 4 недели') })).toBeVisible()
    // The way of the weeks is what the eye meets first, however long the text was.
    await expect(dialog(page).locator('.course-way')).toBeInViewport({ ratio: 1 })
    // A text may be read wrongly: the person is asked to look, before the tap and without scrolling.
    const check = dialog(page).getByText(say('Сверь недели со своим текстом, прежде чем ставить план.'))
    await expect(check).toBeInViewport({ ratio: 1 })
    await expect(dialog(page).locator('.course-min')).toHaveText(
      [14, 18, 21, 24].map((n) => say(n + ' мин')),
    )
    // Nothing was lost, so nothing asks to be looked at: only the weeks and the advice can be opened.
    await expect(dialog(page).locator('summary')).toHaveText([say('Все недели'), say('Советы из плана')])
    await dialog(page).getByText(say('Все недели')).click()
    const every = dialog(page).locator('.course-all').first()
    await expect(every.getByRole('heading')).toHaveText([2, 3, 4].map((n) => say('Неделя ' + n)))
    await expect(every).toContainText(say('Беговая дорожка: 18 мин (было 14), наклон 6–7 %'))
    expect(await wide(page)).toBeLessThanOrEqual(0)
    await dialog(page)
      .getByRole('button', { name: say('Поставить в план') })
      .click()
    await expect(dialog(page)).toHaveCount(0)
    // The days are the ones of the old plan, and its trainings stay.
    expect(state.goals.course.kinds.map((k) => k.days)).toEqual([[1], [3], [5]])
    expect(state.goals.week[1].lifts.map((l) => l.name)).toEqual(['Приседания', 'Скручивания'])
    await expect(page.getByRole('heading', { name: say('Неделя 1 из 4') })).toBeVisible()
    await expect(page.locator('.course-next')).toContainText(
      say('Беговая дорожка: 18 мин (было 14), наклон 6–7 %').replaceAll('\u00a0', ' '),
    )
    expect(await wide(page)).toBeLessThanOrEqual(0)
    if (lang === 'kk')
      expect(
        await page.evaluate(() => [...globalThis.untranslated].filter((x) => !x.includes('Саша'))),
      ).toEqual([])
  })

test('a done week leads to the next one, a missed one comes again, and an arrow moves it', async ({
  page,
}) => {
  const own = wednesday({ since: '2026-12-09' })
  const state = await open(page, { own, entries: [trained('2026-12-09')] })
  await tab(page, 'План')
  // The first week was done, the second was missed.
  await expect(page.getByRole('heading', { name: 'Неделя 2 из 4' })).toBeVisible()
  await expect(page.locator('.course-card')).toContainText('Сделано меньше половины')
  await expect(page.locator('.plan-day', { hasText: 'Ноги' })).toContainText('беговая дорожка 20 мин')
  await page.getByRole('button', { name: 'На неделю вперёд' }).click()
  await expect(page.getByRole('heading', { name: 'Неделя 3 из 4' })).toBeVisible()
  expect(state.goals.course).toMatchObject({ week: 3, since: '2026-12-21' })
  expect(state.goals.course.log).toBeUndefined()
  await expect(page.locator('.plan-day', { hasText: 'Ноги' })).toContainText('беговая дорожка 22 мин')
  await page.getByRole('button', { name: 'На неделю назад' }).click()
  await expect(page.getByRole('heading', { name: 'Неделя 2 из 4' })).toBeVisible()
})

test('the exercises of a plan go with it, the own ones stay', async ({ page }) => {
  const own = { ...goals, perWeek: 1, week: [null, null, legs, null, null, null, null] }
  const state = await open(page, { own })
  await tab(page, 'План')
  await page.getByRole('button', { name: 'Вставить план от ИИ' }).click()
  await dialog(page)
    .getByLabel('Или любой план текстом')
    .fill(
      'Неделя 1\nСреда\nПриседания 3х10\nВыпады 3х10\nПятница\nЖим лёжа 3х10\n' +
        'Неделя 2\nДорожка 20 минут\nДобавь по одному подходу в приседаниях\nНеделя 3: отдых',
    )
  await dialog(page).getByRole('button', { name: 'Разобрать план' }).click()
  // What the reader could not place is said, and so is what every week brings.
  await expect(dialog(page).locator('summary', { hasText: 'Не вошло в план строк: 1' })).toBeVisible()
  await dialog(page).getByText('Все недели').click()
  await expect(dialog(page).locator('.course-all').first()).toContainText('Неделя отдыха')
  await dialog(page).getByRole('button', { name: 'Поставить в план' }).click()
  await expect(page.getByRole('heading', { name: 'Неделя 1 из 3' })).toBeVisible()
  expect(state.goals.week.map((day) => day?.lifts.map((l) => l.name) ?? null)).toEqual([
    null,
    null,
    ['Приседания', 'Выпады'],
    null,
    ['Жим лёжа'],
    null,
    null,
  ])
  const card = page.locator('.course-card')
  await card.locator('.course-more summary').click()
  await card.getByRole('button', { name: 'Убрать план по неделям' }).click()
  await expect(card).toContainText('Упражнения из этого плана тоже уйдут из недели, свои останутся.')
  await card.getByRole('button', { name: 'Подтвердить удаление' }).click()
  await expect(card).toHaveCount(0)
  expect(state.goals.course).toBeUndefined()
  expect(state.goals.week).toEqual(own.week)
})

test('the screen of an exercise asks for the numbers of the week', async ({ page }) => {
  const squats = (from, to, sets, reps) => line(from, to, { name: 'Приседания', sets, reps })
  const done = (date) => ({
    ...trained(date),
    setsData: Array(3).fill({ kg: 60, reps: 10, done: true }),
  })
  // Two equal trainings would add one repetition, the week adds a set instead.
  const own = wednesday({
    since: '2026-12-09',
    kinds: [{ name: 'А', days: [2], lines: [squats(1, 2, 3, 10), squats(3, 4, 4, 10)] }],
  })
  await open(page, { own, entries: [done('2026-12-09'), done('2026-12-16')] })
  await page.locator('.session-line.planned', { hasText: 'Приседания' }).locator('.go').click()
  const reps = dialog(page).locator('input[data-field=reps]')
  await expect(reps).toHaveCount(4)
  for (const field of await reps.all()) await expect(field).toHaveAttribute('placeholder', '10')
  await expect(dialog(page)).toContainText('По плану 4 подхода по 10')
  await expect(dialog(page)).not.toContainText('ещё один повтор')
})

test('after the last week the person chooses how to go on', async ({ page }) => {
  const own = wednesday({ since: '2026-12-16', week: 4 })
  const state = await open(page, { own, entries: [trained('2026-12-16')] })
  await tab(page, 'План')
  await expect(page.getByRole('heading', { name: 'План пройден' })).toBeVisible()
  await page.getByRole('button', { name: 'Добавить неделю чуть труднее' }).click()
  await expect(page.getByRole('heading', { name: 'Неделя 5 из 5' })).toBeVisible()
  const added = state.goals.course.kinds[0].lines.filter((l) => l.lift.part === 'cardio').at(-1)
  expect(added.lift.minutes).toBeLessThanOrEqual(24)
  expect(added.lift.stages[1].up).toEqual([7, 8])
})

test('two taps start the warm-up, the clock leads through it and through the stretches', async ({
  page,
}) => {
  const state = await open(page, { own: wednesday() })
  const later = async (seconds) =>
    page.clock.setFixedTime(new Date((await page.evaluate(() => Date.now())) + seconds * 1000))
  // The first tap opens the warm-up, the second one starts it.
  await page.getByRole('button', { name: /^Начать\s*Разминка/ }).click()
  await dialog(page)
    .getByRole('button', { name: /^Начать/ })
    .click()
  const screen = page.locator('.guide-screen')
  await expect(screen.locator('.pace')).toContainText('5')
  await expect(screen.getByRole('timer')).toContainText('3:00')
  await expect(screen.locator('.guide-next')).toContainText('5,5 км/ч, наклон 2–3 %')
  await later(175)
  await expect(screen.locator('.guide-next')).toHaveClass(/soon/)
  await later(5)
  await expect(screen.locator('.pace')).toContainText('5,5')
  await expect(screen.getByRole('timer')).toContainText('4:00')

  // The page is closed and opened, the time went on.
  await later(240)
  await page.reload()
  await page.locator('.session-line.planned', { hasText: 'Разминка' }).locator('.go').click()
  await expect(screen.locator('.pace')).toContainText('5,5–6')
  await expect(screen.getByRole('timer')).toContainText('3:00')
  await screen.getByRole('button', { name: 'Пауза' }).click()
  await later(600)
  await expect(screen.getByRole('timer')).toContainText('3:00')
  await screen.getByRole('button', { name: 'Продолжить' }).click()
  // The phone is locked for half an hour in the last stage, and the finger taps twice.
  await later(1800)
  await screen.getByRole('button', { name: 'Записать 10 мин' }).dblclick()

  // The next thing of the training is on the screen without another search.
  await expect(dialog(page).getByRole('heading', { name: 'Приседания' })).toBeVisible()
  expect(state.saved.map(({ name, minutes }) => [name, minutes])).toEqual([['Разминка', 10]])
  await dialog(page).getByRole('button', { name: 'Закрыть' }).click()

  await page.locator('.session-line.planned', { hasText: 'Растяжка' }).locator('.go').click()
  await dialog(page)
    .getByRole('button', { name: /^Начать/ })
    .click()
  await expect(screen.getByRole('timer')).toContainText('Приготовься')
  await later(5)
  await expect(screen.getByRole('timer')).toContainText('Левая сторона')
  await expect(screen.getByRole('timer')).toContainText('30')
  await later(35)
  await expect(screen.getByRole('timer')).toContainText('Правая сторона')
  // One tap skips it, and the circles wait for a tap.
  await screen.getByRole('button', { name: 'Пропустить' }).click()
  await expect(screen.getByRole('heading', { name: 'Круги тазом' })).toBeVisible()
  await later(60)
  await expect(screen.getByRole('timer')).toContainText('10')
  await screen.getByRole('button', { name: 'Сделано' }).click()
  await expect(screen).toContainText('Готово')
  await screen.getByRole('button', { name: /^Записать/ }).click()
  await expect(screen).toHaveCount(0)
  expect(state.saved.at(-1).name).toBe('Растяжка')
  expect(await page.evaluate(() => localStorage.getItem('gymd-guide-timer'))).toBeNull()
})

for (const lang of ['ru', 'kk'])
  test(`the big screen fits a small phone and a laptop, nothing is cut or overlaps, ${lang}`, async ({
    page,
  }) => {
    const say = lang === 'kk' ? kk : (x) => x
    if (lang === 'kk') await page.addInitScript(() => localStorage.setItem('gymd-lang', '"kk"'))
    await open(page, { own: wednesday() })
    const screen = page.locator('.guide-screen')
    const later = async (seconds) =>
      page.clock.setFixedTime(new Date((await page.evaluate(() => Date.now())) + seconds * 1000))
    const fits = async (what) => {
      for (const [width, height] of [
        [320, 568],
        [390, 844],
        [1280, 800],
      ]) {
        await page.setViewportSize({ width, height })
        const faults = await screen.evaluate((root) => {
          const { innerWidth, innerHeight } = window
          const own = root.getBoundingClientRect()
          const list = [
            ...root.querySelectorAll(
              '.guide-top button, .part-stage, .pace dd, .pace dt, .guide-move, .rest-clock span, .rest-clock p, .guide-next, .rest-keys button',
            ),
          ].map((el) => [el.className || el.textContent, el.getBoundingClientRect(), el])
          const out = list.filter(
            ([, r]) => r.left < 0 || r.top < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1,
          )
          const over = list.flatMap(([a, r], i) =>
            list
              .slice(i + 1)
              .filter(
                ([, s]) =>
                  r.left < s.right - 1 &&
                  s.left < r.right - 1 &&
                  r.top < s.bottom - 1 &&
                  s.top < r.bottom - 1,
              )
              .map(([b]) => `${a} × ${b}`),
          )
          const wide = [...root.querySelectorAll('.pace dl > div')].filter(
            (el) => el.scrollWidth > el.clientWidth + 1,
          )
          return [
            ...(Math.round(own.width) < innerWidth || Math.round(own.height) < innerHeight
              ? ['small']
              : []),
            ...out.map(([name]) => 'out: ' + name),
            ...over,
            ...wide.map((el) => 'wide: ' + el.textContent),
          ]
        })
        expect(faults, `${what} ${width}`).toEqual([])
      }
    }
    const start = async (name) => {
      await page
        .locator('.session-line.planned', { hasText: say(name) })
        .locator('.go')
        .click()
      await dialog(page)
        .getByRole('button', { name: say('Начать') })
        .click()
    }
    await start('Беговая дорожка')
    await fits('the first minutes')
    await later(121)
    await expect(screen.locator('.pace')).toContainText('5,5–6')
    await fits('the long part')
    await screen.getByRole('button', { name: say('Свернуть') }).click()
    await dialog(page)
      .getByRole('button', { name: say('Закрыть') })
      .click()
    await start('Растяжка')
    await later(6)
    await fits('a stretch')
    await screen.getByRole('button', { name: say('Пропустить') }).click()
    await screen.getByRole('button', { name: say('Пропустить') }).click()
    await expect(screen.getByRole('heading', { name: say('Круги тазом') })).toBeVisible()
    await fits('repetitions')
  })

test('the plan can end on the day of the goal, and waits while the coach has a lighter week', async ({
  page,
}) => {
  const own = {
    ...wednesday({ since: '2026-12-16' }),
    until: '2027-05-01',
    ease: { since: '2026-12-23', until: '2026-12-29', light: true },
  }
  const state = await open(page, { own, entries: [trained('2026-12-16')] })
  await tab(page, 'План')
  const card = page.locator('.course-card')
  await expect(card.getByRole('heading', { name: 'Неделя 2 из 4' })).toBeVisible()
  await expect(card).toContainText('Из-за лёгкой недели нагрузка пока не растёт')
  await expect(card.locator('.course-next')).toContainText('Такая же, как эта')
  await card.locator('.course-more summary').click()
  await card.getByRole('button', { name: 'Закончить вместе с целью, 1 мая' }).click()
  await expect(card).toContainText('Последний день: 1 мая, как у цели')
  await expect(card.getByRole('heading', { name: 'Неделя 2 из 20' })).toBeVisible()
  expect(state.goals.course).toMatchObject({ until: '2027-05-01', weeks: 20 })
  // Neither of the two has taken anything from the other.
  expect(state.goals.ease).toEqual(own.ease)
  expect(state.goals.course.kinds[0].lines.slice(1, 3).map((l) => [l.from, l.to])).toEqual([
    [1, 1],
    [2, 2],
  ])
})
