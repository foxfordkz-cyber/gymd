import { iso, shift } from './day.js'
import { usualPart } from './parts.js'
import { routines, weekday } from './schedule.js'
import { changeGoals } from './goalChanges.js'
import { validCode, putPack } from './barcode.js'
import { withDay } from './putOff.js'
import { lang } from './lang.js'
export const needConnection = 'Нужен интернет. Подключись и попробуй снова.'
// What public/start.js has already asked for. An answer is used once and only for the same account.
function early(path, account) {
  const asked = globalThis.gymdAsked
  if (!asked?.[path] || (account && account !== asked.id)) return
  const answer = asked[path]
  delete asked[path]
  return answer
}
export async function request(path, body, method = body ? 'POST' : 'GET', account, signal) {
  let response
  if (path === 'ai' && lang === 'kk') body = { ...body, lang }
  try {
    if (!navigator.onLine) throw Error()
    const answer = body ? null : await early(path, account)
    response = answer?.ok
      ? answer
      : await fetch('/api/' + path, {
          method,
          signal,
          headers: {
            ...(body && { 'Content-Type': 'application/json' }),
            ...(account && { 'X-Gymd-Account': account }),
          },
          body: body ? JSON.stringify(body) : undefined,
          cache: 'no-store',
        })
  } catch {
    const error = new Error('Нет связи. ' + needConnection)
    error.offline = true
    error.unsure = true
    throw error
  }
  const data = await response.json().catch(() => null)
  if (path.startsWith('barcode?') && response.status === 404 && data?.status === 0) return data
  if (!response.ok || !data) {
    if (response.status === 401 && account)
      window.dispatchEvent(new CustomEvent('expired', { detail: account }))
    const error = new Error(data?.error || 'Сервер не ответил. Попробуй ещё раз.')
    error.status = response.status
    // The write may have reached the database even though its answer is missing.
    error.unsure = !data || response.status >= 500
    throw error
  }
  return data
}
// Today is a leg day in the demo, whatever weekday it is opened on.
function demoWeek(date) {
  const lift = ([name, sets, reps]) => ({ name, sets, reps })
  const week = Array(7).fill(null)
  week[weekday(date)] = {
    name: 'Ноги и пресс',
    lifts: [
      ['Приседания', 3, 8],
      ['Румынская тяга', 3, 10],
      ['Скручивания', 3, 20],
    ].map(lift),
  }
  week[weekday(shift(date, 2))] = {
    name: 'Верх',
    lifts: [
      usualPart('warm'),
      ...[
        ['Жим лёжа', 3, 8],
        ['Тяга верхнего блока', 3, 10],
        ['Разгибания на блоке', 2, 12],
      ].map(lift),
      usualPart('cardio'),
    ],
  }
  week[weekday(shift(date, 4))] = routines[0].days[2]
  return week
}
// Explicit, in-memory sandbox. No real profile or network access.
export function sandbox() {
  const date = iso(),
    user = { id: 'demo', name: 'Саша', username: 'demo', admin: false }
  const me = {
    user,
    goals: {
      kcal: 2200,
      protein: 120,
      fat: 70,
      carbs: 265,
      sleep: 8,
      weight: 70,
      pace: 0.5,
      weightSince: shift(date, -56),
      perWeek: 3,
      budget: 8000,
      foods: [
        { name: 'Творог 5%', price: 1000, grams: 400, protein: 17, fat: 5, carbs: 3 },
        { name: 'Яйца', price: 650, grams: 500, piece: 50, protein: 12.6, fat: 9.5, carbs: 0.7 },
        { name: 'Куриное филе, сырое', price: 2700, grams: 1000, protein: 23, fat: 2, carbs: 0 },
      ],
      week: demoWeek(date),
      weekSince: shift(date, -20),
      habits: [
        {
          id: crypto.randomUUID(),
          name: 'Растяжка 10 минут',
          days: [0, 1, 2, 3, 4, 5, 6],
          since: shift(date, -20),
        },
        {
          id: crypto.randomUUID(),
          name: 'Купить продукты на неделю',
          days: [weekday(shift(date, 1))],
          since: shift(date, -20),
        },
      ],
      about: { sex: 'm', born: Number(date.slice(0, 4)) - 24, height: 176, aim: 'lose' },
    },
    aiConfigured: false,
    demo: true,
  }
  let items = []
  const add = (entry) => {
    const item = { id: crypto.randomUUID(), date, ...entry }
    items.push(item)
    return item
  }
  for (let i = 56; i >= 0; i--) {
    const day = shift(date, -i)
    add({
      type: 'weight',
      date: day,
      kg: Math.round((71.5 + i * 0.007 + Math.sin(i) * 0.35) * 10) / 10,
      ...(i === 13 ? { waist: 84, chest: 98, arm: 33.5 } : i === 1 ? { waist: 82.5, arm: 34 } : {}),
    })
    if (i > 13) continue
    if (i < 7)
      add({
        id: 'steps-' + day,
        type: 'steps',
        date: day,
        count: 5300 + ((i * 1543) % 6000),
        source: 'manual',
      })
    if (i) add({ id: 'water-' + day, type: 'water', date: day, ml: 1250 + ((i * 7) % 5) * 250 })
    add({ type: 'sleep', date: day, hours: 7.5 + Math.sin(i) * 0.8 })
  }
  add({
    type: 'meals',
    meal: 'Завтрак',
    name: 'Сырники с ягодами',
    grams: 260,
    kcal: 480,
    protein: 32,
    fat: 16,
    carbs: 52,
  })
  add({
    type: 'meals',
    meal: 'Обед',
    name: 'Боул с курицей и рисом',
    grams: 420,
    kcal: 648,
    protein: 46,
    fat: 20,
    carbs: 71,
  })
  add({
    type: 'meals',
    meal: 'Перекус',
    name: 'Греческий йогурт',
    grams: 180,
    kcal: 132,
    protein: 14,
    fat: 4,
    carbs: 10,
    price: 450,
  })
  add({ type: 'tasks', name: 'Утренняя разминка', done: true })
  add({ type: 'tasks', name: 'Силовая тренировка', done: false })
  add({ type: 'tasks', name: 'Прогулка после ужина', done: false })
  add({ id: 'water-' + date, type: 'water', ml: 1000 })
  add({ type: 'weight', date: shift(date, -63), kg: 72.4 })
  add({ type: 'workouts', date: shift(date, -4), name: 'Велотренажёр', minutes: 20 })
  const dishes = [
    ['Завтрак', 'Овсянка с бананом', 320, 410, 13, 9, 70],
    ['Обед', 'Гречка с курицей', 380, 560, 45, 14, 62],
    ['Обед', 'Плов', 350, 720, 30, 30, 82],
    ['Ужин', 'Рыба с картофелем', 400, 540, 38, 18, 55],
    ['Ужин', 'Омлет с сыром', 220, 430, 28, 33, 5],
    ['Перекус', 'Йогурт с орехами', 300, 480, 18, 28, 39],
  ]
  for (let ago = 56; ago > 0; ago--)
    for (const n of [0, 1 + (ago % 2), 3 + (ago % 3 ? 0 : 1), 5]) {
      const [meal, name, grams, kcal, protein, fat, carbs] = dishes[n]
      add({ type: 'meals', date: shift(date, -ago), meal, name, grams, kcal, protein, fat, carbs })
    }
  // Home meals cost nothing extra, only the protein bought on top of them.
  for (const ago of [1, 2, 4, 6, 8, 11])
    add({
      type: 'meals',
      date: shift(date, -ago),
      meal: 'Перекус',
      name: 'Творог 5%',
      grams: 200,
      kcal: 250,
      protein: 34,
      fat: 10,
      carbs: 6,
      price: 500,
    })
  const lift = (ago, name, ...sets) =>
    add({
      date: shift(date, -ago),
      type: 'workouts',
      name,
      setsData: sets.map(([kg, reps]) => ({ kg, reps, done: true })),
    })
  // Ten weeks of upper and lower days. The last two upper days are equal, so a target can grow.
  for (let week = 9; week >= 1; week--) {
    const grow = (9 - week) * 2.5
    lift(week * 7 + 2, 'Жим лёжа', [40 + grow, 10], [45 + grow, 8], [45 + grow, 7 - (week % 2)])
    if (week % 4) {
      lift(week * 7 - 3, 'Приседания', [50 + grow, 10], [60 + grow, 8], [60 + grow, 8])
      lift(week * 7 - 3, 'Румынская тяга', [40 + grow, 10], [50 + grow, 10])
      lift(week * 7 - 3, 'Скручивания', [0, 20], [0, 18])
    }
  }
  for (const ago of [6, 2]) {
    lift(ago, 'Жим лёжа', [62.5, 10], [67.5, 8], [67.5, 7])
    lift(ago, 'Тяга верхнего блока', [50, 12], [55, 10], [55, 9])
    lift(ago, 'Разгибания на блоке', [25, 12], [27.5, 10])
  }
  const types = ['meals', 'workouts', 'weight', 'sleep', 'steps']
  const api = async (path, body, method) => {
    if (path.startsWith('barcode?')) {
      const codes = new URLSearchParams(path.split('?')[1]).getAll('code')
      if (codes.length !== 1 || !validCode(codes[0])) throw Error('Проверь цифры штрихкода.')
      return {
        status: 1,
        demo: true,
        product: {
          code: codes[0],
          name: 'Йогурт с грушей',
          kcal: 94,
          protein: 5,
          fat: 2,
          carbs: 14,
          grams: 150,
        },
      }
    }
    if (body?.type) {
      const { previous, clientId, pack, ...entry } = body
      if (pack) me.goals = { ...me.goals, packs: putPack(me.goals.packs, pack) }
      body = entry
    }
    if (path === 'people') return { people: [{ ...user, types }], shares: [] }
    if (path.startsWith('history?')) {
      const query = new URLSearchParams(path.split('?')[1])
      return {
        entries: items
          .filter((e) => e.type !== 'feeling')
          .filter((e) => e.date >= query.get('from') && e.date <= query.get('to'))
          .sort((a, b) => a.date.localeCompare(b.date)),
        feelings: items.filter((e) => e.type === 'feeling'),
        types,
      }
    }
    if (path === 'plan') {
      body.tasks.forEach((t) => add({ ...t, type: 'tasks', done: false }))
      return { ok: true }
    }
    if (path === 'goals') {
      const { decision, foodDay, ...patch } = body
      me.goals = changeGoals(me.goals, { ...me.goals, ...patch }, body, items, date)
      return { goals: me.goals }
    }
    if (path === 'water' || path === 'steps') {
      const id = path + '-' + body.date
      items = items.filter((e) => e.id !== id)
      const source = path === 'steps' ? { source: 'manual' } : {}
      return { entry: add({ id, type: path, ...source, ...body }) }
    }
    if (path === 'putoff') {
      const { date: on, ...day } = body
      me.goals = { ...me.goals, putOff: withDay(me.goals.putOff, on, day, date) }
      return { entry: { id: 'putoff-' + on, type: path, ...body } }
    }
    if (path === 'feeling') {
      const id = 'feeling-' + body.date
      const before = items.find((e) => e.id === id)
      items = items.filter((e) => e !== before)
      return { entry: add({ ...before, ...body, id, type: 'feeling' }) }
    }
    if (path === 'entries') {
      if (!['sleep', 'weight'].includes(body.type)) return { entry: add(body) }
      const same = (e) => e.date === body.date && e.type === body.type
      const { id, ...before } = items.find(same) ?? {}
      items = items.filter((e) => !same(e))
      return { entry: add({ ...before, ...body }) }
    }
    if (path.startsWith('entries/')) {
      const id = path.split('/')[1]
      items = items.filter((e) => e.id !== id)
      if (method === 'PUT') return { entry: add({ ...body, id }) }
      return {}
    }
    if (path === 'ai' && body.mode === 'plan') {
      const lines = body.text
        .split(/[\n;]+/)
        .map((s) => s.replace(/^\s*(?:[-*•]|\d+[.)](?=\s))\s*/, '').trim())
        .filter(Boolean)
      if (!lines.length || lines.length > 14 || lines.some((l) => l.length > 120))
        throw Error('До 14 строк по 120 символов.')
      return { tasks: lines.map((name) => ({ offset: 0, name })), note: 'Демо · один пункт на строку' }
    }
    if (path === 'ai')
      return {
        answer:
          'Это демо без отправки данных. В плане осталось дел на выбранный день — ' +
          items.filter((e) => e.date === body.date && e.type === 'tasks' && !e.done).length +
          '. Открой план и перенеси то, что хочешь сделать завтра.',
      }
    if (path !== 'logout') throw Error('В демо эта функция недоступна.')
  }
  return { me, api }
}
