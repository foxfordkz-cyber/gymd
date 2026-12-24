import { expect, test } from '@playwright/test'
import words from '../src/kk.js'
import { calendar } from '../src/kkDates.js'
import { translator } from '../src/translate.js'
import { goals, signIn } from './diary.mjs'

// WebKit sends the requests of a page through its service worker, past the answers of page.route.
test.use({ serviceWorkers: 'block' })
const kk = translator({ ...calendar, ...words })
const dialog = (page) => page.getByRole('dialog')
const button = (page, name, options) => page.getByRole('button', { name: kk(name), ...options })
const close = (page) => button(dialog(page), 'Закрыть', { exact: true }).click()
const inside = { Тренировки: ['План недели', 'Упражнения'], Еда: ['За день', 'Цель', 'Деньги'] }
inside['Прогресс'] = ['Тело', 'Графики', 'Календарь']
async function open(page, section, title) {
  await button(page.getByRole('navigation'), section, { exact: true }).click()
  if (title) await button(page.getByRole('group', { name: kk(section) }), title, { exact: true }).click()
}
const extra = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
// Texts that reached the page in Russian, without what a person wrote.
const russian = (page, own = []) =>
  page.evaluate(
    (own) => [...globalThis.untranslated].filter((x) => !own.some((o) => x.includes(o))),
    own,
  )

// Russian that went around src/jsx, for example the label of an icon from a library.
const kazakh = new Set(Object.values(words))
async function around(page) {
  const texts = await page.evaluate(() => {
    const names = ['aria-label', 'aria-valuetext', 'placeholder', 'title', 'alt']
    const all = [...document.querySelectorAll('body *')].filter((x) => x.translate)
    return all.flatMap((x) => [
      ...names.map((name) => x.getAttribute(name)),
      ...[...x.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data),
    ])
  })
  const known = texts.map((x) => x?.trim()).filter((x) => words[x] && !kazakh.has(x))
  expect([...new Set(known)]).toEqual([])
}

async function start(page) {
  await page.addInitScript(() => {
    if (!localStorage.getItem('gymd-lang')) localStorage.setItem('gymd-lang', '"kk"')
    globalThis.untranslated = new Set()
  })
  await page.goto('/')
}
async function demo(page) {
  await start(page)
  await button(page, 'Попробовать демо без входа').click()
  await expect(button(page.getByRole('navigation'), 'Тренировки', { exact: true })).toBeVisible()
}

for (const width of [320, 390])
  test(`all pages and sheets are in Kazakh and fit ${width} px`, async ({ page }) => {
    test.setTimeout(60000)
    await page.setViewportSize({ width, height: 740 })
    await demo(page)
    await expect(page.locator('html')).toHaveAttribute('lang', 'kk')
    const fits = async (name) => {
      expect(await extra(page), name).toBeLessThanOrEqual(0)
      await around(page)
    }
    const sheet = async (target, name) => {
      await target.click()
      await expect(dialog(page).getByRole('heading').first()).toBeVisible()
      await fits(name)
      await close(page)
    }
    await fits('day')
    for (const [section, titles] of Object.entries(inside))
      for (const title of titles) {
        await open(page, section, title)
        await fits(title)
      }
    await open(page, 'День')
    for (const name of ['Помощник', 'Новый пункт', 'Добавить запись', 'Профиль и доступ'])
      await sheet(button(page, name, { exact: true }), name)
    for (const name of ['.date', '.measure.sleep', '.measure.weight'])
      await sheet(page.locator(name), name)
    await open(page, 'Еда', 'За день')
    for (const name of ['Собрать', 'Вручную']) await sheet(button(page, name, { exact: true }), name)
    await page.locator('.micro summary').click()
    await fits('vitamins')
    await open(page, 'Тренировки', 'План недели')
    for (const name of ['Другая программа или дни', 'Вставить план от ИИ', 'Новое дело'])
      await sheet(button(page, name, { exact: true }), name)
    await sheet(page.locator('.plan-day.busy').first(), 'day of the plan')
    await open(page, 'Прогресс', 'Тело')
    for (const name of ['Посчитать заново', 'Подключить телефон']) await sheet(button(page, name), name)
    expect(await russian(page)).toEqual([])
  })

test('a set is written down in Kazakh and kept under the Russian name', async ({ page }) => {
  const sent = []
  await start(page)
  await signIn(page)
  await page.route('**/api/entries', async (route) => {
    sent.push(route.request().postDataJSON())
    await route.fulfill({ json: { entry: { ...route.request().postDataJSON(), id: 'new' } } })
  })
  await open(page, 'Тренировки', 'Упражнения')
  // The search knows the Kazakh names and still the Russian ones.
  const library = page.locator('.library')
  const search = library.getByLabel(kk('Упражнения'), { exact: true })
  await search.fill('отырып')
  await expect(library.locator('.pose-go b').filter({ hasText: kk('Приседания') })).not.toHaveCount(0)
  await search.fill('жим леж')
  await library.locator('.pose-go').first().click()
  await expect(dialog(page).getByRole('heading', { name: kk('Жим лёжа') })).toBeVisible()
  await button(dialog(page), 'Выполнить подход 1').click()
  await expect.poll(() => sent.length).toBeGreaterThan(0)
  expect(sent[0].name).toBe('Жим лёжа')
})

test('the language is chosen before the login and in the profile', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Қазақша' }).click()
  await expect(button(page, 'Войти').first()).toBeVisible()
  await signIn(page, { own: goals })
  await button(page, 'Профиль и доступ').click()
  await dialog(page).getByRole('button', { name: 'Русский' }).click()
  await expect(page.getByRole('navigation').getByRole('button', { name: 'Тренировки' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru')
})

test('a name the site gave is Kazakh in its field and Russian in the diary', async ({ page }) => {
  const saved = []
  await start(page)
  await signIn(page)
  await page.route('**/api/goals', async (route) => {
    saved.push(route.request().postDataJSON())
    await route.fulfill({ json: { goals: { ...goals, ...route.request().postDataJSON() } } })
  })
  await open(page, 'Тренировки', 'План недели')
  await page.locator('.plan-day.busy').first().click()
  const name = dialog(page).getByLabel(kk('Название'), { exact: true })
  await expect(name).toHaveValue(kk('Ноги'))
  await name.fill('Аяқ күні')
  await expect(name).toHaveValue('Аяқ күні')
  await name.fill(kk('Ноги'))
  await expect(name).toHaveValue(kk('Ноги'))
  await button(dialog(page), 'Сохранить день').click()
  await expect.poll(() => saved.length).toBeGreaterThan(0)
  expect(JSON.stringify(saved[0].week)).toContain('"Ноги"')
  expect(JSON.stringify(saved[0].week)).not.toMatch(/[әғқңөұүһі]/i)
})

// The answer of Claude for a person who reads Kazakh, see inKazakh in server/ai.js.
const answer = {
  days: [
    {
      days: [1, 4],
      name: 'Ноги и ягодицы',
      lifts: [
        { name: 'Приседания', sets: 4, reps: 8, volume: '4 × 8–10', note: 'Демалыс 90 секунд' },
        { name: 'Болгарские выпады', sets: 3, reps: 10, volume: '3 × 10 әр аяққа' },
        { name: 'Боковая планка', sets: 3, reps: 30, sec: true },
      ],
    },
  ],
  things: [
    { name: 'Қыздыру 10 минут', days: [1, 4] },
    { name: 'Созылу 5 минут', days: [1, 4] },
    { name: 'Жаяу жүру 30 минут', days: [2] },
  ],
  note: '',
}
const pasted = `Сейсенбі, жұма: Аяқ және бөксе
Қыздыру 10 минут
Отырып-тұру 4 рет 8-10, демалыс 90 секунд
Болгарлық отырып-тұру 3 рет әр аяққа 10-нан
Бүйірлік планка 3 рет 30 секундтан
Созылу 5 минут`
const inWeek = ['Разминка', 'Приседания', 'Болгарские выпады', 'Боковая планка', 'Заминка']

for (const [from, take] of [
  ['Claude', (page) => button(dialog(page), 'Составить через Claude здесь').click()],
  [
    'a text',
    async (page) => {
      await dialog(page).getByLabel(kk('Или любой план текстом')).fill(pasted)
      await button(dialog(page), 'Разобрать план').click()
    },
  ],
])
  test(`a Kazakh plan from ${from} is one plan for a person with Kazakh and one with Russian`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    let own = { ...goals, week: Array(7).fill(null) }
    await start(page)
    await signIn(page)
    await page.route('**/api/me', (route) =>
      route.fulfill({
        json: { user: { id: 'me', name: 'Саша', username: 'sasha' }, goals: own, aiConfigured: true },
      }),
    )
    await page.route('**/api/ai', (route) => route.fulfill({ json: answer }))
    await page.route('**/api/goals', (route) => {
      own = { ...own, ...route.request().postDataJSON() }
      return route.fulfill({ json: { goals: own } })
    })
    await page.goto('/')
    await open(page, 'Тренировки', 'План недели')
    await button(page, 'Вставить план от ИИ').click()
    await take(page)

    const lines = dialog(page).locator('.import-day li')
    await expect(lines).toHaveCount(5)
    for (const [i, name] of inWeek.entries()) await expect(lines.nth(i)).toContainText(kk(name))
    await expect(lines.nth(1)).toContainText(/Демалыс 90\sсек/)
    await expect(lines.nth(2)).toContainText('әр аяққа')
    expect(await russian(page)).toEqual([])
    await around(page)
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 844 })
      expect(await extra(page), width + ' px').toBeLessThanOrEqual(0)
    }
    await dialog(page).locator('.lift-save .primary').click()

    await expect(dialog(page)).toHaveCount(0)
    expect(own.week.map((day) => day?.name ?? null)).toEqual([
      null,
      'Ноги и ягодицы',
      null,
      null,
      'Ноги и ягодицы',
      null,
      null,
    ])
    expect(own.week[1].lifts.map((lift) => lift.name)).toEqual(inWeek)
    expect(JSON.stringify(own)).not.toMatch(/[әғқңөұүһі]/i)

    // The same plan on the screen of a person with Russian.
    for (const lang of ['kk', 'ru']) {
      await page.evaluate((lang) => localStorage.setItem('gymd-lang', JSON.stringify(lang)), lang)
      await page.reload()
      const say = lang === 'kk' ? kk : (text) => text
      const key = (name) => page.getByRole('button', { name: say(name), exact: true })
      await key('Тренировки').last().click()
      await key('План недели').first().click()
      const day = page.locator('.plan-day.busy').first()
      await expect(day).toContainText(say('Ноги и ягодицы'))
      expect(await extra(page)).toBeLessThanOrEqual(0)
      await day.click()
      for (const name of inWeek) await expect(dialog(page)).toContainText(say(name))
      if (lang === 'ru') expect(await dialog(page).innerText()).not.toMatch(/[әғқңөұүһі]/i)
      else expect(await russian(page)).toEqual([])
    }
  })
