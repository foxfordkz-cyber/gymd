// «Мои блюда»: several foods with one portion under one name. A dish is kept as the numbers of its portion, like a
// meal of the diary, so everything that writes down a usual meal writes down a dish as well.
import { shift } from './day.js'

export const MOST_DISHES = 40
const MACROS = ['kcal', 'protein', 'fat', 'carbs']
const round = (n) => Math.round((n + Number.EPSILON) * 1e6) / 1e6
const keyOf = (name) =>
  String(name ?? '')
    .toLowerCase()
    .replaceAll('ё', 'е')
    .replace(/[«»"()]/g, '')
    .replace(/\s+/g, ' ')
    .trim()

export const dishCalled = (dishes = [], name) => dishes.find((dish) => keyOf(dish.name) === keyOf(name))

export function dishOf({ name, grams, price, parts, ...meal }) {
  return {
    name,
    grams: grams ?? null,
    ...Object.fromEntries(MACROS.map((key) => [key, meal[key]])),
    ...(price == null ? {} : { price }),
    ...(parts?.length ? { parts: parts.map(({ id, grams }) => ({ id, grams })) } : {}),
  }
}

// The records of one meal as one dish. Its weight and its foods are known only when those of every record are.
export function together(records) {
  const sum = (key) => round(records.reduce((all, record) => all + (record[key] ?? 0), 0))
  const names = [...new Set(records.map(({ name }) => name))].map((name, i) =>
    i ? name[0].toLowerCase() + name.slice(1) : name,
  )
  while (names.join(', ').length > 120 && names.length > 1) names.pop()
  const weights = new Map()
  for (const { id, grams } of records.flatMap(({ parts }) => parts ?? []))
    weights.set(id, round((weights.get(id) ?? 0) + grams))
  const whole = records.every(({ parts }) => parts?.length) && weights.size <= 12
  return dishOf({
    name: names.join(', ').slice(0, 120),
    grams: records.every(({ grams }) => grams > 0) ? sum('grams') : null,
    ...Object.fromEntries(MACROS.map((key) => [key, sum(key)])),
    ...(records.some(({ price }) => price != null) && { price: sum('price') }),
    ...(whole && { parts: [...weights].map(([id, grams]) => ({ id, grams })) }),
  })
}

// Half a gram and half a calorie are the rounding of a portion.
export const sameDish = (a, b) =>
  a.name.trim() === b.name.trim() &&
  ['grams', 'price', ...MACROS].every(
    (key) => (a[key] ?? null) === (b[key] ?? null) || Math.abs((a[key] ?? 0) - (b[key] ?? 0)) <= 0.5,
  )

// `old` is the dish that gives its place to the new one: it may have had another name.
export function putDish(dishes = [], dish, old = null) {
  const kept = dishes.filter((one) => one !== old && keyOf(one.name) !== keyOf(dish.name))
  if (kept.length >= MOST_DISHES)
    throw new Error('Можно сохранить до 40 блюд. Убери те, которые уже не ешь.')
  return [dish, ...kept]
}

// The dishes of this part of the day first, then those eaten more often, then the newest.
export function dishesFirst(dishes = [], items, date, meal) {
  const since = shift(date, -60)
  const eaten = items.filter((e) => e.type === 'meals' && e.date >= since && e.date <= date)
  const weight = (dish) =>
    eaten
      .filter(({ name }) => keyOf(name) === keyOf(dish.name))
      .reduce((sum, record) => sum + (record.meal === meal ? 3 : 1), 0)
  return dishes
    .map((dish) => ({ dish, weight: weight(dish) }))
    .sort((a, b) => b.weight - a.weight)
    .map(({ dish }) => dish)
}

// The foods of one gram, for a portion of another weight.
export const perGram = ({ grams, parts }) =>
  grams > 0 && parts?.length ? parts.map((part) => ({ id: part.id, grams: part.grams / grams })) : null
