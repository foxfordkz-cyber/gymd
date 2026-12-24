import { expect, test } from '@playwright/test'
import { tab } from './menu.mjs'

// A home plan without weights in parts: the line, the unit of its number and the first number.
const plans = {
  poses: [
    ['Поза ворона (Crow Pose) — 3 × 10–30 сек', 'сек', '10'],
    ['Стойка на руках у стены — 3 × 20–40 сек', 'сек', '20'],
    ['Баланс на одной ноге — 2 × 30 сек на ногу', 'сек', '30'],
  ],
  'push-ups': [
    ['Отжимания уголком — 3 × 6–10', 'повторов', '6'],
    ['Неравномерные отжимания — 3 × 6–8 на сторону', 'повторов', '6'],
    ['Медленные касания плеч в планке — 3 × 12–16', 'повторов', '12'],
  ],
  legs: [
    ['Казачьи приседания — 3 × 8 на сторону', 'повторов', '8'],
    ['Румынская тяга на одной ноге — 3 × 10 на ногу', 'повторов', '10'],
  ],
  'holds and grip': [
    ['Удержание «лодочка» на спине — 3 × 20 сек', 'сек', '20'],
    ['Вис на турнике — 3 × 30 сек', 'сек', '30'],
    ['Сжатия эспандера — 2 × 10–20', 'повторов', '10'],
  ],
  wrists: [
    ['Сгибания запястий — 2 × 15', 'повторов', '15'],
    ['Обратные сгибания запястий — 2 × 15', 'повторов', '15'],
    ['Вращения предплечья — 2 × 10 на руку', 'повторов', '10'],
  ],
  neck: [
    ['Втягивание подбородка — 2 × 10', 'повторов', '10'],
    ['Изометрия шеи — 2 × 10 сек в каждую сторону', 'сек', '10'],
    ['Подъём головы лёжа — 2 × 10', 'повторов', '10'],
  ],
  // Names of the gym that are done with empty hands here.
  'legs with empty hands': [
    ['Приседания без веса — 4 × 20', 'повторов', '20'],
    ['Выпады без веса — 3 × 12', 'повторов', '12'],
  ],
  'floor and step': [
    ['Ягодичный мостик на полу — 3 × 15', 'повторов', '15'],
    ['Подъёмы на носки без веса — 4 × 20', 'повторов', '20'],
    ['Удержание «лодочки» — 3 × 20 сек', 'сек', '20'],
  ],
  'bar, bench and abs': [
    ['Австралийские подтягивания — 4 × 10', 'повторов', '10'],
    ['Обратные отжимания — 3 × 12', 'повторов', '12'],
    ['Складка — 3 × 12', 'повторов', '12'],
    ['Уголок — 3 × 10 сек', 'сек', '10'],
  ],
  'bottle and neck': [
    ['Обратные сгибания с бутылкой — 2 × 15', 'повторов', '15'],
    ['Подъёмы шеи лёжа с поворотами — 2 × 8', 'повторов', '8'],
  ],
}
const dialog = (page) => page.getByRole('dialog')

test.beforeEach(async ({ page }) => {
  // The demo diary depends on the day, so the clock stands still on a Wednesday.
  await page.clock.setFixedTime(new Date('2026-12-23T10:00:00'))
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Попробовать демо без входа' }).click()
})
test.afterEach(async ({ page }) => {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow, 'the page must not scroll sideways').toBeLessThanOrEqual(0)
})

for (const [part, lines] of Object.entries(plans))
  test(`a home plan shows figures, no barbell, and is logged with one tap: ${part}`, async ({
    page,
  }) => {
    await tab(page, 'План')
    await page.getByRole('button', { name: 'Вставить план от ИИ' }).click()
    await page.evaluate(
      (text) => Object.defineProperty(navigator, 'clipboard', { value: { readText: async () => text } }),
      'Среда: Дома без веса\n' + lines.map(([line], i) => `${i + 1}. ${line}`).join('\n'),
    )
    await dialog(page).getByRole('button', { name: 'Вставить из буфера' }).click()
    const rows = dialog(page).locator('.import-day li')
    await expect(rows).toHaveCount(lines.length)
    await expect(rows.locator('.thumb .figure')).toHaveCount(lines.length)
    await dialog(page)
      .getByRole('button', { name: /^Поставить в неделю/ })
      .click()

    await page.locator('.plan-day').nth(2).click()
    await dialog(page).getByRole('button', { name: 'Тренироваться по нему сегодня' }).click()
    const planned = page.locator('.session-line')
    await expect(planned.locator('.thumb .figure')).toHaveCount(lines.length)
    for (const [i, [line, unit, first]] of lines.entries()) {
      await planned.nth(i).getByRole('button').first().click()
      await expect(dialog(page).locator('.lift-figure .figure'), line).toBeVisible()
      await expect(dialog(page).locator('.barbell'), line).toHaveCount(0)
      // The iron of the drawings is blue, and so is the hand gripper.
      if (!line.includes('эспандер')) await expect(dialog(page).locator('.f-plate'), line).toHaveCount(0)
      await expect(dialog(page).locator('.dial-kg'), line).toHaveText(first + unit)
      // No field asks for a weight, the set is written down with the numbers of the plan.
      await expect(dialog(page).getByLabel(/^Вес, кг/), line).toHaveCount(0)
      await dialog(page).getByRole('button', { name: 'Выполнить подход 1' }).click()
      await expect(dialog(page).getByRole('button', { name: 'Снять отметку · подход 1' })).toBeVisible()
      await page.locator('.rest-screen').getByRole('button', { name: 'Закончить отдых' }).click()
      await dialog(page).getByRole('button', { name: 'Закрыть' }).click()
    }
  })

test('the exercises for the wrists, the neck and the balance have a row of their own', async ({
  page,
}) => {
  await tab(page, 'Зал')
  const library = page.locator('.library')
  const row = library.getByRole('region', { name: 'Кисти, шея и баланс', exact: true })
  await expect(row.locator('.pose')).toHaveCount(10)
  await library.getByRole('button', { name: 'Бицепс', exact: true }).click()
  await expect(library.getByRole('button', { name: /^Сгибания запястий/ })).toHaveCount(0)
  await library.getByRole('button', { name: 'Бицепс', exact: true }).click()

  // The careful words stand next to the figure.
  await row.getByRole('button', { name: 'Техника · Втягивание подбородка' }).click()
  await expect(dialog(page).locator('.cues li')).toHaveCount(3)
  await expect(dialog(page)).toContainText('при боли или головокружении остановись')
  await expect(dialog(page).getByLabel('Работают: шея')).toBeVisible()
})

test('the same name is a barbell for a plan of the gym and empty hands for a plan without weights', async ({
  page,
}) => {
  const lines = [
    'Болгарские сплит-приседания — 3 × 12',
    'Отжимания — 3 × 10',
    'Подтягивания — 3 × 6',
    'Планка — 3 × 40 сек',
  ]
  // The demo plan lifts, so the squat of the list stands under the bar.
  await tab(page, 'Зал')
  await page
    .locator('.library')
    .getByRole('button', { name: 'Техника · Приседания', exact: true })
    .click()
  await expect(dialog(page).getByText('Гриф лежит на трапеции, не на шее')).toBeVisible()
  await dialog(page).getByRole('button', { name: 'Закрыть' }).click()

  await tab(page, 'План')
  await page.getByRole('button', { name: 'Вставить план от ИИ' }).click()
  await page.evaluate(
    (text) => Object.defineProperty(navigator, 'clipboard', { value: { readText: async () => text } }),
    'Среда: Без веса\n' + lines.join('\n') + '\nПятница: Без веса 2\n' + lines.join('\n'),
  )
  await dialog(page).getByRole('button', { name: 'Вставить из буфера' }).click()
  await expect(dialog(page).locator('.import-day li .figure')).toHaveCount(8)
  await expect(dialog(page).locator('.import-day .f-plate')).toHaveCount(0)
  await dialog(page)
    .getByRole('button', { name: /^Поставить в неделю/ })
    .click()

  // Two days are a whole program, so nothing of the gym is left in the week.
  await page.locator('.plan-day').nth(2).click()
  await dialog(page).getByRole('button', { name: 'Тренироваться по нему сегодня' }).click()
  await expect(page.locator('.session-line .thumb .figure')).toHaveCount(4)
  await expect(page.locator('.session-line .f-plate')).toHaveCount(0)
  await page.locator('.session-line').first().getByRole('button').first().click()
  await expect(dialog(page).locator('.lift-figure .figure')).toBeVisible()
  await expect(dialog(page).locator('.f-plate')).toHaveCount(0)
  await expect(dialog(page).locator('.dial-kg')).toHaveText('12повторов')
  await expect(dialog(page).getByLabel(/^Вес, кг/)).toHaveCount(0)
})
