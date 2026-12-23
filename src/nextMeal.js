// What to eat next: a plate in grams for what is left of the calories and the protein of the day.
// Counted from the table of foods, without Claude, and different for every goal.
import { count, nutrients, onPlate, reference } from './micro.js'
import { mealOf, nameOf, ownFoods, pieceOf } from './plateFoods.js'

// How the calories of a day are usually shared, and the largest sensible plate.
const SHARE = { Завтрак: 0.25, Обед: 0.35, Ужин: 0.3, Перекус: 0.1 }
const LARGEST = { Завтрак: 700, Обед: 950, Ужин: 900, Перекус: 400 }
const ORDER = ['Завтрак', 'Обед', 'Ужин']
// Below this a plate makes no sense: the day is full.
export const FULL = 120

const EGG = [173424]
// What is easy to buy goes first.
const MAIN = [171477, 174031, 172388, 173681, 171496, 175120, 171986, 175087, 171956, 175168]
const GARNISH = [170686, 169757, 170440, 168928, 170287, 172421]
const VEGETABLES = [168409, 170457, 169967, 169975, 170108, 170393, 169249, 169146]
// With eggs and bread.
const SALAD = [168409, 170457, 170108, 169249, 169975]
const FRUIT = [173944, 171688, 169097, 168153, 169118, 169105, 167762, 169941]
const NUTS = [170187, 170567, 172430]
const BREAD = [172684, 172688]
const OIL = [171025]

// Foods for one place on the plate, from, to, step and the usual grams.
const warm = [
  [MAIN, 75, 200, 25, 150],
  [GARNISH, 0, 300, 50, 150],
  [VEGETABLES, 100, 200, 50, 150],
  [OIL, 0, 13.6, 13.6, 0],
]
const PLATES = {
  Завтрак: [
    [
      [[173905], 200, 350, 50, 250],
      [EGG, 50, 200, 50, 100],
      [FRUIT, 100, 150, 50, 100],
      [NUTS, 0, 30, 15, 15],
    ],
    [
      [[172182], 150, 250, 50, 200],
      [FRUIT, 100, 200, 50, 150],
      [NUTS, 0, 45, 15, 15],
    ],
    [
      [EGG, 100, 200, 50, 100],
      [BREAD, 32, 96, 32, 64],
      [SALAD, 100, 200, 50, 100],
      [[171241], 0, 30, 30, 30],
    ],
  ],
  Обед: [warm],
  Ужин: [warm],
  Перекус: [
    [
      [[172182], 100, 250, 50, 150],
      [FRUIT, 0, 150, 50, 100],
    ],
    [
      [[171304], 100, 250, 50, 200],
      [FRUIT, 0, 150, 50, 100],
      [NUTS, 0, 30, 15, 15],
    ],
    [
      [[172225], 245, 245, 245, 245],
      [FRUIT, 0, 200, 50, 100],
      [NUTS, 0, 30, 15, 15],
    ],
    [
      [EGG, 50, 100, 50, 100],
      [SALAD, 100, 200, 50, 100],
      [BREAD, 0, 32, 32, 32],
    ],
  ],
}

// The meal that comes next and its part of what is left. A lunch that is written down already leaves a
// snack before the dinner.
export function nextMeal(meal, meals) {
  const eaten = new Set(meals.map((m) => m.meal))
  const at = ORDER.indexOf(meal)
  const later = ORDER.slice(at < 0 ? 2 : at).filter((name) => !eaten.has(name))
  const kind = at < 0 ? (later[0] ?? 'Перекус') : eaten.has(meal) ? 'Перекус' : meal
  const all = [...new Set([kind, ...later, 'Перекус'])].reduce((sum, name) => sum + SHARE[name], 0)
  return { kind, share: SHARE[kind] / all }
}

// The portions to try. A banana is one or two, not 100 or 150 g.
const range = ([, from, to, step], id) => {
  const piece = pieceOf(id)?.[0]
  const list = from ? [] : [0]
  if (piece) for (let n = 1; n * piece <= to * 1.25; n++) list.push(Math.round(n * piece * 10) / 10)
  else for (let grams = from || step; grams <= to; grams += step) list.push(grams)
  return list.filter((grams) => !grams || grams >= from * 0.6)
}

export function suggest({ meals, history = [], goals, meal, year, many = 6 }) {
  const sumOf = (key) => meals.reduce((sum, item) => sum + (Number(item[key]) || 0), 0)
  const left = {
    kcal: goals.kcal - sumOf('kcal'),
    protein: Math.max(0, (goals.protein ?? 0) - sumOf('protein')),
  }
  if (!(goals.kcal > 0) || left.kcal < FULL) return null
  const { kind, share } = nextMeal(meal, meals)
  const aim = goals.about?.aim
  const limit = Math.min(LARGEST[kind], left.kcal)
  const wanted = Math.min(limit, Math.max(FULL, left.kcal * share))
  const protein = Math.min(60, left.protein * share)

  const today = count(meals)
  const refs = nutrients
    .map((n) => ({ n, ref: reference(n, goals.about, year) }))
    .filter(({ n, ref }) => ref?.aim && n.key !== 'na')
  const closes = (sum) =>
    refs.map(({ n, ref }) => ({
      n,
      part: Math.min(Math.max(0, ref.aim - today.sum[n.key]), sum[n.key]) / ref.aim,
    }))
  const recent = history
    .filter((item) => item.type === 'meals')
    .sort((a, b) => b.date.localeCompare(a.date))
  const own = new Set(ownFoods(recent, 20))
  // Known foods first, not the same as today, and of the rest what closes the most gaps in vitamins.
  const rank = ([ids, , , , usual]) =>
    ids
      .map((id, i) => {
        const { sum } = count([{ kcal: 1, parts: [{ id, grams: usual || 10 }] }])
        const vitamins = closes(sum).reduce((all, { part }) => all + part, 0)
        const score =
          (own.has(id) ? 0.6 : 0) - (today.eaten.has(id) ? 1.2 : 0) + 0.2 * vitamins - 0.06 * i
        return { id, score }
      })
      .sort((a, b) => b.score - a.score)
      .map(({ id }) => id)

  const ideas = PLATES[kind].flatMap((places, order) => {
    const ranked = places.map(rank)
    const times = PLATES[kind].length === 1 ? many : 2
    return Array.from({ length: times }, (_, i) => {
      const ids = ranked.map((list) => list[i % list.length])
      const foods = ids.map(onPlate)
      // Mackerel has enough oil of its own.
      const fatty = foods[0].fat > 9
      let best = null
      const walk = (at, grams, kcal, fed, odd) => {
        if (at < places.length) {
          for (const g of range(places[at], ids[at])) {
            if (g && fatty && ids[at] === OIL[0]) continue
            const usual = places[at][4]
            walk(
              at + 1,
              [...grams, g],
              kcal + (foods[at].kcal * g) / 100,
              fed + (foods[at].protein * g) / 100,
              odd + (usual ? Math.abs(g - usual) / usual : g ? 0.3 : 0),
            )
          }
          return
        }
        if (Math.round(kcal * 10) / 10 > limit) return
        const over = kcal > wanted
        const miss =
          (Math.abs(kcal - wanted) / wanted) * (over && aim === 'lose' ? 2.5 : 1) +
          (Math.max(0, protein - fed) / Math.max(15, protein)) * 0.8 +
          0.1 * odd
        if (!best || miss < best.miss) best = { miss, grams }
      }
      walk(0, [], 0, 0, 0)
      if (!best) return null
      const parts = ids.map((id, j) => ({ id, grams: best.grams[j] })).filter(({ grams }) => grams > 0)
      return { parts, name: nameOf(parts), miss: best.miss, order: i * PLATES[kind].length + order }
    })
  })
  return {
    kind,
    left,
    wanted,
    ideas: ideas
      .filter((idea) => idea && idea.miss < 0.75)
      .filter(
        ({ parts }) =>
          !meals.some(
            (m) =>
              m.parts?.length === parts.length &&
              parts.every(({ id, grams }) => m.parts.some((p) => p.id === id && p.grams === grams)),
          ),
      )
      // A clearly better fit goes first, otherwise the order of what the person knows.
      .sort((a, b) => Math.round(a.miss * 4) - Math.round(b.miss * 4) || a.order - b.order)
      .filter(({ name }, i, all) => all.findIndex((idea) => idea.name === name) === i)
      .slice(0, many)
      .map(({ parts, name }) => {
        const made = mealOf(parts)
        const { sum } = count([made])
        return {
          ...made,
          name,
          gives: closes(sum)
            .filter(({ part }) => part >= 0.2)
            .sort((a, b) => b.part - a.part)
            .slice(0, 3)
            .map(({ n }) => n.name),
        }
      }),
  }
}
