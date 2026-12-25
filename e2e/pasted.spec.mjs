// A day of food that another AI has counted: from the copied answer to the diary in two taps, and again and again
// on the same day without writing anything twice. All foods are made up.
import { mkdirSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { goals, signIn, today } from './diary.mjs'

// The requests go to the made-up server below, WebKit would let a service worker pass it by.
test.use({ serviceWorkers: 'block' })
const HEAD = `| Приём | Продукт | Порция | Калории | Белки | Жиры | Углеводы |
|---|---|---|---|---|---|---|`
const ROWS = {
  muesli: '| Завтрак (8:30) | Мюсли с молоком | ~240–260 г | ~300–320 ккал | ~11 г | ~8 г | ~48 г |',
  banana: '| Завтрак | Банан | 120 г | 107 ккал | 1,3 г | 0,4 г | 25 г |',
  borsch: '| Обед | **Борщ со сметаной** | 350 г | 230 ккал | 9 г | 12 г | 21 г |',
  cutlet: '| Обед | Куриная котлета | 100 г | 190 ккал | 17 г | 11 г | 6 г |',
  kefir: '| Перекус | Кефир 1% | 250 мл | 100 ккал | 7 г | 2,5 г | 10 г |',
  second: '| Перекус | Банан | 115 г | 103 ккал | 1,2 г | 0,4 г | 24 г |',
  more: '| Обед | Куриная котлета | 180 г | 342 ккал | 30 г | 20 г | 11 г |',
}
const table = (...rows) =>
  `Вот твой день, среда, 23 декабря:\n\n${HEAD}\n${rows.map((row) => ROWS[row]).join('\n')}\n\nЕсли борщ был с хлебом, добавь 80 ккал.`

const sheet = (page) => page.getByRole('dialog')
const card = (page) => sheet(page).getByRole('article').last()
const PASTE = { ru: 'Вставить', kk: 'Қою' }
const ALL = { ru: 'Записать всё', kk: 'Бәрін жазу' }
// The clipboard of a phone cannot be filled by a test in every browser, this one can.
const clipboard = (page) =>
  page.addInitScript(() => {
    globalThis.copied = { text: '', html: '' }
    const item = () => ({
      types: ['text/plain', ...(globalThis.copied.html ? ['text/html'] : [])],
      getType: async (type) =>
        new Blob([globalThis.copied[type === 'text/html' ? 'html' : 'text']], { type }),
    })
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        read: async () => [item()],
        readText: async () => globalThis.copied.text,
        writeText: async (text) => void (globalThis.copied = { text, html: '' }),
      },
    })
  })
async function paste(page, text, lang = 'ru', html = '') {
  await page.evaluate((copied) => (globalThis.copied = copied), { text, html })
  const place = (await sheet(page).count()) ? sheet(page) : page
  await place.getByRole('button', { name: PASTE[lang], exact: true }).click()
}
// The server keeps what it gets.
async function diary(page, entries = []) {
  await clipboard(page)
  await signIn(page, { entries, own: goals })
  const sent = []
  await page.route('**/api/entries**', (route) => {
    const request = route.request()
    const body = request.postDataJSON()
    const id = request.url().split('entries/')[1]
    sent.push([request.method(), body])
    const at = entries.findIndex((e) => e.id === id)
    if (request.method() === 'DELETE') {
      entries.splice(at, 1)
      return route.fulfill({ json: { ok: true } })
    }
    const { clientId, previous, ...fields } = body
    const entry = { ...fields, id: id ?? 'kept-' + sent.length }
    entries.splice(at < 0 ? entries.length : at, at < 0 ? 0 : 1, entry)
    return route.fulfill({ json: { entry } })
  })
  return { sent, entries }
}
const names = (entries) => entries.map(({ meal, name }) => `${meal}: ${name}`)

test('two taps write the whole day, one takes it back', async ({ page }) => {
  const { sent, entries } = await diary(page)
  await paste(page, table('muesli', 'banana', 'borsch'))
  await expect(card(page).getByRole('heading', { level: 3 })).toHaveText(/3 блюда, 647 ккал/)
  // Nothing is written before the tap.
  expect(sent).toEqual([])
  await card(page).getByRole('button', { name: ALL.ru }).click()
  await expect(card(page).getByText('Записано', { exact: true })).toBeVisible()
  await expect
    .poll(() => names(entries))
    .toEqual([...['Завтрак: Мюсли с молоком', 'Завтрак: Банан', 'Обед: Борщ со сметаной']])
  expect(entries[0]).toMatchObject({
    date: today,
    grams: 250,
    kcal: 310,
    protein: 11,
    fat: 8,
    carbs: 48,
  })
  await card(page).getByRole('button', { name: 'Отменить' }).click()
  await expect.poll(() => entries).toEqual([])
  await expect(card(page).getByRole('button', { name: ALL.ru })).toBeVisible()
})

test('the same day comes three times, only new food is written', async ({ page }) => {
  const { entries } = await diary(page)
  await paste(page, table('muesli', 'banana'))
  await card(page).getByRole('button', { name: ALL.ru }).click()
  await expect.poll(() => entries.length).toBe(2)
  await paste(page, table('muesli', 'banana', 'borsch', 'cutlet'))
  await expect(card(page).getByRole('heading', { level: 3 })).toHaveText(/2 новых блюда, 420 ккал/)
  await expect(card(page).getByText('Уже записано: 2')).toBeVisible()
  await card(page).getByRole('button', { name: ALL.ru }).click()
  await expect.poll(() => entries.length).toBe(4)
  // Another portion of the cutlet waits for a word, the second banana of the day is new.
  await paste(page, table('muesli', 'banana', 'borsch', 'more', 'kefir', 'second'))
  await expect(card(page).getByRole('heading', { level: 3 })).toHaveText(/2 новых блюда, 203 ккал/)
  await expect(card(page).getByRole('button', { name: 'Не менять' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  // A tap on the food itself corrects its record as well, it never writes a second one beside it.
  const cutlet = card(page).getByRole('button', { name: /^Куриная котлета/ })
  await cutlet.click()
  await expect(card(page).getByRole('button', { name: 'Исправить' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await cutlet.click()
  await card(page).getByRole('button', { name: 'Исправить' }).click()
  await card(page).getByRole('button', { name: ALL.ru }).click()
  await expect
    .poll(() => names(entries).sort())
    .toEqual([
      ...['Завтрак: Банан', 'Завтрак: Мюсли с молоком', 'Обед: Борщ со сметаной'],
      ...['Обед: Куриная котлета', 'Перекус: Банан', 'Перекус: Кефир 1%'],
    ])
  expect(entries.find(({ name }) => name === 'Куриная котлета').kcal).toBe(342)
  await paste(page, table('muesli', 'banana', 'borsch', 'more', 'kefir', 'second'))
  await expect(card(page).getByRole('heading', { level: 3 })).toHaveText('Всё это уже в дневнике')
  await expect(card(page).getByRole('button', { name: ALL.ru })).toHaveCount(0)
})

test('one tap leaves a food out, one moves it to another meal', async ({ page }) => {
  const { entries } = await diary(page)
  await paste(page, table('muesli', 'banana', 'borsch'))
  await card(page)
    .getByRole('button', { name: /^Мюсли с молоком/ })
    .click()
  await card(page).getByRole('button', { name: 'Приём позже: Банан' }).click()
  await expect(card(page).getByRole('button', { name: 'Приём позже: Банан' })).toBeFocused()
  await card(page).getByRole('button', { name: ALL.ru }).click()
  await expect.poll(() => names(entries)).toEqual(['Обед: Банан', 'Обед: Борщ со сметаной'])
})

test('a paste by the keyboard, cells of a page and a day without the network', async ({
  page,
  context,
}) => {
  const { entries } = await diary(page)
  await page.getByLabel('Спроси своими словами').fill(table('muesli', 'banana'))
  await expect(card(page).getByRole('heading', { level: 3 })).toHaveText(/2 блюда, 417 ккал/)
  const rows = [
    ['Продукт', 'Граммы', 'Ккал', 'Белки', 'Жиры', 'Углеводы'],
    ['Плов с курицей', '300', '510', '24', '18', '63'],
  ]
  const html = `<table>${rows.map((row) => `<tr>${row.map((cell) => `<td>${cell}</td>`).join('')}</tr>`).join('')}</table>`
  await context.setOffline(true)
  await paste(page, rows.flat().join(' '), 'ru', html)
  await expect(card(page).getByRole('heading', { level: 3 })).toHaveText(/1 блюдо, 510 ккал/)
  await card(page).getByRole('button', { name: 'Записать', exact: true }).click()
  await expect(card(page).getByText('Записано', { exact: true })).toBeVisible()
  expect(entries).toEqual([])
  await context.setOffline(false)
  await expect.poll(() => names(entries)).toEqual(['Завтрак: Плов с курицей'])
})

test('another text only fills the field, a long one without a table asks for a table', async ({
  page,
}) => {
  await diary(page)
  await paste(page, 'Хорошо ли есть борщ каждый день?')
  await expect(page.getByLabel('Спроси своими словами')).toHaveValue('Хорошо ли есть борщ каждый день?')
  await expect(sheet(page)).toHaveCount(0)
  await page
    .getByLabel('Спроси своими словами')
    .fill(
      'Сегодня получилось сытно, и вот почему я так думаю. '.repeat(14) +
        'В супе примерно столько ккал, в хлебе меньше ккал, а в сумме ккал хватает.',
    )
  await page.getByRole('button', { name: 'Спросить', exact: true }).click()
  await card(page).getByRole('button', { name: 'Скопировать просьбу для Gemini' }).click()
  expect(await page.evaluate(() => globalThis.copied.text)).toContain('Приём | Продукт | Граммы')
})

// Set PICTURES to a folder to look at the card.
const folder = process.env.PICTURES
for (const lang of ['ru', 'kk'])
  for (const width of [320, 390])
    test(`the card on a phone of ${width} px, ${lang}`, async ({ page }) => {
      const errors = []
      page.on('pageerror', (e) => errors.push(e.message))
      await page.addInitScript((lang) => {
        localStorage.setItem('gymd-lang', JSON.stringify(lang))
        globalThis.untranslated = new Set()
      }, lang)
      await page.setViewportSize({ width, height: width === 320 ? 640 : 844 })
      await diary(page)
      const shot = async (name) => {
        if (!folder) return
        mkdirSync(folder, { recursive: true })
        await page.waitForTimeout(900)
        await page.screenshot({ path: `${folder}/${lang}-${width}-${name}.png` })
      }
      // The page glides to a new card, so the places are read until they are at rest.
      const fits = () =>
        expect
          .poll(() =>
            page.evaluate(() => {
              const box = document.querySelector('.helper').closest('.inner')
              // The big button stands free over the field, and the empty field has one line.
              const bar = document.querySelector('.talk-bar.dock')
              const over = [...document.querySelectorAll('.pasted-save')]
                .at(-1)
                .getBoundingClientRect().bottom
              const small = [...document.querySelectorAll('.pasted button')].filter((button) => {
                const { width, height } = button.getBoundingClientRect()
                return height < 43.5 || width < 39.5
              })
              return [
                document.documentElement.scrollWidth - innerWidth,
                box.scrollWidth - box.clientWidth,
                Math.max(0, Math.round(over - bar.getBoundingClientRect().top)),
                Math.round(bar.querySelector('textarea').getBoundingClientRect().height),
                small.map((button) => {
                  const { width, height } = button.getBoundingClientRect()
                  return `${button.textContent || button.ariaLabel} ${width}×${height}`
                }),
              ]
            }),
          )
          .toEqual([0, 0, 0, 48, []])
      await shot('0-day')
      await paste(page, table('muesli', 'banana', 'borsch', 'cutlet'), lang)
      const save = card(page).getByRole('button', { name: ALL[lang] })
      // The whole day is in reach without scrolling.
      await expect(save).toBeInViewport()
      await fits()
      await shot('1-new')
      await save.click()
      await expect(save).toHaveCount(0)
      await shot('2-written')
      await paste(page, table('muesli', 'banana', 'borsch', 'more', 'kefir', 'second'), lang)
      await expect(save).toBeInViewport()
      await fits()
      await shot('3-again')
      await card(page).locator('summary').click()
      await card(page).locator('summary').scrollIntoViewIfNeeded()
      await shot('4-known')
      await fits()
      // The names of the foods come from the text of the person, nobody translates them.
      const left = await page.evaluate(() => [...globalThis.untranslated])
      expect(left.filter((text) => !/Мюсли|Борщ|котлета/.test(text))).toEqual([])
      expect(errors).toEqual([])
    })
