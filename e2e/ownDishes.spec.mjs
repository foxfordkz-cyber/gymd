// «Мои блюда»: two taps keep what was eaten, one tap writes it down again.
import { expect, test } from '@playwright/test'
import { entryData } from '../server/shared.js'
import { goals, signIn, today } from './diary.mjs'

test.use({ serviceWorkers: 'block' })
const dialog = (page) => page.getByRole('dialog')
const lunch = [
  ['Рис', 150, 195, 4, 0.5, 42, 168878],
  ['Курица', 120, 198, 37, 4.3, 0, 171477],
].map(([name, grams, kcal, protein, fat, carbs, id], i) => ({
  ...{ id: `11111111-1111-4111-8111-11111111111${i}`, type: 'meals', date: today, meal: 'Обед' },
  ...{ name, grams, kcal, protein, fat, carbs, parts: [{ id, grams }] },
}))

for (const [lang, words] of Object.entries({
  ru: {
    whole: 'Весь обед одним блюдом',
    ...{ one: 'В мои блюда', kept: 'В моих блюдах', renew: 'Обновить моё блюдо', title: 'Мои блюда' },
    ...{
      food: 'Еда',
      add: 'Записать Рис, курица',
      other: 'Другая порция: Рис, курица',
      name: 'Название',
    },
    cancel: 'Отмена',
  },
  kk: {
    whole: 'Бүкіл түскі ас бір тағам болсын',
    ...{ one: 'Тағамдарыма қосу', kept: 'Менің тағамдарымда', renew: 'Тағамымды жаңарту' },
    ...{ title: 'Менің тағамдарым', food: 'Тамақ', name: 'Атауы', cancel: 'Бас тарту' },
  },
}))
  test(`the lunch becomes one dish, ${lang}`, async ({ page }) => {
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.addInitScript((lang) => {
      localStorage.setItem('gymd-lang', JSON.stringify(lang))
      globalThis.untranslated = new Set()
    }, lang)
    await page.setViewportSize({ width: 320, height: 640 })
    await signIn(page, { entries: lunch, own: goals })
    const saved = []
    const written = []
    let own = goals
    await page.route(/\/api\/(goals|entries)/, async (route) => {
      const body = route.request().postDataJSON()
      if (route.request().url().includes('/goals')) {
        const { previous, ...patch } = body
        saved.push(patch)
        own = { ...own, ...patch }
        return route.fulfill({ json: { goals: own } })
      }
      written.push(body)
      const entry = { id: body.clientId, type: body.type, date: body.date, ...entryData(body) }
      return route.fulfill({ json: { entry } })
    })
    await page.locator('nav button').nth(2).click()
    // Two taps: the record and the key.
    await page.locator('.record').first().click()
    await dialog(page).getByRole('button', { name: words.whole }).click()
    await expect(dialog(page).getByRole('button', { name: words.kept })).toHaveCount(1)
    expect(saved).toHaveLength(1)
    expect(saved[0].dishes).toHaveLength(1)
    expect(saved[0].dishes[0]).toMatchObject({ name: 'Рис, курица', grams: 270, kcal: 393 })
    const [wide, low] = await page.evaluate(() => {
      const box = document.querySelector('.ge-mine')
      const keys = [...box.querySelectorAll('button')]
      return [box.scrollWidth - box.clientWidth, keys.filter((key) => key.offsetHeight < 44).length]
    })
    expect([wide, low]).toEqual([0, 0])
    await dialog(page).getByRole('button', { name: words.cancel }).click()

    const card = page.locator('.usual')
    await expect(card.getByRole('heading', { name: words.title })).toBeVisible()
    await card.locator('.usual-add').click()
    await expect.poll(() => written.length).toBe(1)
    expect(written[0]).toMatchObject({ type: 'meals', name: 'Рис, курица', grams: 270, kcal: 393 })
    expect(written[0].parts).toHaveLength(2)

    // Another name in the form renews the dish and does not make a second one.
    await card.locator('.icon:not(.usual-add)').first().click()
    await dialog(page).getByLabel(words.name, { exact: true }).fill('Ланчбокс')
    await dialog(page).getByRole('button', { name: words.renew }).click()
    await expect(dialog(page).getByRole('button', { name: words.kept })).toBeVisible()
    expect(saved.at(-1).dishes.map(({ name }) => name)).toEqual(['Ланчбокс'])
    // The same key takes it away.
    await dialog(page).getByRole('button', { name: words.kept }).click()
    await expect(dialog(page).getByRole('button', { name: words.one })).toBeVisible()
    expect(saved.at(-1).dishes).toEqual([])
    expect(await page.evaluate(() => [...globalThis.untranslated])).toEqual([])
    expect(errors).toEqual([])
  })
