// The foods behind the words of a person, for the conversation with the helper. The sentence is read by
// foodText.js, here stands only what the conversation needs besides it: a wrong food is worse than a question.
import { readFood } from './foodText.js'
import { onPlate } from './micro.js'
import { usualMeals } from './nutrition.js'
import { dishCalled } from './ownDishes.js'
import { rowOf } from './plateFoods.js'

const MACROS = ['kcal', 'protein', 'fat', 'carbs']

// What the person has: products with a price, scanned packs, own dishes and meals eaten more than once.
export function ownFood(goals = {}, items = [], today) {
  const dishes = goals.dishes ?? []
  const meals = usualMeals(items, today, '', 60)
    .map(({ meal }) => meal)
    .filter(({ name }) => !dishCalled(dishes, name))
  return { packs: goals.packs ?? [], foods: goals.foods ?? [], dishes, meals }
}

// Ways to say it that the reader of whole sentences does not know.
const SAID = [
  [/(^|\s)фри картоп?б?[а-яәіңғүұқөһ]*/giu, '$1картошка фри'],
  [/(^|\s)бұрғер/giu, '$1бургер'],
  [/(^|\s)двойн(?:ую|ая|ой) (?:порци[юяи] )?/giu, '$12 порции '],
]
// { rows, rest }: rows { id, grams, food, own, parts, usual, guess } and the words that nobody knows. «Каша Добрый
// день» without its pack is not simply a porridge here: the talk asks instead of guessing.
export function foodSaid(text, mine = {}) {
  const line = SAID.reduce((all, [words, plain]) => all.replace(words, plain), String(text ?? ''))
  const { rows, rest } = readFood(line, mine)
  const known = []
  const unknown = rest.map(({ text }) => ({ text }))
  for (const { id, grams, note, said, vague, food, own, parts } of rows)
    if (vague) unknown.push({ text: [said.head, said.words].filter(Boolean).join(' ') })
    else
      known.push({
        ...{ id: own ? null : id, grams },
        ...(note?.usual && { usual: true }),
        ...(note?.unknown && { guess: true }),
        ...(own && { food, own }),
        ...(own && (parts || id != null) && { parts: parts ?? [{ id, grams: 1 }] }),
      })
  return { rows: known, rest: unknown }
}
// One food by its name, or null.
export function foodCalled(name, mine) {
  const { rows, rest } = foodSaid(name, mine)
  return rows.length === 1 && !rest.length ? rows[0] : null
}

// --- a row with the numbers of its own ---

const round = (n) => Math.round(n * 10) / 10
export const titleOf = ({ id, food }) =>
  food?.name ?? onPlate(id).name.replace(/ (?:варён|запечён|жарен)[а-яё]*/, '')
export const numbersOf = ({ id, grams, food }) =>
  food
    ? Object.fromEntries(MACROS.map((key) => [key, (food[key] * grams) / 100]))
    : Object.fromEntries(MACROS.map((key) => [key, rowOf({ id, grams })[key]]))

export const sumOf = (rows) =>
  Object.fromEntries(
    MACROS.map((key) => [key, round(rows.reduce((sum, r) => sum + numbersOf(r)[key], 0))]),
  )

// The record for the diary. The foods are told only when the table knows all of them.
export function mealFrom(rows) {
  const names = [...new Set(rows.map(titleOf))].map((name, i) =>
    i ? name[0].toLowerCase() + name.slice(1) : name,
  )
  while (names.join(', ').length > 120 && names.length > 1) names.pop()
  const weights = new Map()
  const known = rows.every(({ food, parts }) => !food || parts)
  for (const { id, grams, parts } of known ? rows : [])
    for (const part of parts ? parts.map((p) => ({ ...p, grams: p.grams * grams })) : [{ id, grams }])
      weights.set(part.id, round((weights.get(part.id) ?? 0) + part.grams))
  const list = [...weights].map(([id, grams]) => ({ id, grams })).filter(({ grams }) => grams > 0)
  return {
    name: names.join(', ').slice(0, 120),
    grams: round(rows.reduce((sum, { grams }) => sum + grams, 0)),
    ...sumOf(rows),
    ...(list.length > 0 && list.length <= 12 && { parts: list }),
  }
}
