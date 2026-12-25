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
  await expect(title).toHaveText('Две порции овощей в день')
  await page.reload()
  await expect(title).toHaveText('Две порции овощей в день')
  // One card at a time, also under «Прогресс». The second one comes when it is asked for, and it stays.
  const more = button(page, 'Ещё одна задача')
  await tab(page, 'Тело')
  await expect(title).toHaveCount(1)
  await more.click()
  await expect(title).toHaveText(['Две порции овощей в день', 'Живот: как любая мышца'])
  await expect(more).toHaveCount(0)
  await page.reload()
  await tab(page, 'Тело')
  await expect(title).toHaveCount(2)
  // A card that is put away does not bring the next one.
  await button(tasks(page).first(), 'Убрать').click()
  await expect(title).toHaveText('Живот: как любая мышца')
  await button(tasks(page), 'Убрать').click()
  await expect(title).toHaveCount(0)
  await page.reload()
  await tab(page, 'Тело')
  await expect(page.locator('.week-tasks')).toBeAttached()
  await expect(title).toHaveCount(0)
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
  const card = tasks(page)
  await expect(card.getByRole('heading', { level: 3 })).toHaveText('Сейчас вес не снижаем')
  await expect(card).toContainText('врач')
  // Nothing to take and nothing to count.
  await expect(card.locator('.task-goal')).toHaveCount(0)
  await expect(button(card, 'Взять в план')).toHaveCount(0)
  await expect(page.locator('.week-tasks')).not.toContainText(/овощ|клетчат|ккал/i)
  await button(card, 'Понятно').click()
  await expect(card).toHaveCount(0)
})

test('with pain the strength is asked first, one tap brings the card, strong pain stops everything', async ({
  page,
}) => {
  const said = []
  page.on('request', (r) => r.url().endsWith('/api/feeling') && said.push(r.postDataJSON()))
  await open(page, 'shoulder')
  await tab(page, 'Тело')
  const title = tasks(page).getByRole('heading', { level: 3 })
  await expect(title).toHaveText('Плечо: насколько сильно болит?')
  // Without an answer the careful sentence stands there.
  await expect(tasks(page)).toContainText('Пока ответа нет, это место не нагружай.')
  await expect(tasks(page).getByRole('button')).toHaveCount(11)
  await button(tasks(page), '4').click()
  await expect(title).toHaveText(/^Плечо: /)
  await expect(title).not.toHaveText(/насколько/)
  expect(said).toEqual([{ date: '2026-12-19', painLevel: 4 }])
  await open(page, 'shoulder')
  await tab(page, 'Тело')
  await button(tasks(page), '8').click()
  await expect(title).toHaveText('Сильная боль: стоп')
  // Words of a doctor are no task: nothing to take, to swap or to count.
  await expect(tasks(page).getByRole('button')).toHaveText(['Понятно'])
  await expect(tasks(page).locator('.task-goal')).toHaveCount(0)
  await expect(page.getByText('Плечо болит сильно, 8 из 10.')).toBeVisible()
  await expect(button(page, 'Ещё одна задача')).toHaveCount(0)
})

// A woman with the diary of «good». The first card is not for a pregnancy.
const woman = { about: { ...people.good.goals.about, sex: 'f' } }
const health = async (page) => {
  await page.getByRole('button', { name: 'Профиль и доступ' }).click()
  await button(page, 'Здоровье и Ораза').click()
  return page.getByRole('dialog')
}
test('the health is asked once, before a card that is not for everybody, and the answer can be deleted', async ({
  page,
}) => {
  const sent = await open(page, 'good', woman)
  const title = tasks(page).getByRole('heading', { level: 3 })
  await expect(title).toHaveText('Плюс один повтор')
  await expect(page.getByText('Есть что-то из этого?')).toHaveCount(0)
  await button(tasks(page), 'Взять в план').click()
  await expect(page.getByText('Есть что-то из этого?')).toBeVisible()
  expect(sent).toEqual([])
  const choices = tasks(page).getByRole('group', { name: 'Здоровье' })
  await expect(choices.getByRole('button')).toHaveText([
    ...['Беременность', 'Кормлю грудью', 'Хроническая болезнь', 'Расстройство питания'],
  ])
  await button(choices, 'Беременность').click()
  await button(tasks(page), 'Готово').click()
  // The card is not taken any more, the one for her comes.
  await expect(title).toHaveText('Беременность: ходьба')
  expect(sent).toEqual([{ health: { has: ['pregnancy'], date: today } }])
  const sheet = await health(page)
  await expect(button(sheet, 'Беременность')).toHaveAttribute('aria-pressed', 'true')
  await button(sheet, 'Удалить ответ').click()
  await expect(button(sheet, 'Беременность')).toHaveAttribute('aria-pressed', 'false')
  await expect(button(sheet, 'Удалить ответ')).toHaveCount(0)
  expect(sent.at(-1)).toEqual({ health: { skip: true, date: today } })
  await button(sheet, 'Закрыть').click()
  // Nobody asks a second time.
  await page.reload()
  await expect(title).toHaveText('Плюс один повтор')
  await button(tasks(page), 'Взять в план').click()
  await expect(tasks(page).locator('.task-count')).toBeVisible()
  await expect(page.getByText('Есть что-то из этого?')).toHaveCount(0)
})

test('who does not want to answer gets the card at once, a man is not asked about a pregnancy', async ({
  page,
}) => {
  // Creatine and other cards name a chronic illness, so a man is asked too.
  const own = { ...people.good.goals, cards: { on: [], past: [] } }
  const sent = await open(page, 'good', own)
  await tab(page, 'Тело')
  await button(tasks(page), 'Другая').click()
  await expect(tasks(page).getByRole('heading', { level: 3 })).toHaveText('Две порции овощей в день')
  await button(tasks(page), 'Взять в план').click()
  const choices = tasks(page).getByRole('group', { name: 'Здоровье' })
  await expect(choices.getByRole('button')).toHaveText(['Хроническая болезнь', 'Расстройство питания'])
  await button(tasks(page), 'Не хочу отвечать').click()
  await expect(tasks(page).locator('.task-count')).toBeVisible()
  expect(sent.at(-1)).toMatchObject({
    health: { skip: true, date: today },
    cards: { on: [{ id: 'food-vegetables-300' }] },
  })
})

test('Ramadan is a switch with a last day, by day no card speaks of meals', async ({ page }) => {
  const sent = await open(page, 'good')
  const title = tasks(page).getByRole('heading', { level: 3 })
  await expect(title).toHaveText('Плюс один повтор')
  const sheet = await health(page)
  const turn = sheet.getByRole('switch', { name: 'Держу Оразу' })
  await expect(turn).not.toBeChecked()
  await turn.click()
  await expect(turn).toBeChecked()
  expect(sent).toEqual([{ fasting: { since: today, until: '2027-01-21' } }])
  await sheet.getByLabel('Последний день').fill('2027-01-10')
  await expect.poll(() => sent.at(-1)).toEqual({ fasting: { since: today, until: '2027-01-10' } })
  await button(sheet, 'Закрыть').click()
  await expect(title).toHaveText('Ораза: силовая после ифтара')
  // It ends by itself.
  await page.clock.setFixedTime(new Date('2027-01-11T10:00:00'))
  await page.reload()
  await expect(page.getByRole('navigation')).toBeVisible()
  await (await health(page)).getByRole('switch').click()
  expect(sent.at(-1).fasting.since).toBe('2027-01-11')
})

test('in the month of Ramadan the day asks once, «no» is kept', async ({ page }) => {
  const sent = await open(page, 'good')
  await page.clock.setFixedTime(new Date('2027-02-10T10:00:00'))
  await page.reload()
  const ask = page.getByRole('region', { name: 'Держишь Оразу?' })
  await expect(ask).toContainText('До 8 марта')
  await button(ask, 'Нет').click()
  await expect(ask).toHaveCount(0)
  expect(sent).toEqual([{ fasting: { since: '2027-02-10', until: '2027-03-08', off: true } }])
  await page.reload()
  await expect(page.getByRole('navigation')).toBeVisible()
  await page.waitForLoadState('networkidle')
  await expect(ask).toHaveCount(0)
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
  await expect(tasks(page).getByRole('heading', { level: 3 })).toHaveText('Первое подтягивание: шаг 1')
})

for (const lang of ['ru', 'kk'])
  test(`nothing sticks out at 320 px: ${lang}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 })
    await page.addInitScript((lang) => {
      localStorage.setItem('gymd-lang', JSON.stringify(lang))
      globalThis.untranslated = new Set()
    }, lang)
    await open(page, 'hungry', on('recovery-sleep-30-minutes', '2026-12-21'))
    await expect(tasks(page)).toHaveCount(1)
    await button(page, lang === 'kk' ? 'Тағы бір тапсырма' : 'Ещё одна задача').click()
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

// The account button, the row of the menu, and the switch.
const HEALTH = {
  ru: ['Профиль и доступ', 'Здоровье и Ораза', 'Держу Оразу'],
  kk: ['Профиль мен рұқсат', 'Денсаулық пен Ораза', 'Ораза ұстаймын'],
}
for (const lang of ['ru', 'kk'])
  test(`the questions about pain and health fit into 320 px: ${lang}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 })
    await page.addInitScript((lang) => {
      localStorage.setItem('gymd-lang', JSON.stringify(lang))
      globalThis.untranslated = new Set()
    }, lang)
    await open(page, 'shoulder', { about: { ...people.shoulder.goals.about, sex: 'f' } })
    const levels = tasks(page).locator('.levels button')
    await expect(levels).toHaveCount(11)
    // A finger hits every number.
    for (const box of await levels.evaluateAll((all) =>
      all.map((el) => [el.getBoundingClientRect().width, el.getBoundingClientRect().height]),
    ))
      expect(Math.min(...box)).toBeGreaterThanOrEqual(36)
    expect(await outside(page)).toEqual([0])
    const [menu, row, fast] = HEALTH[lang]
    await page.getByRole('button', { name: menu }).click()
    const sheet = page.getByRole('dialog')
    await button(sheet, row).click()
    const turn = sheet.getByRole('switch', { name: fast })
    // A tap on the words turns it too.
    await sheet.getByText(fast, { exact: true }).click()
    await expect(turn).toBeChecked()
    await expect(sheet.locator('input[type="date"]')).toBeVisible()
    const low = await sheet.locator('.health').evaluate((box) => {
      const inner = box.closest('.inner')
      const all = [...box.querySelectorAll('button, input')]
      // The whole row of a switch answers to a finger.
      const target = (el) => (el.type === 'checkbox' ? el.closest('label') : el)
      const small = all.filter((el) => target(el).getBoundingClientRect().height < 44)
      return [inner.scrollWidth - inner.clientWidth, small.map((el) => el.outerHTML)]
    })
    expect(low).toEqual([0, []])
    if (lang === 'kk') expect(await page.evaluate(() => [...globalThis.untranslated])).toEqual([])
  })
