import { expect, test } from '@playwright/test'
import { december, goals, signIn } from './diary.mjs'
import { tab } from './menu.mjs'

test.use({ serviceWorkers: 'block' })
const story = (page) => page.getByRole('dialog', { name: /^Итоги недели/ })
const next = (page) => story(page).getByRole('button', { name: 'Дальше' })

test('a week is told page by page, up to a picture without food and weight', async ({ page }) => {
  await signIn(page)
  await tab(page, 'Прогресс')
  await page.getByRole('button', { name: 'Итоги недели 14 – 20 декабря' }).click()
  const shown = story(page)
  await expect(shown.getByRole('heading')).toHaveText('Твоя неделя')
  await expect(shown.getByText(/2\s+тренировки/)).toBeVisible()
  await next(page).click()
  await expect(shown.getByText('тренировки за неделю, цель 3')).toBeVisible()
  await next(page).click()
  // The 14th to the 20th have food on every day, four of them with enough protein.
  await expect(shown.getByText('ккал в среднем за день')).toBeVisible()
  await expect(shown.getByText(/Белка хватило в 4 днях из 7/)).toBeVisible()
  await shown.getByRole('button', { name: 'Назад' }).click()
  await expect(shown.getByText('тренировки за неделю, цель 3')).toBeVisible()
  await page.keyboard.press('ArrowRight')
  // What the coach says about the week stands before the last page.
  await page.keyboard.press('ArrowRight')
  await expect(shown.locator('.coach-verdict')).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await expect(shown.getByRole('heading')).toHaveText('Вот такая неделя')
  await expect(next(page)).toHaveCount(0)
  await expect(shown.locator('.story-post')).not.toContainText(/ккал|кг/)
  const saved = page.waitForEvent('download')
  await shown.getByRole('button', { name: 'Поделиться картинкой' }).click()
  expect((await saved).suggestedFilename()).toBe('gymd-week-2026-12-14.png')
  await shown.getByRole('button', { name: 'Готово' }).click()
  await expect(shown).toHaveCount(0)
})

test('the pages turn by themselves, a pause stops them', async ({ page }) => {
  await signIn(page)
  await tab(page, 'Прогресс')
  await page.getByRole('button', { name: 'Итоги недели 14 – 20 декабря' }).click()
  const moving = () =>
    page.evaluate(() => document.querySelector('.story-bars b').getAnimations()[0]?.playState)
  expect(await moving()).toBe('running')
  await story(page).getByRole('button', { name: 'Пауза' }).click()
  expect(await moving()).toBe('paused')
  await story(page).getByRole('button', { name: 'Продолжить' }).click()
  await page.evaluate(() => document.querySelector('.story-bars b').getAnimations()[0].finish())
  await expect(story(page).getByText('тренировки за неделю, цель 3')).toBeVisible()
})

test('nothing sticks out of the pages on a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await signIn(page, {
    own: { ...goals, weight: 70, sleep: 8, budget: 20000 },
    entries: [
      ...december,
      ...['14', '16', '18'].flatMap((day, i) => [
        { id: 'w' + i, type: 'weight', date: '2026-12-' + day, kg: 72 - i / 10 },
        { id: 's' + i, type: 'sleep', date: '2026-12-' + day, hours: 7.25 + i },
        { id: 'k' + i, type: 'steps', date: '2026-12-' + day, count: 12345 },
      ]),
      ...Array.from({ length: 6 }, (_, i) => ({
        id: 'm' + i,
        type: 'meals',
        date: '2026-12-1' + (4 + i),
        meal: 'Ужин',
        name: 'Запечённая индейка с овощами ' + i,
        kcal: 500,
        protein: 40,
        fat: 10,
        carbs: 30,
        price: 1900 + i,
      })),
    ],
  })
  await tab(page, 'Прогресс')
  await page.getByRole('button', { name: 'Итоги недели 14 – 20 декабря' }).click()
  const pages = []
  for (;;) {
    pages.push(
      await page.evaluate(() => {
        const dialog = document.querySelector('.story')
        const page = dialog.querySelector('section')
        const box = page.getBoundingClientRect()
        const parts = [...page.children].map((part) => part.getBoundingClientRect())
        const over = parts.some((part, i) => i && part.top < parts[i - 1].bottom - 1)
        const out =
          page.scrollHeight > page.clientHeight + 1 || parts.some((p) => p.bottom > box.bottom + 1)
        return (
          dialog.className.split('-').at(-1) + (over ? ' overlaps' : '') + (out ? ' sticks out' : '')
        )
      }),
    )
    if (!(await next(page).count())) break
    await next(page).click()
    await page.evaluate(() =>
      Promise.all(
        document
          .getAnimations()
          .filter((a) => a.animationName === 'story-in')
          .map((a) => a.finish()),
      ),
    )
  }
  expect(pages).toEqual([
    'cover',
    'training',
    'food',
    'weight',
    'sleep',
    'steps',
    'money',
    'coach',
    'end',
  ])
})

test('on Monday the page of the day offers the last week until it was opened', async ({ page }) => {
  await signIn(page)
  await expect(page.locator('.story-card')).toHaveCount(0)
  await page.clock.setFixedTime(new Date('2026-12-21T10:00:00'))
  await page.reload()
  const card = page.locator('.story-card')
  await expect(card).toContainText(/2\s+тренировки/)
  await card.click()
  await expect(story(page)).toHaveAccessibleName('Итоги недели 14 – 20 декабря')
  await page.keyboard.press('Escape')
  await expect(story(page)).toHaveCount(0)
  await expect(card).toHaveCount(0)
})
