// How hard a set was: four hills after a set, on the screen of the rest and in the history.
import { expect, test } from '@playwright/test'
import { entryData } from '../server/shared.js'
import words from '../src/kk.js'
import { translator } from '../src/translate.js'
import { goals, signIn, today } from './diary.mjs'
import { tab } from './menu.mjs'

// WebKit sends the requests of a page through its service worker, past the answers of page.route.
test.use({ serviceWorkers: 'block' })
const kk = translator(words)
const NAMES = ['Приседания', 'Жим лёжа', 'Тяга штанги в наклоне', 'Сгибания на бицепс', 'Скручивания']
const MARKS = ['Легко', 'В самый раз', 'Тяжело', 'Не вышло']
const plan = {
  ...goals,
  week: goals.week.map((day, i) =>
    i === 2 ? { name: 'Всё тело', lifts: NAMES.map((name) => ({ name, sets: 3, reps: 12 })) } : day,
  ),
}
const lift = (id, date, name, sets) => ({
  id,
  type: 'workouts',
  date,
  name,
  setsData: sets.map(([kg, reps, feel, aim]) => ({
    ...{ kg, reps, done: reps > 0 },
    ...(feel && { feel }),
    ...(aim && { aim }),
  })),
})
const before = [
  lift('old-1', '2026-12-16', 'Приседания', [
    [60, 12],
    [60, 12],
    [60, 12],
  ]),
  lift('old-2', '2026-12-16', 'Жим лёжа', [
    [50, 12],
    [50, 12],
    [50, 12],
  ]),
]

const dialog = (page) => page.getByRole('dialog')
const row = (page, n, say = (text) => text) =>
  page.getByRole('region', { name: say(`Как прошёл подход ${n}?`), exact: true })
const mark = (page, n, name) => row(page, n).getByRole('button', { name, exact: true })
const rest = (page) => page.getByRole('region', { name: 'Отдых' })
const ready = (page, n) => dialog(page).getByRole('button', { name: `Подход ${n} готов` })
const back = (page) => rest(page).getByRole('button', { name: 'К подходам' })
const close = (page) => dialog(page).getByRole('button', { name: 'Закрыть', exact: true }).click()
const line = (page, name) => page.locator('.session-line', { hasText: name })

// A diary that keeps its sets like the server, with the same check. `said` are the answers of the day.
async function open(page, entries = before) {
  const items = structuredClone(entries)
  const feelings = []
  await signIn(page, { entries: items, own: plan, feelings })
  const said = []
  const slow = { ms: 0 }
  page.on('request', (r) => r.url().endsWith('/api/feeling') && said.push(r.postDataJSON()))
  await page.route('**/api/entries**', async (route) => {
    const request = route.request()
    if (slow.ms) await new Promise((done) => setTimeout(done, slow.ms))
    const id = new URL(request.url()).pathname.split('/entries/')[1]
    const at = items.findIndex((item) => item.id === id)
    if (request.method() === 'DELETE') {
      items.splice(at, 1)
      return route.fulfill({ json: { ok: true } })
    }
    const body = request.postDataJSON()
    const entry = { id: id ?? body.clientId, type: body.type, date: body.date, ...entryData(body) }
    if (at < 0) items.push(entry)
    else items[at] = entry
    return route.fulfill({ json: { entry } })
  })
  const sets = (name) => items.find((item) => item.date === today && item.name === name)?.setsData
  return { items, said, sets, slow }
}
const begin = async (page) => {
  await page.getByRole('button', { name: /^Начать/ }).click()
  await expect(dialog(page).getByRole('heading', { name: 'Приседания' })).toBeVisible()
}
const fits = async (page) => {
  const wide = await page.evaluate(() => {
    const boxes = [
      document.documentElement,
      ...document.querySelectorAll('.sheet, .rest-screen, .set-feel'),
    ]
    return Math.max(...boxes.map((box) => box.scrollWidth - box.clientWidth))
  })
  expect(wide).toBeLessThanOrEqual(0)
}

// The whole training of five exercises. Every tap goes through here and is counted.
async function train(page, say) {
  let taps = 0
  const tap = async (button) => {
    await button.click()
    taps++
  }
  await tap(page.getByRole('button', { name: /^Начать/ }))
  for (const [i, name] of NAMES.entries()) {
    await expect(dialog(page).getByRole('heading', { name })).toBeVisible()
    for (const n of [1, 2, 3]) {
      // Three exercises have no last time, their weight is typed once and is no tap on a button.
      const kilos = dialog(page).getByLabel('Вес, кг · подход ' + n)
      if ((await kilos.count()) && !(await kilos.getAttribute('placeholder')).match(/\d/))
        await kilos.fill('20')
      await tap(ready(page, n))
      await expect(dialog(page).getByLabel('Снять отметку · подход ' + n)).toBeAttached()
      if (say) await tap(mark(page, n, say))
      // The big card on the screen of the rest goes on to the next set.
      if (n < 3) await tap(rest(page).getByRole('button', { name: /^Дальше подход/ }))
    }
    if (i < NAMES.length - 1)
      await tap(dialog(page).getByRole('button', { name: /^Следующее упражнение/ }))
  }
  await close(page)
  taps++
  await expect(page.locator('.session-line .finished')).toHaveCount(15)
  return taps
}

// The same number as on the branch before the marks: 1 to begin, 3 sets and 2 rests in each of 5 exercises,
// 4 times on to the next one, 1 to close.
test('without marks a training of five exercises takes 31 taps, as many as before', async ({ page }) => {
  test.setTimeout(60000)
  const { sets } = await open(page)
  expect(await train(page)).toBe(31)
  expect(sets('Скручивания')).toEqual(Array(3).fill({ kg: 0, reps: 12, done: true }))
})

test('with a mark on every set the same training takes 15 taps more', async ({ page }) => {
  test.setTimeout(60000)
  const { sets } = await open(page)
  expect(await train(page, 'Тяжело')).toBe(46)
  expect(sets('Скручивания').map((set) => set.feel)).toEqual(['hard', 'hard', 'hard'])
})

test('a mark is one tap after the set, can be changed, taken back and corrected another time', async ({
  page,
}) => {
  const { sets } = await open(page)
  await begin(page)
  await expect(row(page, 1)).toHaveCount(0)
  await ready(page, 1).click()
  // The rest has started as always, the four hills stand on its screen.
  await expect(rest(page)).toContainText('Дальше подход 2 из 3')
  await expect(rest(page)).toContainText('1:30')
  await expect(row(page, 1).getByRole('button')).toHaveText(MARKS)
  for (const name of MARKS) await expect(mark(page, 1, name)).toHaveAttribute('aria-pressed', 'false')
  await mark(page, 1, 'Легко').click()
  await expect(mark(page, 1, 'Легко')).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => sets('Приседания')[0].feel).toBe('easy')
  await mark(page, 1, 'Тяжело').click()
  await expect(mark(page, 1, 'Легко')).toHaveAttribute('aria-pressed', 'false')
  await expect.poll(() => sets('Приседания')[0].feel).toBe('hard')
  await mark(page, 1, 'Тяжело').click()
  await expect(mark(page, 1, 'Тяжело')).toHaveAttribute('aria-pressed', 'false')
  await expect.poll(() => sets('Приседания')[0]).toEqual({ kg: 60, reps: 12, done: true })
  // The same choice stands under the set.
  await back(page).click()
  await mark(page, 1, 'В самый раз').click()
  await expect.poll(() => sets('Приседания')[0].feel).toBe('right')
  await close(page)
  await page.reload()
  await expect(line(page, 'Приседания').getByRole('img', { name: 'В самый раз' })).toBeVisible()
  await line(page, 'Приседания').click()
  await expect(row(page, 1)).toHaveCount(0)
  const said = dialog(page).getByRole('button', { name: 'Как прошёл подход 1? В самый раз' })
  await said.click()
  await mark(page, 1, 'Тяжело').click()
  await expect.poll(() => sets('Приседания')[0].feel).toBe('hard')
  // Marks come one after another, the fields stay open and keep what is typed.
  await dialog(page).getByLabel('Вес, кг · подход 2').fill('55')
  await mark(page, 1, 'Легко').click()
  await expect.poll(() => sets('Приседания')[0].feel).toBe('easy')
  await expect(dialog(page).getByLabel('Вес, кг · подход 2')).toHaveValue('55')
})

test('a mark that arrives late does not touch the next exercise', async ({ page }) => {
  const { sets, slow } = await open(page)
  await begin(page)
  await ready(page, 1).click()
  await back(page).click()
  slow.ms = 2000
  await mark(page, 1, 'Тяжело').click()
  // The page does not wait for the mark, and what is typed next is still guarded.
  await dialog(page).getByRole('button', { name: 'Следующее упражнение' }).click()
  await expect(dialog(page).getByRole('heading', { name: 'Жим лёжа' })).toBeVisible()
  await dialog(page).getByLabel('Вес, кг · подход 1').fill('70')
  expect(sets('Приседания')[0].feel).toBeUndefined()
  await expect.poll(() => sets('Приседания')[0].feel).toBe('hard')
  await expect(page.locator('.outbox summary')).toHaveCount(0)
  const asked = []
  page.once('dialog', (question) => {
    asked.push(question.message())
    return question.dismiss()
  })
  await close(page)
  expect(asked).toEqual(['Есть несохранённые изменения. Закрыть без сохранения?'])
  await expect(dialog(page).getByLabel('Вес, кг · подход 1')).toHaveValue('70')
})

test('what did not work out says the truth: 8 of 12, and nothing at all is no completed set', async ({
  page,
}) => {
  const { sets } = await open(page)
  await begin(page)
  await ready(page, 1).click()
  const count = row(page, 1).getByRole('group', { name: 'Сколько вышло' })
  await expect(count).toHaveCount(0)
  await mark(page, 1, 'Не вышло').click()
  // One less than the plan, it cannot become the plan.
  await expect(count.locator('output')).toHaveText('11из 12')
  await expect(count.getByRole('button', { name: 'Больше' })).toBeDisabled()
  for (let i = 0; i < 3; i++) await count.getByRole('button', { name: 'Меньше' }).click()
  await expect(count.locator('output')).toHaveText('8из 12')
  await expect
    .poll(() => sets('Приседания')[0])
    .toEqual({ kg: 60, reps: 8, done: true, feel: 'failed', aim: 12 })
  // Another answer brings the whole set back as long as the screen is open.
  await mark(page, 1, 'Легко').click()
  await expect.poll(() => sets('Приседания')[0].reps).toBe(12)
  await mark(page, 1, 'Не вышло').click()
  for (let i = 0; i < 3; i++) await count.getByRole('button', { name: 'Меньше' }).click()
  await back(page).click()
  await expect(dialog(page).getByLabel('Повторы · подход 1')).toHaveValue('8')

  await ready(page, 2).click()
  // The timer was folded away, so it stays folded and the choice stands under the set.
  await expect(rest(page)).toHaveCount(0)
  await mark(page, 2, 'Не вышло').click()
  const second = row(page, 2).getByRole('group', { name: 'Сколько вышло' })
  for (let i = 0; i < 11; i++) await second.getByRole('button', { name: 'Меньше' }).click()
  await expect(second.locator('output')).toHaveText('0из 12')
  await expect(second.getByRole('button', { name: 'Меньше' })).toBeDisabled()
  await expect
    .poll(() => sets('Приседания')[1])
    .toEqual({ kg: 60, reps: null, done: false, feel: 'failed', aim: 12 })
  // The training goes on with the third set.
  await expect(ready(page, 3)).toBeVisible()
  await expect(dialog(page).getByLabel('Выполнить подход 2')).toHaveAttribute('aria-pressed', 'false')
  await close(page)
  await page.reload()
  await expect(line(page, 'Приседания')).toContainText('60 × 8 из 12')
  await expect(line(page, 'Приседания')).toContainText('60 × 0 из 12')
  await expect(line(page, 'Приседания').getByRole('img', { name: 'Не вышло' })).toHaveCount(2)
  // Not a word about the person and no red sign.
  await expect(page.locator('body')).not.toContainText(/[Нн]е смог/)
})

test('the end of a training knows the answer already, a tap changes it or takes it away', async ({
  page,
}) => {
  const day = [
    lift('now-1', today, 'Приседания', [
      [60, 12, 'hard'],
      [60, 12, 'hard'],
      [60, 8, 'failed', 12],
    ]),
    lift('now-2', today, 'Жим лёжа', [
      [50, 12, 'right'],
      [50, 12],
    ]),
  ]
  const { said } = await open(page, [...before, ...day])
  await page.getByRole('button', { name: /^Итог/ }).click()
  const finish = page.getByRole('dialog', { name: 'Итог тренировки' })
  const sets = finish.getByRole('region', { name: 'Как прошли подходы' })
  await expect(sets.getByRole('listitem').first()).toContainText('8 из 12')
  await expect(sets.getByRole('img', { name: 'Тяжело' })).toHaveCount(3)
  const answer = (name) => finish.getByRole('button', { name, exact: true })
  await expect(answer('Тяжело')).toHaveAttribute('aria-pressed', 'true')
  await expect(finish).toContainText('Выбрано по отметкам подходов')
  // No tap was needed and nothing was sent for it.
  expect(said).toEqual([])
  await answer('В самый раз').click()
  await expect(answer('В самый раз')).toHaveAttribute('aria-pressed', 'true')
  await answer('В самый раз').click()
  for (const name of MARKS.slice(0, 3))
    await expect(answer(name)).toHaveAttribute('aria-pressed', 'false')
  expect(said.map((x) => x.after)).toEqual(['right', 'skip'])
})

test('the next training follows the marks and says why, the history shows them', async ({ page }) => {
  const last = (reps, feel, aim) =>
    lift('last', '2026-12-21', 'Приседания', [
      [60, 12, feel === 'failed' ? 'right' : feel],
      [60, 12, feel === 'failed' ? 'hard' : feel],
      [60, reps, feel, aim],
    ])
  const reps = (n) => dialog(page).getByLabel('Повторы · подход ' + n)
  for (const [items, text, grey] of [
    [[last(12, 'easy')], 'все подходы дались легко', ['13', '13', '13']],
    [[last(12, 'hard')], 'было тяжело, повтори столько же', ['12', '12', '12']],
    [[last(8, 'failed', 12)], 'повторов меньше', ['12', '12', '8']],
  ]) {
    await open(page, [...before, ...items])
    await begin(page)
    await expect(dialog(page).locator('.lift-why')).toContainText(text)
    for (const [i, value] of grey.entries())
      await expect(reps(i + 1)).toHaveAttribute('placeholder', value)
    await close(page)
  }
  await tab(page, 'Прогресс')
  const list = page.locator('.strength-list')
  await expect(list.getByRole('img', { name: 'Не вышло' })).toHaveCount(1)
  await expect(page.locator('.feel-legend').getByRole('listitem')).toHaveCount(3)
})

for (const width of [320, 390])
  for (const lang of ['ru', 'kk'])
    test(`the four hills fit ${width} px in ${lang}, every target is big enough`, async ({ page }) => {
      const say = lang === 'kk' ? kk : (text) => text
      await page.addInitScript((lang) => {
        localStorage.setItem('gymd-lang', JSON.stringify(lang))
        globalThis.untranslated = new Set()
      }, lang)
      await page.setViewportSize({ width, height: width === 320 ? 568 : 844 })
      await open(page)
      await page
        .locator('.go, button', { hasText: new RegExp('^' + say('Начать')) })
        .first()
        .click()
      const four = row(page, 1, say)
      const check = async () => {
        await four.getByRole('button', { name: say('Не вышло'), exact: true }).click()
        await expect(four.getByRole('button')).toHaveCount(6)
        for (const button of await four.getByRole('button').all()) {
          const box = await button.boundingBox()
          expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44)
        }
        // Nothing is cut off inside a button.
        const cut = await four
          .getByRole('button')
          .evaluateAll(
            (all) =>
              all.filter((b) => b.scrollWidth > b.clientWidth || b.scrollHeight > b.clientHeight).length,
          )
        expect(cut).toBe(0)
        await fits(page)
      }
      await dialog(page).locator('.done').click()
      const screen = page.locator('.rest-screen')
      await expect(screen.locator('.set-feel')).toBeVisible()
      await check()
      // The clock and the next set stay on the screen beside the choice.
      expect(await screen.evaluate((box) => box.scrollHeight - box.clientHeight)).toBeLessThanOrEqual(0)
      await screen.locator('.rest-fold').click()
      await four.getByRole('button', { name: say('Не вышло'), exact: true }).click()
      await check()
      // The number that came out is not hidden behind the buttons at the bottom.
      const [count, bottom] = await Promise.all(
        [four.locator('.feel-count'), page.locator('.lift-save')].map((x) => x.boundingBox()),
      )
      expect(count.y + count.height).toBeLessThanOrEqual(bottom.y)
      expect(await page.evaluate(() => [...globalThis.untranslated])).toEqual([])
    })
