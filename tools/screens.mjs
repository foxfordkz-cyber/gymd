// Takes the pictures for the README from a build of the site. Everything on them is made up: the demo
// profile and the diary of the browser tests. Nothing here reaches a server.
//   npm run build && npx vite preview --port 8830
//   node tools/screens.mjs http://127.0.0.1:8830
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { december, goals, signIn } from '../e2e/diary.mjs'

const url = process.argv[2]
const only = process.argv[3]?.split(',')
const out = fileURLToPath(new URL('../docs/screens/', import.meta.url))
const clock = '2026-12-23T19:10:00'

const nav = (page, name) =>
  page.getByRole('navigation').getByRole('button', { name, exact: true }).click()
const inside = async (page, section, name) => {
  await nav(page, section)
  await page.getByRole('group', { name: section }).getByRole('button', { name }).click()
}
const dialog = (page) => page.getByRole('dialog')
// Puts the element under the top edge of the screen.
const to = (page, selector, gap = 12) =>
  page
    .locator(selector)
    .first()
    .evaluate((e, gap) => scrollTo(0, e.getBoundingClientRect().top + scrollY - gap), gap)

const training = (name, ...lifts) => ({
  name,
  lifts: lifts.map((x) => ({ name: x, sets: 3, reps: 10 })),
})
const bodyweight = {
  ...goals,
  week: [
    training('Верх без веса', 'Отжимания', 'Подтягивания'),
    null,
    training('Верх без веса', 'Отжимания', 'Подтягивания', 'Отжимания на брусьях', 'Планка'),
    null,
    training('Ноги и пресс', 'Подъём ног в висе', 'Планка'),
    null,
    null,
  ],
}

// A plan for home. The poses are held for a time.
const held = ['Поза ворона', 'Стойка на руках у стены']
const home = training(
  'Дома без веса',
  ...held,
  'Отжимания уголком',
  'Казачьи приседания',
  'Румынская тяга на одной ноге',
  'Сжатия эспандера',
  'Втягивание подбородка',
)
for (const lift of home.lifts) if (held.includes(lift.name)) lift.sec = true
const atHome = { own: { ...goals, week: [null, home, home, null, null, home, null] } }

const demo = {
  day: () => {},
  cards: (page) => to(page, '.food-line'),
  food: (page) => nav(page, 'Еда'),
  suggest: async (page) => {
    await nav(page, 'Еда')
    await to(page, '.food-keys')
  },
  builder: async (page) => {
    await nav(page, 'Еда')
    await page.getByRole('button', { name: 'Собрать' }).click()
    for (const name of ['Гарнир и хлеб', 'Мясо и рыба', 'Овощи']) {
      const group = dialog(page).getByRole('button', { name, exact: true })
      if (!(await group.count())) continue
      await group.click()
      await dialog(page).getByRole('group', { name: 'Продукты' }).getByRole('button').first().click()
    }
    await dialog(page)
      .locator('.day-plate')
      .first()
      .evaluate((e) => e.scrollIntoView({ block: 'center' }))
  },
  vitamins: async (page) => {
    await nav(page, 'Еда')
    await page.getByText('Витамины и минералы').click()
    await page.waitForTimeout(500)
    await page
      .getByText('Витамины и минералы')
      .evaluate((e) => scrollTo(0, e.getBoundingClientRect().top + scrollY - 24))
  },
  protein: async (page) => {
    await inside(page, 'Еда', 'Деньги')
    await to(page, '.protein')
  },
  money: async (page) => {
    await inside(page, 'Еда', 'Деньги')
    await to(page, '.money', 240)
  },
  sets: async (page) => {
    await inside(page, 'Тренировки', 'Упражнения')
    await page
      .locator('.library')
      .getByRole('button', { name: /^Жим лёжа/ })
      .first()
      .click()
  },
  technique: async (page) => {
    await demo.sets(page)
    await dialog(page).getByRole('button', { name: 'Как делать' }).click()
  },
  plan: (page) => nav(page, 'Тренировки'),
  muscles: async (page) => {
    await inside(page, 'Тренировки', 'Упражнения')
    await to(page, '.muscles')
  },
  calendar: (page) => inside(page, 'Прогресс', 'Календарь'),
  body: (page) => inside(page, 'Прогресс', 'Тело'),
  progress: (page) => inside(page, 'Прогресс', 'Графики'),
  'story-week': (page) => story(page, 'story-cover'),
  'story-training': (page) => story(page, 'story-training'),
  'story-food': (page) => story(page, 'story-food'),
  'story-sleep': (page) => story(page, 'story-sleep'),
}
// The last full week, turned to the page that is asked for.
async function story(page, name) {
  await nav(page, 'Прогресс')
  await page.locator('.story-row button:enabled').nth(1).click()
  while (!(await page.locator('.' + name).count()))
    await page.getByRole('button', { name: 'Дальше' }).click()
}
const back = (n) => new Date(Date.parse('2026-12-23') - n * 86400000).toISOString().slice(0, 10)
// Eight weeks of a person who gains a little slower than planned.
const gaining = Array.from({ length: 56 }, (_, n) => n).flatMap((n) => [
  {
    id: 'w' + n,
    type: 'weight',
    date: back(n),
    kg: Math.round((73.2 - n * 0.02 + (n % 3) / 10) * 10) / 10,
  },
  ...['Завтрак', 'Обед', 'Ужин'].map((meal, i) => ({
    id: 'm' + n + i,
    type: 'meals',
    date: back(n),
    meal,
    name: ['Овсянка с бананом', 'Гречка с курицей', 'Рыба с картофелем'][i],
    kcal: 863,
    protein: 43,
    fat: 22,
    carbs: 123,
  })),
])
const diary = {
  bodyweight: [{ own: bodyweight }, () => {}],
  'home-list': [atHome, (page) => to(page, '.session-line', 40)],
  'home-crow': [
    atHome,
    (page) =>
      page
        .getByRole('button', { name: /^Поза ворона/ })
        .first()
        .click(),
  ],
  'home-neck': [
    atHome,
    async (page) => {
      await inside(page, 'Тренировки', 'Упражнения')
      await page.getByRole('button', { name: 'Техника · Втягивание подбородка' }).click()
    },
  ],
  goal: [
    {
      own: {
        ...goals,
        kcal: 2590,
        protein: 130,
        fat: 65,
        carbs: 370,
        weight: 78,
        pace: 0.25,
        weightSince: back(41),
        about: { sex: 'm', born: 2004, height: 180, aim: 'gain' },
      },
      entries: gaining,
    },
    async (page) => {
      await inside(page, 'Еда', 'Цель')
      await to(page, '.weight-goal')
    },
  ],
  together: [{ shared: ['workouts'], entries: december }, (page) => to(page, '.together', 120)],
}

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined })
async function shoot(name, open) {
  const context = await browser.newContext({
    baseURL: url,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    serviceWorkers: 'block',
    locale: 'ru-RU',
    timezoneId: 'Asia/Almaty',
  })
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  try {
    await open(page)
    // The drawings arrive one after another.
    await page.waitForTimeout(1800)
    await page.screenshot({ path: out + name + '.png' })
  } catch (error) {
    console.error(name + ': ' + error.message.split('\n')[0])
    process.exitCode = 1
  }
  await context.close()
}
const jobs = [
  ...Object.entries(demo).map(([name, open]) => [
    name,
    async (page) => {
      await page.clock.setFixedTime(new Date(clock))
      await page.goto('/')
      await page.getByRole('button', { name: 'Попробовать демо без входа' }).click()
      await page.locator('.hero').waitFor()
      await open(page)
    },
  ]),
  ...Object.entries(diary).map(([name, [options, open]]) => [
    name,
    async (page) => {
      await signIn(page, options)
      await page.locator('.hero').waitFor()
      await page.waitForTimeout(600)
      await open(page)
    },
  ]),
].filter(([name]) => !only || only.includes(name))
// Four at a time, a laptop draws all of them at once too slowly for the waiting time above.
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) await shoot(...job)
  }),
)
await browser.close()
