// How a training felt, how the next day is, and the offers of the coach with their way back.
import { expect, test } from '@playwright/test'
import { diaryOf, gains, people } from '../tests/made-up/eightWeeks.mjs'
import { entry } from '../tests/made-up/summer.mjs'
import { december, goals, signIn } from './diary.mjs'
import { tab } from './menu.mjs'

test.use({ serviceWorkers: 'block' })
const feeling = (date, answers) => entry('feeling', date, answers)
const card = (page) => page.getByRole('region', { name: 'Что дальше' })
const changed = (page) => page.getByRole('region', { name: 'Изменение плана' })
const rest = (page) => page.getByRole('region', { name: 'Отдых' })
const morning = (page) => page.getByRole('region', { name: 'Как сегодня силы?' })
const back = (region) => region.getByRole('button', { name: 'Вернуть' })
const bench = (page) => page.locator('.session .planned').filter({ hasText: 'Жим лёжа' })
// What was sent to a route of the API, in order.
const watch = (page, path) => {
  const sent = []
  page.on('request', (r) => r.url().endsWith('/api/' + path) && sent.push(r.postDataJSON()))
  return sent
}
// Eight weeks of one made-up person, the clock stands on the Monday after them.
async function open(page, person, { day = '2026-12-21', feelings = [] } = {}) {
  const items = diaryOf(person)
  await signIn(page, {
    own: { ...person.goals, sleep: 8 },
    entries: items.filter((e) => e.type !== 'feeling'),
    feelings: [...items.filter((e) => e.type === 'feeling'), ...feelings],
  })
  await page.clock.setFixedTime(new Date(day + 'T10:00:00'))
  await page.reload()
}
const fits = async (page) => {
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  expect(wide).toBeLessThanOrEqual(0)
}

test('after a training one tap says how it went, a second one takes it back, nobody has to', async ({
  page,
}) => {
  const trained = entry('workouts', '2026-12-23', {
    name: 'Приседания',
    setsData: [{ kg: 60, reps: 8, done: true }],
  })
  await signIn(page, { entries: [...december, trained], feelings: [] })
  const sent = watch(page, 'feeling')
  const finish = page.getByRole('dialog', { name: 'Итог тренировки' })
  const enter = () => page.getByRole('button', { name: /^Итог/ }).click()
  await enter()
  await expect(finish.getByRole('heading', { name: 'Как прошла тренировка?' })).toBeVisible()
  const answer = (name) => finish.getByRole('button', { name, exact: true })
  await answer('Тяжело').click()
  await expect(answer('Тяжело')).toHaveAttribute('aria-pressed', 'true')
  await answer('В самый раз').click()
  await expect(answer('Тяжело')).toHaveAttribute('aria-pressed', 'false')
  await answer('В самый раз').click()
  await expect(answer('В самый раз')).toHaveAttribute('aria-pressed', 'false')
  const date = '2026-12-23'
  await expect
    .poll(() => sent)
    .toEqual([
      { date, after: 'hard' },
      { date, after: 'right' },
      { date, after: null },
    ])
  // The places are asked for only by the one who says that something hurts.
  await expect(answer('Колено')).toHaveCount(0)
  await answer('Что-то болит').click()
  for (const name of ['Шея', 'Плечо', 'Локоть', 'Кисть', 'Поясница', 'Бедро', 'Колено', 'Стопа']) {
    const { height, width } = await answer(name).boundingBox()
    expect(Math.min(height, width), name).toBeGreaterThanOrEqual(44)
  }
  await answer('Колено').click()
  await expect(finish.locator('.places .hurts')).toHaveCount(2)
  // How strong it is may be said with one more tap. Until then the careful sentence stands there.
  const levels = finish.getByRole('group', { name: 'Насколько сильно болит?' })
  await expect(levels.getByRole('button')).toHaveCount(11)
  await expect(finish).toContainText('Пока ответа нет, это место не нагружай.')
  await levels.getByRole('button', { name: '8', exact: true }).click()
  await expect(finish).toContainText('Колено болит сильно, 8 из 10.')
  await expect(finish).toContainText('Пока без тренировок, и покажись врачу сегодня.')
  await levels.getByRole('button', { name: '3', exact: true }).click()
  await expect(finish).not.toContainText('покажись врачу сегодня')
  expect(sent.slice(-3)).toEqual([
    { date, pain: 'knee', painLevel: null },
    { date, painLevel: 8 },
    { date, painLevel: 3 },
  ])
  // The offer stands under the answer, squats are on Tuesday next week.
  const offer = finish.getByRole('region', { name: 'Отдых' })
  await expect(offer).toContainText('Колено болит, а в плане недели 1 упражнение на колено.')
  await offer.getByRole('button', { name: 'Убрать их на неделю' }).click()
  await expect(offer).toContainText('До 30 декабря без упражнений на колено')
  await expect(finish).toBeVisible()
  await finish.getByRole('button', { name: 'Закрыть' }).click()
  await page.reload()
  await enter()
  await expect(answer('Колено')).toHaveAttribute('aria-pressed', 'true')
  await fits(page)
})

test('the next day asks once: answered or skipped, it stays quiet until another training', async ({
  page,
}) => {
  await signIn(page, { feelings: [] })
  const sent = watch(page, 'feeling')
  await expect(morning(page).getByRole('button')).toHaveText([
    'Пропустить',
    'Есть силы',
    'Так себе',
    'Сил нет',
  ])
  await morning(page).getByRole('button', { name: 'Так себе' }).click()
  const said = page.getByRole('region', { name: 'Самочувствие' })
  await expect(said).toContainText('Так себе')
  // A wrong tap can be corrected at once.
  await said.getByRole('button', { name: 'Изменить' }).click()
  await morning(page).getByRole('button', { name: 'Есть силы' }).click()
  await expect(said).toContainText('Есть силы')
  expect(sent.map((x) => x.morning)).toEqual(['soso', 'strong'])
  await page.reload()
  await expect(page.locator('.week')).toBeVisible()
  await expect(morning(page)).toHaveCount(0)
  await expect(said).toHaveCount(0)

  await signIn(page, { feelings: [] })
  await morning(page).getByRole('button', { name: 'Пропустить' }).click()
  await expect(morning(page)).toHaveCount(0)
  expect(sent.at(-1)).toEqual({ date: '2026-12-23', morning: 'skip' })
  await page.reload()
  await expect(page.locator('.week')).toBeVisible()
  await expect(morning(page)).toHaveCount(0)
})

test('without a training yesterday, on another day and on an older server nobody is asked', async ({
  page,
}) => {
  await signIn(page, { feelings: [] })
  await expect(morning(page)).toBeVisible()
  await page.locator('.week button[aria-pressed]').first().click()
  await expect(morning(page)).toHaveCount(0)
  await page.clock.setFixedTime(new Date('2026-12-25T10:00:00'))
  await page.reload()
  await expect(page.locator('.week')).toBeVisible()
  await expect(morning(page)).toHaveCount(0)
  await signIn(page)
  await expect(page.locator('.week')).toBeVisible()
  await expect(morning(page)).toHaveCount(0)
})

test('the diary of a friend shows no question, no answer and no pause', async ({ page }) => {
  const felt = feeling('2026-12-23', { pain: 'shoulder', morning: 'empty' })
  await signIn(page, { shared: ['workouts', 'meals'], feelings: [felt] })
  await expect(rest(page)).toBeVisible()
  await page.getByRole('button', { name: /Женя/ }).first().click()
  await expect(page.locator('.week')).toBeVisible()
  await expect(rest(page)).toHaveCount(0)
  await expect(morning(page)).toHaveCount(0)
  await expect(page.getByText(/болит|Сил нет/)).toHaveCount(0)
})

test('pain: the pause takes the exercises away for a week and one tap brings them back', async ({
  page,
}) => {
  await open(page, people.shoulder, { day: '2026-12-22' })
  const verdict = 'Плечо болит, а в плане недели 7 упражнений на плечо.'
  await expect(rest(page)).toContainText(verdict)
  await expect(rest(page).locator('.turn b')).toHaveText(['14', '7'])
  await expect(bench(page)).toBeVisible()
  await rest(page).getByRole('button', { name: 'Убрать их на неделю' }).click()
  await expect(rest(page)).toContainText('До 28 декабря без упражнений на плечо')
  await expect(bench(page)).toHaveCount(0)
  await expect(page.locator('.session .planned').filter({ hasText: 'Приседания' })).toBeVisible()
  await page.reload()
  await expect(bench(page)).toHaveCount(0)
  // The page of the plan keeps the whole plan and says that a pause is on.
  await tab(page, 'План')
  await expect(rest(page)).toContainText('До 28 декабря без упражнений на плечо')
  await tab(page, 'День')
  await back(rest(page)).click()
  await expect(bench(page)).toBeVisible()
  // The same answer does not bring the offer again.
  await expect(rest(page)).toHaveCount(0)
  await fits(page)
})

test('tired three times: a lighter week, or it stays as it is', async ({ page }) => {
  const feelings = [
    feeling('2026-12-19', { after: 'hard' }),
    feeling('2026-12-20', { morning: 'empty' }),
    feeling('2026-12-21', { morning: 'empty' }),
  ]
  await open(page, people.same, { day: '2026-12-22', feelings })
  await expect(rest(page)).toContainText('Уже 3 ответа подряд «тяжело» или «сил нет».')
  await rest(page).getByRole('button', { name: 'Сделать неделю легче' }).click()
  await expect(rest(page)).toContainText('Вдвое меньше подходов до 28 декабря')
  await expect(page.locator('.session .planned').first()).toContainText('2 × 8')
  await back(rest(page)).click()
  await expect(page.locator('.session .planned').first()).toContainText('4 × 8')

  await open(page, people.same, { day: '2026-12-22', feelings })
  await rest(page).getByRole('button', { name: 'Оставить как есть' }).click()
  await expect(rest(page)).toHaveCount(0)
  await page.reload()
  await expect(page.locator('.session .planned').first()).toContainText('4 × 8')
  await expect(rest(page)).toHaveCount(0)
})

test('the same load for weeks: before and after, one tap changes the plan, one tap brings it back', async ({
  page,
}) => {
  await open(page, people.same)
  const sent = watch(page, 'goals')
  await tab(page, 'Тело')
  await expect(card(page).locator('.coach-verdict')).toHaveText(/60\sкг\s×\s8 уже 8\sнедель/)
  await expect(card(page).locator('.turn b')).toHaveText(['4 × 8', '5 × 6'])
  await expect(card(page).locator('.turn')).toContainText('62,5 кг')
  await expect(changed(page)).toHaveCount(0)
  expect(sent).toEqual([])
  await card(page).getByRole('button', { name: 'Поставить 5 × 6, 62,5 кг' }).click()
  await expect(card(page).getByText('Сделано, следующий шаг через неделю')).toBeVisible()
  await expect(changed(page)).toBeVisible()
  // The way back is still there after a visit elsewhere.
  await page.reload()
  await tab(page, 'Тело')
  await back(changed(page)).click()
  await expect(changed(page)).toHaveCount(0)
  await expect(card(page).getByRole('button', { name: 'Поставить 5 × 6, 62,5 кг' })).toBeVisible()
  expect(sent).toHaveLength(2)
  expect(sent[1].week).toEqual(gains.week)
  expect(sent[1].weekSince).toBe(gains.weekSince)
  await fits(page)
})

test('the new weight stands in the fields on the day of the training', async ({ page }) => {
  const week = gains.week.map(
    (day) =>
      day && {
        ...day,
        lifts: day.lifts.map((l) => (l.name === 'Жим лёжа' ? { ...l, sets: 5, reps: 6, kg: 62.5 } : l)),
      },
  )
  const person = { ...people.same, goals: { ...gains, week } }
  await open(page, person, { day: '2026-12-22' })
  await page
    .locator('.session')
    .getByRole('button', { name: /^Начать/ })
    .click()
  await expect(page.locator('.lift-note')).toContainText('5 подходов по 6 с весом 62,5 кг')
  await expect(page.getByLabel('Вес, кг · подход 1')).toHaveAttribute('placeholder', '62,5')
  await expect(page.getByLabel('Повторы · подход 1')).toHaveAttribute('placeholder', '6')
})

test('another portion of food: a habit is added and removed with one tap', async ({ page }) => {
  await open(page, people.hungry)
  const sent = watch(page, 'goals')
  await tab(page, 'Тело')
  await expect(card(page).locator('.turn')).toContainText('ккал в день')
  await card(page).getByRole('button', { name: 'Поставить в дела' }).click()
  await back(changed(page)).click()
  await expect(changed(page)).toHaveCount(0)
  expect(sent.map((x) => x.habits.length)).toEqual([1, 0])
  expect(sent[0].habits[0].name).toMatch(/^Ещё порция: Гречка с курицей/)
})

test('a new norm goes back to the old one from the card and from the page of the goal', async ({
  page,
}) => {
  const weeks = people.same.weeks.map((w) => ({ ...w, kg: 74 }))
  await open(page, { ...people.same, weeks })
  const before = '2 630',
    accept = card(page).getByRole('button', { name: /^Поставить 2/ })
  await tab(page, 'Тело')
  await accept.click()
  await back(changed(page)).click()
  // Taken back is decided too: this week the same number is not offered again.
  await expect(changed(page)).toHaveCount(0)
  await expect(card(page).locator('.coach-step')).toBeVisible()
  await expect(accept).toHaveCount(0)

  await page.evaluate(() => localStorage.clear())
  await open(page, { ...people.same, weeks })
  await tab(page, 'Тело')
  await accept.click()
  await expect(changed(page)).toBeVisible()
  await tab(page, 'Цель')
  await page.getByRole('button', { name: new RegExp(`^Вернуть ${before} ккал`) }).click()
  await expect(page.getByText('Норма без изменений', { exact: true })).toBeVisible()
  // The card does not offer to undo what is undone already.
  await tab(page, 'Тело')
  await expect(changed(page)).toHaveCount(0)
})

test('who is doing well gets no offer: the next training and nothing to undo', async ({ page }) => {
  await open(page, people.good)
  await tab(page, 'Тело')
  await expect(card(page).locator('.coach-verdict')).toHaveText(/^Тренировки по плану, белка хватает/)
  await expect(card(page).locator('.turn, .turn-week')).toHaveCount(0)
  await expect(card(page)).toContainText('Следующая завтра: «Всё тело А»')
  await expect(changed(page)).toHaveCount(0)
  await tab(page, 'День')
  await expect(rest(page)).toHaveCount(0)
})

test('an answer that the server could not take waits on the phone', async ({ page }) => {
  await signIn(page, { own: goals, feelings: [] })
  await page.route('**/api/feeling', (route) =>
    route.fulfill({ status: 500, json: { error: 'Не получилось сохранить.' } }),
  )
  await morning(page).getByRole('button', { name: 'Сил нет' }).click()
  await expect(page.getByRole('region', { name: 'Самочувствие' })).toContainText('Сил нет')
  await expect(page.locator('.outbox summary')).toContainText('Ждут отправки · 1')
})

// What sticks out of the box of a change, and every word that does not fit into its column.
const torn = (page) =>
  page.locator('.turn, .turn-week').evaluate((box) =>
    [...box.querySelectorAll('*')]
      .filter((e) => !e.closest('.moon') && (e.tagName === 'svg' || !e.closest('svg')))
      .filter((e) => {
        e.style.overflowWrap = 'normal'
        const own = e.getBoundingClientRect()
        const column = (e.parentElement.closest('.turn > div') ?? box).getBoundingClientRect()
        return (
          (e.textContent && e.scrollWidth > Math.max(e.clientWidth, own.width) + 1) ||
          own.left < column.left - 1 ||
          own.right > column.right + 1 ||
          own.bottom > box.getBoundingClientRect().bottom + 1
        )
      })
      .map((e) => e.textContent || e.className.baseVal || e.className || e.tagName),
  )

for (const [lang, body] of [
  ['ru', 'Тело'],
  ['kk', 'Дене'],
])
  test(`before and after stay whole at 320 px: ${lang}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 760 })
    await page.addInitScript((lang) => localStorage.setItem('gymd-lang', JSON.stringify(lang)), lang)
    const tired = [
      feeling('2026-12-19', { after: 'hard' }),
      feeling('2026-12-20', { morning: 'empty' }),
      feeling('2026-12-21', { morning: 'empty' }),
    ]
    const weeks = (change) => people.same.weeks.map((week, n) => ({ ...week, ...change(n) }))
    const today = { day: '2026-12-22' }
    for (const [of, person, more] of [
      ['pause', people.shoulder, today],
      ['sets', people.same, { ...today, feelings: tired }],
      ['lift', people.same],
      ['kcal', people.hungry],
      ['sleep', people.sleepless],
      ['kcal', { ...people.same, weeks: weeks(() => ({ kg: 74 })) }],
      ['days', { ...people.same, weeks: weeks((n) => ({ train: n % 2 ? [1, 5] : [1] })) }],
    ]) {
      await open(page, person, more)
      if (!more) {
        await page.getByRole('navigation').getByRole('button', { name: 'Прогресс' }).click()
        await page.getByRole('group', { name: 'Прогресс' }).getByRole('button', { name: body }).click()
      }
      await expect(page.locator(of === 'days' ? '.turn-week' : '.turn-' + of)).toBeVisible()
      expect(await torn(page), of).toEqual([])
      await fits(page)
    }
  })

for (const lang of ['ru', 'kk'])
  test(`the page of the story holds the change and the way back at 320 x 568: ${lang}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 568 })
    await page.addInitScript((lang) => localStorage.setItem('gymd-lang', JSON.stringify(lang)), lang)
    // The same place hurts for the second week, then the line about the doctor is the longest.
    const again = {
      ...people.shoulder,
      who: 'Набор, плечо болит снова',
      weeks: people.shoulder.weeks.map((week, n, all) =>
        n === all.length - 2 ? { ...week, felt: { 5: { after: 'hard', pain: 'shoulder' } } } : week,
      ),
    }
    for (const person of [people.same, people.hungry, people.sleepless, people.shoulder, again]) {
      await page.evaluate(() => localStorage.clear()).catch(() => {})
      await open(page, person)
      await page.locator('.story-card').click()
      const story = page.locator('dialog.story')
      const next = story.locator('.story-tap').last()
      const undo = story.locator('.coach-over button')
      while (!(await story.locator('.coach-verdict').count())) await next.click()
      const room = () =>
        story.locator('section').evaluate((section) => {
          const parts = [...section.children].map((part) => part.getBoundingClientRect())
          return [
            section.scrollHeight - section.clientHeight,
            ...parts.slice(1).map((part, i) => parts[i].bottom - part.top),
          ].filter((over) => over > 1)
        })
      expect(await room(), person.who).toEqual([])
      await story.locator('.coach-step .primary').click()
      await expect(undo).toBeVisible()
      expect(await room(), person.who).toEqual([])
      await undo.click()
      await expect(undo).toHaveCount(0)
      await next.click()
      await expect(story.locator('.coach-verdict')).toHaveCount(0)
    }
  })
