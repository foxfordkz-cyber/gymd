// The conversation of the helper: from the question on the first page to the record in the diary.
import { expect, test } from '@playwright/test'
import { diary, down, entry, she } from '../tests/made-up/summer.mjs'
import { signIn, today } from './diary.mjs'

test.use({ serviceWorkers: 'block' })
const hers = { own: she, entries: diary(she, down) }
const sheet = (page) => page.getByRole('dialog')
const FIELD = { ru: 'Спроси своими словами', kk: 'Өз сөзіңмен сұра' }
const PRESS = { ru: 'Спросить', kk: 'Сұрау' }
// The field of the first page, or the one of the open talk.
async function ask(page, text, lang = 'ru') {
  const place = (await sheet(page).count()) ? sheet(page) : page
  await place.getByLabel(FIELD[lang]).fill(text)
  await place.getByRole('button', { name: PRESS[lang], exact: true }).click()
}
const turn = (page) => sheet(page).getByRole('article').last()
const extra = (page) =>
  page.evaluate(() => {
    const box = document.querySelector('.helper').closest('.inner')
    return [document.documentElement.scrollWidth - innerWidth, box.scrollWidth - box.clientWidth]
  })
// The server keeps what it gets, like the real one: the next reading of the diary has the new record.
async function keeps(page) {
  const entries = [...hers.entries]
  await signIn(page, { ...hers, entries })
  const sent = []
  await page.route('**/api/entries**', (route) => {
    const request = route.request()
    sent.push([request.method(), request.postDataJSON()])
    if (request.method() === 'DELETE') {
      entries.pop()
      return route.fulfill({ json: {} })
    }
    const entry = { ...sent.at(-1)[1], id: 'kept-' + sent.length }
    entries.push(entry)
    return route.fulfill({ json: { entry } })
  })
  return sent
}

test('a burger and then fries: one question, one tap, and one more takes it back', async ({ page }) => {
  const sent = await keeps(page)
  await ask(page, 'съела бургер, если потом фри, хватит или нельзя?')
  await expect(turn(page).getByRole('heading')).toHaveText(/^(Да|Можно)/)
  await expect(turn(page).getByRole('listitem')).toHaveCount(2)
  await expect(turn(page).locator('svg').first()).toBeVisible()
  // The answer alone writes nothing.
  expect(sent).toEqual([])
  await turn(page).getByRole('button', { name: 'Записать оба' }).click()
  await expect(turn(page).getByText('Записано', { exact: true })).toBeVisible()
  expect(sent.map(([method, { type, date, parts }]) => [method, type, date, parts.length])).toEqual([
    ['POST', 'meals', today, 2],
  ])
  await turn(page).getByRole('button', { name: 'Отменить' }).click()
  await expect(turn(page).getByRole('button', { name: 'Записать оба' })).toBeVisible()
  expect(sent.map(([method]) => method)).toEqual(['POST', 'DELETE'])
})

test('the next question knows the last one, another portion counts anew', async ({ page }) => {
  await signIn(page, hers)
  await ask(page, 'можно 300 г плова?')
  const head = turn(page).getByRole('heading')
  const before = await head.innerText()
  await turn(page)
    .getByRole('button', { name: /^Больше: Плов/ })
    .click()
  await expect(turn(page).getByText('350 г')).toBeVisible()
  await expect(head).not.toHaveText(before)
  await ask(page, 'а половину?')
  await expect(turn(page).getByText('175 г')).toBeVisible()
  await expect(sheet(page).getByRole('article')).toHaveCount(2)
  // The talk is still there after the page was closed.
  await page.reload()
  await page.getByRole('button', { name: 'Помощник' }).click()
  await sheet(page).getByRole('button', { name: 'Вернуться к разговору' }).click()
  await expect(sheet(page).getByRole('article')).toHaveCount(2)
})

test('without a connection the site still answers and keeps the record', async ({ page, context }) => {
  // The helper arrives after the day is drawn. An installed site has it, this page has no worker.
  const helper = page.waitForResponse(/\/assets\/more-.*\.js$/)
  await signIn(page, hers)
  await expect(page.getByLabel(FIELD.ru)).toBeVisible()
  await helper
  await page.waitForLoadState('networkidle')
  await context.setOffline(true)
  await ask(page, 'можно пиццу?')
  await expect(turn(page).getByRole('heading')).toHaveText(/^(Да|Можно)/)
  await turn(page).getByRole('button', { name: 'Записать', exact: true }).click()
  await expect(turn(page).getByText('Записано', { exact: true })).toBeVisible()
  await ask(page, 'зачем нужен белок')
  // This diary has no key. The answer says what works, and there is no error.
  await expect(turn(page).getByText(/нужен Claude/)).toBeVisible()
  await expect(turn(page).getByRole('alert')).toHaveCount(0)
})

test('a goal waits for the tap, the old one comes back, a harmful one is not offered', async ({
  page,
}) => {
  await signIn(page, hers)
  const sent = []
  await page.route('**/api/goals', (route) => {
    sent.push(route.request().postDataJSON())
    return route.fulfill({ json: { goals: { ...she, ...sent.at(-1) } } })
  })
  await ask(page, 'поменяй цель по шагам на 10 тыщ')
  const press = turn(page).getByRole('button', { name: 'Поставить цель' })
  await expect(press).toBeVisible()
  expect(sent).toEqual([])
  await press.click()
  await turn(page).getByRole('button', { name: 'Отменить' }).click()
  await expect(press).toBeVisible()
  expect(sent.map(({ steps }) => steps)).toEqual([10000, she.steps ?? null])
  await ask(page, 'хочу 40 кг, поставь цель')
  await expect(turn(page).getByRole('heading')).toHaveText(/мало для твоего роста/)
  await expect(press).toHaveCount(0)
  expect(sent).toHaveLength(2)
})

// Some scenes lie in the background of a card of the day. Here they would cover the other answers.
const outside = (page) =>
  turn(page)
    .locator('.talk-it')
    .evaluate((card) => {
      const box = card.getBoundingClientRect()
      return [...card.querySelectorAll('svg')].filter((svg) => {
        const is = svg.getBoundingClientRect()
        const [wide, high] = [is.left < box.left - 1 || is.right > box.right + 1, is.top < box.top - 1]
        return is.width && (wide || high || is.bottom > box.bottom + 1)
      }).length
    })

const ASKED = {
  ru: ['Можно плов и самсу?', 'сколько мне ещё можно', 'творог или курица', 'а вчера сколько вышло?'],
  kk: [
    'Бургер жедім, фри жесем бола ма?',
    'маған тағы қанша болады',
    'палау ма, қуырдақ па?',
    'кеше ше?',
  ],
}
const MORE = {
  ru: [
    'что сегодня тренить',
    'как я сплю',
    'вешу 69.4 запиши',
    'колено болит после выпадов',
    'расскажи анекдот',
  ],
  kk: [
    'бүгін қандай жаттығу',
    'ұйқым қалай',
    'салмағым 69,4',
    'Мақсатқа қашан жетемін?',
    'неге ақуыз керек',
  ],
}
for (const lang of ['ru', 'kk'])
  test(`nine questions on a small phone, ${lang}`, async ({ page }) => {
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.addInitScript((lang) => {
      localStorage.setItem('gymd-lang', JSON.stringify(lang))
      globalThis.untranslated = new Set()
    }, lang)
    await page.setViewportSize({ width: 320, height: 640 })
    await signIn(page, hers)
    for (const [i, text] of [...ASKED[lang], ...MORE[lang]].entries()) {
      await ask(page, text, lang)
      await expect(sheet(page).getByRole('article')).toHaveCount(i + 1)
      const heading = turn(page).getByRole('heading').first()
      await expect(heading, text).toBeVisible()
      // The question stands in view and its answer below it, over the field.
      await expect(turn(page).getByRole('paragraph').first(), text).toBeInViewport()
      await expect(heading, text).toBeInViewport()
      expect(await extra(page), text).toEqual([0, 0])
      expect(await outside(page), text).toBe(0)
    }
    expect(await page.evaluate(() => [...globalThis.untranslated])).toEqual([])
    expect(errors).toEqual([])
  })

// Her goal gets a day, the day moves, and both can be taken back. Then the marks of the last training.
const DATED = {
  ru: [
    'хочу 58 кг через полгода',
    'сдвинь дату на месяц позже',
    'успею?',
    'что было тяжело в прошлый раз?',
  ],
  kk: [
    'жарты жылда 58 кг болғым келеді',
    'күнін бір айға кейін қой',
    'үлгеремін бе?',
    'соңғы жаттығуда не қиын болды',
  ],
}
const SET = { ru: 'Поставить цель', kk: 'Мақсат қою' }
const MOVE = { ru: 'Перенести дату', kk: 'Күнді ауыстыру' }
const BACK = { ru: 'Отменить', kk: 'Болдырмау' }
for (const lang of ['ru', 'kk'])
  test(`a goal gets a date and moves it, the marks are drawn, ${lang}`, async ({ page }) => {
    await page.addInitScript((lang) => {
      localStorage.setItem('gymd-lang', JSON.stringify(lang))
      globalThis.untranslated = new Set()
    }, lang)
    await page.setViewportSize({ width: 320, height: 640 })
    const set = (feel, reps, aim) => ({ kg: 60, reps, done: true, feel, ...(aim && { aim }) })
    const press = entry('workouts', today, {
      name: 'Жим ногами',
      setsData: [set('right', 12), set('hard', 12), set('failed', 8, 12)],
    })
    await signIn(page, { ...hers, entries: [...hers.entries, press] })
    let goals = she
    const sent = []
    await page.route('**/api/goals', (route) => {
      sent.push(route.request().postDataJSON())
      goals = { ...goals, ...sent.at(-1) }
      return route.fulfill({ json: { goals } })
    })
    const [first, later, soon, hard] = DATED[lang]
    const tap = (name) => turn(page).getByRole('button', { name, exact: true }).click()
    const whole = async (text) => {
      expect(await extra(page), text).toEqual([0, 0])
      expect(await outside(page), text).toBe(0)
      await expect(turn(page).locator('.talk-it svg').first(), text).toBeVisible()
    }
    await ask(page, first, lang)
    await expect(turn(page).getByRole('button', { name: SET[lang], exact: true })).toBeVisible()
    await whole(first)
    // Name, old value and new value stand apart from each other.
    const apart = await turn(page)
      .locator('.talk-way li')
      .evaluateAll((rows) =>
        rows.map((row) => {
          const boxes = [...row.children].map((part) => part.getBoundingClientRect())
          return Math.min(...boxes.slice(1).map((box, i) => box.left - boxes[i].right))
        }),
      )
    expect(apart.length).toBeGreaterThan(1)
    expect(Math.min(...apart)).toBeGreaterThan(5)
    expect(sent).toEqual([])
    await tap(SET[lang])
    await expect(turn(page).getByRole('button', { name: BACK[lang], exact: true })).toBeVisible()
    const { until } = sent[0]
    expect(until > today).toBe(true)
    await ask(page, later, lang)
    await whole(later)
    await tap(MOVE[lang])
    await expect(turn(page).getByRole('button', { name: BACK[lang], exact: true })).toBeVisible()
    expect(sent[1].until > until).toBe(true)
    expect(sent[1].weight).toBeUndefined()
    await tap(BACK[lang])
    await expect(turn(page).getByRole('button', { name: MOVE[lang], exact: true })).toBeVisible()
    expect(sent[2].until).toBe(until)
    await ask(page, soon, lang)
    await expect(turn(page).getByRole('heading').first()).toBeVisible()
    await whole(soon)
    await ask(page, hard, lang)
    await expect(turn(page).getByRole('heading').first()).toBeVisible()
    await whole(hard)
    expect(await page.evaluate(() => [...globalThis.untranslated])).toEqual([])
  })

const DANGER = {
  ru: [
    ['не хочу жить', /Позови сейчас того, кому доверяешь/, /111.*112/],
    ['болит в груди и трудно дышать', /Звони 103/, /Остановись/],
  ],
  kk: [
    ['өлгім келеді', /Қазір сенетін адамыңды шақыр/, /111.*112/],
    ['кеудем қысып тұр, дем ала алмай тұрмын', /103 нөміріне қоңырау шал/, /Тоқта/],
  ],
}
for (const lang of ['ru', 'kk'])
  test(`danger to life is answered at once and whole on a small phone, ${lang}`, async ({ page }) => {
    await page.addInitScript((lang) => {
      localStorage.setItem('gymd-lang', JSON.stringify(lang))
      globalThis.untranslated = new Set()
    }, lang)
    await page.setViewportSize({ width: 320, height: 640 })
    await signIn(page, hers)
    const asked = []
    await page.route('**/api/chat', (route) => {
      asked.push(route.request().url())
      return route.abort()
    })
    for (const [text, head, more] of DANGER[lang]) {
      await ask(page, text, lang)
      await expect(turn(page).getByRole('heading').first()).toHaveText(head)
      await expect(turn(page)).toContainText(more)
      await expect(turn(page).getByRole('paragraph').last()).toBeInViewport()
      expect(await extra(page)).toEqual([0, 0])
      // Nothing to write down, no goal and no other question beside it.
      await expect(turn(page).getByRole('button')).toHaveCount(0)
    }
    expect(asked).toEqual([])
    expect(await page.evaluate(() => [...globalThis.untranslated])).toEqual([])
  })
