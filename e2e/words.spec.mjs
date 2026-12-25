import { expect, test } from '@playwright/test'
import words from '../src/kk.js'
import { calendar } from '../src/kkDates.js'
import { translator } from '../src/translate.js'
import { goals, signIn, today } from './diary.mjs'

test.use({ serviceWorkers: 'block' })
const kk = translator({ ...calendar, ...words })
const sentence = 'я ел кашу 40г добрый день и 2 ломтика хлеба'
const label = { name: 'Каша «Добрый день»', kcal: 361, protein: 11, fat: 6, carbs: 62, grams: 40 }
const dialog = (page) => page.getByRole('dialog')
const extra = (page) => dialog(page).evaluate((box) => box.scrollWidth - box.clientWidth)
const rowsOf = (page, name = 'На тарелке') =>
  dialog(page).getByRole('list', { name, exact: true }).getByRole('listitem')
const press = (page, name) => dialog(page).getByRole('button', { name, exact: true }).click()

async function open(page, say = (text) => text) {
  await page
    .getByRole('navigation')
    .getByRole('button', { name: say('Еда'), exact: true })
    .click()
  await page
    .getByRole('button', { name: say('Собрать'), exact: true })
    .first()
    .click()
}
async function write(page, text) {
  await dialog(page).getByLabel('Напиши, что ешь').fill(text)
  await press(page, 'Положить на тарелку')
}
// Every meal that was sent, in the order of the taps.
async function savedMeals(page) {
  const saved = []
  await page.route('**/api/entries', (route) => {
    const { clientId, ...body } = route.request().postDataJSON()
    saved.push(body)
    const { pack, ...entry } = body
    return route.fulfill({ json: { entry: { ...entry, id: 'said-' + saved.length, version: 1 } } })
  })
  return saved
}

test('a sentence becomes rows with their weights and is saved only after a tap', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await signIn(page, { entries: [] })
  const saved = await savedMeals(page)
  await open(page)
  await write(page, sentence)
  const rows = rowsOf(page)
  await expect(rows).toHaveCount(2)
  await expect(rows.first()).toContainText('Каша «Добрый день»')
  await expect(rows.first()).toContainText('Считаю как «Овсянка сухая»')
  await expect(rows.first().getByLabel(/граммы$/)).toHaveValue('40')
  await expect(rows.last()).toContainText('2\u00a0ломтика, считаю по 29\u00a0г')
  await expect(rows.last().getByLabel(/граммы$/)).toHaveValue('58')
  expect(await extra(page)).toBeLessThanOrEqual(0)
  // The other form of the porridge is one tap away, and so is the way back.
  await rows
    .first()
    .getByRole('button', { name: /^Овсянка на воде/ })
    .click()
  await expect(rows.first()).toContainText('Считаю как «Овсянка на воде»')
  await rows
    .first()
    .getByRole('button', { name: /^Овсянка сухая/ })
    .click()
  await rows
    .last()
    .getByRole('button', { name: /^Больше/ })
    .click()
  await expect(rows.last().getByLabel(/граммы$/)).toHaveValue('87')
  await expect(rows.last()).not.toContainText('считаю')
  await rows
    .last()
    .getByRole('button', { name: /^Меньше/ })
    .click()
  expect(saved).toEqual([])
  await press(page, 'Добавить')
  await expect(dialog(page)).toHaveCount(0)
  expect(saved).toHaveLength(1)
  expect(saved[0]).toMatchObject({
    ...{ type: 'meals', date: today, name: 'Каша «Добрый день», хлеб белый', grams: 98 },
    parts: [
      { id: 173904, grams: 40 },
      { id: 174924, grams: 58 },
    ],
  })
  expect(saved[0].pack).toBeUndefined()
})

test('the tap that saves reads an unread sentence first', async ({ page }) => {
  await signIn(page, { entries: [] })
  const saved = await savedMeals(page)
  await open(page)
  await dialog(page).getByLabel('Напиши, что ешь').fill('2 яйца')
  await press(page, 'Добавить')
  await expect(rowsOf(page)).toHaveCount(1)
  expect(saved).toEqual([])
  // The sentence can be put right.
  await press(page, 'Изменить')
  await expect(rowsOf(page)).toHaveCount(0)
  await expect(dialog(page).getByLabel('Напиши, что ешь')).toHaveValue('2 яйца')
  await write(page, '3 яйца')
  await expect(rowsOf(page)).toContainText('3\u00a0яйца')
  await write(page, 'спасибо')
  await expect(rowsOf(page)).toHaveCount(1)
})

test('a weight that nobody eats is asked for and not entered', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await signIn(page, { entries: [] })
  const saved = await savedMeals(page)
  await page.getByRole('navigation').getByRole('button', { name: 'Еда', exact: true }).click()
  // On the page there is no button that writes it, only the one that opens the plate.
  await page.getByLabel('Напиши, что ешь').fill('15000 г курицы и 2 яйца')
  await expect(page.getByText('Сколько это в граммах? 15000 г курицы')).toBeVisible()
  await expect(page.getByRole('button', { name: /^Записать/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Положить на тарелку', exact: true }).click()
  await expect(rowsOf(page)).toHaveCount(1)
  const asked = dialog(page).getByRole('region', { name: 'Сколько?' })
  await expect(asked).toContainText('15000 г курицы')
  expect(await extra(page)).toBeLessThanOrEqual(0)
  await asked.getByRole('button', { name: 'Положить на тарелку' }).click()
  await expect(asked.getByRole('alert')).toBeVisible()
  await asked.getByLabel(/граммы$/).fill('150')
  await asked.getByRole('button', { name: 'Положить на тарелку' }).click()
  await expect(asked).toHaveCount(0)
  await expect(
    rowsOf(page)
      .last()
      .getByLabel(/граммы$/),
  ).toHaveValue('150')
  await press(page, 'Добавить')
  await expect(dialog(page)).toHaveCount(0)
  expect(saved[0].parts).toEqual([
    { id: 173424, grams: 100 },
    { id: 171477, grams: 150 },
  ])
})

test('the numbers of the pack are kept, then the same words give the exact product', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await signIn(page, { entries: [] })
  const saved = await savedMeals(page)
  await open(page)
  await write(page, sentence)
  const porridge = rowsOf(page).first()
  await porridge.getByRole('button', { name: 'С упаковки' }).click()
  const form = dialog(page).getByRole('group', { name: 'С упаковки на 100 г' })
  await expect(form.getByLabel('Название')).toHaveValue(label.name)
  await form.getByRole('button', { name: 'Запомнить' }).click()
  await expect(form.getByRole('alert')).toBeVisible()
  for (const [name, value] of [
    ['Калории, ккал', '361'],
    ['Белки, г', '11'],
    ['Жиры, г', '6'],
    ['Углеводы, г', '62'],
  ])
    await form.getByLabel(name).fill(value)
  expect(await extra(page)).toBeLessThanOrEqual(0)
  await form.getByRole('button', { name: 'Запомнить' }).click()
  await expect(porridge).toContainText('Твой продукт')
  await expect(porridge).toContainText('144\u00a0ккал')
  expect(saved).toEqual([])
  await press(page, 'Добавить')
  await expect(dialog(page)).toHaveCount(0)
  expect(saved[0].pack).toMatchObject(label)

  await page.getByRole('button', { name: 'Собрать', exact: true }).first().click()
  await write(page, sentence)
  await expect(rowsOf(page).first()).toContainText('Твой продукт')
  await expect(rowsOf(page).first()).toContainText('144\u00a0ккал')
})

test('a barcode gives the row the numbers of its pack', async ({ page }) => {
  const code = '4600605021514'
  await signIn(page, { entries: [] })
  const saved = await savedMeals(page)
  await page.route('**/api/barcode?**', (route) =>
    route.fulfill({
      json: {
        status: 1,
        product: { ...label, code, name: 'Овсянка быстрая' },
        incomplete: false,
        warning: false,
      },
    }),
  )
  await open(page)
  await write(page, sentence)
  await rowsOf(page).first().getByRole('button', { name: 'Штрихкод' }).click()
  await dialog(page).getByLabel('Цифры под штрихкодом').fill(code)
  await press(page, 'Найти')
  const form = dialog(page).getByRole('group', { name: 'С упаковки на 100 г' })
  await expect(form.getByLabel('Калории, ккал')).toHaveValue('361')
  await form.getByRole('button', { name: 'Запомнить' }).click()
  await expect(rowsOf(page)).toHaveCount(2)
  await expect(rowsOf(page).first()).toContainText('Овсянка быстрая')
  await press(page, 'Добавить')
  await expect(dialog(page)).toHaveCount(0)
  expect(saved[0].pack).toMatchObject({ code, name: 'Овсянка быстрая', said: label.name, grams: 40 })
})

test('words that were not understood wait below and get a food by hand', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await signIn(page, { entries: [] })
  await open(page)
  await write(page, '2 яйца, холодец 100 г')
  const plate = rowsOf(page)
  await expect(plate).toHaveCount(1)
  const rest = dialog(page).getByRole('region', { name: 'Не понято' })
  await expect(rest).toContainText('холодец 100 г')
  // Without a key nobody offers to ask Claude.
  await expect(rest.getByRole('button', { name: /Claude/ })).toHaveCount(0)
  expect(await extra(page)).toBeLessThanOrEqual(0)
  await rest.getByRole('button', { name: 'Выбрать из списка' }).click()
  await expect(dialog(page)).toContainText('Что это? Холодец')
  await dialog(page).getByLabel('Найти продукт').fill('блины')
  await press(page, 'Положить: Блины')
  await expect(rest).toHaveCount(0)
  await expect(plate).toHaveCount(2)
  await expect(plate.last().getByLabel(/граммы$/)).toHaveValue('100')
})

test('with a key only the words that were not understood go to Claude', async ({ page }) => {
  const asked = []
  await signIn(page, { entries: [] })
  await page.route('**/api/me', (route) =>
    route.fulfill({
      json: {
        user: { id: 'me', name: 'Саша', username: 'sasha', admin: false },
        ...{ goals, aiConfigured: true, pushKey: null },
      },
    }),
  )
  await page.route('**/api/ai', (route) => {
    asked.push(route.request().postDataJSON())
    const meal = { name: 'Холодец домашний', grams: 100, protein: 5, fat: 15, carbs: 50 }
    return route.fulfill({ json: { meal, note: 'Обычный кусок.' } })
  })
  const saved = await savedMeals(page)
  await page.reload()
  await open(page)
  await write(page, '2 яйца, холодец 100 г, кофе с молоком')
  await press(page, 'Спросить Claude только об этом')
  await expect(rowsOf(page).last()).toContainText('Холодец домашний')
  await expect(rowsOf(page).last()).toContainText('355\u00a0ккал')
  await expect(rowsOf(page).last()).toContainText('Обычный кусок.')
  expect(asked).toEqual([{ mode: 'meal', date: today, text: 'холодец 100 г' }])
  await press(page, 'Добавить')
  await expect(dialog(page)).toHaveCount(0)
  // The list of foods would hide the холодец, so the meal keeps only its numbers.
  expect(saved[0].parts ?? []).toEqual([])
})

test('a sentence in Kazakh is read and answered in Kazakh', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await page.addInitScript(() => localStorage.setItem('gymd-lang', '"kk"'))
  await signIn(page, { entries: [] })
  await open(page, kk)
  await dialog(page)
    .getByLabel(kk('Напиши, что ешь'))
    .fill('40 г ботқа Добрый день және 2 тілім нан жедім, холодец')
  await press(page, kk('Положить на тарелку'))
  const rows = rowsOf(page, kk('На тарелке'))
  await expect(rows).toHaveCount(2)
  await expect(rows.first()).toContainText(kk('Считаю как «Овсянка сухая»'))
  await expect(rows.last()).toContainText('2\u00a0тілім, әрқайсысын 29\u00a0г деп есептеймін')
  await expect(dialog(page).getByRole('region', { name: kk('Не понято') })).toContainText('холодец')
  await rows
    .first()
    .getByRole('button', { name: kk('С упаковки') })
    .click()
  expect(await extra(page)).toBeLessThanOrEqual(0)
  // Nothing on the sheet stays Russian, except what the person typed.
  const russian = await dialog(page).evaluate((box) => {
    const copy = box.cloneNode(true)
    for (const own of copy.querySelectorAll('[translate="no"]')) own.remove()
    return copy.innerText
  })
  expect(russian).not.toMatch(/считаю|упаковк|понято|ломтик|тарелк|каша|хлеб|выбрать/i)
})

for (const [width, height] of [
  [390, 844],
  [360, 640],
])
  for (const lang of ['ru', 'kk'])
    test(`the sentence and the usual meals stand first at ${width}x${height} (${lang})`, async ({
      page,
    }) => {
      const say = lang === 'kk' ? kk : (text) => text
      await page.addInitScript((lang) => localStorage.setItem('gymd-lang', JSON.stringify(lang)), lang)
      await page.setViewportSize({ width, height })
      await signIn(page)
      const saved = await savedMeals(page)
      // One tap on the menu, and both can be used without scrolling.
      const menu = page.getByRole('navigation')
      await menu.getByRole('button', { name: say('Еда'), exact: true }).click()
      const field = page.getByLabel(say('Напиши, что ешь'))
      const plus = page.locator('.usual .usual-add').first()
      await expect(field).toBeInViewport({ ratio: 1 })
      await expect(plus).toBeInViewport({ ratio: 1 })
      const [bar, last] = [await menu.boundingBox(), await plus.boundingBox()]
      expect(last.y + last.height).toBeLessThanOrEqual(bar.y)
      expect(await page.evaluate(() => scrollY)).toBe(0)
      // The plate of the day comes next and stays the big picture.
      const [plate, usual] = [page.locator('.summary .table-top'), page.locator('.usual')]
      expect((await plate.boundingBox()).y).toBeGreaterThan((await usual.boundingBox()).y)
      // As wide as its card, 16 pixels are left at each side.
      const card = await page.locator('.summary').boundingBox()
      expect(Math.round((await plate.boundingBox()).width)).toBe(Math.round(card.width - 32))
      await plus.click()
      await expect.poll(() => saved.length).toBe(1)
      expect(saved[0]).toMatchObject({ type: 'meals', date: today, name: 'Гречка с курицей' })
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
    })

test('one field and one tap write a sentence, and only what was eaten', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await signIn(page, { entries: [] })
  const saved = await savedMeals(page)
  await page.getByRole('navigation').getByRole('button', { name: 'Еда', exact: true }).click()
  const card = page.locator('.say')
  const field = card.getByLabel('Напиши, что ешь')
  const write = card.getByRole('button', { name: /^Записать/ })
  // The whole sentence can be seen, also when it needs a second line.
  const hidden = () => field.evaluate((box) => box.scrollHeight - box.clientHeight)
  expect(await hidden()).toBe(0)
  await field.fill('съела бургер, можно ещё фри?')
  expect(await hidden()).toBe(0)
  await field.fill('съела бургер и колу 0,5, можно ещё фри?')
  await expect(card.getByRole('listitem')).toHaveCount(2)
  await expect(card).toContainText('Об этом ты спрашиваешь, в запись не войдёт: Картофель фри')
  // Enter closes the keyboard, it writes nothing.
  await field.press('Enter')
  expect(saved).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
  await write.click()
  await expect(field).toHaveValue('')
  expect(saved).toHaveLength(1)
  expect(saved[0].parts).toEqual([
    { id: 'burger', grams: 220 },
    { id: 174852, grams: 500 },
  ])
  // What nobody understood is named, and the plate opens instead of a record without it.
  await field.fill('2 яйца и холодец 100 г')
  await expect(card).toContainText('Не понято: холодец 100 г')
  await expect(write).toHaveCount(0)
  await card.getByRole('button', { name: 'Положить на тарелку' }).click()
  await expect(rowsOf(page)).toHaveCount(1)
  await expect(dialog(page).getByRole('region', { name: 'Не понято' })).toContainText('холодец 100 г')
  // Closing the sheet leaves the sentence in the field, saving empties it.
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toHaveCount(0)
  await expect(field).toHaveValue('2 яйца и холодец 100 г')
  await field.fill('2 яйца')
  await card.getByRole('button', { name: 'Поправить' }).click()
  await press(page, 'Добавить')
  await expect(dialog(page)).toHaveCount(0)
  await expect(field).toHaveValue('')
  expect(saved).toHaveLength(2)
})

const yesterday = '2026-12-22'
const wide = (page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
const told = (saved) => saved.map(({ date, meal, name }) => [date, meal, name])
async function food(page, say = (text) => text) {
  await page
    .getByRole('navigation')
    .getByRole('button', { name: say('Еда'), exact: true })
    .click()
  const card = page.locator('.say')
  return { card, field: card.getByLabel(say('Напиши, что ешь')) }
}

test('a sentence about a whole day is written meal by meal', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await signIn(page, { entries: [] })
  const saved = await savedMeals(page)
  const { card, field } = await food(page)
  await field.fill('утром каша 200 г, в обед борщ 300 г, вечером не ел хлеб, рыба 200 г')
  await expect(card.getByRole('heading', { level: 3 })).toHaveText(['Завтрак', 'Обед', 'Ужин'])
  await expect(card).toContainText('Не съедено, не записываю: хлеб')
  expect(await wide(page)).toBe(0)
  await card.getByRole('button', { name: /^Записать/ }).click()
  await expect(field).toHaveValue('')
  expect(told(saved)).toEqual([
    [today, 'Завтрак', 'Каша'],
    [today, 'Обед', 'Борщ'],
    [today, 'Ужин', 'Рыба'],
  ])
  // The plate of the sheet keeps the meals apart too, also when one of them fails to be saved at first.
  saved.length = 0
  let lost = true
  await page.route('**/api/entries', (route) => {
    if (!lost || route.request().postDataJSON().meal !== 'Обед') return route.fallback()
    lost = false
    return route.fulfill({ status: 500, json: { error: 'Попробуй ещё раз.' } })
  })
  await field.fill('утром каша 200 г, в обед борщ 300 г')
  await card.getByRole('button', { name: 'Поправить' }).click()
  await expect(rowsOf(page, 'Завтрак')).toHaveCount(1)
  await expect(rowsOf(page, 'Обед')).toHaveCount(1)
  expect(await extra(page)).toBeLessThanOrEqual(0)
  await press(page, 'Добавить')
  await expect(dialog(page).getByRole('alert')).toBeVisible()
  // Breakfast is saved and gone from the plate, lunch waits there.
  await expect(rowsOf(page)).toContainText('Борщ')
  await press(page, 'Добавить')
  await expect(dialog(page)).toHaveCount(0)
  expect(told(saved)).toEqual([
    [today, 'Завтрак', 'Каша'],
    [today, 'Обед', 'Борщ'],
  ])
})

test('food of yesterday is written for yesterday after a question', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await signIn(page, { entries: [] })
  const saved = await savedMeals(page)
  const { card, field } = await food(page)
  await field.fill('вчера на ужин плов 300 г')
  await expect(card).toContainText('На какой день записать?')
  await expect(card.getByRole('button', { name: /^Записать/ })).toHaveCount(0)
  expect(await wide(page)).toBe(0)
  await card.getByRole('button', { name: 'Вчера, 22 декабря', exact: true }).click()
  await expect(field).toHaveValue('')
  await field.fill('вчера на ужин плов 300 г')
  await card.getByRole('button', { name: 'Сегодня, 23 декабря', exact: true }).click()
  await expect(field).toHaveValue('')
  // On the plate the same question has to be answered before the meal is saved.
  await field.fill('вчера на ужин плов 300 г')
  await card.getByRole('button', { name: 'Поправить' }).click()
  await press(page, 'Добавить')
  await expect(dialog(page).getByRole('alert')).toContainText('Выбери, на какой день записать.')
  await press(page, 'Вчера, 22 декабря')
  await expect(dialog(page).getByLabel('Приём пищи')).toHaveValue('Ужин')
  await press(page, 'Добавить')
  await expect(dialog(page)).toHaveCount(0)
  expect(told(saved)).toEqual([
    [yesterday, 'Ужин', 'Плов'],
    [today, 'Ужин', 'Плов'],
    [yesterday, 'Ужин', 'Плов'],
  ])
})

test('«как обычно» offers the usual meal, bought food waits for an answer', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 })
  const usual = (date) => ({
    ...{ id: 'usual-' + date, type: 'meals', date, meal: 'Завтрак', name: 'Сырники от мамы' },
    ...{ grams: 180, kcal: 390, protein: 28, fat: 16, carbs: 33 },
  })
  await signIn(page, { entries: ['2026-12-20', '2026-12-21', yesterday].map(usual) })
  const saved = await savedMeals(page)
  const { card, field } = await food(page)
  await field.fill('завтрак как обычно, в обед суп 300 г')
  await expect(card).toContainText('Что из обычного? завтрак как обычно')
  await expect(card.getByRole('button', { name: /^Записать/ })).toHaveCount(0)
  await card.getByRole('button', { name: /^Сырники от мамы/ }).click()
  expect(await wide(page)).toBe(0)
  await card.getByRole('button', { name: /^Записать/ }).click()
  await expect(field).toHaveValue('')
  expect(told(saved)).toEqual([
    [today, 'Обед', 'Суп'],
    [today, 'Завтрак', 'Сырники от мамы'],
  ])
  saved.length = 0
  await field.fill('купила творог 200 г, завтрак как обычно')
  await card.getByRole('button', { name: 'Положить на тарелку' }).click()
  await dialog(page)
    .getByRole('region', { name: 'Что из обычного?' })
    .getByRole('button')
    .first()
    .click()
  await expect(rowsOf(page)).toHaveCount(1)
  await press(page, 'Добавить')
  await expect(dialog(page)).toHaveCount(0)
  expect(told(saved)).toEqual([[today, 'Завтрак', 'Сырники от мамы']])
  // Bought food comes to the plate only by a tap.
  await field.fill('купила творог 200 г')
  await expect(card).toContainText('Куплено, но не съедено, не записываю: творог 200 г')
  await card.getByRole('button', { name: 'Положить на тарелку' }).click()
  const bought = dialog(page).getByRole('region', { name: 'Это съедено?' })
  await expect(rowsOf(page)).toHaveCount(0)
  expect(await extra(page)).toBeLessThanOrEqual(0)
  await bought.getByRole('button', { name: 'Положить на тарелку' }).click()
  await expect(bought).toHaveCount(0)
  await expect(rowsOf(page).getByLabel(/граммы$/)).toHaveValue('200')
})

test('a day in Kazakh is asked about in Kazakh', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await page.addInitScript(() => localStorage.setItem('gymd-lang', '"kk"'))
  await signIn(page, { entries: [] })
  const saved = await savedMeals(page)
  const { card, field } = await food(page, kk)
  await field.fill('кеше таңертең ботқа 200 г, кешке палау жедім, нан жеген жоқпын')
  await expect(card.getByRole('heading', { level: 3 })).toHaveCount(2)
  await expect(card).toContainText(kk('Не съедено, не записываю:') + ' нан')
  await expect(card).toContainText(kk('На какой день записать?'))
  const russian = await card.evaluate((box) => {
    const copy = box.cloneNode(true)
    for (const own of copy.querySelectorAll('[translate="no"], textarea')) own.remove()
    return copy.innerText
  })
  expect(russian).not.toMatch(/завтрак|ужин|вчера|сегодня|декабр|записать|съедено/i)
  expect(await wide(page)).toBe(0)
  await card.getByRole('button', { name: /^Кеше, / }).click()
  await expect(field).toHaveValue('')
  expect(saved.map(({ date, meal }) => [date, meal])).toEqual([
    [yesterday, 'Завтрак'],
    [yesterday, 'Ужин'],
  ])
})
