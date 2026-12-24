import { expect, test } from '@playwright/test'
import { goals, december, full, signIn } from './diary.mjs'
import { tab } from './menu.mjs'

// The answers come from diary.mjs. A service worker would ask the real server past them.
test.use({ serviceWorkers: 'block' })

test.beforeEach(({ page }) => {
  page.problems = []
  page.on('pageerror', (error) => page.problems.push(error.message))
  page.on('console', (message) => message.type() === 'error' && page.problems.push(message.text()))
})
test.afterEach(({ page }) => expect(page.problems).toEqual([]))

const dialog = (page) => page.getByRole('dialog')
const menu = (page) => page.getByRole('navigation', { name: 'Разделы' })
const inside = (page) => page.locator('.page-head').getByRole('group')
const day = (page, start) => page.getByRole('gridcell').getByRole('button', { name: start })
const title = (page) => page.locator('.month-head b')
const wide = (page) =>
  page.evaluate(() =>
    Math.max(
      ...[
        document.documentElement,
        ...document.querySelectorAll('dialog[open] .inner, .month-legend'),
      ].map((box) => box.scrollWidth - box.clientWidth),
    ),
  )

// A finger that moves over the squares. Chromium gets real touches, WebKit only the pointer events.
async function swipe(page, dx, dy = 0) {
  const box = await page.getByRole('grid').boundingBox()
  const [x, y] = [box.x + box.width / 2 - dx / 2, box.y + box.height / 2 - dy / 2]
  if (page.context().browser().browserType().name() === 'chromium') {
    const client = await page.context().newCDPSession(page)
    const touch = (type, touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
    await touch('touchStart', [{ x, y }])
    for (let i = 1; i <= 5; i++) await touch('touchMove', [{ x: x + (dx * i) / 5, y: y + (dy * i) / 5 }])
    return touch('touchEnd', [])
  }
  const grid = page.getByRole('grid')
  const finger = { isPrimary: true, bubbles: true }
  await grid.dispatchEvent('pointerdown', { ...finger, clientX: x, clientY: y })
  await grid.dispatchEvent('pointerup', { ...finger, clientX: x + dx, clientY: y + dy })
}

test('four buttons lead to every page, training remembers the one inside', async ({ page }) => {
  await signIn(page)
  await expect(menu(page).getByRole('button')).toHaveText(['День', 'Тренировки', 'Еда', 'Прогресс'])
  await menu(page).getByRole('button', { name: 'Тренировки' }).click()
  await expect(inside(page).getByRole('button')).toHaveText(['План недели', 'Упражнения'])
  await expect(page.locator('.plan-week')).toBeVisible()
  await inside(page).getByRole('button', { name: 'Упражнения' }).click()
  await expect(page.locator('.muscles')).toBeVisible()
  await expect(menu(page).locator('[aria-current=page]')).toHaveText('Тренировки')

  await menu(page).getByRole('button', { name: 'Прогресс' }).click()
  await expect(inside(page).getByRole('button')).toHaveText(['Тело', 'Графики', 'Календарь'])
  await expect(page.locator('.shape-weight')).toBeVisible()
  await inside(page).getByRole('button', { name: 'Графики' }).click()
  await expect(page.locator('.weeks')).toBeVisible()
  await inside(page).getByRole('button', { name: 'Календарь' }).click()
  await expect(page.getByRole('grid')).toBeVisible()

  // Water on the day still opens the body page. «Прогресс» opens on its first page, where the
  // advice of the week is, «Тренировки» on the page used last.
  await tab(page, 'День')
  await page.locator('.water-line .eaten-open').click()
  await expect(inside(page).getByRole('button', { name: 'Тело' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await page.reload()
  await menu(page).getByRole('button', { name: 'Тренировки' }).click()
  await expect(page.locator('.muscles')).toBeVisible()
  await menu(page).getByRole('button', { name: 'Прогресс' }).click()
  await expect(page.locator('.shape-weight')).toBeVisible()
  await expect(page.getByRole('grid')).toHaveCount(0)
})

test('a wide screen has the same four sections', async ({ page }) => {
  for (const width of [760, 1280]) {
    await page.setViewportSize({ width, height: 800 })
    await signIn(page)
    await expect(menu(page).getByRole('button')).toHaveText(['День', 'Тренировки', 'Еда', 'Прогресс'])
    await tab(page, 'Календарь')
    await expect(page.getByRole('grid')).toBeVisible()
    expect(await wide(page), String(width)).toBeLessThanOrEqual(0)
  }
})

test('the month shows what was trained, planned, missed and eaten', async ({ page }) => {
  await signIn(page)
  await page.locator('button.date').click()
  const month = dialog(page)
  await expect(title(page)).toHaveText('декабрь 2026')
  await expect(month.locator('.month-line')).toHaveText(
    '6 тренировок, белка хватило в 9 днях из 14 записанных',
  )
  const numbers = (state) => month.locator('.squares .is-' + state + ' b')
  await expect(numbers('done')).toHaveText(['3', '8', '12', '16', '17', '22'])
  await expect(numbers('missed')).toHaveText(['10', '19'])
  await expect(numbers('ahead')).toHaveText(['24', '26', '29', '31'])
  // Not by colour alone: a missed day has a cross, one that is ahead has none.
  await expect(month.locator('.squares .is-missed svg')).toHaveCount(2)
  await expect(month.locator('.squares .is-ahead svg')).toHaveCount(0)
  // Two bars on each of the 14 days with food, a dot on the day with a weight only.
  await expect(month.locator('.squares .bars')).toHaveCount(14)
  await expect(month.locator('.squares .noted')).toHaveCount(1)
  await expect(day(page, /^Воскресенье, 6 декабря: записей нет$/)).toBeVisible()
  await expect(month.locator('.month-legend')).toHaveText('былапланпропускккал, белокзапись')

  // The day under the month, then the page of that day.
  await day(page, /^Вторник, 22 декабря/).click()
  const summary = month.locator('.day-summary')
  await expect(summary.getByRole('heading')).toHaveText('Вторник, 22 декабря')
  await expect(summary).toContainText('Сделано 1: Приседания')
  await expect(summary).toContainText('Не сделано 1: Скручивания')
  await expect(summary).toContainText(/900 из 2.200 ккал/)
  await expect(summary).toContainText('60 из 120 г')
  await expect(summary.locator('.day-facts')).toContainText('71,5 кг')
  await expect(summary.locator('.day-facts')).toContainText('7,5 ч')
  await expect(summary.locator('.day-facts')).toContainText('1,75 л')
  await expect(summary.locator('.day-facts')).toContainText(/8.400/)
  await expect(summary.getByRole('button', { name: 'Открыть день' })).toBeInViewport()
  await day(page, /^Вторник, 15 декабря/).click()
  await expect(summary).toContainText('Тренировка «Ноги» из плана сделана 16 декабря')
  await day(page, /^Вторник, 22 декабря/).click()
  await summary.getByRole('button', { name: 'Открыть день' }).click()
  await expect(dialog(page)).toHaveCount(0)
  await expect(page.locator('button.date')).toContainText('Вчера')
  await expect(page.locator('.session-line')).toContainText('Приседания')
})

test('the sheet changes the date of the page it was opened on', async ({ page }) => {
  await signIn(page)
  await tab(page, 'Еда')
  await page.locator('button.date').click()
  await day(page, /^Среда, 9 декабря/).click()
  await dialog(page).getByRole('button', { name: 'Открыть день' }).click()
  await expect(page.locator('.meals')).toContainText('Гречка с курицей')
  await page.locator('button.date').click()
  await dialog(page).getByRole('button', { name: 'Сегодня', exact: true }).click()
  await expect(page.locator('button.date')).toContainText('Сегодня')
  await expect(page.locator('.summary')).toBeVisible()
  // The charts do not belong to one day, so the day itself opens there.
  await tab(page, 'Прогресс')
  await page.locator('button.date').click()
  await dialog(page).getByRole('button', { name: 'Открыть день' }).click()
  await expect(page.locator('.hero')).toBeVisible()
})

test('buttons and swipes change the month, an old one is loaded first', async ({ page }) => {
  const asked = await signIn(page)
  await tab(page, 'Календарь')
  await expect(page.locator('.squares .is-done').first()).toBeVisible()
  const before = asked.length
  await page.getByRole('button', { name: 'Предыдущий месяц' }).click()
  await expect(title(page)).toHaveText('ноябрь 2026')
  await swipe(page, 160)
  await expect(title(page)).toHaveText('октябрь 2026')
  await swipe(page, -160)
  await expect(title(page)).toHaveText('ноябрь 2026')
  // Up and down belong to the page, a short move is a tap.
  await swipe(page, 60, 150)
  await swipe(page, 20)
  await expect(title(page)).toHaveText('ноябрь 2026')
  expect(asked.length, 'the year is already here').toBe(before)

  // The page has loaded one year. An older month is asked for, and nothing looks empty meanwhile.
  let answer
  const wait = new Promise((resolve) => (answer = resolve))
  let fail = true
  await page.route('**/api/history?from=2025-10-27*', async (route) => {
    await wait
    if (fail) return route.fulfill({ status: 503, json: { error: 'Сервер не ответил.' } })
    const entry = { id: 'old', type: 'workouts', date: '2025-11-05', name: 'Бег', minutes: 30 }
    return route.fulfill({ json: { types: ['workouts', 'meals'], entries: [entry] } })
  })
  for (let i = 0; i < 12; i++) await page.getByRole('button', { name: 'Предыдущий месяц' }).click()
  await expect(title(page)).toHaveText('ноябрь 2025')
  await expect(page.locator('.month-line')).toHaveText('Загружаю месяц…')
  await expect(page.getByRole('grid')).toHaveAttribute('aria-busy', 'true')
  await expect(day(page, /^Среда, 5 ноября$/)).toBeVisible()
  answer()
  await expect(page.locator('.calendar').getByRole('alert')).toHaveText('Сервер не ответил.')
  page.problems = page.problems.filter((text) => !text.includes('503'))
  fail = false
  await page.getByRole('button', { name: 'Повторить' }).click()
  await expect(page.locator('.month-line')).toHaveText('1 тренировка, записей о еде нет')
  await expect(page.locator('.squares .is-done')).toHaveText(['5'])
  await page.getByRole('button', { name: 'Сегодня', exact: true }).click()
  await expect(title(page)).toHaveText('декабрь 2026')
  await expect(page.locator('.day-summary')).toContainText('Среда, 23 декабря')
})

test('the arrow keys walk over the days and into the next month', async ({ page }) => {
  await signIn(page)
  await tab(page, 'Календарь')
  const now = day(page, /^Среда, 23 декабря/)
  await expect(page.locator('.squares [tabindex="0"]')).toHaveCount(1)
  await now.focus()
  for (const [key, name] of [
    ['ArrowLeft', /^Вторник, 22 декабря: тренировка была, 1 упражнение, калории 900 из 2.200/],
    ['ArrowUp', /^Вторник, 15 декабря: тренировка «Ноги» из плана сделана 16 декабря/],
    ['Home', /^Понедельник, 14 декабря/],
    ['End', /^Воскресенье, 20 декабря/],
    ['ArrowDown', /^Воскресенье, 27 декабря/],
    ['ArrowDown', /^Воскресенье, 3 января/],
    ['PageUp', /^Четверг, 3 декабря: тренировка была/],
  ]) {
    await page.keyboard.press(key)
    await expect(day(page, name), key).toBeFocused()
  }
  await page.keyboard.press('Enter')
  await expect(page.locator('.day-summary')).toContainText('Четверг, 3 декабря')
  await expect(page.locator('[aria-selected=true]')).toHaveText('3')
})

test('a shared diary shows only what was opened', async ({ page }) => {
  await signIn(page, { shared: ['workouts'] })
  await tab(page, 'План')
  await page.getByLabel('Чей дневник').selectOption({ label: 'Женя' })
  await expect(page.getByText('Только просмотр · Тренировки')).toBeVisible()
  // The plan is private, its neighbour opens instead and there is nothing to switch.
  await expect(menu(page).getByRole('button')).toHaveText(['День', 'Тренировки', 'Прогресс'])
  await expect(page.locator('.muscles')).toBeVisible()
  await expect(inside(page)).toHaveCount(0)
  await menu(page).getByRole('button', { name: 'Прогресс' }).click()
  await expect(inside(page).getByRole('button')).toHaveText(['Графики', 'Календарь'])
  await inside(page).getByRole('button', { name: 'Календарь' }).click()
  await expect(page.locator('.month-line')).toHaveText('6 тренировок')
  await expect(page.locator('.month-legend')).toHaveText('была')
  await expect(page.locator('.squares :is(.bars, .noted, .is-ahead, .is-missed)')).toHaveCount(0)
  await day(page, /^Вторник, 22 декабря: тренировка была, 1 упражнение$/).click()
  await expect(page.locator('.day-summary')).toContainText('Сделано 1: Приседания')
  await expect(page.locator('.day-summary')).not.toContainText(/ккал|Вес|Сон|Вода|Шаги|Не сделано/)
})

test('a day of rest has its own picture and a training has the bar', async ({ page }) => {
  await signIn(page)
  await expect(page.getByRole('heading', { name: 'День отдыха' })).toBeVisible()
  await expect(page.locator('.rest-day')).toBeVisible()
  await page.getByRole('button', { name: /^четверг, 24 декабря/ }).click()
  await expect(page.getByRole('heading', { name: 'Верх' })).toBeVisible()
  await expect(page.locator('.rest-day')).toHaveCount(0)
  await expect(page.locator('.week-bar')).toBeVisible()
})

test('two weeks are fourteen pictures, a tap shows the day', async ({ page }) => {
  await signIn(page)
  await tab(page, 'Прогресс')
  await inside(page).getByRole('button', { name: 'Графики' }).click()
  const card = page.locator('.daily')
  await expect(card.locator('.fortnight button')).toHaveCount(14)
  await expect(card.locator('.daily-now strong')).toHaveText(/^900$/)
  await card.getByRole('button', { name: /^12 декабря/ }).click()
  await expect(card.locator('.daily-now')).toContainText('12 декабря')
  await expect(card.locator('.daily-now strong')).toHaveText(/^1\s860$/)
  await card.getByLabel('Последние 14 дней').selectOption({ label: 'Вода, мл' })
  await expect(card.locator('.daily-now strong')).toHaveText(/^1\s750$/)
  // A day without a record cannot be chosen.
  await expect(card.getByRole('button', { name: /^12 декабря/ })).toBeDisabled()
  expect(await wide(page)).toBeLessThanOrEqual(0)
})

test('a day without a record starts from the last one and writes nothing by itself', async ({
  page,
}) => {
  const nights = ['19', '20', '21'].map((n, i) => ({
    ...{ id: 'night-' + n, type: 'sleep', date: '2026-12-' + n },
    hours: [6, 9, 7.25][i],
  }))
  await signIn(page, { entries: [...december, ...nights] })
  const add = async (name) => {
    await page.getByRole('button', { name: 'Добавить запись' }).click()
    await dialog(page).getByRole('button', { name, exact: true }).click()
  }
  await add('Вес')
  await expect(dialog(page).locator('.drag')).toContainText(/22 декабря было 71,5\sкг/)
  await expect(dialog(page).getByLabel('Вес, кг', { exact: true })).toHaveValue('')
  await dialog(page).getByRole('button', { name: 'Стрелка весов: меньше' }).click()
  await expect(dialog(page).getByLabel('Вес, кг', { exact: true })).toHaveValue('71,4')
  await expect(dialog(page).locator('.drag')).toContainText(/На 0,1\sкг меньше, чем 22 декабря/)
  await dialog(page).getByRole('button', { name: 'Отмена' }).click()

  // The middle night of 6, 9, 7:15 and 7:30.
  await add('Сон')
  await expect(dialog(page).getByLabel('Часы')).toHaveValue('')
  await dialog(page).getByRole('button', { name: 'Как обычно' }).click()
  await expect(dialog(page).getByLabel('Часы')).toHaveValue('7')
  await expect(dialog(page).getByLabel('Минуты')).toHaveValue('30')
  expect(await wide(page)).toBe(0)
})

test('an empty diary has a month without failures', async ({ page }) => {
  await signIn(page, { entries: [], own: {} })
  await tab(page, 'Календарь')
  await expect(page.locator('.month-line')).toHaveText('Тренировок и записей о еде нет')
  await expect(page.locator('.squares button')).toHaveCount(31)
  await expect(page.locator('.squares :is(svg, .bars, .noted)')).toHaveCount(0)
  await expect(page.locator('.day-summary')).toContainText('Еда не записана')
})

for (const width of [320, 360, 390])
  test(`the squares are large enough for a finger at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 640 })
    await signIn(page)
    for (const open of [() => tab(page, 'Календарь'), () => page.locator('button.date').click()]) {
      await open()
      const box = (await dialog(page).count()) ? dialog(page) : page.locator('main')
      await expect(box.locator('.squares .is-done').first()).toBeVisible()
      const cells = await box
        .locator('.squares > div > div')
        .evaluateAll((list) =>
          list.map((cell) => [cell.getBoundingClientRect().width, cell.getBoundingClientRect().height]),
        )
      expect(cells).toHaveLength(31)
      expect(Math.min(...cells.flat())).toBeGreaterThanOrEqual(44)
      // The legend keeps its one line.
      expect((await box.locator('.month-legend').boundingBox()).height).toBeLessThanOrEqual(20)
      expect(await wide(page)).toBeLessThanOrEqual(0)
    }
  })

test('a month of a full diary draws without a visible delay', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'only Chromium can pretend to be a slow phone')
  await signIn(page, { entries: full() })
  await tab(page, 'Календарь')
  await expect(page.locator('.squares .is-done').first()).toBeVisible()
  const client = await page.context().newCDPSession(page)
  await client.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  const times = []
  for (let i = 0; i < 9; i++)
    times.push(
      await page.evaluate(async () => {
        const started = performance.now()
        document.querySelector('[aria-label="Предыдущий месяц"]').click()
        await new Promise((done) => requestAnimationFrame(() => setTimeout(done)))
        return Math.round(performance.now() - started)
      }),
    )
  await expect(title(page)).toHaveText('март 2026')
  const middle = times.toSorted((a, b) => a - b)[4]
  console.log('month drawn on a four times slower processor, ms: ' + times.join(' '))
  expect(middle).toBeGreaterThan(0)
  expect(middle).toBeLessThan(200)
})

test('two people see their week on one road', async ({ page }) => {
  await signIn(page, { shared: ['workouts'] })
  const card = page.locator('.together')
  await expect(card).toContainText('Вдвоём 2 тренировки за неделю.')
  await expect(card.locator('.walker')).toHaveCount(2)
  // The road is about trainings only.
  await expect(card).not.toContainText(/ккал|кг/)
  await card.getByRole('button', { name: 'Открыть дневник: Женя, 1 тренировка на этой неделе' }).click()
  await expect(page.getByText('Только просмотр · Тренировки')).toBeVisible()
  await expect(card).toHaveCount(0)
})

test('without opened trainings there is no shared road', async ({ page }) => {
  await signIn(page, { shared: ['meals'] })
  await expect(page.locator('.steps-line')).toBeVisible()
  await expect(page.locator('.together')).toHaveCount(0)
})

test('a plan without weights has a pull-up bar with a band for every training', async ({ page }) => {
  const day = (...names) => ({
    name: 'Турник',
    lifts: names.map((name) => ({ name, sets: 3, reps: 8 })),
  })
  const week = [null, null, day('Подтягивания', 'Отжимания'), null, day('Планка'), null, null]
  await signIn(page, { own: { ...goals, week } })
  const ground = page.locator('.ground')
  await expect(ground.locator('.band')).toHaveCount(1)
  await expect(ground.locator('.ghost')).toHaveCount(2)
  await expect(ground.locator('.figure').first()).toBeVisible()
  await expect(page.locator('.hero .plate')).toHaveCount(0)
})
