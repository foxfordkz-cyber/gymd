// What happens to the foods of a pasted day: Gemini tells the whole day in every answer, so most of them may
// already stand in the diary. Here every food finds its record, gets its meal and becomes a record itself.
import { foodCalled } from './foodSaid.js'
import { picturesOf } from './foodPictures.js'
import { onPlate, partsOf } from './micro.js'
import { energy, mealNow } from './nutrition.js'
import { perGram } from './ownDishes.js'

// --- are two names one food ---

// «Яйцо», «яиц» and «яичница» are one word.
const tidy = (text) =>
  text
    .toLowerCase()
    .replaceAll('ё', 'е')
    .replace(/я[ий](?=[цч])/g, 'egg')
// They tell how it was made or how much there was, not what it is.
const WEAK =
  /^(?:варен|жарен|запечен|отварн|туш[её]н|свеж|домашн|обычн|больш|маленьк|средн|ломт|кусо|порци|тарелк|стакан|чашк|ложк|штук|шт$|гр?$|мл$|остат|сковород|кастрюл|холодильн|примерн|около|еще|вторая|второй|половин)/
const SMALL = /^(?:со|из|на|без|для|под|или|по|от|за|мен|пен|бен|және|with|and|of|the)$/
const wordsOf = (name) =>
  (tidy(name).match(/\p{L}{2,}|\d+(?:[.,]\d+)?(?= ?%)/gu) ?? [])
    .filter((word) => !SMALL.test(word))
    .map((word) => ({ word, weight: WEAK.test(word) ? 0.3 : 1 }))
function sameWord(a, b) {
  if (a === b) return true
  let same = 0
  while (same < a.length && a[same] === b[same]) same++
  const short = Math.min(a.length, b.length)
  const apart = Math.abs(a.length - b.length)
  return same >= Math.min(4, short) && same >= short - 2 && short > 2 && apart <= (short === 3 ? 2 : 4)
}
// 1 for the same words, about 0.8 when one name says more than the other, 0 for nothing in common.
export function alike(one, other) {
  const [a, b] = [wordsOf(one), wordsOf(other)]
  const all = (list) => list.reduce((sum, { weight }) => sum + weight, 0)
  if (!a.length || !b.length) return tidy(one) === tidy(other) ? 1 : 0
  const left = [...b]
  let both = 0
  for (const { word, weight } of a) {
    const at = left.findIndex((other) => sameWord(word, other.word))
    if (at >= 0) both += Math.min(weight, left.splice(at, 1)[0].weight)
  }
  return both / Math.min(all(a), all(b)) / 2 + both / (all(a) + all(b))
}
const drawn = (name) => picturesOf(name).filter((of) => of !== 'meal')
const looksAlike = (one, other) => drawn(one)[0] !== undefined && drawn(one)[0] === drawn(other)[0]

// --- are two rows of numbers one portion ---

const near = (a, b, part, least) => Math.abs(a - b) <= Math.max(least, part * Math.max(a, b))
const sameWeight = (a, b, part = 0.15) => !(a > 0) || !(b > 0) || near(a, b, part, 10)
const macros = ['protein', 'fat', 'carbs']
const sameMacros = (row, record) =>
  macros.every((key) => row[key] === null || near(row[key], record[key] ?? 0, 0.05, 1))

// 2 is the same record, 1 may be it, 0 is another food.
function match(row, record) {
  const name = alike(row.name, record.name)
  const kcal = (part, least) => near(row.kcal, record.kcal, part, least)
  const weight = sameWeight(row.grams, record.grams)
  if (name >= 0.75 && kcal(0.15, 15) && weight) return 2
  if (name >= 0.4 && kcal(0.05, 5) && sameMacros(row, record)) return 2
  if (
    looksAlike(row.name, record.name) &&
    kcal(0.03, 3) &&
    sameMacros(row, record) &&
    weight &&
    row.kcal > 40
  )
    return 2
  if (name >= 0.6) return 1
  if ((name >= 0.4 || looksAlike(row.name, record.name)) && kcal(0.25, 30) && weight) return 1
  // Another name with the very same numbers.
  if (row.kcal > 40 && kcal(0.01, 1) && row.protein !== null && sameMacros(row, record)) return 1
  return 0
}
const closeness = (row, record) =>
  3 * alike(row.name, record.name) -
  2 * (Math.abs(row.kcal - record.kcal) / Math.max(1, row.kcal, record.kcal)) +
  (row.grams > 0 && record.grams > 0
    ? 1 - Math.abs(row.grams - record.grams) / Math.max(row.grams, record.grams)
    : 0.5) +
  (row.meal && row.meal === record.meal ? 0.4 : 0)

// A record of several foods: the plate that was put together on the site or «Овсянка, банан».
function piecesOf(record) {
  if (record.parts?.length > 1)
    return record.parts
      .map(({ id, grams }) => {
        const food = onPlate(id)
        return food && { name: food.name, grams, kcal: (food.kcal * grams) / 100 }
      })
      .filter(Boolean)
  const names = record.name.split(/\s*[,+]\s+|\s+и\s+/)
  return names.length > 1 ? names.map((name) => ({ name, grams: null, kcal: null })) : []
}

// The few of a list whose calories add up to the whole.
function adding(list, kcal) {
  const few = list.slice(0, 7)
  for (let bits = 3; bits < 2 ** few.length; bits++) {
    const some = few.filter((_, i) => bits & (1 << i))
    if (
      some.length > 1 &&
      near(
        some.reduce((sum, one) => sum + one.kcal, 0),
        kcal,
        0.08,
        12,
      )
    )
      return some
  }
  return null
}

// For every row { state, like }: 'written' stands in the diary, 'ask' may stand there, 'new' does not. One
// record explains one row only, so a food that the text names twice was eaten twice.
export function standing(rows, records) {
  const out = rows.map(() => null)
  const free = new Set(records)
  const put = (i, state, like) => (out[i] = { state, like })
  const best = (least) => {
    const pairs = rows.flatMap((row, i) =>
      out[i]
        ? []
        : [...free]
            .filter((record) => match(row, record) >= least)
            .map((record) => ({ i, record, close: closeness(row, record) })),
    )
    for (const { i, record } of pairs.sort((a, b) => b.close - a.close)) {
      if (out[i] || !free.has(record)) continue
      put(i, least === 2 ? 'written' : 'ask', record)
      free.delete(record)
    }
  }
  best(2)
  // Two records that the text has put together: «Котлета» and «Половина котлеты» became «Котлеты, 1,5 шт».
  const kin = (a, b) => alike(a.name, b.name) >= 0.4 || looksAlike(a.name, b.name)
  rows.forEach((row, i) => {
    const some =
      !out[i] &&
      adding(
        [...free].filter((record) => kin(row, record)),
        row.kcal,
      )
    if (!some) return
    put(i, 'written', null)
    for (const record of some) free.delete(record)
  })
  // One record that the text has taken apart.
  for (const record of [...free]) {
    const open = rows.map((row, i) => ({ ...row, i })).filter(({ i }) => !out[i])
    const some = adding(
      open.filter((row) => kin(row, record)),
      record.kcal,
    )
    if (!some) continue
    for (const { i } of some) put(i, 'written', null)
    free.delete(record)
  }
  // The foods of a plate.
  for (const record of [...free]) {
    const pieces = piecesOf(record)
    const found = []
    for (const piece of pieces) {
      const at = rows
        .map((row, i) => ({ i, name: alike(row.name, piece.name), row }))
        .filter(({ i, name, row }) => !out[i] && (name >= 0.6 || looksAlike(row.name, piece.name)))
        .sort((a, b) => b.name - a.name)[0]
      if (!at) continue
      const sure = piece.kcal !== null && near(at.row.kcal, piece.kcal, 0.3, 30)
      put(at.i, sure ? 'written' : 'ask', null)
      found.push(at)
      free.delete(record)
    }
    // «Яблоко, творог» has one number for both.
    const kcal = found.reduce((sum, { row }) => sum + row.kcal, 0)
    if (found.length > 1 && found.length === pieces.length && near(kcal, record.kcal, 0.15, 20))
      for (const { i } of found) put(i, 'written', null)
  }
  best(1)
  // A text that knows all of the diary tells the whole day. Otherwise the same food under another meal may
  // be a second portion.
  return out.map((is, i) => {
    if (!is) return { state: 'new', like: null }
    const other = rows[i].by && is.like?.meal && rows[i].meal !== is.like.meal
    return is.state === 'written' && other && free.size ? { ...is, state: 'ask' } : is
  })
}

// --- the own dishes ---

const round = (n) => Math.round(n * 10) / 10
const NUMBERS = ['kcal', 'protein', 'fat', 'carbs']
// A text often names a dish of the person without its numbers. Then those of the dish stand in: all of them, or
// the protein, the fat and the carbohydrates for the calories that the text has.
export function withDishes(day, dishes = []) {
  if (!dishes.length) return day
  const called = (name) => dishes.find((dish) => alike(dish.name, name) > 0.999)
  const rows = day.rows.map((row) => {
    const dish = called(row.name)
    if (!dish) return row
    const made = row.grams ? perGram(dish) : null
    if (row.protein !== null || !(dish.kcal > 0)) return made ? { ...row, made } : row
    const [protein, fat, carbs] = macros.map((key) => round((dish[key] * row.kcal) / dish.kcal))
    return { ...row, protein, fat, carbs, ...(made && { made }) }
  })
  const found = new Set()
  for (const { name, grams, meal } of day.bare ?? []) {
    const dish = called(name)
    if (!dish) continue
    const share = grams && dish.grams ? grams / dish.grams : 1
    const made = perGram(dish)
    found.add(name)
    rows.push({
      ...{ name: dish.name, grams: dish.grams && round(dish.grams * share) },
      ...Object.fromEntries(NUMBERS.map((key) => [key, round(dish[key] * share)])),
      ...{ portion: '', meal, by: meal ? 'heading' : null, ...(made && { made }) },
    })
  }
  return { ...day, rows, lost: day.lost.filter((name) => !found.has(name)) }
}

// --- the meal of a row ---

const ORDER = ['Завтрак', 'Обед', 'Ужин']
export const meals = [...ORDER, 'Перекус']
// More than this is hardly eaten at one table.
const SITTING = { kcal: 900, foods: 3 }

// What the text tells stays. Between two known rows the order decides, after the last one the rule of the site:
// the meal of this hour. A whole day without any word is spread from the morning until now.
export function placed(rows, { hour, past = false, like = [] }) {
  const now = past ? 'Ужин' : mealNow(hour)
  const top = now === 'Перекус' ? 2 : ORDER.indexOf(now)
  const known = rows.map((row, i) => row.meal ?? like[i]?.meal ?? null)
  const at = known.map((meal) => ORDER.indexOf(meal))
  const out = [...known]
  for (let i = 0; i < rows.length; i++) {
    if (known[i]) continue
    let end = i
    while (end < rows.length && !known[end]) end++
    const group = rows.slice(i, end)
    const kcal = group.reduce((sum, row) => sum + row.kcal, 0)
    const before = at.slice(0, i).findLast((n) => n >= 0) ?? -1
    const next = at.slice(end).find((n) => n >= 0) ?? -1
    let from = 0
    let to = top
    if (next >= 0) {
      from = before < 0 ? 0 : next - before > 1 ? before + 1 : before
      to = Math.max(from, next - 1)
      if (before >= next) from = to = before
    } else if (before >= 0) {
      // The word stood in the row before, so it was not meant for this one.
      from = Math.min(before + 1, Math.max(before, top))
      to = Math.max(from, top)
    }
    const once = from === to || (kcal <= SITTING.kcal && group.length <= SITTING.foods)
    if (next < 0 && !past && once && before <= top) {
      for (let n = i; n < end; n++) out[n] = now
    } else {
      let sum = 0
      group.forEach((row, n) => {
        const part = kcal ? (sum + row.kcal / 2) / kcal : (n + 0.5) / group.length
        out[i + n] = ORDER[Math.min(to, from + Math.floor(part * (to - from + 1)))]
        sum += row.kcal
      })
    }
    i = end
  }
  return rows.map((row, i) => ({ ...row, meal: out[i] }))
}

// Every food of the text with its meal and with what the diary knows about it.
export function offered(day, items, { today, hour }) {
  const is = standing(
    day.rows,
    items.filter((e) => e.type === 'meals' && e.date === day.date),
  )
  const like = is.map(({ like }) => like)
  return placed(day.rows, { hour, past: day.date < today, like }).map((row, i) => ({ ...row, ...is[i] }))
}

// --- the record ---

const DRINK =
  /пив[оа]|вин[оа](?![а-я])|водк|коньяк|виски|шампанск|сидр|ром(?![а-я])|ликер|beer|wine|vodka|сыра(?![а-я])/
// Calories that the protein, the fat and the carbohydrates of the row do not give. Alcohol has its own.
export function contradicts({ name, kcal, protein, fat, carbs }) {
  if (protein === null || DRINK.test(tidy(name))) return null
  const made = energy(protein, fat, carbs)
  return near(made, kcal, 0.3, 40) ? null : Math.round(made)
}

const clearly = (name) => foodCalled(name.replace(/\([^)]*\)|\d+ ?(?:шт|г)(?![а-я])/g, '').trim())
// Protein, fat and carbohydrates for a row whose text has none: those of the same food in the table of the site.
// Null when the site does not know the food, the record has zeros then.
export function fromTable({ name, kcal }, clear = clearly(name)) {
  const like = clear?.id != null && onPlate(clear.id)
  return like?.kcal > 0 ? macros.map((key) => (like[key] * kcal) / like.kcal) : null
}
// The numbers are those of the text. A food that the table of the site clearly knows keeps its number there, so
// the vitamins are counted for this weight.
export function recordOf(row, date) {
  const { grams, kcal } = row
  const pieces = grams === null && row.portion && /\d/.test(row.portion) && ` (${row.portion})`
  const name = pieces && row.name.length + pieces.length <= 120 ? row.name + pieces : row.name
  const clear = row.made ? null : clearly(row.name)
  let { protein, fat, carbs } = row
  if (protein === null) [protein, fat, carbs] = fromTable(row, clear) ?? [0, 0, 0]
  const meal = {
    ...{ type: 'meals', date, meal: row.meal, name },
    ...{ grams: grams === null ? null : round(grams), kcal: round(kcal) },
    ...{ protein: round(protein), fat: round(fat), carbs: round(carbs) },
  }
  if (row.made)
    return {
      ...meal,
      parts: row.made.map(({ id, grams: part }) => ({ id, grams: round(part * grams) })),
    }
  const found =
    clear?.id != null && grams && kcal > 0 ? partsOf({ ...meal, name: onPlate(clear.id).name }) : null
  const parts =
    typeof clear?.id === 'string'
      ? near((onPlate(clear.id).kcal * grams) / 100, kcal, 0.35, 20) && [
          { id: clear.id, grams: round(grams) },
        ]
      : found?.sure && found.parts.length === 1 && found.parts
  return grams && parts ? { ...meal, parts } : meal
}
