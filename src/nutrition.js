import { shift } from './day.js'

const clean = (value) => String(value ?? '').trim()
// Keep nine decimal places through scaling. Only round to the displayed unit after summing.
const round = (n) => Math.round((n + Number.EPSILON) * 1e9) / 1e9

export function number(input, label, min, max, { optional = false, integer = false } = {}) {
  const value = clean(input).replace(',', '.')
  if (optional && !value) return null
  if (!/^(?:\d+\.?\d*|\.\d+)$/.test(value)) throw new Error(`Укажите число в поле «${label}».`)
  const n = Number(value)
  if (integer && !Number.isInteger(n)) throw new Error(`В поле «${label}» нужно целое число.`)
  if (n < min || n > max) {
    throw new Error(
      `«${label}» должно быть от ${min.toLocaleString('ru')} до ${max.toLocaleString('ru')}.`,
    )
  }
  return n
}

// Tape measurements in centimetres.
export const measures = {
  waist: 'Талия',
  chest: 'Грудь',
  hips: 'Бёдра',
  arm: 'Рука',
  leg: 'Нога',
  neck: 'Шея',
}

export function energy(protein, fat, carbs) {
  return round(4 * protein + 9 * fat + 4 * carbs)
}

// Calories that were counted from the macros go back into the form empty, so they follow a
// correction. Calories from a label stay as they were typed.
export function mealDraft(meal) {
  const { kcal, protein, fat, carbs } = meal
  const counted = !meal.parts?.length && Math.abs(kcal - energy(protein, fat, carbs)) <= 0.5
  return { ...meal, kcal: counted ? '' : kcal }
}

// A typed weight is more reliable than a photo. Keep it separate from the
// serving inferred by the model, which remains the basis of subsequent edits.
export function mealRequest({ configured, date, text, image, weight }) {
  if (!configured) throw new Error('Для оценки блюда подключите Claude.')
  const description = clean(text)
  if (!description && !image) throw new Error('Добавьте фото или описание блюда.')
  const measured = number(weight, 'Вес порции', 0.001, 10000, { optional: true })
  const message = measured ? `Вес порции ${measured} г. ${description}`.trim() : description
  if (message.length > 600) throw new Error('Сократите описание блюда.')
  return {
    measured,
    payload: { mode: 'meal', date, text: message, ...(image ? { image } : {}) },
  }
}

export function estimateDraft(meal, measured) {
  const originalGrams = number(meal?.grams, 'Вес по фото', 0.001, 10000)
  const draft = { ...meal, originalGrams, grams: measured ?? originalGrams, kcal: '' }
  // Only copy validated nutrition values into the editable form. AI calories
  // are derived from macros and should continue to update after corrections.
  mealTotals(draft, originalGrams)
  return draft
}

// basis = 0 for a single portion, 100 for a label, or the original
// portion's grams when reusing a meal. Always persist portion totals.
export function mealTotals(values, basis = 0) {
  const grams = number(values.grams, 'Вес порции', 0.001, 10000, { optional: basis === 0 })
  const ratio = basis ? grams / number(basis, 'Исходный вес', 0.001, 10000) : 1
  const p = number(values.protein, 'Белки', 0, 5000)
  const f = number(values.fat, 'Жиры', 0, 5000)
  const c = number(values.carbs, 'Углеводы', 0, 5000)
  const kcal = number(values.kcal, 'Калории', 0, 30000, { optional: true }) ?? energy(p, f, c)
  const portion = {
    grams,
    kcal: round(kcal * ratio),
    protein: round(p * ratio),
    fat: round(f * ratio),
    carbs: round(c * ratio),
  }
  if (portion.kcal > 30000 || Math.max(portion.protein, portion.fat, portion.carbs) > 5000)
    throw new Error('Проверьте вес порции и единицы измерения.')
  return portion
}

// The price belongs to the weight the form started from, so it changes with the weight.
// For a label (100 g) and a plain portion it is the price of what was eaten.
export function mealPrice(v, basis = 0) {
  const price = number(v.price, 'Цена', 0, 10_000_000, { optional: true })
  if (price == null || !basis || basis !== v.originalGrams) return price
  return round((price * number(v.grams, 'Вес порции', 0.001, 10000)) / basis)
}

export function makeEntry(type, date, v, basis = 0) {
  const entry = { type, date }
  if (type === 'weight') {
    for (const [key, label] of Object.entries(measures)) {
      const cm = number(v[key], label, 0.001, 400, { optional: true })
      if (cm !== null) entry[key] = cm
    }
    // The tape measure alone is enough for a record.
    const kg = number(v.kg, 'Вес', 0.001, 1000, { optional: Object.keys(entry).length > 2 })
    return kg === null ? entry : { ...entry, kg }
  }
  if (type === 'sleep') {
    const h = number(v.h, 'Часы', 0, 24, { integer: true, optional: true }) ?? 0
    const m = number(v.m, 'Минуты', 0, 59, { integer: true, optional: true }) ?? 0
    if (h + m === 0 || h * 60 + m > 1440)
      throw new Error('Укажите длительность сна от минуты до 24 часов.')
    return { ...entry, hours: (h * 60 + m) / 60 }
  }
  const name = clean(v.name)
  if (type === 'tasks') {
    if (!name || name.length > 240) throw new Error('Введите задачу длиной до 240 символов.')
    return { ...entry, name, done: !!v.done }
  }
  if (!name || name.length > 120) throw new Error('Введите название длиной до 120 символов.')
  if (type === 'meals') {
    const price = mealPrice(v, basis)
    const meal = { ...entry, meal: v.meal, name, ...mealTotals(v, basis) }
    // Half of the portion is half of every food in it.
    let parts = v.parts
    if (parts?.length && v.originalGrams && meal.grams && meal.grams !== v.originalGrams) {
      // Round cumulative weights so a rounding error cannot grow with the number of foods.
      const weight = parts.reduce((sum, part) => sum + part.grams, 0)
      let used = 0,
        assigned = 0
      parts = parts
        .map(({ id, grams }) => {
          used += grams
          const next = round((meal.grams * used) / weight)
          const part = { id, grams: round(next - assigned) }
          assigned = next
          return part
        })
        .filter(({ grams }) => grams > 0)
    }
    return {
      ...meal,
      ...(price == null ? {} : { price }),
      ...(parts?.length ? { parts } : {}),
    }
  }
  if (type !== 'workouts') throw new Error('Неизвестный тип записи.')
  return {
    ...entry,
    name,
    note: clean(v.note),
    minutes: number(v.minutes, 'Длительность', 0.001, 1440, { optional: true }),
    sets: number(v.sets, 'Подходы', 1, 10000, { integer: true, optional: true }),
    reps: number(v.reps, 'Повторы', 1, 10000, { integer: true, optional: true }),
    kg: number(v.kg, 'Нагрузка', 0, 5000, { optional: true }),
  }
}

export const mealNow = (hour = new Date().getHours()) =>
  hour < 11 ? 'Завтрак' : hour < 16 ? 'Обед' : hour < 21 ? 'Ужин' : 'Перекус'

// Meals written at least twice in the last two months, ready to be written again with one tap. The portion
// is the one eaten most often, and what is usual for this part of the day goes first.
export function usualMeals(entries, date, meal, many = 4) {
  const since = shift(date, -60)
  const known = new Map()
  for (const item of entries) {
    if (item.type !== 'meals' || item.date < since || item.date > date) continue
    const key = item.name.trim().toLowerCase()
    if (!known.has(key)) known.set(key, [])
    known.get(key).push(item)
  }
  const portionOf = (item) => `${item.grams ?? ''} ${Math.round(item.kcal)}`
  return [...known.values()]
    .filter((items) => items.length > 1)
    .map((items) => {
      const latest = [...items].sort((a, b) => b.date.localeCompare(a.date))
      const portions = new Map()
      for (const portion of items.map(portionOf)) portions.set(portion, (portions.get(portion) ?? 0) + 1)
      const times = (item) => portions.get(portionOf(item))
      const item = latest.reduce((best, next) => (times(next) > times(best) ? next : best))
      const { name, grams, kcal, protein, fat, carbs, price, parts } = item
      return {
        meal: {
          name,
          grams,
          kcal,
          protein,
          fat,
          carbs,
          ...(price == null ? {} : { price }),
          ...(parts ? { parts } : {}),
        },
        count: items.length,
        weight: items.length + 2 * items.filter((other) => other.meal === meal).length,
        last: latest[0].date,
      }
    })
    .sort((a, b) => b.weight - a.weight || b.last.localeCompare(a.last))
    .slice(0, many)
}

export function frequentMeals(entries) {
  const meals = new Map()
  for (const item of entries) {
    if (item.type !== 'meals') continue
    const key = item.name.trim().toLowerCase()
    const record = meals.get(key) ?? { count: 0, item }
    if (item.date > record.item.date) record.item = item
    record.count++
    meals.set(key, record)
  }
  return Array.from(meals.values())
    .sort((a, b) => b.count - a.count || b.item.date.localeCompare(a.item.date))
    .slice(0, 12)
    .map((record) => record.item)
}
