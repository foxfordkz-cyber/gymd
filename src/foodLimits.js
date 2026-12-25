import { DRINKS, LIQUIDS, SOUPS } from './foodWords.js'
import { rowOf } from './plateFoods.js'

// The most of a food, in grams, that one person writes down at once. It is far above a big portion and far below
// a slip like «100-150 г» read as 15 000 g. Above it nothing is entered and the app asks how much it was.
const KINDS = [
  // Water is noted for the whole day.
  [5000, [0]],
  [4000, [168746, 167765, 169092]],
  [1500, [173190, 171891, ...DRINKS].filter((id) => id !== 173227)],
  [750, [174815]],
  // Salt, herbs, garlic, ginger, mustard, instant coffee.
  [30, [173468]],
  [100, [170416, 172233, 169230, 169231, 172234, 171898]],
  // Fat, sugar and sauces.
  [150, [173410, 171025, 171413, 172346, 171009, 169655, 174277, 173180, 170876, 170877]],
  [250, ['talkan', 168287, 169640, 169641, 168000, 174266, 170459, 168556, 'adjika', 174188]],
  [400, [171257, 170857, 171275, 174289]],
  // Nuts, seeds, dried fruit, cheese, sweets.
  [
    400,
    [
      ...[172430, 170187, 170567, 170162, 170562, 170556, 170150, 170185, 170581, 170591],
      ...[173941, 168165, 168191, 168162, 174665],
      ...[171241, 170845, 173420, 171254, 'kurt', 'zhent'],
      ...[170273, 167587, 169580, 169589, 168768, 168759, 168756, 167992, 169583, 173158, 167990],
      ...[167989, 167995, 167996, 169586, 169677, 172752, 167549, 170291, 168322, 174582],
    ],
  ],
  // Grain that is weighed dry, and flour.
  [400, [170685, 169756, 173904, 168927, 169702, 172420, 171658, 174648, 171646, 169761]],
  [400, ['perepel']],
  [800, [173424, 171287]],
  [800, [172684, 172688, 174924]],
  [2000, ['pizza', 'okroshka', ...SOUPS]],
  [3000, [...LIQUIDS]],
]
const most = new Map()
for (const [grams, ids] of KINDS) for (const id of ids) if (!most.has(id)) most.set(id, grams)

const OTHER_FOOD = 1500
const KCAL = 2500
// Everything of one sentence. A whole day may be told in one, so it is the food of a day and not of a meal.
const TOGETHER = { kcal: 6000, grams: 5000 }

export const mostOf = (id) => most.get(id) ?? OTHER_FOOD

// More of one food than anybody eats at once.
export const isTooMuch = (row) => row.grams > mostOf(row.id) || rowOf(row).kcal > KCAL
const isAmount = (row) => row.grams > 0 && !isTooMuch(row)

// Parts the rows of a sentence into those that may be entered and those whose weight has to be asked. When all of
// them together are too much, the one with the most calories is asked first, and the heaviest when it is weight.
export function believable(rows) {
  const kept = rows.filter(isAmount)
  const sum = (get) => kept.reduce((all, row) => all + get(row), 0)
  const kcal = (row) => rowOf(row).kcal
  const solid = (row) => (LIQUIDS.has(row.id) ? 0 : row.grams)
  for (const [get, limit] of [
    [kcal, TOGETHER.kcal],
    [solid, TOGETHER.grams],
  ])
    while (sum(get) > limit) {
      const biggest = kept.reduce((a, b) => (get(b) > get(a) ? b : a))
      kept.splice(kept.indexOf(biggest), 1)
    }
  return { kept, unsure: rows.filter((row) => !kept.includes(row)) }
}
