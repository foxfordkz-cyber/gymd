import { iso, shift } from './day'
export async function request(path, body, method = body ? 'POST' : 'GET') {
  let response
  try {
    response = await fetch('/api/' + path, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
      cache: 'no-store',
    })
  } catch {
    const error = new Error('Нет связи с сервером. Проверь интернет и попробуй снова.')
    error.offline = true
    error.unsure = true
    throw error
  }
  const data = await response.json().catch(() => null)
  if (!response.ok || !data) {
    if (response.status === 401 && path !== 'login') window.dispatchEvent(new Event('expired'))
    const error = new Error(data?.error || 'Сервер не ответил. Попробуйте ещё раз.')
    // The write may have reached the database even though its answer is missing.
    error.unsure = !data || response.status >= 500
    throw error
  }
  return data
}
// Explicit, in-memory sandbox. No real profile or network access.
export function sandbox() {
  const date = iso(),
    user = { id: 'demo', name: 'Саша', username: 'demo', admin: false }
  const me = {
    user,
    goals: { kcal: 2200, protein: 120, fat: 70, carbs: 265, sleep: 8, weight: 70 },
    aiConfigured: false,
    demo: true,
  }
  let items = []
  const add = (entry) => {
    const item = { id: crypto.randomUUID(), date, ...entry }
    items.push(item)
    return item
  }
  for (let i = 13; i >= 0; i--) {
    const day = shift(date, -i)
    add({ type: 'weight', date: day, kg: 71.5 + i / 10 + Math.sin(i) * 0.35 })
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
  })
  add({ type: 'tasks', name: 'Утренняя разминка', done: true })
  add({ type: 'tasks', name: 'Силовая тренировка', done: false })
  add({ type: 'tasks', name: 'Прогулка после ужина', done: false })
  add({ type: 'workouts', name: 'Велотренажёр', minutes: 20 })
  const lift = (ago, name, ...sets) =>
    add({
      date: shift(date, -ago),
      type: 'workouts',
      name,
      setsData: sets.map(([kg, reps]) => ({ kg, reps, done: true })),
    })
  lift(25, 'Жим лёжа', [35, 10], [40, 8], [40, 6])
  lift(18, 'Жим лёжа', [37.5, 10], [42.5, 7], [42.5, 6])
  lift(11, 'Жим лёжа', [40, 9], [42.5, 9], [42.5, 7])
  for (const ago of [8, 4]) {
    lift(ago, 'Жим лёжа', [40, 10], [45, 8], [45, 7])
    lift(ago, 'Тяга верхнего блока', [35, 12], [40, 10], [40, 9])
  }
  const api = async (path, body, method) => {
    if (body?.type) {
      const { previous, clientId, ...entry } = body
      body = entry
    }
    if (path === 'people')
      return { people: [{ ...user, types: ['meals', 'workouts', 'weight', 'sleep'] }], shares: [] }
    if (path.startsWith('history?'))
      return { entries: [...items], types: ['meals', 'workouts', 'weight', 'sleep'] }
    if (path === 'plan') {
      body.tasks.forEach((t) => add({ ...t, type: 'tasks', done: false }))
      return { ok: true }
    }
    if (path === 'goals') return { goals: body }
    if (path === 'entries') {
      if (['sleep', 'weight'].includes(body.type))
        items = items.filter((e) => e.date !== body.date || e.type !== body.type)
      return { entry: add(body) }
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
          '. Откройте план и перенесите то, что хотите сделать завтра.',
      }
    if (path !== 'logout') throw Error('В демо эта функция недоступна.')
  }
  return { me, api }
}
