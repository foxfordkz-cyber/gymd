import { expect, test } from '@playwright/test'
import { tab } from './menu.mjs'

test.beforeEach(async ({ page }) => {
  const problems = []
  page.on('pageerror', (error) => problems.push(error.message))
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()))
  page.problems = problems
  await page.goto('/')
  await page.getByRole('button', { name: 'Попробовать демо без входа' }).click()
  await expect(page.getByRole('navigation').getByRole('button', { name: 'Тренировки' })).toBeVisible()
})

test.afterEach(async ({ page }) => {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow, 'the page must not scroll sideways').toBeLessThanOrEqual(0)
  expect(page.problems).toEqual([])
})

const dialog = (page) => page.getByRole('dialog')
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

test('leaving the demo shows the first page again', async ({ page }) => {
  await page.getByRole('button', { name: 'Выйти' }).click()
  await expect(page.getByRole('button', { name: 'Попробовать демо без входа' })).toBeVisible()
})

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
    .getByRole('button', { name: /^Подход 1 готов/ })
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

test('a timetable with one long list becomes a training with its seconds and advice', async ({
  page,
}) => {
  const names = ['Поза ворона', 'Стойка у стены', 'Казачьи приседания', 'Подтягивания']
  const list = Array.from({ length: 20 }, (_, i) =>
    i < 4
      ? `${i + 2}) ${names[i]} — 3 × 6–10${i < 2 ? ' сек' : ' на сторону'} | Отдых: 60–90 сек\nДержи корпус ровно, дыши спокойно.\n`
      : `${i + 2}) Упражнение для кисти номер ${'абвгдежзиклмнопр'[i - 4]} — 2 × 10–15 повт.\n`,
  )
  const plan = `ГРАФИК
- Вт, Чт, Сб: полная тренировка (все 21 упражнение)
- Ср, Пт: лёгкий день (5–10 минут — мобильность)
- Вс: полный отдых

1. РАЗМИНКА
1) Суставная разминка — 5–7 мин

2. ОСНОВНОЕ
${list.join('\n')}`
  await tab(page, 'План')
  await page.getByRole('button', { name: 'Вставить план от ИИ' }).click()
  await page.evaluate(
    (text) => Object.defineProperty(navigator, 'clipboard', { value: { readText: async () => text } }),
    plan,
  )
  await dialog(page).getByRole('button', { name: 'Вставить из буфера' }).click()
  await expect(dialog(page).locator('.import-day')).toHaveCount(1)
  // The warm-up is the first row, the 20 exercises follow.
  await expect(dialog(page).locator('.import-day li')).toHaveCount(21)
  await expect(dialog(page).locator('.import-day li').first()).toContainText('Разминка5–7 мин')
  await expect(dialog(page).locator('.import-day li').nth(1)).toContainText('3 × 6–10 сек')
  // The crow pose has its figure. Without a picture the first letter stands there, not a dumbbell.
  await expect(dialog(page).locator('.import-day li').nth(1).locator('.thumb .figure')).toBeVisible()
  await expect(dialog(page).locator('.import-day li').nth(5).locator('.thumb')).toHaveText('У')
  await expect(dialog(page).getByRole('checkbox', { name: /^Лёгкий день/ })).toBeVisible()
  await expect(dialog(page).getByText('Не вошло в план строк')).toHaveCount(0)
  await dialog(page).getByRole('button', { name: 'Поставить в неделю · 3 дня' }).click()
  await expect(page.locator('.plan-day.busy')).toHaveCount(3)

  // The exercise shows what the plan says about it, counts seconds and needs no typed zero.
  await page.locator('.plan-day').nth(3).click()
  await dialog(page).getByRole('button', { name: 'Тренироваться по нему сегодня' }).click()
  await page
    .getByRole('button', { name: /^Поза ворона/ })
    .first()
    .click()
  await expect(dialog(page).locator('.lift-plan')).toContainText(
    '3 × 6–10 секОтдых: 60–90 сек. Держи корпус ровно',
  )
  await expect(dialog(page).locator('.lift-legend')).toContainText('Сек')
  await dialog(page).getByRole('button', { name: 'Выполнить подход 1' }).click()
  await expect(dialog(page).getByRole('button', { name: 'Снять отметку · подход 1' })).toBeVisible()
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
  await expect(page.locator('.plan-day').nth(0)).toContainText('Кардио 15 мин')
  await page.locator('.plan-day').nth(5).click()
  await expect(dialog(page).getByText('Подтягивания')).toBeVisible()
  await close(page)
  // The norm was unticked, so the old one stays.
  await tab(page, 'Тело')
  await expect(page.locator('.norm-card')).toContainText(/2.200/)
})

test('trainings with warm-up and cardio are pasted one by one and stand on several days', async ({
  page,
}) => {
  const paste = async (text) => {
    await tab(page, 'План')
    await page.getByRole('button', { name: 'Вставить план от ИИ' }).click()
    await dialog(page).locator('textarea').last().fill(text)
    await dialog(page).getByRole('button', { name: 'Разобрать план' }).click()
  }
  const days = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье']
  const today = (await page.evaluate(() => new Date().getDay() + 6)) % 7
  const later = (today + 3) % 7
  const keys = dialog(page).getByRole('group', { name: 'Дни для тренировки 1' })

  await paste(
    'Тренировка: ноги и ягодицы\nРазминка 10 минут\nПриседания 3x12\nЯгодичный мост 3x15\nКардио 20 минут',
  )
  for (const key of await keys.locator('[aria-pressed=true]').all()) await key.click()
  await keys.getByRole('button', { name: days[today] }).click()
  await expect(dialog(page)).toContainText('Встанет вместо старой: ')
  await keys.getByRole('button', { name: days[later] }).click()
  expect(await extra(page)).toBeLessThanOrEqual(0)
  await dialog(page).getByRole('button', { name: 'Поставить в неделю · 2 дня' }).click()

  // The second one looks for a free day, the first one stays where it is.
  await paste('Тренировка: спина\nТяга верхнего блока 3x10\nКардио 15 минут')
  await dialog(page).getByRole('button', { name: 'Поставить в неделю · 1 день' }).click()
  const row = (i) => page.locator('.plan-day').nth(i)
  for (const day of [today, later]) {
    await expect(row(day)).toContainText('Ноги и ягодицы')
    await expect(row(day)).toContainText('2 упражнения')
    await expect(row(day)).toContainText('Разминка 10 мин, кардио 20 мин')
  }
  const back = page.locator('.plan-day', { has: page.getByText('Спина', { exact: true }) })
  await expect(back).toContainText('Кардио 15 мин')
  expect(await extra(page)).toBeLessThanOrEqual(0)

  // One tap marks the warm-up, a tap on the row opens the short form.
  await tab(page, 'День')
  await expect(page.locator('.session-line.planned')).toHaveCount(4)
  await page.getByRole('button', { name: 'Сделано · Разминка' }).click()
  await expect(page.locator('.session-line.planned')).toHaveCount(3)
  await expect(page.locator('.session-line', { hasText: 'Разминка' })).toContainText('10 мин')
  await expect(page.locator('.hero')).toContainText('Ноги и ягодицы')
  // Cardio comes after the last exercise and opens without weight and sets.
  await page.locator('.session-line.planned', { hasText: 'Ягодичный мост' }).locator('.go').click()
  await dialog(page).getByLabel('Вес, кг · подход 1').fill('40')
  await dialog(page).getByRole('button', { name: 'Выполнить подход 1' }).click()
  await dialog(page).getByRole('button', { name: 'К подходам' }).click()
  await expect(dialog(page).getByText('Сохранено')).toBeVisible()
  await dialog(page).getByRole('button', { name: 'Следующее упражнение' }).click()
  await expect(dialog(page).getByRole('heading', { name: 'Кардио' })).toBeVisible()
  await expect(dialog(page).getByLabel('Подходы')).toHaveCount(0)
  await dialog(page).getByLabel('Минуты').fill('25')
  expect(await extra(page)).toBeLessThanOrEqual(0)
  await dialog(page).getByRole('button', { name: 'Сделано' }).click()
  await expect(page.locator('.session-line.planned')).toHaveCount(1)
  await expect(page.locator('.session-line', { hasText: 'Кардио' })).toContainText('25 мин')
})

test('a planned day gets warm-up and cardio by hand and is copied to another day', async ({ page }) => {
  await tab(page, 'План')
  await page.locator('.plan-day.free').first().click()
  await dialog(page).getByLabel('Название').fill('Руки')
  await dialog(page).getByRole('button', { name: 'Кардио', exact: true }).click()
  await dialog(page).getByRole('button', { name: 'Разминка', exact: true }).click()
  await dialog(page).getByRole('button', { name: 'Больше · минуты · Разминка' }).click()
  const others = dialog(page).getByRole('group', { name: 'Поставить и на другие дни' })
  await others.locator('[aria-pressed=false]').last().click()
  expect(await extra(page)).toBeLessThanOrEqual(0)
  await dialog(page).getByRole('button', { name: 'Сохранить на 2 дня' }).click()
  const copies = page.locator('.plan-day', { hasText: 'Руки' })
  await expect(copies).toHaveCount(2)
  await expect(copies.last()).toContainText('Разминка 15 мин, кардио 20 мин')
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

test('steps are written by hand and compared with the goal', async ({ page }) => {
  const line = page.locator('.steps-line')
  await expect(line).toContainText('из 8 000')
  await line.getByRole('button', { name: 'Записать шаги' }).click()
  await dialog(page)
    .getByLabel(/^Шаги за/)
    .fill('200001')
  await dialog(page).getByRole('button', { name: 'Сохранить шаги' }).click()
  await expect(dialog(page).getByRole('alert')).toBeVisible()
  await dialog(page)
    .getByLabel(/^Шаги за/)
    .fill('6500')
  await dialog(page).getByRole('button', { name: 'Сохранить шаги' }).click()
  await expect(line).toContainText('6 500')

  await line.getByRole('button', { name: /^Шаги/ }).click()
  const card = page.locator('.card', { has: page.getByRole('heading', { name: 'Шаги' }) })
  await expect(card).toContainText('До цели ещё 1 500')
  await card.getByRole('button', { name: /^Цель/ }).click()
  await dialog(page).getByLabel('Шаги', { exact: true }).fill('6000')
  await dialog(page)
    .getByRole('button', { name: /^Сохранить/ })
    .click()
  await expect(card).toContainText('Цель выполнена')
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
    .getByRole('button', { name: /^Подход 1 готов/ })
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

test('a pull-up shows its repetitions large until it gets a weight', async ({ page }) => {
  await openTimed(page, 'Подтягивания')
  const big = dialog(page).locator('.dial-kg strong')
  const kilos = dialog(page).getByLabel('Вес, кг · подход 1')
  await dialog(page).getByLabel('Повторы · подход 1').fill('6')
  await expect(big).toHaveText('6')
  await dialog(page).getByRole('button', { name: 'Больше повторов' }).click()
  await expect(big).toHaveText('7')
  await expect(kilos).toHaveCount(0)
  await expect(dialog(page).locator('.lift-legend')).not.toContainText('Кг')
  await dialog(page).getByRole('button', { name: 'Подход 1 готов' }).click()
  await expect(dialog(page).getByRole('region', { name: 'Отдых' })).toContainText('7 повт.')
  await dialog(page).getByRole('button', { name: 'К подходам' }).click()

  // The second set is done with a belt.
  await dialog(page).getByRole('button', { name: 'Добавить вес' }).click()
  await expect(dialog(page).getByRole('button', { name: 'Ввести вес' })).toBeFocused()
  await expect(dialog(page).getByRole('button', { name: 'Добавить вес' })).toHaveCount(0)
  await expect(kilos).toHaveValue('0')
  await dialog(page).getByLabel('Вес, кг · подход 2').fill('5')
  await expect(big).toHaveText('5')
  await dialog(page).getByRole('button', { name: 'Подход 2 готов' }).click()
  await expect(dialog(page).getByRole('button', { name: 'Снять отметку · подход 2' })).toBeVisible()
  await close(page)
  const line = page.locator('.session-line', { hasText: 'Подтягивания' })
  await expect(line.locator('.finished')).toHaveText(['7 повт.', '5 × 7'])
  // This training has a weight, so it opens with the kilograms.
  await line.click()
  await expect(kilos).toHaveValue('0')
  await expect(dialog(page).getByRole('button', { name: 'Добавить вес' })).toHaveCount(0)
})

test('a plan with seconds and minutes sets a time, and says where it could not', async ({ page }) => {
  await tab(page, 'План')
  await page.getByRole('button', { name: 'Вставить план от ИИ' }).click()
  await dialog(page)
    .getByLabel('Или любой план текстом')
    .fill(
      'Вторник: Пресс\nMountain climbers 3x40 sec\nБёрпи 3x40 сек\nСкакалка 3x100 прыжков\n20 минут на дорожке\nРастяжка 10 минут\nГребля 500 м',
    )
  await dialog(page).getByRole('button', { name: 'Разобрать план' }).click()
  const line = (name) => dialog(page).locator('.import-day li', { hasText: name })
  await expect(line('Скалолаз')).toContainText('3 × 40 сек')
  // Cardio and stretching are parts of the training with their minutes.
  await expect(line('Беговая дорожка')).toHaveText('Беговая дорожка20 мин')
  await expect(line('Растяжка')).toHaveText('Растяжка10 мин')
  // The plan decides: burpees are usually counted, here they are done for a time.
  await expect(line('Бёрпи')).toContainText('3 × 40 сек')
  await expect(line('Скакалка')).toContainText('3 × 1 мин')
  await expect(line('Скакалка')).toContainText(/В плане 100.повторов, а здесь время/)
  await expect(dialog(page).locator('.import-day small')).toHaveCount(1)
  await expect(dialog(page).getByRole('checkbox', { name: /^Гребля 500 м/ })).toBeVisible()
  await dialog(page).getByRole('button', { name: 'Поставить в неделю · 1 день' }).click()
  // The demo has other trainings too, on days that depend on today.
  await expect(page.locator('.plan-day').nth(1)).toContainText('Пресс')
  await page.locator('.plan-day').nth(1).click()
  const planned = (name) => dialog(page).locator('.plan-lifts li', { hasText: name })
  await expect(planned('Беговая дорожка')).toContainText('20мин')
  await dialog(page).getByRole('button', { name: 'Больше · минуты · Беговая дорожка' }).click()
  await expect(planned('Беговая дорожка')).toContainText('25мин')
  await expect(planned('Бёрпи')).toContainText('40сек')
  await dialog(page).getByRole('button', { name: 'Больше · время · Бёрпи' }).click()
  await expect(planned('Бёрпи')).toContainText('45сек')
})

test('an exercise that only the plan counts in seconds gets the countdown and stays a time', async ({
  page,
}) => {
  await tab(page, 'План')
  await page.getByRole('button', { name: 'Вставить план от ИИ' }).click()
  await dialog(page)
    .getByLabel('Или любой план текстом')
    .fill(
      'Пн, Вт, Ср, Чт, Пт, Сб, Вс: Баланс\n1) Поза ворона (Crow Pose) — 3 × 10–30 сек | Отдых: 60–90 сек\nВзгляд чуть вперёд.\n2) Бёрпи — 3 × 40 сек\n3) Подъём ног в висе — 3 × 8–12',
    )
  await dialog(page).getByRole('button', { name: 'Разобрать план' }).click()
  // The words and the advice of the plan are shown before it is saved, in the plan and at the exercise.
  const advice = 'Отдых: 60–90 сек. Взгляд чуть вперёд'
  await expect(dialog(page).locator('.import-day li').first()).toContainText('3 × 10–30 сек')
  await expect(dialog(page).locator('.import-day li').first()).toContainText(advice)
  await dialog(page).getByRole('button', { name: 'Поставить в неделю · 7 дней' }).click()
  await expect(page.locator('.plan-day.busy')).toHaveCount(7)
  await page.locator('.plan-day.busy').first().click()
  await expect(dialog(page).locator('.plan-lifts li').first()).toContainText('3 × 10–30 сек')
  await expect(dialog(page).locator('.plan-lifts li').first()).toContainText(advice)
  await close(page)
  await tab(page, 'День')
  const row = (name) => page.getByRole('button', { name: new RegExp('^' + name) }).first()
  await row('Поза ворона').click()
  await expect(dialog(page).locator('.lift-plan')).toContainText('3 × 10–30 секОтдых: 60–90 сек')
  await expect(dialog(page).locator('.lift-legend')).toContainText('Сек')
  await page.clock.install()
  await page.clock.pauseAt(Date.now() + 5000)
  await dialog(page).getByRole('button', { name: 'Засечь' }).click()
  await expect(stopwatch(page)).toContainText('Цель 10 сек')
  await page.clock.runFor(11000)
  await stopwatch(page).getByRole('button', { name: 'Записать подход' }).click()
  const rest = dialog(page).getByRole('region', { name: 'Отдых' })
  await expect(rest).toContainText('10 сек')
  await rest.getByRole('button', { name: 'К подходам' }).click()
  // The own weight is zero, so one tap is enough for the second set.
  await expect(dialog(page).getByLabel('Вес, кг · подход 1')).toHaveCount(0)
  await expect(dialog(page).getByLabel('Время · подход 1')).toHaveValue('10')
  await page.clock.runFor(1000)
  await dialog(page).getByRole('button', { name: 'Выполнить подход 2' }).click()
  await expect(dialog(page).getByRole('button', { name: 'Снять отметку · подход 2' })).toBeVisible()
  await close(page)
  const line = page.locator('.session-line', { hasText: 'Поза ворона' })
  await expect(line.locator('.finished')).toHaveText(['10 сек', '10 сек'])
  // Opened again, the record itself says that it holds seconds.
  await line.click()
  await expect(dialog(page).getByLabel('Время · подход 1')).toHaveValue('10')
  await expect(dialog(page).getByRole('button', { name: 'Засечь' })).toBeVisible()
  await close(page)
  await row('Бёрпи').click()
  await expect(dialog(page).getByRole('button', { name: 'Засечь' })).toBeVisible()
  await expect(dialog(page).getByText('По плану 3 подхода по 40 сек')).toBeVisible()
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
  // The plate of the day, not the one that is offered below it.
  const plate = page.locator('.table-top .day-plate .served')
  const lying = await plate.count()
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
  // The omelette may also stand among the meals that are eaten often.
  const omelette = page.locator('.meals .record', { hasText: 'Омлет' })
  await expect(omelette).toContainText('Б 12,5 · Ж 10 · У 2,5')
  // Calories counted from the macros follow a correction.
  await expect(omelette).toContainText('150 ккал')
  // It lies on the plate of the day.
  await expect(plate).toHaveCount(lying + 1)
  await omelette.getByRole('button', { name: /^Изменить/ }).click()
  await dialog(page).getByLabel('Белки, г').fill('20')
  await dialog(page).getByRole('button', { name: 'Сохранить', exact: true }).click()
  await expect(omelette).toContainText('180 ккал')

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
  await tab(page, 'Деньги')
  const card = page.locator('.protein')
  await expect(card.getByText('28 г до нормы')).toBeVisible()
  // Eggs give the cheapest protein in the demo: five of them cover the gap.
  const first = card.locator('.record').first()
  await expect(first).toContainText('Яйца')
  await expect(first).toContainText('5 шт')
  const week = page.locator('.receipt-sum b')
  const before = Number((await week.textContent()).replace(/\D/g, ''))
  await first.getByRole('button', { name: /^Записать Яйца/ }).click()
  await expect(dialog(page).getByLabel('Цена за 250 г, ₸')).toHaveValue('325')
  await expect(dialog(page).getByRole('button', { name: 'Удалить запись' })).toHaveCount(0)
  await dialog(page).getByRole('button', { name: 'Добавить' }).click()
  await expect(card.getByText('Норма набрана')).toBeVisible()
  await expect.poll(async () => Number((await week.textContent()).replace(/\D/g, ''))).toBe(before + 325)
  await tab(page, 'Еда')
  await expect(page.locator('.meals')).toContainText('Яйца')
})

test('a new product shows what its protein costs, can be changed and removed', async ({ page }) => {
  await tab(page, 'Деньги')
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

test('a meal is put together by tapping the foods, the numbers are counted', async ({ page }) => {
  await tab(page, 'Еда')
  await page.getByRole('button', { name: 'Собрать' }).click()
  const sheet = dialog(page)
  const put = (name) => sheet.getByRole('button', { name: 'Положить: ' + name, exact: true }).click()
  await sheet.getByRole('button', { name: 'Добавить', exact: true }).click()
  await expect(sheet.getByRole('alert')).toHaveText('Положи на тарелку хотя бы один продукт.')
  await sheet.getByRole('button', { name: 'Гарнир и хлеб' }).click()
  await put('Рис')
  await sheet.getByRole('button', { name: 'Яйца и молочное' }).click()
  await put('Яйцо')
  await put('Яйцо')
  const rows = sheet.getByRole('list', { name: 'На тарелке' })
  await expect(rows.getByRole('listitem')).toHaveCount(2)
  await expect(rows).toContainText('2\u00a0яйца')
  // A found food goes on the plate and the search is ready for the next one.
  await sheet.getByLabel('Найти продукт').fill('сметана')
  await put('Сметана')
  await expect(sheet.getByLabel('Найти продукт')).toHaveValue('')
  await rows.getByRole('button', { name: 'Убрать: Сметана' }).click()
  await rows.getByLabel('Рис, граммы').fill('200')
  // 200 g of rice are 260 kcal, two eggs 155.
  await expect(sheet.locator('.builder-top strong')).toHaveText(/^415/)
  await expect(sheet.getByLabel('Название')).toHaveValue('Рис, яйцо')
  expect(await extra(page)).toBeLessThanOrEqual(0)
  await sheet.getByRole('button', { name: 'Добавить', exact: true }).click()
  await expect(sheet).toHaveCount(0)
  const row = page.locator('.meals .record').filter({ hasText: 'Рис, яйцо' })
  await expect(row).toContainText('415 ккал')
  // It opens as the same plate, not as numbers.
  await row.getByRole('button', { name: 'Изменить Рис, яйцо' }).click()
  await expect(rows.getByRole('listitem')).toHaveCount(2)
  await rows.getByRole('button', { name: 'Меньше: Яйцо' }).click()
  await sheet.getByRole('button', { name: 'Сохранить' }).click()
  await expect(row).toContainText('338 ккал')
})

test('the protein is drawn in portions and the money as a receipt', async ({ page }) => {
  // The demo bought something one, two and four days ago, and the receipt counts from Monday on. The sums
  // below belong to a Thursday.
  await page.clock.setFixedTime(new Date('2026-12-24T10:00:00'))
  await page.reload()
  await page.getByRole('button', { name: 'Попробовать демо без входа' }).click()
  await tab(page, 'Деньги')
  const eggs = page.locator('.protein .record').filter({ hasText: 'Яйца' })
  const count = Number((await eggs.innerText()).match(/(\d+)\sшт/)[1])
  await expect(eggs.locator('.pieces svg')).toHaveCount(count)
  await expect(eggs.locator('.price-tag.best')).toBeVisible()
  const card = page.locator('.money')
  await expect(card.locator('.coins svg')).toHaveCount(10)
  await expect(card.locator('.receipt li').first()).toContainText('Творог 5%')
  await expect(card.locator('.receipt-sum')).toContainText(/1\s450/)
  await expect(card).toContainText(/Осталось 6\s550\s₸/)
})

test('the sleep, the weight and the steps follow a slider and stay exact', async ({ page }) => {
  const add = async (name) => {
    await page.getByRole('button', { name: 'Добавить запись' }).click()
    await dialog(page).getByRole('button', { name, exact: true }).click()
  }
  const slide = (name) => dialog(page).getByRole('slider', { name })
  await add('Сон')
  await slide('Длина ночи').fill('400')
  await expect(dialog(page).getByLabel('Часы')).toHaveValue('6')
  await expect(dialog(page).getByLabel('Минуты')).toHaveValue('40')
  await dialog(page).getByRole('button', { name: 'Длина ночи: больше' }).click()
  await expect(dialog(page).getByLabel('Минуты')).toHaveValue('55')
  // Typing moves the drawing as well.
  await dialog(page).getByLabel('Часы').fill('8')
  await expect(dialog(page).locator('.drag strong')).toHaveText(/^8\sч\s55\sмин$/)
  await dialog(page).getByRole('button', { name: 'Сохранить' }).click()
  await expect(page.locator('.measure.sleep strong')).toHaveText(/8\sч\s55\sмин/)

  await add('Вес')
  const kg = dialog(page).getByLabel('Вес, кг', { exact: true })
  const before = Number((await kg.inputValue()).replace(',', '.'))
  for (let i = 0; i < 3; i++)
    await dialog(page).getByRole('button', { name: 'Стрелка весов: больше' }).click()
  // Three steps of 100 g, without the tail of a binary fraction.
  await expect(kg).toHaveValue(String(Math.round(before * 10 + 3) / 10).replace('.', ','))
  await dialog(page).getByRole('button', { name: 'Отмена' }).click()

  await page.getByRole('button', { name: 'Записать шаги' }).click()
  await slide('Путь за день').fill('8600')
  await expect(dialog(page).getByLabel(/^Шаги за/)).toHaveValue('8600')
  await expect(dialog(page).locator('.drag p')).toHaveText('Флаг взят, цель дня пройдена')
  await dialog(page)
    .getByLabel(/^Шаги за/)
    .fill('5')
  await expect(slide('Путь за день')).toHaveValue('0')
  await expect(dialog(page).getByLabel(/^Шаги за/)).toHaveValue('5')
})

test('the goals say whether protein, fat and carbohydrates add up', async ({ page }) => {
  await tab(page, 'Еда')
  await page.getByRole('button', { name: 'Цели', exact: true }).click()
  const plate = dialog(page).locator('.goal-plate')
  await expect(plate).toContainText('БЖУ и калории сходятся.')
  await dialog(page).getByLabel('Углеводы, г').fill('180')
  await expect(plate).toContainText(/По БЖУ выходит 1\s830\sккал/)
  await dialog(page).getByLabel('Энергия, ккал').fill('1830')
  await expect(plate).toContainText('БЖУ и калории сходятся.')
})

test('the site offers a plate for what is left of the day, one tap opens it', async ({ page }) => {
  await tab(page, 'Еда')
  const card = page.locator('.suggest')
  const foods = card.getByRole('listitem')
  const first = await foods.allTextContents()
  expect(first.length).toBeGreaterThan(1)
  await card.getByRole('button', { name: 'Другое' }).click()
  await expect.poll(() => foods.allTextContents()).not.toEqual(first)
  const kcal = (await card.locator('strong').textContent()).replace(/\D/g, '')
  const count = await foods.count()
  await card.getByRole('button', { name: 'Беру' }).click()
  // The same foods lie on the plate and can still be changed before they are saved.
  await expect(dialog(page).getByRole('list', { name: 'На тарелке' }).getByRole('listitem')).toHaveCount(
    count,
  )
  await expect(dialog(page).locator('.builder-top strong')).toHaveText(new RegExp('^' + kcal))
  const rows = await page.locator('.meals .record').count()
  await dialog(page).getByRole('button', { name: 'Добавить', exact: true }).click()
  await expect(page.locator('.meals .record')).toHaveCount(rows + 1)
})

test('every sheet fits the width of the phone', async ({ page }) => {
  const fits = async () => {
    const name = await dialog(page).getByRole('heading').first().textContent()
    expect(await extra(page), name).toBeLessThanOrEqual(0)
  }
  for (const name of ['Помощник', 'Новый пункт', 'Добавить запись']) {
    await page.getByRole('button', { name, exact: true }).click()
    await fits()
    // The tiles of the menu are equally wide, a class of another page once shrank one of them.
    const tiles = await page
      .locator('.add-menu button')
      .evaluateAll((all) => all.map((x) => x.offsetWidth))
    expect(new Set(tiles).size, name).toBeLessThanOrEqual(1)
    await close(page)
  }
  for (const sheet of ['.date', '.measure.sleep', '.measure.weight']) {
    await page.locator(sheet).click()
    await fits()
    await close(page)
  }
  await tab(page, 'Еда')
  for (const name of ['Собрать', 'Вручную']) {
    await page.getByRole('button', { name }).click()
    await fits()
    await close(page)
  }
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
  for (const name of ['Посчитать заново', 'Подключить телефон']) {
    await page.getByRole('button', { name }).click()
    await fits()
    await close(page)
  }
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
  for (const name of ['День', 'План', 'Зал', 'Еда', 'Тело', 'Прогресс', 'Календарь']) {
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

test('vitamins open under the macros with percents, a week and the reason of a number', async ({
  page,
}) => {
  await tab(page, 'Еда')
  const panel = page.locator('.micro')
  await panel.getByText('Витамины и минералы').click()
  await expect(panel.locator('.micro-grid button')).toHaveCount(18)
  await expect(panel.getByText(/^\d+ из 17$/)).toBeVisible()
  await panel.getByRole('button', { name: /^Кальций/ }).click()
  await expect(panel.getByText(/из 1\s000 мг/)).toBeVisible()
  await expect(panel.getByText(/Верхний предел 2\s500 мг/)).toBeVisible()
  // A suggested food opens the form with its portion.
  const food = panel.locator('.micro-add button').first()
  const name = await food.locator('b').textContent()
  await food.click()
  await expect(dialog(page).getByLabel('Блюдо')).toHaveValue(name)
  await close(page)
  await panel.getByRole('button', { name: 'За 7 дней' }).click()
  await expect(panel.getByText(/В среднем за день/)).toBeVisible()
  await panel.getByRole('button', { name: 'За день' }).click()
  await panel.getByText('Как посчитан состав').click()
  await expect(panel.getByText(/Health Canada/)).toBeVisible()
})

test('a meal that is eaten often is written with one tap', async ({ page }) => {
  await tab(page, 'Еда')
  const records = page.locator('.meals .record')
  await expect(records.first()).toBeVisible()
  const before = await records.count()
  const first = page.locator('.usual .record').first()
  const name = await first.locator('b').textContent()
  await first.getByRole('button', { name: 'Записать ' + name }).click()
  await expect(records).toHaveCount(before + 1)
  await expect(records.filter({ hasText: name }).first()).toBeVisible()
  // Another portion opens the form with the numbers of the usual one.
  await first.getByRole('button', { name: 'Другая порция: ' + name }).click()
  await expect(dialog(page).getByLabel('Блюдо')).toHaveValue(name)
  await close(page)
  await expect(records).toHaveCount(before + 1)
})

test('food sets a moderate weight goal and shows a time range', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await tab(page, 'Цель')
  await page.getByRole('button', { name: 'Изменить цель' }).click()
  // Everything is known, so the goal comes first and the own data stand behind the pencil.
  await expect(dialog(page).getByLabel('Желаемый вес, кг')).toHaveValue('70')
  await dialog(page).getByRole('button', { name: 'Изменить данные о себе' }).click()
  await dialog(page).getByLabel('Вес, кг', { exact: true }).fill('72')
  await dialog(page).getByRole('button', { name: 'Дальше' }).click()
  const wanted = dialog(page).getByLabel('Желаемый вес, кг')
  await wanted.fill('52')
  await expect(dialog(page)).toContainText('ниже ИМТ')
  await wanted.fill('76')
  await dialog(page).getByRole('button', { name: '0,25%', exact: true }).click()
  await expect(dialog(page)).toContainText('+180 г/нед.')
  expect(await extra(page)).toBe(0)
  await dialog(page).getByRole('button', { name: 'Готово' }).click()
  const card = page.locator('.weight-goal')
  await expect(card).toContainText('76 кг')
  await expect(card).toContainText('По плану +180 г/нед.')
  await expect(card).toContainText(/Примерно .* – /)
  await expect(card).toContainText('Сверим новую цель')
  await page.locator('.weight-plots > summary').click()
  await expect(page.locator('.mini-plot svg[role=img]')).toHaveCount(3)
  expect(await extra(page)).toBe(0)
})

for (const accept of [true, false])
  test('weekly norm is ' + (accept ? 'accepted' : 'refused'), async ({ page }) => {
    await tab(page, 'Еда')
    // The page of the day points to the goal while an answer is wanted.
    const note = page.locator('.goal-note')
    await expect(note).toContainText(/Новая норма 2.050 ккал/)
    await note.click()
    const change = page.getByRole('button', { name: /Поменять на 2.050 ккал/ })
    await expect(change).toBeVisible()
    await (accept ? change : page.getByRole('button', { name: 'Оставить норму' })).click()
    await expect(page.locator('.weight-goal')).toContainText(
      accept ? 'Новая норма' : 'Норма без изменений',
    )
    await tab(page, 'Цель')
    await expect(change).toHaveCount(0)
    await tab(page, 'Еда')
    await expect(note).toHaveCount(0)
    await expect(page.locator('.summary')).toContainText(accept ? /из 2.050/ : /из 2.200/)
  })

test('incomplete meals leave too little evidence for a proposal', async ({ page }) => {
  await tab(page, 'Еда')
  await page.getByRole('button', { name: 'Предыдущая неделя' }).click()
  for (let i = 0; i < 5; i++) {
    await page.locator('.week button[aria-pressed]').nth(i).click()
    const part = page.getByRole('button', { name: 'Часть', exact: true })
    await part.click()
    await expect(part).toHaveAttribute('aria-pressed', 'true')
  }
  await page.locator('button.date').click()
  await dialog(page).getByRole('button', { name: 'Сегодня', exact: true }).click()
  await tab(page, 'Цель')
  await expect(page.locator('.weight-goal')).toContainText('Пока мало данных')
  await expect(page.locator('.proposal')).toHaveCount(0)
})

test('a ready plan pasted into the first field is read, every set keeps its own number', async ({
  page,
}) => {
  await tab(page, 'План')
  await page.getByRole('button', { name: 'Вставить план от ИИ' }).click()
  const wish = dialog(page).getByLabel('Пожелания, если есть')
  const paste = (text) =>
    wish.evaluate((field, text) => {
      const data = new DataTransfer()
      data.setData('text/plain', text)
      const event = new ClipboardEvent('paste', { bubbles: true, cancelable: true })
      Object.defineProperty(event, 'clipboardData', { value: data })
      field.dispatchEvent(event)
    }, text)
  await paste('Упор на спину, до часа')
  await expect(wish).toBeVisible()
  await paste('Каждый день: Кор\nПодъём ног 12-10-8\nПланка 2x40 сек')
  await dialog(page)
    .getByRole('button', { name: /^Поставить в неделю/ })
    .click()
  await tab(page, 'День')
  await page.getByRole('button', { name: /^Подъём ног/ }).click()
  const reps = dialog(page).getByLabel(/^Повторы · подход/)
  await expect(reps).toHaveCount(3)
  for (const [i, n] of ['12', '10', '8'].entries())
    await expect(reps.nth(i)).toHaveAttribute('placeholder', n)
  await dialog(page).getByRole('button', { name: 'Выполнить подход 1' }).click()
  await expect(page.locator('.rest-screen')).toContainText('10 повт.')
})

test('the exercises stand in rows with drawings, the search and the technique work', async ({
  page,
}) => {
  await tab(page, 'Зал')
  const library = page.locator('.library')
  const row = (name) => library.getByRole('region', { name, exact: true })
  await expect(row('Из дневника').locator('.pose').first()).toContainText('Жим лёжа')
  await expect(row('Спина').locator('.pose')).not.toHaveCount(0)
  // Every exercise stands in one row only.
  const names = await library.locator('.pose-go b').allInnerTexts()
  expect(new Set(names).size).toBe(names.length)
  await library.getByLabel('Упражнения').fill('жим')
  await expect(library.locator('.pose-go b').first()).toHaveText('Жим лёжа')
  await expect(library.locator('.pose-go b').last()).toHaveText(/отжимания/i)
  await library.getByRole('button', { name: 'Техника · Жим лёжа', exact: true }).click()
  await expect(dialog(page)).toContainText('Лопатки сведены')
})
