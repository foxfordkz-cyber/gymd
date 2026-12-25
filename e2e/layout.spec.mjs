// Small things that a person sees at once: a hidden button, cards that touch, torn words.
import { expect, test } from '@playwright/test'
import { goals, signIn } from './diary.mjs'
import { tab } from './menu.mjs'

test.use({ serviceWorkers: 'block' })

async function demo(page, day) {
  await page.clock.setFixedTime(new Date(day + 'T10:00:00'))
  await page.goto('/')
  await page.getByRole('button', { name: 'Попробовать демо без входа' }).click()
}
const lifts = ['Приседания', 'Жим лёжа', 'Подтягивания'].map((name) => ({ name, sets: 3, reps: 8 }))
const longTitle = { ...goals, week: Array(7).fill({ name: 'Спина, плечи и бицепс', lifts }) }
// The cards rise when a page opens. A place is measured only when nothing moves any more.
const box = (locator) =>
  locator.evaluate(async (e) => {
    const moving = () =>
      document
        .getAnimations()
        .filter((a) => a.playState === 'running' && a.effect.getComputedTiming().endTime !== Infinity)
    while (moving().length) await Promise.allSettled(moving().map((a) => a.finished))
    return e.getBoundingClientRect().toJSON()
  })

for (const [name, open] of [
  ['the demo', (page) => demo(page, '2026-12-23')],
  ['the demo with the card of the week', (page) => demo(page, '2026-12-21')],
  ['a long title and a friend', (page) => signIn(page, { own: longTitle, shared: ['workouts'] })],
  ['a first plan', (page) => signIn(page, { own: longTitle, entries: [] })],
])
  test(`the main button of the day is seen without scrolling: ${name}`, async ({ page }) => {
    for (const [width, height] of [
      [390, 844],
      [360, 740],
    ]) {
      await page.setViewportSize({ width, height })
      await open(page)
      const start = page.locator('.session').getByRole('button', { name: /^Начать/ })
      await expect(start).toBeVisible()
      await expect(page.locator('.session .planned')).toHaveCount(3)
      if (name.includes('card')) await expect(page.locator('.story-card')).toBeEnabled()
      const menu = await box(page.getByRole('navigation', { name: 'Разделы' }))
      const { top, bottom } = await box(start)
      expect(await page.evaluate(() => scrollY)).toBe(0)
      expect(top, `${width}: starts on the screen`).toBeGreaterThan(0)
      expect(bottom, `${width}: ends above the menu`).toBeLessThanOrEqual(menu.top)
    }
  })

test('the weekdays do not touch the card below them', async ({ page }) => {
  await signIn(page)
  for (const name of ['Тело', 'Еда', 'Деньги']) {
    await tab(page, name)
    const week = await box(page.locator('.week'))
    const card = await box(page.locator('.week ~ .columns .card').first())
    expect(card.top - week.bottom, name).toBeGreaterThanOrEqual(12)
  }
  // A Monday of rest with the card of the last week.
  await page.clock.setFixedTime(new Date('2026-12-21T10:00:00'))
  await page.reload()
  await tab(page, 'День')
  const story = await box(page.locator('.week ~ .story-card'))
  expect(story.top - (await box(page.locator('.week'))).bottom).toBeGreaterThanOrEqual(12)
})

test('the week shows a training that no plan asked for', async ({ page }) => {
  await demo(page, '2026-12-23')
  await tab(page, 'План')
  const row = page.locator('.plan-day').first()
  await expect(row).toContainText('Грудь, спина и трицепс')
  await expect(row).toContainText('3 упражнения')
  await expect(row).not.toContainText('Отдых')
  await expect(row.getByLabel('Тренировка была')).toBeVisible()
  await expect(page.locator('.plan-day').nth(1)).toContainText('Отдых')
  await expect(page.locator('.plan-day.busy')).toHaveCount(3)
})

test('records and sets keep their words whole at 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await demo(page, '2026-12-23')
  await tab(page, 'Прогресс')
  const rows = page.locator('.records li')
  await expect(rows).toHaveCount(6)
  await box(rows.last())
  const room = await rows.evaluateAll((all) =>
    all.map((li) => {
      const text = document.createRange()
      text.selectNodeContents(li.querySelector('button > span:not(.won)'))
      const inner = text.getBoundingClientRect()
      const outer = li.getBoundingClientRect()
      return Math.min(inner.top - outer.top, outer.bottom - inner.bottom)
    }),
  )
  expect(Math.min(...room)).toBeGreaterThanOrEqual(8)
  // A word that is torn apart has a box on two lines.
  const torn = await page.locator('.records li button > span:not(.won)').evaluateAll((all) =>
    all.flatMap((span) => {
      const node = span.firstChild
      return [...node.data.matchAll(/\S+/g)].flatMap(({ 0: word, index }) => {
        const range = document.createRange()
        range.setStart(node, index)
        range.setEnd(node, index + word.length)
        return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1 ? [word] : []
      })
    }),
  )
  expect(torn).toEqual([])
  for (const set of await page.locator('.strength-list b span').all())
    expect((await box(set)).height).toBeLessThan(30)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
})

test('sleep and weight begin on one line, also when only one of them has a goal', async ({ page }) => {
  await signIn(page, { own: { ...goals, sleep: 8 } })
  await expect(page.locator('.measure.sleep')).toContainText('Цель')
  await expect(page.locator('.measure.weight')).not.toContainText('Цель')
  const [sleep, weight] = [
    await box(page.locator('.sleep > span')),
    await box(page.locator('.weight > span')),
  ]
  expect(Math.abs(sleep.top - weight.top)).toBeLessThan(1)
})

for (const lang of ['ru', 'kk'])
  test(`a number stays with its word at 320 px (${lang})`, async ({ page }) => {
    await page.addInitScript((lang) => localStorage.setItem('gymd-lang', JSON.stringify(lang)), lang)
    await page.setViewportSize({ width: 320, height: 700 })
    await page.clock.setFixedTime(new Date('2026-12-23T10:00:00'))
    await page.goto('/')
    await page.getByRole('button', { name: /демо/i }).click()
    const sections = page.getByRole('navigation').getByRole('button')
    for (const [section, rows, least] of [
      [1, '.plan-text .whole', 4],
      [2, '.usual .whole', 9],
    ]) {
      await sections.nth(section).click()
      await expect(page.locator(rows).nth(least - 1)).toBeVisible()
      const lines = await page
        .locator(rows)
        .evaluateAll((all) =>
          all.map((e) => [
            e.textContent,
            new Set([...e.getClientRects()].map((r) => Math.round(r.top))).size,
          ]),
        )
      expect(lines.filter(([, count]) => count !== 1)).toEqual([])
      // Nothing begins with the dot that ends the piece before it.
      expect(lines.filter(([text]) => /^\s*·/.test(text))).toEqual([])
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
  })

test('the words beside the signs of the coach stay inside the card at 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await signIn(page, { own: {}, entries: [] })
  await tab(page, 'Тело')
  await expect(page.locator('.coach-sign')).toHaveCount(3)
  const room = await page.locator('.coach-sign span > *').evaluateAll((all) =>
    all.map((e) => {
      const text = document.createRange()
      text.selectNodeContents(e)
      const card = e.closest('.card')
      const edge = card.getBoundingClientRect().right - parseFloat(getComputedStyle(card).paddingRight)
      return [e.textContent, edge - text.getBoundingClientRect().right]
    }),
  )
  expect(room.map(([word]) => word)).toContain('Тренировки')
  expect(room.filter(([, left]) => left < 0)).toEqual([])
})
