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

test('repeat the last workout, log a set with one tap, move to the next exercise', async ({ page }) => {
  await page.getByRole('button', { name: 'Зал' }).click()
  await expect(dialog(page).getByText('Как в прошлый раз')).toBeVisible()
  await dialog(page).getByRole('button', { name: 'Жим лёжа' }).click()
  await dialog(page).getByRole('button', { name: 'Выполнить подход 1' }).click()
  await expect(dialog(page).getByText('Сохранено')).toBeVisible()
  await dialog(page).getByRole('button', { name: 'Следующее упражнение' }).click()
  await expect(dialog(page).getByText('Сегодня · 1 подх.')).toBeVisible()
  await dialog(page).getByRole('button', { name: 'Тяга верхнего блока' }).click()
  await expect(dialog(page).getByRole('heading', { name: 'Тяга верхнего блока' })).toBeVisible()
})

test('picking today’s exercise again continues the same record', async ({ page }) => {
  for (const set of [1, 2]) {
    await page.getByRole('button', { name: 'Зал' }).click()
    const again = dialog(page).getByRole('button', { name: 'Жим лёжа' })
    if (set === 1) await again.click()
    await dialog(page)
      .getByRole('button', { name: 'Выполнить подход ' + set })
      .click()
    await expect(dialog(page).getByText('Сохранено')).toBeVisible()
    await dialog(page).getByRole('button', { name: 'Закрыть' }).click()
  }
  await expect(page.getByRole('button', { name: /Жим лёжа/ })).toHaveCount(1)
})

test('tapping a filled weight and typing replaces the old number', async ({ page }) => {
  await page.getByRole('button', { name: 'Зал' }).click()
  await dialog(page).getByRole('button', { name: 'Жим лёжа' }).click()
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
  await page.getByRole('button', { name: 'Добавить · Питание' }).click()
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
  await dialog(page).getByRole('button', { name: 'Сохранить цели' }).click()
  await expect(page.locator('.measure.weight')).toContainText('Цель · 68,5 кг')

  await page.getByRole('button', { name: 'Профиль и доступ' }).click()
  await dialog(page).getByRole('button', { name: 'Мои цели' }).click()
  await expect(dialog(page).getByLabel('Вес, кг')).toHaveValue('68,5')
  await dialog(page).getByLabel('Вес, кг').fill('около 70')
  await dialog(page).getByRole('button', { name: 'Сохранить цели' }).click()
  await expect(dialog(page).getByRole('alert')).toContainText('Укажите число в поле «Вес, кг»')
})

test('every sheet fits the width of the phone', async ({ page }) => {
  const fits = async () => {
    const extra = await dialog(page).evaluate((sheet) => sheet.scrollWidth - sheet.clientWidth)
    expect(extra, await dialog(page).getByRole('heading').first().textContent()).toBeLessThanOrEqual(0)
  }
  const close = () => dialog(page).getByRole('button', { name: 'Закрыть' }).click()
  for (const name of ['Зал', 'Динамика', 'Помощник', 'Календарь', 'Добавить · Питание', 'Новый пункт']) {
    await page.getByRole('button', { name, exact: true }).click()
    await fits()
    await close()
  }
  for (const sheet of ['.measure.sleep', '.measure.weight']) {
    await page.locator(sheet).click()
    await fits()
    await close()
  }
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

test('strength progress shows the estimate and reacts to a tap on the chart', async ({ page }) => {
  await page.getByRole('button', { name: 'Динамика' }).click()
  await dialog(page).getByRole('button', { name: 'Силовые' }).click()
  await expect(dialog(page).getByText('Расчётный максимум')).toBeVisible()
  const latest = await dialog(page).locator('.strength-now strong').textContent()
  await dialog(page).locator('.strength-chart [role=button]').first().click()
  await expect(dialog(page).locator('.strength-now strong')).not.toHaveText(latest)
  await dialog(page).getByLabel('Упражнение').selectOption('Тяга верхнего блока')
  await expect(dialog(page).locator('.strength-list li')).toHaveCount(2)
})

test('text fields never trigger the iOS zoom', async ({ page }) => {
  await page.getByRole('button', { name: 'Зал' }).click()
  await dialog(page).getByRole('button', { name: 'Жим лёжа' }).click()
  const sizes = await page
    .locator('input:visible, textarea:visible, select:visible')
    .evaluateAll((fields) => fields.map((f) => parseFloat(getComputedStyle(f).fontSize)))
  expect(sizes.length).toBeGreaterThan(3)
  expect(Math.min(...sizes)).toBeGreaterThanOrEqual(16)
})
