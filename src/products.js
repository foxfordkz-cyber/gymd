import { energy } from './nutrition.js'
import { total } from './day.js'

// A product keeps the price and the weight of the pack from the shop. Nutrition is for 100 g.
// `piece` is the weight of one egg: nobody measures eggs in grams.

// Usual label values. They are a starting point, the pack in the hand decides.
export const basics = [
  { name: 'Творог 5%', protein: 17, fat: 5, carbs: 3 },
  { name: 'Яйца', protein: 12.6, fat: 9.5, carbs: 0.7, grams: 500, piece: 50 },
  { name: 'Куриное филе, сырое', protein: 23, fat: 2, carbs: 0 },
  { name: 'Тунец в собственном соку', protein: 23, fat: 1, carbs: 0 },
  { name: 'Говяжий фарш 10%, сырой', protein: 20, fat: 10, carbs: 0 },
  { name: 'Чечевица, сухая', protein: 24, fat: 1.5, carbs: 46 },
  { name: 'Гречка, сухая', protein: 12.6, fat: 3.3, carbs: 62 },
  { name: 'Кефир 2,5%', protein: 3, fat: 2.5, carbs: 4 },
  { name: 'Арахис', protein: 26, fat: 45, carbs: 10 },
  { name: 'Сывороточный протеин', protein: 78, fat: 6, carbs: 7 },
]

// More than this at once is hard to eat, so a big gap is closed in several portions.
export const AT_ONCE = 30
const HEAVIEST = 500

const known = (food) => food.price != null && food.grams > 0
export const packProtein = (food) => (food.grams * food.protein) / 100
// What 100 g of protein cost in this product. null without a price.
export const proteinPrice = (food) => (known(food) ? (food.price * 100) / packProtein(food) : null)

const one = (n) => Math.round(n * 10) / 10

// How much of the product gives `need` grams of protein, and what that costs.
export function portion(food, need) {
  const step = food.piece || 10
  const most = Math.max(1, Math.floor(HEAVIEST / step))
  const steps = Math.min(most, Math.max(1, Math.ceil((need * 100) / food.protein / step - 1e-9)))
  const grams = steps * step
  const part = (key) => one((food[key] * grams) / 100)
  return {
    grams,
    pieces: food.piece ? steps : null,
    protein: part('protein'),
    fat: part('fat'),
    carbs: part('carbs'),
    kcal: Math.round((energy(food.protein, food.fat, food.carbs) * grams) / 100),
    price: known(food) ? rounded((food.price * grams) / food.grams) : null,
  }
}

const key = (food) => food.name.trim().toLowerCase()

// Own products first, the cheapest protein on top. Usual ones fill an almost empty list.
export function shelf(foods = []) {
  const own = foods
    .map((food, index) => ({ ...food, index }))
    .sort((a, b) => (proteinPrice(a) ?? Infinity) - (proteinPrice(b) ?? Infinity) || a.index - b.index)
  const names = new Set(foods.map(key))
  const usual = basics.filter((food) => !names.has(key(food)))
  return [...own, ...usual.slice(0, Math.max(0, 3 - own.length))]
}

// Without a number the product is new, without a product the numbered one goes away. A product
// with a known name replaces the old one, so a new price does not list it twice.
export function putFood(foods = [], index, food) {
  const at = index ?? (food ? foods.findIndex((f) => key(f) === key(food)) : -1)
  const rest = foods.filter((f, i) => i !== at && !(food && key(f) === key(food)))
  if (food) rest.splice(at < 0 ? rest.length : at, 0, food)
  return rest
}

const rounded = (n) => Math.round(n * 1e9) / 1e9
export const spent = (entries) =>
  total(
    entries.filter((e) => e.type === 'meals'),
    'price',
  )

const LINES = 4
export const COINS = 10

// The shop receipt of a week: the same food in one line, the dearest first.
export function receipt(entries, { dates, today, budget = 0 }) {
  const bought = entries.filter((e) => e.type === 'meals' && e.price > 0 && dates.includes(e.date))
  const rows = new Map()
  for (const e of bought) {
    const row = rows.get(key(e)) ?? { count: 0, price: 0 }
    rows.set(key(e), { name: e.name.trim(), count: row.count + 1, price: rounded(row.price + e.price) })
  }
  const all = [...rows.values()].sort((a, b) => b.price - a.price || a.name.localeCompare(b.name))
  // "One more" takes the same room as the food itself.
  const lines = all.length > LINES + 1 ? all.slice(0, LINES) : all
  const rest = all.slice(lines.length)
  const sum = total(bought, 'price')
  const protein = total(bought, 'protein')
  const ahead = dates.includes(today) ? dates.filter((date) => date > today).length : 0
  const left = budget > 0 ? rounded(budget - sum) : null
  const share = budget > 0 ? Math.min(1, sum / budget) : 0
  return {
    lines,
    more: rest.length ? { count: rest.length, price: total(rest, 'price') } : null,
    sum,
    left,
    // What is left for each of the days to come, in round tens.
    ahead,
    perDay: left > 0 && ahead ? Math.floor(left / ahead / 10) * 10 : null,
    // The first money takes a coin, the last coin stays until everything is spent.
    coins:
      share === 0 || share === 1
        ? share * COINS
        : Math.min(COINS - 1, Math.max(1, Math.round(share * COINS))),
    proteinPrice: protein >= 10 ? (sum * 100) / protein : null,
  }
}
