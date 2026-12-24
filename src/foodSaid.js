// The foods behind the words of a person. The reader of whole sentences («2 яйца и кофе с молоком») is made in
// feat/food-by-text. Until it is merged `foodSaid` knows short lists with a count or grams, the others are `rest`.
// Its answer has the shape of readFood of that branch, so only this file changes then.
import { inRussian } from './kazakhFoods.js'
import { onPlate } from './micro.js'
import { usualMeals } from './nutrition.js'
import { findFoods, firstGrams, pieceOf, rowOf } from './plateFoods.js'

const MACROS = ['kcal', 'protein', 'fat', 'carbs']
const tidy = (text) => text.trim().toLowerCase().replaceAll('ё', 'е')
const wordsOf = (text) =>
  tidy(text)
    .match(/[\p{L}\d]{2,}/gu)
    ?.filter((word) => word !== 'со') ?? []
// "Самсу" is «Самса», "картошку" is «Картофель». A cookie is no liver.
const OTHER = /^печенье|^печеньк|^печеньи|^рисов|^молочн/
function alike(a, b) {
  let same = 0
  while (same < a.length && a[same] === b[same]) same++
  const short = Math.min(a.length, b.length)
  const apart = Math.abs(a.length - b.length)
  return same >= 5 ? apart <= 3 : same >= 3 && same >= short - 2 && apart <= (short === 3 ? 1 : 3)
}
const matches = (word) => (other) => word === other || alike(word, other)
// Kazakh words that are often typed on a Russian keyboard.
const TYPED = {
  бауырсак: 'бауырсақ',
  балмуздак: 'балмұздақ',
  жумыртка: 'жұмыртқа',
  тауык: 'тауық',
  сузбе: 'сүзбе',
}
// Every word that was said is in the name, and the name begins with one of them: «суп» alone is not yet a
// chicken soup. These are called by their second word.
const SECOND = new Set(['фри', 'протеин', 'айран'])
const sameName = (said, name) => {
  const words = wordsOf(name)
  return (
    said.length > 0 &&
    said.every((word) => words.some(matches(word))) &&
    (said.some(matches(words[0])) || SECOND.has(said[0]))
  )
}
// A meal of the diary has to be called by its whole name, «овсянка» is not «Овсянка с яйцами».
const wholeName = (said, name) =>
  sameName(said, name) && wordsOf(name).every((word) => /\d/.test(word) || said.some(matches(word)))

// A medium serving, USDA FoodData Central 170698. The plate starts with 250 g for a dish.
const SERVING = { 170698: 117 }
export const usualGrams = (id) => SERVING[id] ?? firstGrams(id)

// What the person has: products with a price, scanned packs and meals eaten more than once.
export function ownFood(goals = {}, items = [], today) {
  const meals = usualMeals(items, today, '', 60).map(({ meal }) => meal)
  const per100 = ({ grams, ...meal }) =>
    Object.fromEntries(MACROS.map((key) => [key, (meal[key] * 100) / grams]))
  return [
    ...meals
      .filter(({ grams }) => grams > 0)
      .map((meal) => ({ name: meal.name, grams: meal.grams, ...per100(meal), parts: meal.parts })),
    ...(goals.packs ?? []).map(({ name, grams, ...pack }) => ({ name, grams, ...pack })),
    ...(goals.foods ?? []).map(({ name, piece, protein, fat, carbs }) => ({
      ...{ name, grams: piece || 100, protein, fat, carbs },
      kcal: 4 * protein + 9 * fat + 4 * carbs,
    })),
  ].map(({ name, grams, parts, ...food }) => ({
    name,
    grams,
    parts,
    ...Object.fromEntries(MACROS.map((key) => [key, food[key]])),
  }))
}

const ownRow = ({ grams, parts, ...food }) => ({
  id: null,
  grams,
  food,
  own: true,
  ...(parts?.length && { parts: parts.map((part) => ({ ...part, grams: part.grams / grams })) }),
})

// One food by its name, or null. Own products go first, then the table and its dishes. A food that was only
// found by its picture or by a similar word is not an answer: a wrong food is worse than a question.
export function foodCalled(called, mine = []) {
  const name = tidy(called).replace(/[а-я]+/g, (word) => TYPED[word] ?? word)
  const said = wordsOf(name)
  if (!said.length || said.some((word) => OTHER.test(word))) return null
  const own =
    mine.find((food) => tidy(food.name) === tidy(name)) ?? mine.find((f) => wholeName(said, f.name))
  if (own) return ownRow(own)
  const russian = wordsOf(inRussian(tidy(name)))
  const id = findFoods(name, 6).find((id) =>
    [said, russian].some((words) => sameName(words, onPlate(id).name)),
  )
  return id == null ? null : { id, grams: usualGrams(id) }
}

// «2 самсы», «бір бауырсақ», «200 г плова»: how much of one food was said.
const HOW_MANY = {
  ...{ один: 1, одна: 1, одну: 1, одно: 1, бір: 1, бир: 1, два: 2, две: 2, екі: 2, еки: 2 },
  ...{ три: 3, үш: 3, уш: 3, пол: 0.5, половину: 0.5, жарты: 0.5 },
}
// Their portion is one piece.
const WHOLE = new Set(['samsa', 'cheburek', 'belyash', 'pirozhok', 'burger', 'hotdog', 'doner'])
const GRAMS = /^(\d{1,4}) ?(?:г|гр|грамм[а-я]*) (.+)$/
const PIECES = /^(\d{1,2}|[а-яәғқңөұүһі]+) (?:шт[а-я]*\.? |дана )?(.+)$/
function oneSaid(text, mine) {
  const words = tidy(text)
  const [, grams, heavy] = GRAMS.exec(words) ?? []
  const [, many, counted] = PIECES.exec(words) ?? []
  const count = HOW_MANY[many] ?? (Number(many) || null)
  const name = heavy ?? (count ? counted : words)
  if (/\d/.test(name) || wordsOf(name).length > 3) return null
  const row = foodCalled(name, mine)
  if (!row || !(count || grams)) return row
  if (grams) return { ...row, grams: Number(grams) }
  if (count === 0.5) return { ...row, grams: Math.round(row.grams / 2) }
  const piece = pieceOf(row.id)?.[0] ?? (WHOLE.has(row.id) ? row.grams : null)
  // Nobody has weighed one бауырсақ here. The usual portion stands, marked as a guess.
  return piece ? { ...row, grams: piece * count } : { ...row, guess: true }
}
const AND = /\s*[,+]\s*|\s+(?:и|мен|пен|бен|және|жане)\s+/i
export function foodSaid(text, mine = []) {
  const all = oneSaid(text, mine)
  if (all) return { rows: [all], rest: [] }
  const rows = []
  const rest = []
  for (const piece of text.split(AND)) {
    if (!piece.trim()) continue
    const row = oneSaid(piece, mine)
    if (row) rows.push(row)
    else rest.push({ text: piece.trim() })
  }
  return { rows, rest }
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
