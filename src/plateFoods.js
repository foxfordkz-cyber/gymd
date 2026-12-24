// A meal put together from foods: the person taps what is on the plate, the table counts the rest.
import { dishNames, foodNames, foodsNamed, onPlate, partsOf } from './micro.js'
import { picturesOf } from './foodPictures.js'
import { begunInKazakh, inRussian } from './kazakhFoods.js'
import { plural } from './gym.js'
import { t } from './lang.js'

export const MOST = 12
const round = (n) => Math.round(n * 10) / 10

const egg = ['яйцо', 'яйца', 'яиц']
const slice = ['ломтик', 'ломтика', 'ломтиков']
const spoon = ['ст. ложка', 'ст. ложки', 'ст. ложек']
const cup = ['стакан', 'стакана', 'стаканов']
// The weight of one piece, USDA FoodData Central, foodPortions of the same food (a large egg, a regular
// slice, a tablespoon, a cup, a medium fruit or vegetable without peel and stone). Foods that are not
// here go by weight only.
const pieces = {
  171287: [50, egg],
  173424: [50, egg],
  172684: [32, slice],
  172688: [32, slice],
  172217: [244, cup],
  172225: [245, cup],
  171257: [12, spoon],
  171025: [13.6, spoon],
  171413: [13.5, spoon],
  174924: [29, slice],
  173944: [118, ['банан', 'банана', 'бананов']],
  171688: [182, ['яблоко', 'яблока', 'яблок']],
  169097: [131, ['апельсин', 'апельсина', 'апельсинов']],
  169105: [88, ['мандарин', 'мандарина', 'мандаринов']],
  168153: [69, ['киви', 'киви', 'киви']],
  169118: [178, ['груша', 'груши', 'груш']],
  170457: [123, ['помидор', 'помидора', 'помидоров']],
  170108: [119, ['перец', 'перца', 'перцев']],
  170393: [61, ['морковка', 'морковки', 'морковок']],
  170440: [167, ['картофелина', 'картофелины', 'картофелин']],
}
const measures = [slice, spoon, cup]
export const pieceOf = (id) => pieces[id] ?? null

// "2 яйца", "3 ломтика": only while the grams are whole pieces.
export function piecesOf({ id, grams }) {
  const piece = pieceOf(id)
  const count = piece && (Number(grams) * 10) / (piece[0] * 10)
  if (!(count > 0) || !Number.isInteger(count)) return ''
  return count + '\u00a0' + plural(count, ...piece[1])
}

// What lies on the plate after the first tap. Only a start: the person corrects the grams.
const SMALL = {
  173410: 10,
  170845: 30,
  173420: 30,
  171241: 30,
  173180: 30,
  169640: 20,
  169655: 5,
  171009: 15,
  174924: 30,
  173904: 50,
  173941: 30,
  168165: 30,
  168191: 30,
  170000: 30,
}
const soups = [
  'borsch',
  'schi',
  'kuriny',
  'myasnoy',
  'gorohovy',
  'solyanka',
  'rassolnik',
  'harcho',
  'okroshka',
]
const sides = ['pure', 'zharenaya', 'kapusta', 'risovaya']
const drinks = ['latte', 'kapuchino', 'kakao']
const elsewhere = new Set([...soups, ...sides, ...drinks])
const groups = [
  ['Блюда', 250, dishNames.map(({ id }) => id).filter((id) => !elsewhere.has(id))],
  ['Супы', 350, soups],
  [
    'Мясо и рыба',
    150,
    [
      171477, 172388, 171496, 174031, 171797, 175087, 172544, 168233, 175168, 175120, 171956, 173681,
      171986, 175117, 175139, 175180, 168626, 171061, 172968,
    ],
  ],
  [
    'Гарнир и хлеб',
    150,
    [
      170686,
      169757,
      168928,
      173905,
      170440,
      172684,
      172688,
      174924,
      170287,
      170285,
      168871,
      172421,
      173740,
      173757,
      172429,
      ...sides,
      173904,
    ],
  ],
  [
    'Яйца и молочное',
    150,
    [
      173424, 172182, 172217, 172225, 171304, 171284, 171257, 171241, 170845, 173420, 173410, 172475,
      173180,
    ],
  ],
  [
    'Овощи',
    100,
    [
      168409, 170457, 169967, 169975, 170393, 170108, 169249, 169279, 169146, 168462, 168449, 169229,
      169291, 169251, 169999, 170420, 169276, 170000,
    ],
  ],
  [
    'Фрукты',
    100,
    [
      173944, 171688, 169097, 169105, 169118, 174683, 168153, 167762, 169941, 169134, 167765, 169092,
      169928, 169949, 171697, 173941, 168165, 168191,
    ],
  ],
  [
    'Орехи и сладкое',
    30,
    [
      170187, 170567, 172430, 170162, 170562, 170556, 170150, 170273, 169640, 169655, 171025, 171413,
      171009,
    ],
  ],
  ['Напитки', 200, [173227, 171890, ...drinks, 169098]],
]
export const groupNames = groups.map(([name]) => name)

const usual = new Map(groups.flatMap(([, grams, ids]) => ids.map((id) => [id, grams])))
for (const { id, grams } of dishNames) usual.set(id, grams)
export const firstGrams = (id) => pieces[id]?.[0] ?? SMALL[id] ?? usual.get(id) ?? 100
export const stepOf = (id) => pieces[id]?.[0] ?? (firstGrams(id) <= 50 ? 5 : 50)

// "Куриное филе запечённое" is short for the plate, "Рис сухой" keeps the word that changes the calories.
export const shortName = (id) =>
  onPlate(id)
    .name.split(',')
    .filter((part) => !/^\d/.test(part))[0]
    .replace(
      / (?:варён|запечён|жарен)[а-яё]*| натуральный| на воде| в собственном соку| \d+%?$| \d+%/g,
      '',
    )
    .trim()

// "2 банана" says it all, "2 ломтика" does not say of what.
export const called = (item) =>
  (!measures.includes(pieceOf(item.id)?.[1]) && piecesOf(item)) || shortName(item.id)

const known = new Set([...dishNames, ...foodNames].map(({ id }) => id))
export const picture = (id) => picturesOf(onPlate(id).name)[0]

// The foods of a group, or those the person eats most often.
export function offer(group, mine = []) {
  return groups.find(([name]) => name === group)?.[2] ?? mine
}

export function ownFoods(meals, many = 12) {
  const times = new Map()
  for (const meal of meals.slice(0, 80)) {
    // An older meal has only its name. One of many foods says little about what the person likes.
    const parts = meal.parts ?? partsOf(meal)?.parts
    if (!parts || (!meal.parts && parts.length > 2)) continue
    for (const { id } of parts) if (known.has(id) && id !== 0) times.set(id, (times.get(id) ?? 0) + 1)
  }
  return [...times]
    .sort((a, b) => b[1] - a[1])
    .slice(0, many)
    .map(([id]) => id)
}

const RAW = /сух|сыр(?:ое|ой)$/

// A word for many foods finds all of them.
const group = (name) => groups.find(([own]) => own === name)[2]
const kinds = [
  ['суп|супы|супчик', soups],
  ['мясо', group('Мясо и рыба').slice(0, 8)],
  ['рыба|рыбка', [175168, 175120, 171956, 173681, 171986, 175117, 175139]],
  ['каша|каши|крупа|крупы', [173905, 'risovaya', 170686, 169757, 168871, 170285, 170287]],
  ['сыр|сыры', [171241, 170845, 173420]],
  ['орех|орехи|орешки', [170187, 170567, 172430, 170162]],
  ['овощи|овощ', group('Овощи')],
  ['фрукты|фрукт', group('Фрукты')],
  ['ягода|ягоды', [167762]],
  ['салат|салаты', ['olivie', 'vinegret', 'kapustny', 'grecheskiy', 'cezar', 169249]],
  ['напиток|напитки', group('Напитки')],
].map(([words, ids]) => [new RegExp(`^(?:${words})$`), ids])

// By the name in both languages, by the words of the table ("курица" is a fillet too) and by the kind.
// Never by the picture: cake and samsa are drawn alike.
function search(q) {
  if (q.length < 2) return []
  // Only the beginnings of words: "ет" is meat, not "котлеты". "Сырое" is not a cheese.
  const at = (name) =>
    (' ' + name.replace(/ сыр(?:ое|ой)$| в (?:собственном соку|масле)$| на (?:воде|молоке)$/, ''))
      .toLowerCase()
      .replaceAll('ё', 'е')
      .indexOf(' ' + q)
  const whole = (id) => foodsNamed(q).includes(id)
  const byName = [...dishNames, ...foodNames]
    .map(({ id, name }) => ({ id, place: Math.max(at(name), at(t(name))) }))
    .filter(({ id, place }) => id !== 0 && place >= 0)
    // "Рис" is rice before it is the beginning of a rice porridge.
    .sort((a, b) => a.place - b.place || whole(b.id) - whole(a.id))
  return [
    ...byName.map(({ id }) => id),
    ...foodsNamed(q),
    ...kinds.flatMap(([words, ids]) => (words.test(q) ? ids : [])),
  ]
}

// The dry and the raw go last: people weigh what is on the plate.
export function findFoods(query, many = 24) {
  const q = query.trim().toLowerCase().replaceAll('ё', 'е')
  // "Май" begins "майонез" and is butter in Kazakh, so both are found.
  const whole = [...new Set([q, inRussian(q)])].flatMap(search)
  const ids = whole.length ? whole : begunInKazakh(q).flatMap(search)
  const raw = (id) => RAW.test(onPlate(id).name)
  return [...new Set(ids)].sort((a, b) => raw(a) - raw(b)).slice(0, many)
}

// One more tap on a food adds one more piece or step.
export function putOn(items, id) {
  if (items.some((item) => item.id === id))
    return items.map((item) =>
      item.id === id ? { ...item, grams: round((Number(item.grams) || 0) + stepOf(id)) } : item,
    )
  return items.length < MOST ? [...items, { id, grams: firstGrams(id) }] : items
}

export function takeOff(items, id) {
  return items.flatMap((item) => {
    if (item.id !== id) return [item]
    const grams = round((Number(item.grams) || 0) - stepOf(id))
    return grams > 0 ? [{ ...item, grams }] : []
  })
}

export const rowOf = ({ id, grams }) => {
  const food = onPlate(id)
  const share = (Number(grams) || 0) / 100
  return {
    name: food.name,
    kcal: food.kcal * share,
    protein: food.protein * share,
    fat: food.fat * share,
    carbs: food.carbs * share,
  }
}

export const nameOf = (items) => {
  const names = [...new Set(items.filter(({ grams }) => grams > 0).map(({ id }) => shortName(id)))]
  const text = names.map((name, i) => (i ? name[0].toLowerCase() + name.slice(1) : name))
  while (text.join(', ').length > 120) text.pop()
  return text.join(', ')
}

// What goes into the diary: the foods and the sums of the table.
export function mealOf(items) {
  const parts = items
    .map(({ id, grams }) => ({ id, grams: round(Number(grams) || 0) }))
    .filter(({ grams }) => grams > 0)
  const sum = (key) => round(parts.reduce((all, part) => all + rowOf(part)[key], 0))
  return {
    parts,
    grams: round(parts.reduce((all, { grams }) => all + grams, 0)),
    kcal: sum('kcal'),
    protein: sum('protein'),
    fat: sum('fat'),
    carbs: sum('carbs'),
  }
}

// A meal opens as a plate only while its numbers are those of its foods. Numbers typed from a label stay.
export function fromPlate(meal) {
  if (!meal?.parts?.length || !meal.parts.every(({ id }) => known.has(id))) return false
  const made = mealOf(meal.parts)
  // The rounding of half a portion moves a number a little, a correction by hand moves it more.
  const near = (key, most) => Math.abs(made[key] - Number(meal[key])) <= most
  return (
    near('kcal', 1 + Number(meal.kcal) / 100) &&
    ['grams', 'protein', 'fat', 'carbs'].every((key) => near(key, 0.5))
  )
}
