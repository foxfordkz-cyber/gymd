// The way from the empty field on the page of food to the written day. All foods are made up.
import { mkdirSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { goals, signIn, today } from './diary.mjs'

test.use({ serviceWorkers: 'block' })
const yesterday = '2026-12-22'
const TODAY = `Вот твой день, среда, 23 декабря:

| Приём | Продукт | Порция | Калории |
|---|---|---|---|
| Завтрак | Сырники со сметаной | 150 г | ~320–340 ккал |
| Обед | Плов | 300 г | 540 ккал |
| Обед | Компот из сухофруктов | 250 мл | 110 ккал |
| Поздний ужин | Кефир 1% | 250 мл | 100 ккал |
| Итого | | | 1 480 ккал |`
const YESTERDAY = `Всё, что было съедено вчера (вторник, 22 декабря):

- Обед: гуляш с пюре, 350 г — 460 ккал
- Ужин: винегрет, 200 г — 190 ккал`
const WORDS = {
  ru: {
    food: 'Еда',
    field: 'Вставь ответ из Gemini или напиши, что было на столе',
    ...{ paste: 'Вставить', all: 'Записать всё', done: 'Записано', close: 'Закрыть' },
  },
  kk: {
    food: 'Тамақ',
    field: 'Gemini жауабын қой немесе не жегеніңді жаз',
    ...{ paste: 'Қою', all: 'Бәрін жазу', done: 'Жазылды', close: 'Жабу' },
  },
}
const sheet = (page) => page.getByRole('dialog')
const card = (page) => sheet(page).getByRole('article').last()

async function open(page, text, lang = 'ru') {
  const entries = []
  await page.addInitScript(
    ([text, lang]) => {
      localStorage.setItem('gymd-lang', JSON.stringify(lang))
      globalThis.untranslated = new Set()
      Object.defineProperty(navigator, 'clipboard', { value: { readText: async () => text } })
    },
    [text, lang],
  )
  await signIn(page, { entries, own: goals })
  await page.route('**/api/entries**', (route) => {
    const request = route.request()
    if (request.method() !== 'POST') return route.fallback()
    const { clientId, previous, ...fields } = request.postDataJSON()
    const entry = { ...fields, id: 'kept-' + clientId }
    entries.push(entry)
    return route.fulfill({ json: { entry } })
  })
  await page.getByRole('navigation').getByRole('button', { name: WORDS[lang].food }).click()
  return entries
}
const told = (entries) => entries.map(({ date, meal, name }) => [date, meal, name])

// Set PICTURES to a folder to look at the way.
const folder = process.env.PICTURES
for (const lang of ['ru', 'kk'])
  for (const width of [320, 360])
    test(`from the empty field to the written day, ${width} px, ${lang}`, async ({ page }) => {
      const words = WORDS[lang]
      await page.setViewportSize({ width, height: width === 320 ? 640 : 760 })
      const shot = async (name) => {
        if (!folder) return
        mkdirSync(folder, { recursive: true })
        await page.waitForTimeout(900)
        await page.screenshot({ path: `${folder}/food-${lang}-${width}-${name}.png` })
      }
      const entries = await open(page, TODAY, lang)
      // The field says itself what it is for, and it is there without scrolling.
      await expect(page.getByText(words.field, { exact: true })).toBeInViewport()
      await expect(page.getByLabel(words.field)).toBeInViewport()
      const wide = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
      expect(await wide()).toBe(0)
      await shot('1-field')
      await page.getByRole('button', { name: words.paste, exact: true }).click()
      const save = card(page).getByRole('button', { name: words.all, exact: true })
      await expect(save).toBeInViewport()
      // The sum of the text differs, and its foods have no protein. Both stand over the first food.
      const notes = card(page).locator('.pasted-notes p')
      await expect(notes).toHaveCount(2)
      const [last, first] = await Promise.all([
        notes.last().boundingBox(),
        card(page).locator('.pasted-food').first().boundingBox(),
      ])
      expect(last.y + last.height).toBeLessThanOrEqual(first.y)
      await expect(notes.last()).toBeInViewport({ ratio: 1 })
      expect(entries).toEqual([])
      expect(await wide()).toBe(0)
      await shot('2-card')
      await save.click()
      // On the screen, not only somewhere in the card.
      await expect(card(page).getByText(words.done, { exact: true })).toBeInViewport({ ratio: 1 })
      await expect.poll(() => entries.length).toBe(4)
      expect(entries.at(-1)).toMatchObject({ date: today, meal: 'Ужин', name: 'Кефир 1%', grams: 250 })
      await shot('3-written')
      await sheet(page).getByRole('button', { name: words.close }).click()
      await expect(page.getByText('Сырники со сметаной').first()).toBeVisible()
      await shot('4-page')
      const left = await page.evaluate(() => [...globalThis.untranslated])
      expect(left.filter((text) => !/Сырники|Плов|Компот|Кефир/.test(text))).toEqual([])
    })

test('a text about yesterday says so before the tap and goes to yesterday', async ({ page }) => {
  const entries = await open(page, YESTERDAY)
  await page.getByRole('button', { name: 'Вставить', exact: true }).click()
  await expect(card(page).getByRole('button', { name: 'Вчера, 22 декабря' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await card(page).getByRole('button', { name: 'Записать всё за вчера' }).click()
  await expect
    .poll(() => told(entries))
    .toEqual([
      [yesterday, 'Обед', 'Гуляш с пюре'],
      [yesterday, 'Ужин', 'Винегрет'],
    ])
})

test('two days of one text are written one after the other', async ({ page }) => {
  const entries = await open(
    page,
    '**Вчера, 22 декабря**\n- Ужин: винегрет, 200 г — 190 ккал\n\n**Сегодня, 23 декабря**\n- Завтрак: блины, 150 г — 340 ккал\n- Обед: борщ, 350 г — 230 ккал',
  )
  await page.getByRole('button', { name: 'Вставить', exact: true }).click()
  await expect(card(page).getByText('В тексте есть и другой день.')).toBeVisible()
  await card(page).getByRole('button', { name: 'Записать всё', exact: true }).click()
  await expect.poll(() => entries.length).toBe(2)
  // The first card is written, the other day is one tap away and gets its own card.
  const other = card(page).getByRole('button', { name: 'Вчера: ещё 1 блюдо' })
  await expect(other).toBeInViewport({ ratio: 1 })
  if (folder) await page.screenshot({ path: `${folder}/two-1.png` })
  await other.click()
  await expect(sheet(page).getByRole('article')).toHaveCount(2)
  await expect(sheet(page).getByRole('button', { name: /ещё 1 блюдо/ })).toHaveCount(0)
  await expect(card(page).getByRole('button', { name: 'Записать за вчера' })).toBeInViewport()
  if (folder) {
    await page.waitForTimeout(900)
    await page.screenshot({ path: `${folder}/two-2.png` })
  }
  await card(page).getByRole('button', { name: 'Записать за вчера' }).click()
  await expect
    .poll(() => told(entries))
    .toEqual([
      [today, 'Завтрак', 'Блины'],
      [today, 'Обед', 'Борщ'],
      [yesterday, 'Ужин', 'Винегрет'],
    ])
})

test('words are a record on this page as well', async ({ page }) => {
  const entries = await open(page, '')
  const field = page.getByLabel(WORDS.ru.field)
  await field.fill('Утром 3 яйца, в обед плов')
  await field.press('Enter')
  await card(page).getByRole('button', { name: 'Записать всё', exact: true }).click()
  await expect
    .poll(() => told(entries))
    .toEqual([
      [today, 'Завтрак', 'Яйцо'],
      [today, 'Обед', 'Плов'],
    ])
})
