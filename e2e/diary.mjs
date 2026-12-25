import { changeGoals } from '../src/goalChanges.js'

// A signed-in diary without a server. Every answer of the API comes from here, the records are
// made up and the clock stands still on a Wednesday.
export const today = '2026-12-23'
const day = (n) => '2026-12-' + String(n).padStart(2, '0')
const back = (n) => new Date(Date.parse(today) - n * 86400000).toISOString().slice(0, 10)

let count = 0
const entry = (type, date, fields) => ({ id: 'made-up-' + ++count, type, date, ...fields })
const lift = (date, name, ...sets) =>
  entry('workouts', date, {
    name,
    setsData: sets.map(([kg, reps, done = true]) => ({ kg, reps, done })),
  })
const meal = (date, protein, kcal = protein * 15) =>
  entry('meals', date, { meal: 'Обед', name: 'Гречка с курицей', kcal, protein, fat: 50, carbs: 180 })

const training = (name, ...lifts) => ({ name, lifts: lifts.map((x) => ({ name: x, sets: 3, reps: 8 })) })
export const goals = {
  kcal: 2200,
  protein: 120,
  fat: 70,
  carbs: 265,
  perWeek: 3,
  // Tuesday, Thursday and Saturday, from the second week of the month on.
  week: [
    null,
    training('Ноги', 'Приседания', 'Скручивания'),
    null,
    training('Верх', 'Жим лёжа'),
    null,
    training('Футбол'),
    null,
  ],
  weekSince: day(8),
  about: { sex: 'm', born: 2002, height: 176, aim: 'keep' },
}

// Six trainings. The 15th was made up on the 16th, the 10th and the 19th were missed, on the 14th
// a set was written down but not done. Food on 14 days, 9 of them with enough protein.
export const december = [
  ...[3, 8, 16, 22].map((n) => lift(day(n), 'Приседания', [60, 8], [60, 8])),
  entry('workouts', day(12), { name: 'Футбол', minutes: 90 }),
  lift(day(17), 'Жим лёжа', [50, 8]),
  lift(day(14), 'Приседания', [60, 8, false]),
  ...Array.from({ length: 14 }, (_, i) => meal(day(i + 9), i < 9 ? 124 : 60)),
  entry('weight', day(5), { kg: 72 }),
  entry('weight', day(22), { kg: 71.5 }),
  entry('sleep', day(22), { hours: 7.5 }),
  entry('water', day(22), { ml: 1750 }),
  entry('steps', day(22), { count: 8400, source: 'manual' }),
]

// Two years in which everything is written down every day.
export function full() {
  const lifts = ['Приседания', 'Жим лёжа', 'Тяга штанги в наклоне', 'Подтягивания', 'Планка', 'Выпады']
  const items = []
  for (let n = 0; n < 730; n++) {
    const date = back(n)
    for (let i = 0; i < 5; i++) items.push(meal(date, 20 + ((n + i) % 9)))
    if (n % 2)
      for (const name of lifts) items.push(lift(date, name, [60, 8], [60, 8], [62.5, 6], [62.5, 5]))
    for (let i = 0; i < 4; i++) items.push(entry('tasks', date, { name: 'Дело ' + i, done: i > 1 }))
    items.push(
      entry('weight', date, { kg: 72 + (n % 7) / 10 }),
      entry('sleep', date, { hours: 7.5 }),
      entry('water', date, { ml: 2000 }),
      entry('steps', date, { count: 7000 + n }),
    )
  }
  return items.reverse()
}

// The same diary as somebody fills it for `n` years: 6 to 12 meals a day under many names, three or four
// trainings a week that slowly get heavier, and weight, sleep, water and steps every day.
const cooked = [
  ...[
    'Овсянка с бананом',
    'Гречка с курицей',
    'Плов',
    'Манты',
    'Бешбармак',
    'Борщ со сметаной',
    'Омлет',
  ],
  ...[
    'Творог 5%',
    'Йогурт греческий',
    'Кофе с молоком',
    'Чай с сахаром',
    'Рис с рыбой',
    'Макароны с фаршем',
  ],
  ...['Салат с огурцом', 'Котлета с пюре', 'Баурсаки', 'Лагман', 'Суп куриный', 'Сырники со сметаной'],
  ...[
    'Яйца варёные',
    'Хлеб с маслом',
    'Протеин',
    'Банан',
    'Яблоко',
    'Орехи',
    'Шоколад',
    'Кефир',
    'Шаурма',
  ],
  ...[
    'Тауық еті күрішпен',
    'Сүзбе бал қосылған',
    'Наурыз көже',
    'Батончик из автомата',
    'Обед в столовой',
  ],
]
const extras = [
  '',
  ', большая порция',
  ' в кафе',
  ' у мамы',
  ' с хлебом',
  ' на ужин',
  ' без соли',
  ' и чай',
]
const splits = [
  ['Приседания', 'Румынская тяга', 'Выпады', 'Подъёмы на носки', 'Скручивания'],
  ['Жим лёжа', 'Жим гантелей сидя', 'Отжимания на брусьях', 'Разгибания на блоке', 'Планка'],
  ['Подтягивания', 'Тяга штанги в наклоне', 'Тяга верхнего блока', 'Сгибания на бицепс'],
]
export function years(n) {
  const items = []
  const count = Math.round(n * 365)
  for (let ago = count - 1; ago >= 0; ago--) {
    const date = back(ago)
    for (let i = 0; i < 6 + ((ago * 5) % 7); i++) {
      const at = ago * 7 + i * 11
      const name = cooked[at % cooked.length] + extras[(ago + i * 3) % extras.length]
      const grams = 80 + ((at * 13) % 320)
      const [protein, fat, carbs] = [4 + (at % 27), 2 + (at % 13), 6 + (at % 41)]
      const time = ['Завтрак', 'Перекус', 'Обед', 'Ужин'][i % 4]
      const kcal = protein * 4 + fat * 9 + carbs * 4
      items.push(entry('meals', date, { meal: time, name, grams, kcal, protein, fat, carbs }))
    }
    // Monday, Wednesday, Friday and every second Saturday.
    const weekday = new Date(date).getUTCDay()
    if ([1, 3, 5].includes(weekday) || (weekday === 6 && Math.floor(ago / 7) % 2)) {
      const grown = Math.round((count - ago) / 30) * 2.5
      for (const [i, name] of splits[(weekday >> 1) % 3].entries())
        items.push(
          lift(date, name, [30 + i * 5 + grown, 10], [35 + i * 5 + grown, 8], [35 + i * 5 + grown, 7]),
        )
    }
    items.push(
      entry('weight', date, { kg: Math.round((78 - (count - ago) / 60 + (ago % 5) / 5) * 10) / 10 }),
      entry('sleep', date, { hours: 6.5 + (ago % 5) / 2 }),
      entry('water', date, { ml: 1000 + (ago % 6) * 250 }),
      entry('steps', date, { count: 4000 + ((ago * 977) % 9000), source: 'manual' }),
    )
  }
  return items
}

const all = ['meals', 'workouts', 'weight', 'sleep', 'steps']
export async function signIn(
  page,
  { entries = december, own = goals, shared = null, pushKey = null, feelings = null } = {},
) {
  await page.clock.setFixedTime(new Date(today + 'T10:00:00'))
  const user = { id: 'me', name: 'Саша', username: 'sasha', admin: false }
  const friend = { id: 'friend', name: 'Женя', username: 'zhenya', admin: false, types: shared }
  const asked = []
  // The day that the clock of the page shows.
  const now = () => page.evaluate(() => new Date().toLocaleDateString('sv'))
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url())
    const path = url.pathname.replace('/api/', '')
    const json = (body) => route.fulfill({ json: body })
    if (path === 'me') return json({ user, goals: own, aiConfigured: false, pushKey })
    if (path === 'people')
      return json({ people: [{ ...user, types: all }, ...(shared ? [friend] : [])], shares: [] })
    // With `feelings` the answers and the goals are kept like on the server. Without them this is a server
    // from before the question.
    if (feelings && path === 'feeling') {
      const { date, ...said } = route.request().postDataJSON()
      const old = feelings.find((e) => e.date === date)
      const all = { ...old, ...said, id: 'feeling-' + date, type: 'feeling', date }
      const row = Object.fromEntries(Object.entries(all).filter(([, value]) => value !== null))
      feelings = [...feelings.filter((e) => e !== old), row]
      return json({ entry: row })
    }
    if (feelings && path === 'goals') {
      const body = route.request().postDataJSON()
      const { decision, foodDay, previous, ...patch } = body
      own = changeGoals(own, { ...own, ...patch }, body, entries, await now())
      return json({ goals: own })
    }
    if (path !== 'history') return route.fulfill({ status: 404, json: { error: 'Неизвестный запрос.' } })
    const [from, to, owner] = ['from', 'to', 'owner'].map((key) => url.searchParams.get(key))
    asked.push(from + ' ' + to)
    const types = owner === 'me' ? all : shared
    const seen = (e) =>
      owner === 'me' || types.includes(e.type === 'water' ? 'meals' : e.type === 'tasks' ? '' : e.type)
    const within = (e) => e.date >= from && e.date <= to
    return json({
      types,
      entries: entries.filter((e) => within(e) && seen(e)),
      ...(feelings && owner === 'me' && { feelings: feelings.filter(within) }),
    })
  })
  await page.goto('/')
  return asked
}
