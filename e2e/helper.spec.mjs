import { expect, test } from '@playwright/test'
import { diary, down, he, she, steady } from '../tests/made-up/summer.mjs'
import { signIn } from './diary.mjs'

test.use({ serviceWorkers: 'block' })
const his = { own: he, entries: diary(he, steady) }
const hers = { own: she, entries: diary(she, down) }
const sheet = (page) => page.getByRole('dialog')
const answer = (page) => sheet(page).getByRole('region')
const questions = (page) =>
  sheet(page).getByRole('group', { name: 'Готовые вопросы' }).getByRole('button')
const ask = (page, name) => questions(page).filter({ hasText: name }).click()
const open = (page) => page.getByRole('button', { name: 'Помощник' }).click()
// How far something sticks out of the window or of the sheet.
const extra = (page) =>
  page.evaluate(() => {
    const box = document.querySelector('.helper').closest('.inner')
    return [document.documentElement.scrollWidth - innerWidth, box.scrollWidth - box.clientWidth]
  })
// Words that a narrow button or a tile broke in two.
const broken = (page) =>
  page.evaluate(() => {
    const out = []
    const walk = document.createTreeWalker(document.querySelector('.helper'), NodeFilter.SHOW_TEXT)
    for (let node; (node = walk.nextNode());)
      for (const { 0: word, index } of node.data.matchAll(/[\p{L}\d]+/gu)) {
        const range = document.createRange()
        range.setStart(node, index)
        range.setEnd(node, index + word.length)
        if (new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1) out.push(word)
      }
    return out
  })

for (const [who, person, first] of [
  ['he', his, 'Когда следующая тренировка?'],
  ['she', hers, 'Что мне съесть сейчас?'],
  ['an empty diary', { own: {}, entries: [] }, 'Что мне съесть сейчас?'],
])
  for (const lang of ['ru', 'kk'])
    test(`${who}: six questions, six answers, a small phone, ${lang}`, async ({ page }) => {
      const errors = []
      page.on('pageerror', (e) => errors.push(e.message))
      await page.addInitScript((lang) => {
        localStorage.setItem('gymd-lang', JSON.stringify(lang))
        globalThis.untranslated = new Set()
      }, lang)
      await page.setViewportSize({ width: 320, height: 640 })
      await signIn(page, person)
      await page.getByRole('button', { name: lang === 'ru' ? 'Помощник' : 'Көмекші' }).click()
      const tiles = page.locator('.helper-tile')
      await expect(tiles).toHaveCount(6)
      if (lang === 'ru') await expect(tiles.first()).toHaveText(first)
      expect(await broken(page)).toEqual([])
      for (let i = 0; i < 6; i++) {
        const title = await tiles.nth(i).innerText()
        await tiles.nth(i).click()
        await expect(answer(page)).toBeVisible()
        await expect(sheet(page).getByRole('heading').first()).toHaveText(title.replace(/\s+/g, ' '))
        expect((await answer(page).innerText()).length, title).toBeGreaterThan(20)
        await expect(answer(page).locator('svg').first()).toBeVisible()
        expect(await extra(page), title).toEqual([0, 0])
        expect(await broken(page), title).toEqual([])
        // The back button of the phone leads to the questions and not out of the page.
        await page.goBack()
        await expect(tiles).toHaveCount(6)
      }
      expect(await page.evaluate(() => [...globalThis.untranslated])).toEqual([])
      expect(errors).toEqual([])
    })

test('the plate of the answer is written down once', async ({ page }) => {
  await signIn(page, hers)
  const sent = []
  await page.route('**/api/entries', (route) => {
    sent.push(route.request().postDataJSON())
    return route.fulfill({ json: { entry: { ...sent.at(-1), id: 'plate' } } })
  })
  await open(page)
  await ask(page, 'съесть')
  await answer(page).getByRole('button', { name: 'Беру' }).click()
  await expect(answer(page).getByText('Записано в дневник')).toBeVisible()
  await expect(answer(page).getByRole('button', { name: 'Беру' })).toHaveCount(0)
  expect(sent.filter(({ type }) => type === 'meals')).toHaveLength(1)
  expect(sent[0].date).toBe('2026-12-23')
  expect(sent[0].parts.length).toBeGreaterThan(1)
})

test('an exercise for a weak muscle goes into the plan and is not offered twice', async ({ page }) => {
  await signIn(page, his)
  const sent = []
  await page.route('**/api/goals', (route) => {
    sent.push(route.request().postDataJSON())
    return route.fulfill({ json: { goals: { ...he, ...sent.at(-1) } } })
  })
  await open(page)
  await ask(page, 'мышцы')
  const step = answer(page).getByRole('button', { name: /^Поставить/ })
  await step.click()
  await expect(answer(page).getByText('Стоит в плане')).toBeVisible()
  await expect(step).toHaveCount(0)
  expect(sent).toHaveLength(1)
  expect(sent[0].week[5].lifts.find((l) => l.name === 'Приседания без веса').sets).toBe(5)
  await sheet(page).getByRole('button', { name: 'Назад' }).click()
  await ask(page, 'мышцы')
  await expect(answer(page).getByText('Стоит в плане')).toBeVisible()
})

test('a step that is not saved says so and stays', async ({ page }) => {
  await signIn(page, his)
  await page.route('**/api/goals', (route) =>
    route.fulfill({ status: 500, json: { error: 'Не получилось сохранить.' } }),
  )
  await open(page)
  await ask(page, 'мышцы')
  await answer(page)
    .getByRole('button', { name: /^Поставить/ })
    .click()
  await expect(answer(page).getByRole('alert')).toContainText('Не получилось сохранить.')
  await expect(answer(page).getByRole('button', { name: /^Поставить/ })).toBeEnabled()
})

test('the training of the day starts from its answer', async ({ page }) => {
  await signIn(page, hers)
  await open(page)
  await ask(page, 'тренировать')
  await expect(answer(page).getByText('Всё тело и кардио')).toBeVisible()
  await answer(page)
    .getByRole('button', { name: /^Начать/ })
    .click()
  await expect(page.locator('.helper')).toHaveCount(0)
  await expect(sheet(page).getByRole('heading', { name: 'Разминка' })).toBeVisible()
  // The page is still the diary: the answer left no step behind in the history of the browser.
  expect(await page.evaluate(() => history.state?.helper ?? null)).toBeNull()
})

test('own words go to Claude, a plan in the answer goes to the week', async ({ page }) => {
  await signIn(page, his)
  await page.route('**/api/me', (route) =>
    route.fulfill({
      json: {
        user: { id: 'me', name: 'Саша', username: 'sasha', admin: false },
        goals: he,
        aiConfigured: true,
      },
    }),
  )
  const asked = []
  const week = [null, { name: 'Верх', lifts: [{ name: 'Отжимания', sets: 4, reps: 12 }] }]
  while (week.length < 7) week.push(null)
  await page.route('**/api/chat', (route) => {
    asked.push(route.request().postDataJSON())
    const events = [
      { open: true },
      { card: { kind: 'plan', week, changed: [1, 3, 5] } },
      { head: 'Один день в неделю.' },
      { text: 'Начать можно с малого.' },
      { next: ['Добавь четверг'] },
      { done: true },
    ]
    return route.fulfill({
      contentType: 'text/event-stream',
      body: events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join(''),
    })
  })
  const saved = []
  await page.route('**/api/goals', (route) => {
    saved.push(route.request().postDataJSON())
    return route.fulfill({ json: { goals: { ...he, ...saved.at(-1) } } })
  })
  await page.reload()
  await open(page)
  const field = sheet(page).getByLabel('Спроси своими словами')
  await field.fill('Составь план на вторник')
  await sheet(page).getByRole('button', { name: 'Спросить', exact: true }).click()
  // The question stands over the answer, the field is empty again.
  await expect(
    sheet(page).getByRole('paragraph').filter({ hasText: 'Составь план на вторник' }),
  ).toBeVisible()
  await expect(field).toHaveValue('')
  await expect(sheet(page).getByRole('heading', { name: 'Один день в неделю.' })).toBeVisible()
  // Nothing changes before the tap.
  expect(saved).toEqual([])
  await sheet(page).getByRole('button', { name: 'Поставить в план' }).click()
  await expect(sheet(page).getByText('Стоит в плане')).toBeVisible()
  expect(saved.map((goals) => goals.week)).toEqual([week])
  // The next question takes the talk along.
  await sheet(page).getByRole('button', { name: 'Добавь четверг' }).click()
  await expect.poll(() => asked.length).toBe(2)
  expect(asked.map(({ text, date, lang }) => [text, date, lang])).toEqual([
    ['Составь план на вторник', '2026-12-23', 'ru'],
    ['Добавь четверг', '2026-12-23', 'ru'],
  ])
  expect(asked[1].talk.map(({ me }) => me)).toEqual(['Составь план на вторник'])
})

test('a pasted plan goes to the page that reads it', async ({ page }) => {
  await signIn(page, his)
  await open(page)
  await sheet(page)
    .getByLabel('Спроси своими словами')
    .fill('Вторник: Верх\nОтжимания 4x12\n\nЧетверг: Спина\nПодтягивания 4x6')
  await sheet(page).getByRole('button', { name: 'Спросить', exact: true }).click()
  await sheet(page).getByRole('button', { name: 'Поставить в план недели' }).click()
  await expect(sheet(page).getByRole('button', { name: /^Поставить в неделю/ })).toBeVisible()
})
