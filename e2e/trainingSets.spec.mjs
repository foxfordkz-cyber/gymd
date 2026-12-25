// A plan from an AI with warm-up sets, a superset and a reserve: pasted, trained and written down.
import { expect, test } from '@playwright/test'
import { entryData } from '../server/shared.js'
import { goals, signIn, today } from './diary.mjs'
import { tab } from './menu.mjs'

// WebKit sends the requests of a page through its service worker, past the answers of page.route.
test.use({ serviceWorkers: 'block' })
const PLAN = `Среда: Верх
A1. Жим лёжа 2x8, запас 2, 2 разминочных подхода
A2. Подтягивания 2x6
Планка 1x40 сек`
const dialog = (page) => page.getByRole('dialog')
const rest = (page) => page.getByRole('region', { name: 'Отдых' })
const heading = (page, name) => expect(dialog(page).getByRole('heading', { name })).toBeVisible()
const fits = async (page) => {
  const wide = await page.evaluate(() =>
    Math.max(
      ...[document.documentElement, ...document.querySelectorAll('.sheet, .rest-screen')].map(
        (box) => box.scrollWidth - box.clientWidth,
      ),
    ),
  )
  expect(wide).toBeLessThanOrEqual(0)
}

// Keeps the plan and the sets like the server, with the same check.
async function open(page, own = { ...goals, week: undefined }) {
  const before = {
    ...{ id: 'old', type: 'workouts', date: '2026-12-16', name: 'Жим лёжа', kg: 60, sets: 2, reps: 8 },
  }
  const items = [before]
  await signIn(page, { entries: items, own, feelings: [] })
  await page.route('**/api/entries**', async (route) => {
    const request = route.request()
    const id = new URL(request.url()).pathname.split('/entries/')[1]
    const at = items.findIndex((item) => item.id === id)
    const body = request.postDataJSON()
    const entry = { id: id ?? body.clientId, type: body.type, date: body.date, ...entryData(body) }
    if (at < 0) items.push(entry)
    else items[at] = entry
    return route.fulfill({ json: { entry } })
  })
  return (name) => items.find((item) => item.date === today && item.name === name)
}

test('a pasted superset goes in turn with one rest, warm-up sets are no sets', async ({ page }) => {
  const saved = await open(page)
  await tab(page, 'План')
  await page.getByRole('button', { name: 'Вставить план от ИИ' }).click()
  await dialog(page).locator('textarea').last().fill(PLAN)
  const read = dialog(page).getByRole('button', { name: 'Разобрать план' })
  // Several lines at once are read without the button.
  if (await read.isVisible()) await read.click()
  await expect(dialog(page).locator('.import-day li').nth(1)).toContainText('Суперсет с верхним')
  await fits(page)
  await dialog(page).getByRole('button', { name: 'Поставить в неделю · 1 день' }).click()
  await expect(dialog(page)).toHaveCount(0)

  await tab(page, 'День')
  await expect(page.locator('.session-line.planned').first()).toContainText('суперсет')
  await page.getByRole('button', { name: /^Начать/ }).click()
  await heading(page, 'Жим лёжа')
  await expect(dialog(page)).toContainText('сил осталось ещё на 2 повтора')
  await expect(dialog(page)).toContainText('Суперсет: по очереди с «Подтягивания»')
  await fits(page)

  // Two warm-up sets, lighter than the work, and no rest after them.
  for (const n of [1, 2])
    await dialog(page)
      .getByRole('button', { name: `Разминка ${n} готова` })
      .click()
  await expect(rest(page)).toHaveCount(0)
  await dialog(page).getByRole('button', { name: 'Подход 1 готов' }).click()

  // Straight on to the other exercise, and only now the rest.
  await heading(page, 'Подтягивания')
  await expect(rest(page)).toHaveCount(0)
  await dialog(page).getByRole('button', { name: 'Подход 1 готов' }).click()
  await expect(rest(page)).toContainText('Дальше подход 2')
  await expect(rest(page)).toContainText('Жим лёжа')
  await fits(page)

  // The mark says how many more were possible, one tap makes it exact.
  await rest(page).getByRole('button', { name: 'В самый раз' }).click()
  await expect(rest(page).getByRole('group', { name: 'Сколько ещё можно было' })).toContainText('2–3')
  await rest(page).getByRole('button', { name: 'Больше', exact: true }).click()
  await expect.poll(() => saved('Подтягивания')?.setsData[0]).toMatchObject({ feel: 'right', left: 3 })
  await rest(page)
    .getByRole('button', { name: /Жим лёжа/ })
    .click()
  await heading(page, 'Жим лёжа')
  await dialog(page).getByRole('button', { name: 'Подход 2 готов' }).click()
  await heading(page, 'Подтягивания')

  const press = saved('Жим лёжа')
  expect(press.setsData.map((s) => [!!s.warm, s.done])).toEqual([
    [true, true],
    [true, true],
    [false, true],
    [false, true],
  ])
  expect([press.sets, press.kg, press.reps]).toEqual([2, 60, 8])
  expect(press.setsData[0].kg).toBeLessThan(press.setsData[1].kg)
  expect(press.setsData[1].kg).toBeLessThan(60)
})

test('two exercises of a day become a superset in the plan', async ({ page }) => {
  const own = (name) => ({ name, sets: 3, reps: 10 })
  const day = { name: 'Верх', lifts: ['Жим лёжа', 'Подтягивания', 'Планка'].map(own) }
  await open(page, { ...goals, week: goals.week.map((old, i) => (i === 2 ? day : old)) })
  await tab(page, 'План')
  await page.locator('.plan-day.busy', { hasText: 'Верх' }).first().click()
  await expect(dialog(page).locator('.lift-tie')).toHaveCount(0)
  await dialog(page).getByRole('button', { name: 'Собрать суперсет' }).click()
  await dialog(page).getByRole('button', { name: 'Суперсет · Жим лёжа, Подтягивания' }).click()
  await dialog(page).getByRole('button', { name: 'Готово' }).click()
  await expect(dialog(page).locator('.lift-tie')).toHaveCount(1)
  await expect(dialog(page).locator('.lift-tie')).toHaveAttribute('aria-pressed', 'true')
  await fits(page)
  await dialog(page).getByRole('button', { name: 'Сохранить день' }).click()
  await expect(dialog(page)).toHaveCount(0)
  await tab(page, 'День')
  await expect(page.locator('.session-line.planned', { hasText: 'суперсет' })).toHaveCount(2)
})
