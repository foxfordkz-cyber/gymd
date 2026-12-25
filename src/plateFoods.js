// A meal put together from foods: the person taps what is on the plate, the table counts the rest.
import { dishNames, foodNames, foodsNamed, onPlate, partsOf } from './micro.js'
import { picturesOf } from './foodPictures.js'
import { begunInKazakh, inRussian } from './kazakhFoods.js'
import { plural } from './gym.js'
import { moreDishes } from './moreDishes.js'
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
  169580: [12, ['конфета', 'конфеты', 'конфет']],
  167990: [6, ['карамелька', 'карамельки', 'карамелек']],
  171275: [19.1, spoon],
  169641: [20, spoon],
  168000: [18.5, spoon],
  174971: [17, ['печенье', 'печенья', 'печений']],
  172736: [12, ['вафля', 'вафли', 'вафель']],
  174956: [32, ['пряник', 'пряника', 'пряников']],
  174987: [57, ['круассан', 'круассана', 'круассанов']],
  174990: [54, ['пончик', 'пончика', 'пончиков']],
  172765: [113, ['маффин', 'маффина', 'маффинов']],
  172796: [44, ['булочка', 'булочки', 'булочек']],
  172746: [3, ['крекер', 'крекера', 'крекеров']],
  172739: [10, ['хлебец', 'хлебца', 'хлебцев']],
  175049: [69, ['бублик', 'бублика', 'бубликов']],
  170651: [6, ['сушка', 'сушки', 'сушек']],
  170306: [228, ['сэндвич', 'сэндвича', 'сэндвичей']],
  173297: [16, ['наггетс', 'наггетса', 'наггетсов']],
  170360: [58, ['крылышко', 'крылышка', 'крылышек']],
  170092: [37, ['драник', 'драника', 'драников']],
  168322: [11.5, slice],
  173864: [28, slice],
  174582: [9.8, slice],
  174188: [16, spoon],
  170857: [15, spoon],
  171705: [201, ['авокадо', 'авокадо', 'авокадо']],
  169096: [2.7, ['оливка', 'оливки', 'оливок']],
  169094: [4.4, ['маслина', 'маслины', 'маслин']],
  168483: [114, ['батат', 'батата', 'бататов']],
  169124: [84, slice],
  169910: [336, ['манго', 'манго', 'манго']],
  174673: [246, ['грейпфрут', 'грейпфрута', 'грейпфрутов']],
  169914: [142, ['нектарин', 'нектарина', 'нектаринов']],
  168162: [9.5, ['черносливина', 'черносливины', 'черносливин']],
  174665: [8.4, ['инжир', 'инжира', 'инжиров']],
  168556: [17, spoon],
  174277: [16, spoon],
  174289: [15, spoon],
  174266: [16, spoon],
  170459: [16, spoon],
  filadelfia: [32, ['ролл', 'ролла', 'роллов']],
  perepel: [9, egg],
  golubcy: [150, ['голубец', 'голубца', 'голубцов']],
  syrok: [45, ['сырок', 'сырка', 'сырков']],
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
  170845: 30,
  173420: 30,
  171241: 30,
  173180: 30,
  169640: 20,
  169655: 5,
  171009: 15,
  // Dry: one portion before cooking. A cooked one is two or three times as heavy.
  173904: 50,
  171658: 40,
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
  // A can, a glass, a pack, a bar, a piece of cake and so on: docs/portions.md.
  169580: 36,
  167990: 12,
  171275: 38.2,
  174971: 51,
  172736: 36,
  172746: 15,
  172739: 20,
  170651: 30,
  173297: 96,
  170360: 174,
  170092: 111,
  168322: 23,
  173864: 56,
  174582: 29.4,
  169096: 27,
  169094: 22,
  168162: 38,
  174665: 25.2,
  174289: 30,
  golubcy: 300,
  174852: 330,
  175099: 330,
  174854: 330,
  173206: 330,
  173217: 247,
  174847: 245,
  173210: 250,
  168746: 356,
  173190: 150,
  174815: 50,
  171277: 200,
  171891: 30,
  173933: 248,
  170458: 243,
  171903: 253,
  170884: 313,
  169589: 50,
  168768: 50,
  168759: 57,
  168756: 51,
  167992: 42,
  169583: 48,
  167989: 36,
  167995: 30,
  167996: 30,
  169596: 135,
  173158: 53,
  169586: 28,
  172725: 36,
  174934: 120,
  172711: 125,
  167534: 113,
  175034: 60,
  175012: 155,
  175032: 71,
  169677: 90,
  167549: 33,
  172752: 40,
  170291: 80,
  170295: 187,
  170036: 156,
  175127: 155,
  174185: 170,
  168287: 30,
  174203: 100,
  174223: 100,
  174195: 84,
  171254: 30,
  172346: 10,
  171659: 240,
  174648: 28,
  171646: 60,
  169700: 157,
  168917: 185,
  169988: 40,
  168390: 60,
  169231: 6,
  167755: 123,
  171719: 138,
  173963: 112,
  171711: 148,
  172234: 5,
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
  filadelfia: 256,
  perepel: 45,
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
      'shchi',
      'rassolnik',
      'goroh',
      'uha',
      'gulyash',
      'befstroganov',
      'tefteli',
      'zharkoe',
      'golubcy',
      'rybkotleta',
      'tushkapusta',
      'ragu',
      ...moreDishes.map(({ id }) => id).filter((id) => !['talkan', 'perepel', 'tushenka'].includes(id)),
      170306,
      170295,
      173297,
      170360,
      170036,
      170092,
    ],
  ],
  [
    'Выпечка',
    120,
    [
      'samsa',
      'cheburek',
      'belyash',
      'pirozhok',
      'lepeshka',
      'bliny',
      'syrniki',
      'zapekanka',
      172796,
      175034,
      174987,
      174990,
      174971,
      172725,
      172736,
      174956,
      172765,
      174934,
      172711,
      167534,
      175012,
      175032,
      'chakchak',
      175049,
      170651,
      172746,
      172739,
    ],
  ],
  [
    'Мясо и рыба',
    150,
    [
      171477, 172388, 173617, 171496, 174031, 171797, 175087, 172544, 168233, 175168, 175120, 171956,
      173681, 171986, 175117, 175139, 175180, 168626, 171061, 172968, 174582, 173864, 168322, 168287,
      172409, 174346, 170598, 171059, 171457, 175127, 174185, 174223, 174203, 174195, 174188,
    ],
  ],
  [
    'Гарнир и хлеб',
    150,
    [
      170686, 169757, 168928, 173905, 170440, 172684, 172688, 174924, 170287, 170285, 168871, 172421,
      173740, 173757, 172429, 173904, 171659, 169700, 168917, 174648, 171646,
    ],
  ],
  [
    'Яйца и молочное',
    150,
    [
      173424,
      172182,
      172217,
      172225,
      171304,
      171284,
      171257,
      171241,
      170845,
      173420,
      173410,
      172475,
      173180,
      'syrok',
      170857,
      171254,
      172346,
    ],
  ],
  [
    'Овощи',
    100,
    [
      168409, 170457, 169967, 169975, 170393, 170108, 169249, 169279, 169146, 168462, 168449, 169229,
      169291, 169251, 169999, 170420, 169276, 170000, 170397, 168457, 171705, 169096, 169094, 168483,
      169988, 168390, 169231,
    ],
  ],
  [
    'Фрукты',
    100,
    [
      173944, 171688, 169097, 169105, 169118, 174683, 168153, 167762, 169941, 169134, 167765, 169092,
      169928, 169949, 171697, 173941, 168165, 168191, 171719, 167755, 173963, 171711, 169124, 169910,
      174673, 169914, 168162, 174665,
    ],
  ],
  [
    'Орехи и соусы',
    30,
    [
      170187,
      170567,
      172430,
      170162,
      170185,
      170581,
      170591,
      170562,
      170556,
      170150,
      171025,
      171413,
      171009,
      168556,
      170459,
      172234,
      174277,
      174266,
      174289,
      'adjika',
    ],
  ],
  [
    'Сладкое и снеки',
    30,
    [
      170273, 169640, 169655, 169580, 169589, 168768, 168759, 168756, 167992, 169583, 173158, 167990,
      167989, 167995, 167996, 169586, 169596, 169641, 171275, 168000, 169677, 172752, 167549, 170291,
    ],
  ],
  [
    'Напитки',
    200,
    [
      173227,
      171890,
      171898,
      171891,
      'kapuchino',
      'latte',
      171277,
      169098,
      173933,
      170458,
      'kompot',
      'kisel',
      171903,
      'kvas',
      174847,
      173217,
      174852,
      175099,
      174854,
      173206,
      173210,
      170884,
      168746,
      173190,
      174815,
    ],
  ],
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
// The search asks for all of them at every letter, so each one is found once.
const drawings = new Map()
export function picture(id) {
  if (!drawings.has(id)) drawings.set(id, picturesOf(onPlate(id).name)[0])
  return drawings.get(id)
}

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

// Small letters and no "ё". "Сырое" is not a cheese.
const texts = new Map()
function searched(name) {
  if (!texts.has(name))
    texts.set(
      name,
      name
        .replace(/ сыр(?:ое|ой)$/, '')
        .toLowerCase()
        .replaceAll('ё', 'е'),
    )
  return texts.get(name)
}

// By the name in both languages, by the words of the table ("курица" is a fillet too) and by the picture.
function search(q) {
  if (q.length < 2) return []
  const drawn = picturesOf(q).filter((of) => of !== 'meal')
  // Only the beginnings of words: "ет" is meat, not "котлеты".
  const at = (name) => {
    const text = ' ' + searched(name) + ' '
    const place = text.indexOf(' ' + q)
    // The whole word goes before a longer one: "вино" is wine and then grapes, "кола" itself before "кола зеро".
    return place < 0 ? -1 : place * 1000 + (text.includes(' ' + q + ' ') ? 0 : 500) + text.length
  }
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
  for (const { id, grams } of eaten) weights.set(id, round((weights.get(id) ?? 0) + grams))
  const sum = (key) => round(eaten.reduce((all, item) => all + rowOf(item)[key], 0))
  return {
    parts: weights.has(null) ? [] : [...weights].map(([id, grams]) => ({ id, grams })),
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
