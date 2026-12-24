// The task of the week on the day and under «Прогресс», and the same cards in the answers of the helper.
import { expect, test } from '@playwright/test'
import { diaryOf, people } from '../tests/made-up/eightWeeks.mjs'
import { signIn, today } from './diary.mjs'
import { tab } from './menu.mjs'

test.use({ serviceWorkers: 'block' })
// The goals and the answers about the well-being are kept like on the server.
async function open(page, id, more = {}) {
  const all = diaryOf(people[id])
  const sent = []
  page.on('request', (request) => {
    if (request.url().endsWith('/api/goals')) sent.push(request.postDataJSON())
  })
  await signIn(page, {
    own: { ...people[id].goals, ...more },
    entries: all.filter((e) => e.type !== 'feeling'),
    feelings: all.filter((e) => e.type === 'feeling'),
  })
  return sent
}
const tasks = (page) => page.locator('.week-task')
const button = (at, name) => at.getByRole('button', { name, exact: true })
const lift = 'Тяга штанги в наклоне'
const on = (id, since, more) => ({ cards: { on: [{ id, since, ...more }], past: [] } })
// Nothing sticks out of the card, of its buttons or of the page.
const outside = (page) =>
  page.evaluate(() => {
    const out = [...document.querySelectorAll('.week-task, .task-answer')].flatMap((box) => {
      const own = box.getBoundingClientRect()
      return [...box.querySelectorAll('h2, h3, h4, p, b, small, dt, dd, li, button, a')].filter((el) => {
        const r = el.getBoundingClientRect()
        return (
          r.width &&
          (r.left < own.left - 1 || r.right > own.right + 1 || el.scrollWidth > el.clientWidth + 2)
        )
      })
    })
    return [document.documentElement.scrollWidth - innerWidth, ...out.map((el) => el.textContent)]
  })

test('one tap takes the task into the plan, the diary follows it, one tap takes it back', async ({
  page,
}) => {
  const sent = await open(page, 'good')
  const card = tasks(page)
  await expect(card).toHaveCount(1)
  await expect(card.getByRole('heading', { level: 3 })).toHaveText('Плюс один повтор')
  await expect(card.locator('.task-yours')).toContainText('4 × 9, 57 кг')
  await expect(card).toContainText('В плане станет 4 × 9 вместо 4 × 8.')
  await expect(card).toContainText('Засчитано, когда')
  await button(card, 'Взять в план').click()
  await expect(card.locator('.task-count')).toContainText('на этой неделе')
  await expect(card.locator('.task-things li').first()).toBeAttached()
  await expect.poll(() => sent.length).toBe(2)
  expect(sent[0].cards.on).toEqual([{ id: 'training-add-rep', since: today, name: lift }])
  const reps = (week) => week.flatMap((d) => d?.lifts ?? []).find((l) => l.name === lift).reps
  expect(reps(sent[1].week)).toBe(9)
  // The server knows it, so it is still there tomorrow and on another phone.
  await page.reload()
  await expect(card.locator('.task-count')).toBeVisible()
  await button(card, 'Что делать').click()
  await button(card, 'Убрать задачу').click()
  await expect(button(card, 'Взять в план')).toBeVisible()
  // The plan of the person is back with it.
  await expect.poll(() => sent.length).toBe(4)
  expect(sent[2].cards).toEqual({
    on: [],
    past: [{ id: 'training-add-rep', date: today, how: 'no' }],
  })
  expect(reps(sent[3].week)).toBe(8)
  await page.waitForLoadState('networkidle')
})

test('another card with one tap, and no card with another one, also after opening again', async ({
  page,
}) => {
  await open(page, 'good')
  const title = tasks(page).getByRole('heading', { level: 3 })
  await expect(title).toHaveText('Плюс один повтор')
  await button(tasks(page), 'Другая').click()
  await expect(title).toHaveText('Живот: как любая мышца')
  await page.reload()
  await expect(title).toHaveText('Живот: как любая мышца')
  // The day has room for one card, both stand under «Прогресс».
  await tab(page, 'Тело')
  await expect(title).toHaveText(['Живот: как любая мышца', 'Две порции овощей в день'])
  await button(tasks(page).first(), 'Убрать').click()
  await expect(title).toHaveText('Две порции овощей в день')
  await page.reload()
  await tab(page, 'Тело')
  await expect(title).toHaveText('Две порции овощей в день')
})

test('the end is said plainly, with the numbers of before and now and the next step', async ({
  page,
}) => {
  const sent = await open(page, 'good', on('training-add-rep', '2026-11-30', { name: lift }))
  const card = tasks(page).first()
  await expect(card).toContainText('Срок вышел')
  await expect(card.locator('.task-result')).toContainText(/Было \d+ кг × \d+/)
  const verdict = card.getByRole('status')
  await expect(verdict.locator('b')).toHaveText(/^(Получилось|Пока не вышло|Сделано мало, судить рано)$/)
  await expect(verdict).toContainText(/Следующий шаг|Попробуй легче/)
  await button(verdict, 'Понятно').click()
  await expect(card).not.toContainText('Срок вышел')
  expect(sent.at(-1).cards.on).toEqual([])
  expect(['worked', 'not']).toContain(sent.at(-1).cards.past[0].how)
})

test('what the diary cannot see is ticked with one tap and unticked with the next', async ({ page }) => {
  const sent = await open(page, 'good', on('recovery-stretch-lasting', '2026-12-21'))
  const card = tasks(page).first()
  await button(card, 'Отметить за сегодня').click()
  await expect(button(card, 'Сегодня сделано')).toHaveAttribute('aria-pressed', 'true')
  await expect(card.locator('[data-state="done"]')).toHaveCount(1)
  expect(sent.at(-1).cards.on[0].ticks).toEqual([today])
  await button(card, 'Сегодня сделано').click()
  await expect(button(card, 'Отметить за сегодня')).toBeVisible()
})

test('to lose weight below the healthy weight: a word about the doctor and no food', async ({
  page,
}) => {
  const { about } = people.losing.goals
  await open(page, 'losing', { about: { ...about, height: 195 } })
  await tab(page, 'Тело')
  await expect(page.getByText('Про еду и вес сейчас лучше спросить врача')).toBeVisible()
  await expect(tasks(page).locator('.night-disc, .task-goal')).toHaveCount(1)
  await expect(page.locator('.week-tasks')).not.toContainText(/овощ|клетчат|ккал/i)
})

test('with pain no training stands beside the coach', async ({ page }) => {
  await open(page, 'shoulder')
  await tab(page, 'Тело')
  await expect(tasks(page).getByRole('heading', { level: 3 })).toHaveText(
    'Клетчатка: три шага, три недели',
  )
})

test('the sources open with a tap and say no more than the card can prove', async ({ page }) => {
  await open(page, 'good')
  const sources = tasks(page).locator('.card-sources')
  await expect(sources.getByRole('link').first()).toBeHidden()
  await sources.getByText('Откуда это').click()
  await expect(sources.getByRole('link').first()).toHaveAttribute('href', /^https:/)
  await expect(sources.locator('p')).toHaveText(
    /^(Проверено в исследованиях|Есть отдельные исследования, их немного|Это опыт тренеров, больших исследований нет)\.$/,
  )
})

test('an empty diary has no task and does not load the cards', async ({ page }) => {
  const files = []
  page.on('request', (request) => files.push(request.url()))
  await signIn(page, { own: {}, entries: [] })
  await expect(page.getByRole('navigation')).toBeVisible()
  await page.waitForLoadState('networkidle')
  await expect(page.locator('.week-tasks')).toHaveCount(0)
  // The other screens have come, the cards have not.
  expect(files.some((url) => /\/results-/.test(url))).toBe(true)
  expect(files.filter((url) => /cardFiles/.test(url))).toEqual([])
})

const FIELD = { ru: 'Спроси своими словами', kk: 'Өз сөзіңмен сұра' }
const PRESS = { ru: 'Спросить', kk: 'Сұрау' }
async function ask(page, text, lang = 'ru') {
  const sheet = page.getByRole('dialog')
  const place = (await sheet.count()) ? sheet : page
  await place.getByLabel(FIELD[lang]).fill(text)
  await place.getByRole('button', { name: PRESS[lang], exact: true }).click()
  return sheet.getByRole('article').last()
}
test('without a key the helper answers the typical questions with tasks and the own numbers', async ({
  page,
}) => {
  await open(page, 'hungry')
  const pullup = await ask(page, 'как научиться подтягиваться')
  await expect(pullup.locator('h4').first()).toHaveText('Первое подтягивание: шаг 1')
  await expect(pullup.locator('.task-open').first()).toHaveText(
    'Подходит, если секунд в удержании меньше 30.',
  )
  await pullup.locator('details > summary').filter({ hasText: 'шаг 2' }).click()
  await expect(pullup.locator('h4').nth(1)).toBeVisible()
  const time = await ask(page, 'есть только 15 минут')
  await expect(time.locator('h4').first()).toHaveText('15 минут, чтобы не потерять')
  const weight = await ask(page, 'вес не растёт')
  await expect(weight.locator('h4').first()).toHaveText('Мало аппетита: калории в стакане')
  await expect(weight.locator('.task-facts')).toContainText('−18')
  expect(await page.getByRole('dialog').getByRole('article').count()).toBe(3)
})

test('a task from an answer goes to the day with one tap', async ({ page }) => {
  const sent = await open(page, 'good')
  const answer = await ask(page, 'как научиться подтягиваться')
  await button(answer.locator('section').first(), 'Взять задачу').click()
  await expect(answer.getByText('Теперь это задача недели')).toBeVisible()
  expect(sent.at(-1).cards.on).toMatchObject([{ id: 'training-pullup-hang' }])
  await page.reload()
  await expect(tasks(page).getByRole('heading', { level: 3 })).toHaveText([
    'Первое подтягивание: шаг 1',
    'Две порции овощей в день',
  ])
})

for (const lang of ['ru', 'kk'])
  test(`nothing sticks out at 320 px: ${lang}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 })
    await page.addInitScript((lang) => {
      localStorage.setItem('gymd-lang', JSON.stringify(lang))
      globalThis.untranslated = new Set()
    }, lang)
    await open(page, 'hungry', on('recovery-sleep-30-minutes', '2026-12-21'))
    await expect(tasks(page)).toHaveCount(2)
    for (const summary of await tasks(page).locator('summary').all()) await summary.click()
    expect(await outside(page)).toEqual([0])
    const answer = await ask(page, lang === 'kk' ? 'салмақ өспей жатыр' : 'вес не растёт', lang)
    await expect(answer.locator('h4').first()).toBeVisible()
    expect(await outside(page)).toEqual([0])
    // A number of the diary stays on one line.
    for (const number of await answer.locator('.task-facts dd').all())
      expect(await number.evaluate((el) => el.offsetHeight)).toBeLessThan(30)
    if (lang === 'kk') {
      expect(await page.evaluate(() => [...globalThis.untranslated])).toEqual([])
      await expect(page.locator('.week-task .card-head small').last()).toHaveText('Отырып-тұру')
      // The words of the card are Kazakh too, only the articles keep their own titles.
      const texts = await page
        .locator('.week-task :is(h3, p, dd), .task-answer :is(h4, p, dd)')
        .allTextContents()
      expect(texts.length).toBeGreaterThan(8)
      for (const text of texts) expect(text).not.toMatch(/[ыэ]й |ться|ешь |каждый/)
    }
  })
