// API validation: entries contain totals for one serving, never per-100 g values.
export const TYPES = ['meals', 'workouts', 'sleep', 'weight']
export const DAY = 86400000

export class UserError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.status = status
  }
}

export function requireValue(ok, message, status) {
  if (!ok) throw new UserError(message, status)
}

export const json = (value, status = 200, headers) => Response.json(value, { status, headers })

export function text(value, max, required = true) {
  if (!required && value == null) return ''
  requireValue(
    typeof value === 'string' &&
      value.trim().length <= max &&
      (!required || value.trim()) &&
      !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value),
    `Проверьте текстовое поле. Максимум ${max} символов.`,
  )
  return value.trim()
}

export function dateKey(value) {
  const valid =
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value
  requireValue(valid, 'Проверьте дату.')
  return value
}

function number(value, max, { optional = false, positive = false, integer = false } = {}) {
  if (optional && (value == null || value === '')) return null
  requireValue(
    Number.isFinite(value) &&
      value >= 0 &&
      value <= max &&
      (!positive || value > 0) &&
      (!integer || Number.isInteger(value)),
    `Проверьте число. Допустимый максимум — ${max}.`,
  )
  return value
}

function macros(v, optional) {
  return {
    kcal: number(v.kcal, 30000, { optional }),
    protein: number(v.protein, 5000, { optional }),
    fat: number(v.fat, 5000, { optional }),
    carbs: number(v.carbs, 5000, { optional }),
  }
}

// Products a member buys: the price and weight of a pack, nutrition for 100 g.
function foods(rows) {
  if (rows == null) return []
  requireValue(Array.isArray(rows) && rows.length <= 30, 'Можно сохранить до 30 продуктов.')
  return rows.map((row) => {
    const food = {
      name: text(row?.name, 60),
      price: number(row.price, 10_000_000, { optional: true }),
      grams: number(row.grams, 100000, { optional: true, positive: true }),
      piece: number(row.piece, 1000, { optional: true, positive: true }),
      protein: number(row.protein, 100, { positive: true }),
      fat: number(row.fat, 100),
      carbs: number(row.carbs, 100),
    }
    requireValue(food.protein + food.fat + food.carbs <= 100.5, 'Проверьте БЖУ на 100 г продукта.')
    return food
  })
}

export function goals(v) {
  return {
    ...macros(v, true),
    sleep: number(v.sleep, 24, { optional: true, positive: true }),
    weight: number(v.weight, 1000, { optional: true, positive: true }),
    // Trainings a week.
    perWeek: number(v.perWeek, 7, { optional: true, positive: true, integer: true }),
    // Money for food a week, in tenge.
    budget: number(v.budget, 10_000_000, { optional: true, positive: true }),
    foods: foods(v.foods),
    goal: text(v.goal, 500, false),
  }
}

function strengthSets(rows) {
  requireValue(
    Array.isArray(rows) && rows.length >= 1 && rows.length <= 20,
    'Укажите от 1 до 20 подходов.',
  )
  const setsData = rows.map((row) => {
    requireValue(typeof row?.done === 'boolean', 'Проверьте статус подхода.')
    return {
      kg: !row.done && row.kg === null ? null : number(row.kg, 5000),
      reps:
        !row.done && row.reps === null
          ? null
          : number(row.reps, 10000, { positive: true, integer: true }),
      done: row.done,
    }
  })
  const completed = setsData.filter((row) => row.done)
  const [first] = completed
  const same = first && completed.every((row) => row.kg === first.kg && row.reps === first.reps)
  return {
    setsData,
    sets: completed.length,
    reps: same ? first.reps : null,
    kg: same ? first.kg : null,
  }
}

export function entryData(v) {
  switch (v.type) {
    case 'tasks':
      requireValue(v.done === undefined || typeof v.done === 'boolean', 'Проверьте статус задачи.')
      return { name: text(v.name, 240), done: v.done ?? false }
    case 'meals':
      return {
        name: text(v.name, 120),
        meal: text(v.meal, 40, false),
        grams: number(v.grams, 10000, { optional: true, positive: true }),
        ...macros(v, false),
        // Only when given: an older meal without it must stay equal to its stored copy.
        ...(v.price == null ? {} : { price: number(v.price, 10_000_000) }),
      }
    case 'workouts':
      return {
        name: text(v.name, 120),
        minutes: number(v.minutes, 1440, { optional: true, positive: true }),
        ...(v.setsData === undefined
          ? {
              sets: number(v.sets, 10000, { optional: true, positive: true, integer: true }),
              reps: number(v.reps, 10000, { optional: true, positive: true, integer: true }),
              kg: number(v.kg, 5000, { optional: true }),
            }
          : strengthSets(v.setsData)),
        note: text(v.note, 500, false),
      }
    case 'sleep':
      return { hours: number(v.hours, 24, { positive: true }) }
    case 'weight':
      return { kg: number(v.kg, 1000, { positive: true }) }
    default:
      throw new UserError('Неизвестный тип записи.')
  }
}

// Do not buffer arbitrary upload sizes before checking length. /ai handles its own body.
export async function readBody(request, limit = 16384) {
  const tooLong = 'Запрос слишком большой.'
  requireValue(Number(request.headers.get('content-length')) <= limit, tooLong, 413)
  const reader = request.body?.getReader()
  if (!reader && request.method === 'DELETE') return {}
  requireValue(reader, 'Ожидается JSON.')
  const decoder = new TextDecoder()
  let bytes = 0
  let content = ''
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    bytes += value.byteLength
    if (bytes > limit) {
      await reader.cancel()
      throw new UserError(tooLong, 413)
    }
    content += decoder.decode(value, { stream: true })
  }
  content += decoder.decode()
  if (!content && request.method === 'DELETE') return {}
  try {
    const obj = JSON.parse(content)
    if (obj && typeof obj === 'object' && !Array.isArray(obj)) return obj
  } catch {
    // The raw body can contain credentials. Never echo malformed JSON.
  }
  throw new UserError('Ожидается объект JSON.')
}
