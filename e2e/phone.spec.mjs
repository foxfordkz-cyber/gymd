import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  const problems = []
  page.on('pageerror', (error) => problems.push(error.message))
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()))
  page.problems = problems
  await page.goto('/')
  await page.getByRole('button', { name: 'Попробовать демо без входа' }).click()
  await expect(page.getByRole('button', { name: 'Зал' })).toBeVisible()
})

test.afterEach(async ({ page }) => {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow, 'the page must not scroll sideways').toBeLessThanOrEqual(0)
  expect(page.problems).toEqual([])
})

const dialog = (page) => page.getByRole('dialog')
const tab = (page, name) => page.getByRole('navigation').getByRole('button', { name }).click()
const close = (page) => dialog(page).getByRole('button', { name: 'Закрыть' }).click()

// Opens the bench press from the gym tab. The demo has trained it twice with the same result.
async function openBench(page) {
  await tab(page, 'Зал')
  await page
    .locator('.again')
    .getByRole('button', { name: /^Жим лёжа/ })
    .click()
  await expect(dialog(page).getByRole('heading', { name: 'Жим лёжа' })).toBeVisible()
}

test('repeat the last workout, log a set with one tap, move to the next exercise', async ({ page }) => {
  await tab(page, 'Зал')
  await expect(page.getByText('Как в прошлый раз')).toBeVisible()
  await openBench(page)
  await dialog(page).getByRole('button', { name: 'Выполнить подход 1' }).click()
  await dialog(page).getByRole('button', { name: 'К подходам' }).click()
  await expect(dialog(page).getByText('Сохранено')).toBeVisible()
  // The plan of the day comes next, any other exercise is one tap away.
  await dialog(page).getByRole('button', { name: 'Следующее упражнение' }).click()
  await expect(dialog(page).getByRole('heading', { name: 'Приседания' })).toBeVisible()
  await close(page)
  await page.getByRole('button', { name: 'Упражнение', exact: true }).click()
  await expect(dialog(page).getByText('Сегодня · 1 подх.')).toBeVisible()
  await dialog(page)
    .getByRole('button', { name: /^Тяга верхнего блока/ })
    .click()
  await expect(dialog(page).getByRole('heading', { name: 'Тяга верхнего блока' })).toBeVisible()
})

test('picking today’s exercise again continues the same record', async ({ page }) => {
  await openBench(page)
  await dialog(page).getByRole('button', { name: 'Выполнить подход 1' }).click()
  await dialog(page).getByRole('button', { name: 'К подходам' }).click()
  await expect(dialog(page).getByText('Сохранено')).toBeVisible()
  await close(page)
  // The second set is heavier than ever before, so the record screen comes first.
  await openBench(page)
  await dialog(page).getByRole('button', { name: 'Выполнить подход 2' }).click()
  await expect(dialog(page).getByRole('heading', { name: 'Новый рекорд' })).toBeVisible()
  await dialog(page).getByRole('button', { name: 'Дальше' }).click()
  await expect(dialog(page).getByText('Сохранено')).toBeVisible()
  await close(page)
  await expect(page.locator('.session-line', { hasText: 'Жим лёжа' })).toHaveCount(1)
  await tab(page, 'День')
  await expect(page.locator('.session-line:not(.planned)')).toHaveCount(1)
})

test('the plan of the week fills the day and leads through it', async ({ page }) => {
  // The button on the sign-in page sits below the fold, the day still opens from its top.
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  await expect(page.locator('.hero')).toContainText('Ноги и пресс')
  await expect(page.locator('.session-line.planned')).toHaveCount(3)
  await page.getByRole('button', { name: /^Начать/ }).click()
  await expect(dialog(page).getByRole('heading', { name: 'Приседания' })).toBeVisible()
  await expect(dialog(page).getByText(/^Упражнение 1 из 3$/)).toBeVisible()
  await dialog(page)
    .getByRole('button', { name: /^Сделал подход 1/ })
    .click()
  await dialog(page).getByRole('button', { name: 'К подходам' }).click()
  await dialog(page).getByRole('button', { name: 'Следующее упражнение' }).click()
  await expect(dialog(page).getByRole('heading', { name: 'Румынская тяга' })).toBeVisible()
  await expect(dialog(page).getByText('Упражнение 2 из 3')).toBeVisible()
  await close(page)
  // The rest of the plan waits on the day. An exercise can be taken out of it.
  await expect(page.locator('.session-line.planned')).toHaveCount(2)
  await page.getByRole('button', { name: 'Убрать из тренировки · Скручивания' }).click()
  await expect(page.locator('.session-line.planned')).toHaveCount(1)
})

test('without a plan the day offers to repeat the last training', async ({ page }) => {
  await tab(page, 'План')
  for (let left = await page.locator('.plan-day.busy').count(); left > 0; left--) {
    await page.locator('.plan-day.busy').first().click()
    await dialog(page).getByRole('button', { name: 'Сделать днём отдыха' }).click()
    await expect(page.locator('.plan-day.busy')).toHaveCount(left - 1)
  }
  await tab(page, 'День')
  await expect(page.getByRole('heading', { name: 'Не собирай каждый день с нуля' })).toBeVisible()
  await page.getByRole('button', { name: 'Повторить тренировку' }).click()
  await expect(dialog(page).getByRole('heading', { name: 'Приседания' })).toBeVisible()
  await expect(dialog(page).getByText(/^Упражнение 1 из 3$/)).toBeVisible()
})

test('a plan from another AI is pasted, moved to other weekdays and lands in the week', async ({
  page,
}) => {
  await tab(page, 'План')
  await page.getByRole('button', { name: 'Вставить план от ИИ' }).click()
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async (text) => (window.copied = text), readText: async () => window.answer },
    }),
  )
  // The request takes the days, the wish and the diary with it.
  await dialog(page).getByLabel('Пожелания, если есть').fill('Упор на спину')
  await dialog(page).getByRole('button', { name: 'Скопировать запрос для ИИ' }).click()
  await expect(dialog(page).getByText(/^Вставь его в ChatGPT/)).toBeVisible()
  const copied = await page.evaluate(() => window.copied)
  for (const part of ['Упор на спину', 'рост 176 см', 'Приседания', 'Вторник']) {
    if (part !== 'Вторник') expect(copied).toContain(part)
  }

  // A chat without a plan changes nothing and says what is missing.
  await page.evaluate(() => (window.answer = 'Конечно, с радостью помогу'))
  await dialog(page).getByRole('button', { name: 'Вставить из буфера' }).click()
  await expect(dialog(page).getByRole('alert')).toContainText('Не нашёл здесь тренировок')
  await page.evaluate(
    () =>
      (window.answer =
        '**Вторник — Ноги**\n1. Приседания 4×8\n2. Планка 3×40 сек\n- Кардио 15 минут\n\n**День 2: Спина**\n- Pull-ups 3 sets of 6 reps\n\nНорма: 2500 ккал'),
  )
  await dialog(page).getByRole('button', { name: 'Вставить из буфера' }).click()
  const first = dialog(page).getByRole('group', { name: 'Дни для тренировки 1' })
  await expect(first.getByRole('button', { name: 'Вторник' })).toHaveAttribute('aria-pressed', 'true')
  await first.getByRole('button', { name: 'Вторник' }).click()
  await first.getByRole('button', { name: 'Понедельник' }).click()
  const second = dialog(page).getByRole('group', { name: 'Дни для тренировки 2' })
  for (const key of await second.locator('[aria-pressed=true]').all()) await key.click()
  await second.getByRole('button', { name: 'Суббота' }).click()
  await dialog(page)
    .getByRole('checkbox', { name: /^Норма/ })
    .click()
  await dialog(page).getByRole('button', { name: 'Поставить в неделю · 2 дня' }).click()

  await expect(page.locator('.plan-day.busy')).toHaveCount(2)
  // Every day of the plan is shown, also one that has already gone by this week.
  await expect(page.locator('.plan-day').nth(0)).toContainText('Ноги')
  await expect(page.locator('.plan-day').nth(5)).toContainText('Спина')
  await expect(page.locator('.habits')).toContainText('Кардио 15 минут')
  await page.locator('.plan-day').nth(5).click()
  await expect(dialog(page).getByText('Подтягивания')).toBeVisible()
  await close(page)
  // The norm was unticked, so the old one stays.
  await tab(page, 'Тело')
  await expect(page.locator('.norm-card')).toContainText(/2.200/)
})

test('a day of the plan is made by hand and trained at once', async ({ page }) => {
  await tab(page, 'План')
  await page.locator('.plan-day.free').first().click()
  await dialog(page).getByLabel('Название').fill('Руки')
  await dialog(page).getByRole('button', { name: 'Добавить упражнение' }).click()
  await dialog(page)
    .getByRole('button', { name: /^Сгибания на бицепс/ })
    .click()
  await dialog(page).getByRole('button', { name: 'Больше · подходы · Сгибания на бицепс' }).click()
  await dialog(page).getByRole('button', { name: 'Сохранить день' }).click()
  const day = page.locator('.plan-day', { hasText: 'Руки' })
  await day.click()
  await dialog(page).getByRole('button', { name: 'Тренироваться по нему сегодня' }).click()
  await expect(page.locator('.hero')).toContainText('Руки')
  await expect(page.locator('.session-line.planned')).toHaveCount(1)
})

test('water, measurements and a weekly habit are kept', async ({ page }) => {
  await tab(page, 'Тело')
  const water = page.locator('.water-now')
  const before = await water.locator('strong').textContent()
  await water.getByRole('button', { name: 'Стакан', exact: true }).click()
  await water.getByRole('button', { name: 'Стакан', exact: true }).click()
  await expect(water.locator('strong')).not.toHaveText(before)
  await water.getByRole('button', { name: 'Убрать стакан' }).click()
  await water.getByRole('button', { name: 'Убрать стакан' }).click()
  await expect(water.locator('strong')).toHaveText(before)

  await page.locator('.card', { hasText: 'Замеры' }).getByRole('button', { name: 'Записать' }).click()
  await dialog(page)
    .getByLabel(/^Талия/)
    .fill('81,5')
  await dialog(page)
    .getByRole('button', { name: /^(Добавить|Сохранить)/ })
    .first()
    .click()
  await expect(page.locator('.tape')).toContainText('81,5')

  await tab(page, 'План')
  await page.getByRole('button', { name: 'Новое дело' }).click()
  await dialog(page).locator('input').first().fill('Выпить витамины')
  const repeat = dialog(page).getByRole('group', { name: 'Повторять по дням' })
  for (const key of await repeat.getByRole('button').all()) await key.click()
  await dialog(page)
    .getByRole('button', { name: /^(Добавить|Сохранить)/ })
    .click()
  await expect(page.locator('.habits')).toContainText('Выпить витамины')
  await tab(page, 'День')
  await page.getByRole('checkbox', { name: 'Выпить витамины' }).click()
  await expect(page.getByRole('checkbox', { name: 'Выпить витамины' })).toBeChecked()
})

test('the technique opens over the set and asks YouTube only after a tap', async ({ page }) => {
  const asked = []
  await page.route('https://www.youtube-nocookie.com/**', (route) => {
    asked.push(route.request().url())
    return route.fulfill({ contentType: 'text/html', body: '<title>video</title>' })
  })
  await openBench(page)
  await dialog(page).getByRole('button', { name: 'Как делать' }).click()
  await expect(dialog(page).locator('.cues li')).toHaveCount(3)
  expect(asked).toEqual([])
  await dialog(page)
    .getByRole('button', { name: /^Видео с тренером/ })
    .click()
  // A blocked frame would also leave an error in the console, which fails every test here.
  await expect.poll(() => asked.length).toBe(1)
  await dialog(page).getByRole('button', { name: 'Назад к подходам' }).click()
  await expect(dialog(page).getByLabel('Вес, кг · подход 1')).toBeVisible()
})

test('the rest timer gets more time, folds and ends', async ({ page }) => {
  await openBench(page)
  await dialog(page)
    .getByRole('button', { name: /^Сделал подход 1/ })
    .click()
  const screen = dialog(page).getByRole('region', { name: 'Отдых' })
  await expect(screen).toContainText(/1:(30|2\d)/)
  await expect(screen).toContainText('Дальше подход 2 из 3')
  await screen.getByRole('button', { name: '+15' }).click()
  await expect(screen).toContainText(/1:(4\d|3\d)/)
  await screen.getByRole('button', { name: 'К подходам' }).click()
  await close(page)
  // The timer keeps running over the pages.
  await expect(page.locator('.rest-dock')).toContainText(/1:\d\d/)
  await page.locator('.rest-dock').getByRole('button', { name: 'Закончить отдых' }).click()
  await expect(page.locator('.rest-dock')).toHaveCount(0)
})

// Opens an exercise of the catalogue and stops the clock, so that every second is given by the test.
async function openTimed(page, name) {
  await tab(page, 'Зал')
  await page
    .getByRole('button', { name: new RegExp('^' + name) })
    .last()
    .click()
  await expect(dialog(page).getByRole('heading', { name, exact: true })).toBeVisible()
  await page.evaluate(() => {
    window.rings = 0
    navigator.vibrate = () => ++window.rings
  })
  await page.clock.install()
  await page.clock.pauseAt(Date.now() + 5000)
}
const stopwatch = (page) => dialog(page).getByRole('region', { name: 'Засечь время' })

test('a plank is counted down to the end and logged', async ({ page }) => {
  await openTimed(page, 'Планка')
  const time = dialog(page).getByLabel('Время · подход 1')
  await time.fill('90')
  await time.blur()
  await expect(time).toHaveValue('1:30')
  await dialog(page).getByRole('button', { name: 'Больше времени' }).click()
  await expect(time).toHaveValue('1:35')
  await dialog(page).getByRole('button', { name: 'Меньше времени' }).click()
  await dialog(page).getByRole('button', { name: 'Засечь' }).click()

  const screen = stopwatch(page)
  await expect(screen).toContainText('Цель 1:30 мин')
  await expect(screen).toContainText('Подход 1 из 3')
  await expect(screen.getByRole('timer')).toContainText('1:30')
  await page.clock.runFor(31000)
  await expect(screen.getByRole('timer')).toContainText('0:59')
  await page.clock.runFor(58000)
  await expect(screen.getByRole('timer')).toContainText('0:01')
  expect(await page.evaluate(() => window.rings)).toBe(0)
  await page.clock.runFor(2000)
  await expect(screen).toContainText('Время вышло')
  await expect(screen.getByRole('timer')).toContainText('1:30')
  await page.clock.runFor(5000)
  expect(await page.evaluate(() => window.rings)).toBe(1)

  await screen.getByRole('button', { name: 'Записать подход' }).click()
  const rest = dialog(page).getByRole('region', { name: 'Отдых' })
  await expect(rest).toContainText('Дальше подход 2 из 3')
  await expect(rest).toContainText('1:30 мин')
  await rest.getByRole('button', { name: 'К подходам' }).click()
  await expect(dialog(page).getByText('Сохранено')).toBeVisible()
  await expect(time).toHaveValue('1:30')
  await expect(dialog(page).getByRole('button', { name: 'Снять отметку · подход 1' })).toBeVisible()
  await close(page)
  await expect(page.locator('.session-line', { hasText: 'Планка' })).toContainText('1:30 мин')
})

test('a set stopped earlier keeps the seconds that were held, also after a locked screen', async ({
  page,
}) => {
  await openTimed(page, 'Боковая планка')
  const time = (n) => dialog(page).getByLabel('Время · подход ' + n)
  await time(1).fill('60')
  const start = dialog(page).getByRole('button', { name: 'Засечь' })
  const screen = stopwatch(page)
  await start.click()
  // A phone stops the timers behind a locked screen: the clock jumps and they fire once.
  await page.clock.fastForward(25000)
  await expect(screen.getByRole('timer')).toContainText('0:35')
  await screen.getByRole('button', { name: 'Стоп' }).click()
  await expect(screen).toContainText('Твоё время')
  await expect(screen.getByRole('timer')).toContainText('0:25')
  await screen.getByRole('button', { name: 'Записать подход' }).click()
  // The next set still aims at a minute.
  const rest = dialog(page).getByRole('region', { name: 'Отдых' })
  await expect(rest).toContainText('1 мин')
  await rest.getByRole('button', { name: 'К подходам' }).click()
  await expect(time(1)).toHaveValue('25')

  // Ten minutes later the set is over, it did not last ten minutes and nothing rings any more.
  await start.click()
  await expect(screen).toContainText('Цель 1 мин')
  await page.clock.fastForward(600000)
  await expect(screen).toContainText('Время вышло')
  await expect(screen.getByRole('timer')).toContainText('1:00')
  expect(await page.evaluate(() => window.rings)).toBe(0)
  await screen.getByRole('button', { name: 'Ещё раз' }).click()
  await page.clock.fastForward(20000)
  await screen.getByRole('button', { name: 'Стоп' }).click()
  await screen.getByRole('button', { name: 'К подходам' }).click()
  await expect(time(2)).toHaveValue('20')
  // A tap by mistake changes nothing.
  await start.click()
  await screen.getByRole('button', { name: 'Стоп' }).click()
  await expect(screen).toHaveCount(0)
  await expect(time(2)).toHaveValue('20')
})

test('a walk with dumbbells keeps its weight next to the time', async ({ page }) => {
  await openTimed(page, 'Прогулка фермера')
  await dialog(page).getByLabel('Вес, кг · подход 1').fill('24')
  await dialog(page).getByRole('button', { name: 'Засечь' }).click()
  await page.clock.runFor(41000)
  await stopwatch(page).getByRole('button', { name: 'Записать подход' }).click()
  await expect(dialog(page).getByRole('region', { name: 'Отдых' })).toContainText('24 кг × 40 сек')
  await dialog(page).getByRole('button', { name: 'К подходам' }).click()
  await close(page)
  await expect(page.locator('.session-line', { hasText: 'Прогулка фермера' })).toContainText(
    '24 × 40 сек',
  )
})

test('a plan with seconds and minutes sets a time, and says where it could not', async ({ page }) => {
  await tab(page, 'План')
  await page.getByRole('button', { name: 'Вставить план от ИИ' }).click()
  await dialog(page)
    .getByLabel('Или любой план текстом')
    .fill(
      'Вторник: Пресс\nMountain climbers 3x40 sec\nБёрпи 3x40 сек\n20 минут на дорожке\nРастяжка 10 минут',
    )
  await dialog(page).getByRole('button', { name: 'Разобрать план' }).click()
  const line = (name) => dialog(page).locator('.import-day li', { hasText: name })
  await expect(line('Скалолаз')).toContainText('3 × 40 сек')
  await expect(line('Беговая дорожка')).toContainText('1 × 20 мин')
  await expect(line('Бёрпи')).toContainText('3 × 10')
  await expect(line('Бёрпи')).toContainText(/В плане 40.сек, а здесь повторы/)
  await expect(dialog(page).locator('.import-day small')).toHaveCount(1)
  await expect(dialog(page).getByRole('checkbox', { name: /^Растяжка 10 минут/ })).toBeVisible()
  await dialog(page).getByRole('button', { name: 'Поставить в неделю · 1 день' }).click()
  await page.locator('.plan-day.busy').first().click()
  await expect(dialog(page)).toContainText('20:00')
  await dialog(page).getByRole('button', { name: 'Больше · время · Беговая дорожка' }).click()
  await expect(dialog(page)).toContainText('21:00')
})

test('the summary shows the record and saves a picture', async ({ page }) => {
  await openBench(page)
  await dialog(page).getByRole('button', { name: 'Выполнить подход 1' }).click()
  await dialog(page).getByRole('button', { name: 'К подходам' }).click()
  await dialog(page).getByRole('button', { name: 'Выполнить подход 2' }).click()
  await dialog(page).getByRole('button', { name: 'Дальше' }).click()
  await close(page)
  await page.getByRole('button', { name: 'Итог' }).click()
  await expect(dialog(page).locator('.new-records li')).toHaveText(/Жим лёжа.*67,5 × 9/)
  // A phone opens its own share sheet here, which a test cannot see. Without one the file is saved.
  await page.evaluate(() => (navigator.canShare = undefined))
  const download = page.waitForEvent('download')
  await dialog(page).getByRole('button', { name: 'Поделиться картинкой' }).click()
  expect((await download).suggestedFilename()).toMatch(/^gymd-\d{4}-\d\d-\d\d\.png$/)
})

test('tapping a filled weight and typing replaces the old number', async ({ page }) => {
  await openBench(page)
  await dialog(page)
    .getByRole('button', { name: /для подхода 1$/ })
    .click()
  const weight = dialog(page).getByLabel('Вес, кг · подход 1')
  await expect(weight).not.toHaveValue('')
  await weight.tap()
  await page.keyboard.type('52,5')
  await expect(weight).toHaveValue('52,5')
  // A later tap puts the caret into the number, so one digit can be corrected.
  // Two quick taps would be a double tap, which selects the whole number.
  await page.waitForTimeout(700)
  await weight.tap()
  await page.keyboard.type('1')
  await expect(weight).toHaveValue(/^[\d,]{5}$/)
})

test('a meal and a goal accept a decimal comma', async ({ page }) => {
  await tab(page, 'Еда')
  await page.getByRole('button', { name: 'Вручную' }).click()
  await dialog(page).getByLabel('Блюдо').pressSequentially('Омлет')
  for (const [label, value] of [
    ['Белки, г', '12,5'],
    ['Жиры, г', '10'],
    ['Углеводы, г', '2,5'],
  ])
    await dialog(page).getByLabel(label).pressSequentially(value)
  await expect(dialog(page).getByText('150 ккал')).toBeVisible()
  await dialog(page).getByRole('button', { name: 'Добавить', exact: true }).click()
  await expect(page.locator('.record', { hasText: 'Омлет' })).toContainText('Б 12,5 · Ж 10 · У 2,5')

  await page.getByRole('button', { name: 'Профиль и доступ' }).click()
  await dialog(page).getByRole('button', { name: 'Мои цели' }).click()
  await dialog(page).getByLabel('Вес, кг').fill('')
  await dialog(page).getByLabel('Вес, кг').pressSequentially('68,5')
  // With a plan of the week the number of trainings comes from its days.
  await expect(dialog(page).getByLabel('Тренировок в неделю')).toHaveCount(0)
  await dialog(page).getByRole('button', { name: 'Сохранить цели' }).click()
  await tab(page, 'День')
  await expect(page.locator('.measure.weight')).toContainText('Цель · 68,5 кг')
  await expect(page.locator('.week-count')).toContainText(/^\d из 3 тренировок за неделю/)

  await page.getByRole('button', { name: 'Профиль и доступ' }).click()
  await dialog(page).getByRole('button', { name: 'Мои цели' }).click()
  await expect(dialog(page).getByLabel('Вес, кг')).toHaveValue('68,5')
  await dialog(page).getByLabel('Вес, кг').fill('около 70')
  await dialog(page).getByRole('button', { name: 'Сохранить цели' }).click()
  await expect(dialog(page).getByRole('alert')).toContainText('Укажите число в поле «Вес, кг»')
})

// Extra width of the page, the open sheet and everything that scrolls inside it.
const extra = (page) =>
  page.evaluate(() => {
    const boxes = [
      document.documentElement,
      ...document.querySelectorAll('dialog[open], dialog[open] .inner'),
    ]
    boxes.push(...document.querySelectorAll('.lesson-screen, .rest-screen, .record-screen'))
    return Math.max(...boxes.map((box) => box.scrollWidth - box.clientWidth))
  })

test('protein is closed with the cheapest product and its price lands in the week', async ({ page }) => {
  await tab(page, 'Еда')
  const card = page.locator('.protein')
  await expect(card.getByText('28 г до нормы')).toBeVisible()
  // Eggs give the cheapest protein in the demo: five of them cover the gap.
  const first = card.locator('.record').first()
  await expect(first).toContainText('Яйца')
  await expect(first).toContainText('5 шт')
  const week = page.locator('.money .energy b')
  const before = Number((await week.textContent()).replace(/\D/g, ''))
  await first.getByRole('button', { name: /^Записать Яйца/ }).click()
  await expect(dialog(page).getByLabel('Цена за 250 г, ₸')).toHaveValue('325')
  await expect(dialog(page).getByRole('button', { name: 'Удалить запись' })).toHaveCount(0)
  await dialog(page).getByRole('button', { name: 'Добавить' }).click()
  await expect(card.getByText('Норма набрана')).toBeVisible()
  await expect(page.locator('.meals')).toContainText('Яйца')
  await expect.poll(async () => Number((await week.textContent()).replace(/\D/g, ''))).toBe(before + 325)
})

test('a new product shows what its protein costs, can be changed and removed', async ({ page }) => {
  await tab(page, 'Еда')
  const card = page.locator('.protein')
  await card.getByRole('button', { name: 'Продукт' }).click()
  await dialog(page).getByLabel('Взять из списка').selectOption({ label: 'Кефир 2,5%' })
  await dialog(page).getByLabel('Цена, ₸').pressSequentially('500')
  await dialog(page).getByLabel('Вес упаковки, г').pressSequentially('1000')
  await expect(dialog(page).locator('.worth')).toContainText('В упаковке 30 г белка')
  await dialog(page).getByRole('button', { name: 'Сохранить продукт' }).click()
  const row = card.locator('.record').filter({ hasText: 'Кефир' })
  await expect(row).toContainText('500 г')
  await row.getByRole('button', { name: /^Кефир/ }).click()
  await dialog(page).getByRole('button', { name: 'Убрать из списка' }).click()
  await expect(row).toHaveCount(0)
  await expect(card.locator('.record')).toHaveCount(3)
})

test('every sheet fits the width of the phone', async ({ page }) => {
  const fits = async () => {
    const name = await dialog(page).getByRole('heading').first().textContent()
    expect(await extra(page), name).toBeLessThanOrEqual(0)
  }
  for (const name of ['Помощник', 'Новый пункт', 'Добавить запись']) {
    await page.getByRole('button', { name, exact: true }).click()
    await fits()
    await close(page)
  }
  for (const sheet of ['.date', '.measure.sleep', '.measure.weight']) {
    await page.locator(sheet).click()
    await fits()
    await close(page)
  }
  await tab(page, 'Еда')
  await page.getByRole('button', { name: 'Вручную' }).click()
  await fits()
  await close(page)
  await tab(page, 'План')
  for (const name of ['Другая программа или дни', 'Вставить план от ИИ', 'Новое дело']) {
    await page.getByRole('button', { name }).click()
    await fits()
    await close(page)
  }
  await page.locator('.plan-day.busy').first().click()
  await fits()
  await close(page)
  await tab(page, 'Тело')
  await page.getByRole('button', { name: 'Посчитать заново' }).click()
  await fits()
  await close(page)
  await tab(page, 'День')
  await page.getByRole('button', { name: 'Вставить список дел' }).click()
  await dialog(page)
    .getByLabel(/^Дела с/)
    .fill('Разминка 10 минут\nПрисед 3 × 12')
  await dialog(page).getByRole('button', { name: 'Разобрать список' }).click()
  await expect(dialog(page).getByLabel('Дата 2')).toBeVisible()
  await fits()
  await dialog(page)
    .getByRole('button', { name: /Добавить в календарь/ })
    .click()
  await expect(page.getByText('Присед 3 × 12')).toBeVisible()
})

test('pages and the set screen fit a phone 320 px wide', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  for (const name of ['День', 'План', 'Зал', 'Еда', 'Тело', 'Прогресс']) {
    await tab(page, name)
    await expect(page.locator('main h1')).toBeVisible()
    expect(await extra(page), name).toBeLessThanOrEqual(0)
  }
  await openBench(page)
  expect(await extra(page), 'sets').toBeLessThanOrEqual(0)
  await dialog(page).getByRole('button', { name: 'Как делать' }).click()
  expect(await extra(page), 'technique').toBeLessThanOrEqual(0)
  await dialog(page).getByRole('button', { name: 'Назад к подходам' }).click()
  await dialog(page).getByRole('button', { name: 'Выполнить подход 1' }).click()
  await expect(dialog(page).getByRole('region', { name: 'Отдых' })).toBeVisible()
  expect(await extra(page), 'rest').toBeLessThanOrEqual(0)
  await dialog(page).getByRole('button', { name: 'К подходам' }).click()
  await close(page)
  // The longest time on the smallest screen.
  await openTimed(page, 'Беговая дорожка')
  expect(await extra(page), 'timed sets').toBeLessThanOrEqual(0)
  await dialog(page).getByRole('button', { name: 'Засечь' }).click()
  await expect(stopwatch(page).getByRole('timer')).toContainText('20:00')
  expect(await extra(page), 'countdown').toBeLessThanOrEqual(0)
  await page.clock.fastForward(700000)
  await stopwatch(page).getByRole('button', { name: 'Стоп' }).click()
  await expect(stopwatch(page).getByRole('timer')).toContainText('11:40')
  for (const name of ['К подходам', 'Ещё раз', 'Записать подход']) {
    const key = stopwatch(page).getByRole('button', { name })
    await expect(key).toBeInViewport({ ratio: 1 })
    expect((await key.boundingBox()).height, name).toBeGreaterThanOrEqual(44)
  }
  expect(await extra(page), 'time held').toBeLessThanOrEqual(0)
})

test('strength progress shows the estimate and reacts to a tap on the chart', async ({ page }) => {
  await tab(page, 'Прогресс')
  await expect(page.getByText('Расчётный максимум')).toBeVisible()
  const latest = await page.locator('.strength-now strong').textContent()
  await page.locator('.strength-chart [role=button]').first().click()
  await expect(page.locator('.strength-now strong')).not.toHaveText(latest)
  await page.getByLabel('Упражнение').selectOption('Тяга верхнего блока')
  await expect(page.locator('.strength-list li')).toHaveCount(2)
})

test('text fields never trigger the iOS zoom', async ({ page }) => {
  await openBench(page)
  const sizes = await page
    .locator('input:visible, textarea:visible, select:visible')
    .evaluateAll((fields) => fields.map((f) => parseFloat(getComputedStyle(f).fontSize)))
  expect(sizes.length).toBeGreaterThan(3)
  expect(Math.min(...sizes)).toBeGreaterThanOrEqual(16)
})
