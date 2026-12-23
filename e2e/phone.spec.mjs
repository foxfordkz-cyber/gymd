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
  await dialog(page).getByRole('button', { name: 'Следующее упражнение' }).click()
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
  await expect(page.locator('.session-line')).toHaveCount(1)
})

test('the day offers a training and leads through it', async ({ page }) => {
  await page.getByRole('button', { name: 'Повторить тренировку' }).click()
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
  await dialog(page).getByLabel('Тренировок в неделю').selectOption('5')
  await dialog(page).getByRole('button', { name: 'Сохранить цели' }).click()
  await tab(page, 'День')
  await expect(page.locator('.measure.weight')).toContainText('Цель · 68,5 кг')
  await expect(page.locator('.week-count')).toContainText(/^\d из 5 тренировок за неделю/)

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

test('every sheet fits the width of the phone', async ({ page }) => {
  const fits = async () => {
    const name = await dialog(page).getByRole('heading').first().textContent()
    expect(await extra(page), name).toBeLessThanOrEqual(0)
  }
  for (const name of ['Помощник', 'Новый пункт', 'Выбрать другое']) {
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
  await tab(page, 'День')
  await page.getByRole('button', { name: 'Разобрать готовый план' }).click()
  await dialog(page)
    .getByLabel(/^План с/)
    .fill('Разминка 10 минут\nПрисед 3 × 12')
  await dialog(page).getByRole('button', { name: 'Разобрать план' }).click()
  await expect(dialog(page).getByLabel('Дата 2')).toBeVisible()
  await fits()
  await dialog(page)
    .getByRole('button', { name: /Добавить в календарь/ })
    .click()
  await expect(page.getByText('Присед 3 × 12')).toBeVisible()
})

test('pages and the set screen fit a phone 320 px wide', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  for (const name of ['День', 'Зал', 'Еда', 'Прогресс']) {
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
