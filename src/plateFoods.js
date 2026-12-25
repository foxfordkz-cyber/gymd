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
const part = ['кусок', 'куска', 'кусков']
const clove = ['зубчик', 'зубчика', 'зубчиков']
const ear = ['початок', 'початка', 'початков']
// The weight of one piece, USDA FoodData Central, foodPortions of the same food (a large egg, a regular
// slice, a tablespoon, a cup, a medium fruit or vegetable without peel and stone). What USDA does not have
// was weighed in Almaty or is counted on menus. docs/portions.md names the source of every weight. Foods
// that are not here go by weight only.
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
  169928: [150, ['персик', 'персика', 'персиков']],
  169949: [66, ['слива', 'сливы', 'слив']],
  171697: [35, ['абрикос', 'абрикоса', 'абрикосов']],
  169941: [168, ['хурма', 'хурмы', 'хурмы']],
  169134: [282, ['гранат', 'граната', 'гранатов']],
  167746: [58, ['лимон', 'лимона', 'лимонов']],
  167765: [286, slice],
  169999: [103, ear],
  169230: [3, clove],
  172388: [116, ['бедро', 'бедра', 'бёдер']],
  172968: [52, ['сосиска', 'сосиски', 'сосисок']],
  175180: [5.5, ['креветка', 'креветки', 'креветок']],
  173617: [91, ['ножка', 'ножки', 'ножек']],
  baursak: [25, ['баурсак', 'баурсака', 'баурсаков']],
  manty: [60, ['мант', 'манта', 'мантов']],
  pelmeni: [14, ['пельмень', 'пельменя', 'пельменей']],
  vareniki: [38, ['вареник', 'вареника', 'вареников']],
  kotleta: [75, ['котлета', 'котлеты', 'котлет']],
  syrniki: [50, ['сырник', 'сырника', 'сырников']],
  bliny: [38, ['блин', 'блина', 'блинов']],
  samsa: [96, ['самса', 'самсы', 'самс']],
  cheburek: [124, ['чебурек', 'чебурека', 'чебуреков']],
  belyash: [119, ['беляш', 'беляша', 'беляшей']],
  pirozhok: [123, ['пирожок', 'пирожка', 'пирожков']],
  lepeshka: [60, ['лепёшка', 'лепёшки', 'лепёшек']],
  rolly: [28, ['ролл', 'ролла', 'роллов']],
  pizza: [107, part],
  doner: [385, ['донер', 'донера', 'донеров']],
}
const measures = [slice, spoon, cup, part, clove, ear]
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
  175117: 50,
  170845: 30,
  173420: 30,
  171241: 30,
  173180: 30,
  169640: 20,
  169655: 5,
  171009: 15,
  // Dry: one portion before cooking. A cooked one is two or three times as heavy.
  173904: 50,
  170685: 65,
  169756: 65,
  169702: 65,
  172420: 65,
  168927: 75,
  // A wrap from a café, a bag of coffee with sugar, a cup of ice cream.
  170778: 200,
  171898: 16,
  167575: 80,
  // A bowl of porridge.
  173905: 234,
  173941: 30,
  168165: 30,
  168191: 30,
  170000: 30,
  // A medium portion of fries (USDA, 170698: 117 g) and one pack of instant noodles, which is weighed dry.
  170698: 117,
  171177: 90,
  // A few squares, three spoons of powder.
  167587: 30,
  170876: 30,
  170877: 30,
  // A small can, a patty, a pinch, a few sprigs.
  175139: 92,
  171797: 85,
  173468: 1.5,
  170416: 10,
  172233: 10,
  // What is served by several pieces: 2 sausages, 16 shrimps, 4 baursaks, 5 manty and so on.
  172968: 104,
  175180: 88,
  baursak: 100,
  manty: 300,
  pelmeni: 252,
  vareniki: 228,
  syrniki: 150,
  bliny: 152,
  rolly: 224,
  pizza: 214,
}
const groups = [
  [
    'Казахская кухня',
    250,
    ['besh', 'kuyrdak', 'kozhe', 'sorpa', 'baursak', 'shelpek', 'kurt', 'zhent', 'shubat'],
  ],
  [
    'Блюда',
    250,
    [
      'plov',
      'lagman',
      'manty',
      'pelmeni',
      'vareniki',
      'borsch',
      'chicksoup',
      'okroshka',
      'kotleta',
      'shashlyk',
      'pyure',
      'glazunya',
      'omlet',
      'olivie',
      'vinegret',
      'tsezar',
      'rolly',
      'doner',
      'burger',
      'pizza',
      'hotdog',
      170778,
      170698,
      171177,
    ],
  ],
  [
    'Выпечка',
    120,
    ['samsa', 'cheburek', 'belyash', 'pirozhok', 'lepeshka', 'bliny', 'syrniki', 'zapekanka'],
  ],
  [
    'Мясо и рыба',
    150,
    [
      171477, 172388, 173617, 171496, 174031, 171797, 175087, 172544, 168233, 175168, 175120, 171956,
      173681, 171986, 175117, 175139, 175180, 168626, 171061, 172968,
    ],
  ],
  [
    'Гарнир и хлеб',
    150,
    [
      170686, 169757, 168928, 173905, 170440, 172684, 172688, 174924, 170287, 170285, 168871, 172421,
      173740, 173757, 172429, 173904,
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
  ['Напитки', 200, [173227, 171890, 171898, 169098]],
]
export const groupNames = groups.map(([name]) => name)

const usual = new Map(groups.flatMap(([, grams, ids]) => ids.map((id) => [id, grams])))
for (const { id, grams } of dishNames) usual.set(id, grams)
export const firstGrams = (id) => SMALL[id] ?? pieces[id]?.[0] ?? usual.get(id) ?? 100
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

// By the name in both languages, by the words of the table ("курица" is a fillet too) and by the picture.
function search(q) {
  if (q.length < 2) return []
  const drawn = picturesOf(q).filter((of) => of !== 'meal')
  // Only the beginnings of words: "ет" is meat, not "котлеты". "Сырое" is not a cheese.
  const at = (name) =>
    (' ' + name.replace(/ сыр(?:ое|ой)$/, ''))
      .toLowerCase()
      .replaceAll('ё', 'е')
      .indexOf(' ' + q)
  const byName = [...dishNames, ...foodNames]
    .map(({ id, name }) => ({ id, place: Math.max(at(name), at(t(name))) }))
    .filter(({ id, place }) => id !== 0 && place >= 0)
    .sort((a, b) => a.place - b.place)
  return [
    ...byName.map(({ id }) => id),
    ...foodsNamed(q),
    ...[...usual.keys()].filter((id) => drawn.includes(picture(id))),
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

// A row may carry more than the number of a food: `key` tells two rows of one food apart, `food` holds the
// numbers of an own product or of Claude, `said` how the person called it, `note` which weight was taken for
// granted. `id` is the food of the table that is closest, null when there is none.
export const keyOf = (item) => item.key ?? item.id
const foodOf = (item) => item.food ?? onPlate(item.id)
export const stepFor = (item) => item.step ?? stepOf(item.id)
export const titleOf = ({ id, said, food }) =>
  said ? [said.head, said.words].filter(Boolean).join(' ') : (food?.name ?? shortName(id))
export const lookOf = (item) => picturesOf(item.food?.name ?? onPlate(item.id).name)[0]

// The row with this key, or the first one of this food when it is tapped on the shelf.
const placeOf = (items, key) => {
  const own = items.findIndex((item) => keyOf(item) === key)
  return own >= 0 ? own : items.findIndex((item) => item.id === key && !item.food)
}
// Another weight is the choice of the person, so the note about the first one goes away.
export const weighed = (item, grams) => ({ ...item, grams, ...(item.note && { note: null }) })

// One more tap on a food adds one more piece or step.
export function putOn(items, key) {
  const at = placeOf(items, key)
  if (at >= 0)
    return items.map((item, i) =>
      i === at ? weighed(item, round((Number(item.grams) || 0) + stepFor(item))) : item,
    )
  return items.length < MOST ? [...items, { id: key, grams: firstGrams(key) }] : items
}

export function takeOff(items, key) {
  const at = placeOf(items, key)
  return items.flatMap((item, i) => {
    if (i !== at) return [item]
    const grams = round((Number(item.grams) || 0) - stepFor(item))
    return grams > 0 ? [weighed(item, grams)] : []
  })
}

export const rowOf = (item) => {
  const { grams } = item
  const food = foodOf(item)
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
  const names = [...new Set(items.filter(({ grams }) => grams > 0).map(titleOf))]
  const text = names.map((name, i) => (i ? name[0].toLowerCase() + name.slice(1) : name))
  while (text.join(', ').length > 120) text.pop()
  return text.join(', ')
}

// What goes into the diary: the foods and the sums. The foods are told only when the table knows all of
// them: a list without the bar of chocolate would hide where the calories come from.
export function mealOf(items) {
  const eaten = items
    .map((item) => ({ ...item, grams: round(Number(item.grams) || 0) }))
    .filter(({ grams }) => grams > 0)
  const weights = new Map()
  // An own dish is one row and knows its foods for one gram.
  for (const { id, grams, parts } of eaten)
    for (const part of parts ?? [{ id, grams: 1 }])
      weights.set(part.id, round((weights.get(part.id) ?? 0) + part.grams * grams))
  const sum = (key) => round(eaten.reduce((all, item) => all + rowOf(item)[key], 0))
  return {
    parts:
      weights.has(null) || weights.size > MOST ? [] : [...weights].map(([id, grams]) => ({ id, grams })),
    grams: round(eaten.reduce((all, { grams }) => all + grams, 0)),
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
