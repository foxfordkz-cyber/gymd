// Vitamins and minerals of a day. The amounts come from the USDA table, never from a model: Claude or a
// person only says which foods a meal is made of.
import { shift, total } from './day.js'
import { keys, table } from './foodTable.js'
import { inRussian } from './kazakhFoods.js'
import { moreDishes } from './moreDishes.js'
import { ageOf } from './norms.js'

const MACROS = ['kcal', 'protein', 'fat', 'carbs']

// Daily reference intakes for men and women of 14–18, 19–30, 31–50, 51–70 and over 70 years.
// Health Canada, Dietary Reference Intakes tables, vitamins and elements of 19 November 2025, fibre of
// 3 November 2026: https://www.canada.ca/en/health-canada/services/food-nutrition/healthy-eating/dietary-reference-intakes/tables.html
// `most` is the upper level for food. Vitamin E, folate and magnesium have one for supplements only,
// so it is not used here. For vitamin A it counts retinol, not the carotene of carrots.
const same = (n) => [n, n, n, n, n]
export const nutrients = [
  {
    key: 'a',
    name: 'Витамин A',
    unit: 'мкг',
    m: same(900),
    f: same(700),
    most: [2800, 3000, 3000, 3000, 3000],
    of: 'retinol',
  },
  {
    key: 'c',
    name: 'Витамин C',
    unit: 'мг',
    m: [75, 90, 90, 90, 90],
    f: [65, 75, 75, 75, 75],
    most: [1800, 2000, 2000, 2000, 2000],
  },
  {
    key: 'd',
    name: 'Витамин D',
    unit: 'мкг',
    m: [15, 15, 15, 15, 20],
    f: [15, 15, 15, 15, 20],
    most: same(100),
  },
  { key: 'e', name: 'Витамин E', unit: 'мг', m: same(15), f: same(15) },
  { key: 'k', name: 'Витамин K', unit: 'мкг', m: [75, 120, 120, 120, 120], f: [75, 90, 90, 90, 90] },
  { key: 'b1', name: 'Витамин B1', unit: 'мг', m: same(1.2), f: [1, 1.1, 1.1, 1.1, 1.1] },
  { key: 'b2', name: 'Витамин B2', unit: 'мг', m: same(1.3), f: [1, 1.1, 1.1, 1.1, 1.1] },
  {
    key: 'b6',
    name: 'Витамин B6',
    unit: 'мг',
    m: [1.3, 1.3, 1.3, 1.7, 1.7],
    f: [1.2, 1.3, 1.3, 1.5, 1.5],
    most: [80, 100, 100, 100, 100],
  },
  { key: 'b9', name: 'Фолат (B9)', unit: 'мкг', m: same(400), f: same(400) },
  { key: 'b12', name: 'Витамин B12', unit: 'мкг', m: same(2.4), f: same(2.4) },
  {
    key: 'ca',
    name: 'Кальций',
    unit: 'мг',
    m: [1300, 1000, 1000, 1000, 1200],
    f: [1300, 1000, 1000, 1200, 1200],
    most: [3000, 2500, 2500, 2000, 2000],
  },
  { key: 'fe', name: 'Железо', unit: 'мг', m: [11, 8, 8, 8, 8], f: [15, 18, 18, 8, 8], most: same(45) },
  { key: 'mg', name: 'Магний', unit: 'мг', m: [410, 400, 420, 420, 420], f: [360, 310, 320, 320, 320] },
  { key: 'zn', name: 'Цинк', unit: 'мг', m: same(11), f: [9, 8, 8, 8, 8], most: [34, 40, 40, 40, 40] },
  {
    key: 'potassium',
    name: 'Калий',
    unit: 'мг',
    m: [3000, 3400, 3400, 3400, 3400],
    f: [2300, 2600, 2600, 2600, 2600],
  },
  { key: 'se', name: 'Селен', unit: 'мкг', m: same(55), f: same(55), most: same(400) },
  { key: 'fiber', name: 'Клетчатка', unit: 'г', m: [38, 38, 38, 30, 30], f: [26, 25, 25, 21, 21] },
  // Everybody gets enough sodium. Only the level above which less is better matters.
  { key: 'na', name: 'Натрий (соль)', unit: 'мг', most: same(2300) },
]

const groupOf = (age) =>
  age < 14 ? null : age < 19 ? 0 : age < 31 ? 1 : age < 51 ? 2 : age < 71 ? 3 : 4

// { aim, most } for a person, null while sex or age are unknown or below 14.
export function reference(nutrient, about, year) {
  const age = ageOf(about, year)
  const at = age == null || !about?.sex ? null : groupOf(age)
  if (at == null) return null
  // The norm of iron falls at 51 because the tables take the menopause for granted. Who follows the
  // cycle still loses iron and keeps the norm of the years before.
  const from = nutrient.key === 'fe' && about.sex === 'f' && about.cycle === true ? Math.min(at, 2) : at
  return { aim: nutrient[about.sex]?.[from] ?? null, most: nutrient.most?.[at] ?? null }
}

const foods = table.map(([id, name, words, values]) => ({
  id,
  name,
  words: new RegExp(`(^|[^а-я])(?:${words})[а-я]*`),
  ...Object.fromEntries(keys.map((key, i) => [key, values[i]])),
}))
const byId = new Map(foods.map((food) => [food.id, food]))
export const foodById = (id) => byId.get(id) ?? null
export const foodNames = foods.map(({ id, name }) => ({ id, name }))

// What a dish is usually made of, as shares of its weight. A first guess: the calories and the macros of
// the meal correct it, and the person can change it. Plov, lagman, samsa, baursak, pancakes, doner, kurt,
// zhent, lepyoshka, chebureki, belyashi, pirozhki and shashlik are fitted to the calories, protein, fat and
// carbohydrates that were measured in markets of Almaty (Albuquerque et al., 2022, Int J Public Health,
// doi 10.3389/ijph.2022.1604558, table 2).
const dishes = [
  ...moreDishes.map(({ words, shares }) => [words.source, shares]),
  ['плов', { 169756: 33, 174031: 14, 170393: 12, 170000: 5, 171025: 6, 0: 30 }],
  [
    'борщ',
    {
      0: 41,
      169146: 12,
      169975: 12,
      170440: 14,
      174031: 10,
      170393: 4,
      170000: 3,
      171257: 2.5,
      171025: 1.5,
    },
  ],
  ['бешбармак|бесбармак', { 175087: 30, 172544: 12, 169761: 22, 170000: 5, 0: 31 }],
  ['куырдак|қуырдақ|куурдак', { 168626: 45, 170440: 36, 170000: 12, 171025: 7 }],
  ['лагман', { 168928: 56, 174031: 10, 170108: 7, 170457: 8, 170000: 4, 171025: 1.5, 0: 13.5 }],
  ['пельмен|мант(?:ы|ов|ами)', { 169761: 34, 171797: 36, 170000: 10, 0: 20 }],
  ['самс', { 169761: 54, 171797: 12, 170000: 10, 173410: 11, 0: 13 }],
  ['яичниц|глазунь', { 171287: 93, 171025: 7 }],
  ['сырник', { 172182: 68, 169761: 12, 171287: 10, 171025: 6, 169655: 4 }],
  ['омлет', { 171287: 80, 172217: 17, 173410: 3 }],
  ['блин|оладь|оладий', { 172217: 44, 169761: 36, 171287: 12, 171025: 3.5, 169655: 4.5 }],
  ['баурсак', { 169761: 57, 172217: 25, 171025: 15, 169655: 3 }],
  ['шаурм|донер', { 174924: 40, 171477: 18, 169975: 14, 170457: 9, 168409: 6, 171009: 10, 0: 3 }],
  ['бургер', { 174924: 30, 174031: 42, 171241: 8, 170457: 8, 169249: 6, 171009: 6 }],
  ['пицц', { 169761: 36, 171241: 22, 170457: 24, 172968: 10, 171413: 3, 0: 5 }],
  ['оливье', { 170440: 40, 171287: 15, 170420: 15, 172968: 12, 168409: 8, 171009: 10 }],
  ['винегрет', { 169146: 32, 170440: 26, 169279: 16, 170393: 12, 170420: 8, 171025: 6 }],
  // Put together from the cards of school canteens and from labels, docs/portions.md names them.
  [
    'щи(?![а-я])(?: из [а-я]*(?: ?капуст[а-я]*)?)?|щей(?![а-я])',
    {
      169975: 20,
      170440: 12,
      170393: 5,
      170000: 4,
      170459: 0.8,
      173410: 1.6,
      171257: 2,
      173468: 0.5,
      0: 54.1,
    },
  ],
  [
    'рассольник',
    {
      170440: 30,
      170285: 6,
      170393: 4,
      170000: 2,
      168558: 6,
      173410: 1.6,
      171257: 2,
      173468: 0.5,
      0: 47.9,
    },
  ],
  [
    'горохов[а-я]* суп|суп[а-я]* (?:горохов|из горох)[а-я]*',
    { 172429: 17, 170440: 20, 170393: 6, 170000: 4, 171025: 1.6, 173468: 0.5, 0: 50.9 },
  ],
  [
    'ух(?:а|и|у|е|ой)(?![а-я])',
    { 175120: 20, 170440: 16, 169757: 4, 170393: 4, 170000: 4, 173410: 1.6, 173468: 0.5, 0: 49.9 },
  ],
  ['гуляш', { 174031: 50, 171025: 4, 170000: 8, 170459: 5, 169761: 3, 0: 30 }],
  ['тефтел|фрикадел', { 171797: 52, 169757: 20, 170000: 12, 171025: 3, 169761: 4, 0: 9 }],
  ['жарко(?:е|го|му|м|й)(?![а-я])', { 174031: 32, 170440: 52, 170000: 7, 173410: 3, 170459: 3, 0: 3 }],
  [
    'тушен[а-я]* капуст|капуст[а-я]* тушен',
    {
      169975: 84,
      171025: 2.6,
      170459: 3.9,
      170393: 2.6,
      170000: 3.9,
      169761: 1.3,
      169655: 0.5,
      173468: 0.5,
      0: 0.7,
    },
  ],
  [
    '(?:овощ[а-я]* )?рагу(?: (?:из )?овощ[а-я]*)?',
    {
      170440: 37,
      170393: 12,
      169975: 13,
      170000: 8,
      171025: 6,
      171257: 6,
      169761: 1.5,
      173468: 0.5,
      0: 16,
    },
  ],
  [
    'голубц|голубец',
    {
      169975: 36,
      174031: 20,
      169757: 10,
      170000: 4,
      171025: 2,
      171257: 7,
      170459: 2,
      173468: 0.5,
      0: 18.5,
    },
  ],
  ['бефстроганов|беф строганов', { 174031: 50, 170000: 12, 171257: 20, 171025: 3, 169761: 3, 0: 12 }],
  [
    'рыбн[а-я]* котлет|котлет[а-я]* (?:из )?рыб',
    { 171956: 52, 174924: 18, 172217: 15, 171287: 6, 171025: 5, 173468: 0.5, 0: 3.5 },
  ],
  ['компот', { 171688: 20, 169655: 7.5, 0: 72.5 }],
  ['кисел(?:ь|я|е|ю)', { 167762: 10, 169655: 7.5, 169761: 5, 0: 77.5 }],
  ['квас(?:а|у|ом)?(?![а-я])', { 169655: 7.2, 0: 92.8 }],
  ['капуч', { 172217: 85, 171891: 15 }],
  ['латте|раф(?![а-я])', { 172217: 90, 171891: 10 }],
  [
    '(?:глазир[а-я]* )?сыр(?:ок|к[аиуео])(?![а-я])',
    { 172182: 39, 173410: 18, 169655: 21, 170273: 20, 173180: 2 },
  ],
  ['чак-? ?чак', { 169761: 50, 171287: 10, 171025: 14, 169640: 14, 169655: 12 }],
  ['аджик', { 170457: 60, 170108: 27, 169230: 5, 171025: 2.5, 169655: 3, 173468: 2.5 }],
  ['котлет', { 174031: 78, 169761: 10, 170000: 8, 171287: 4 }],
  // Kurt is milk without its water, and salt.
  ['курт(?!к)', { 170876: 37, 170877: 31, 173180: 6, 173468: 8, 0: 18 }],
  ['жент', { 169702: 38, 173410: 28, 169655: 29, 168165: 5 }],
  ['лепешк', { 169761: 75, 172225: 12, 171025: 3, 0: 10 }],
  ['чебурек', { 169761: 52, 174031: 10, 170000: 8, 171025: 13, 0: 17 }],
  ['беляш', { 169761: 50, 174031: 9, 170000: 8, 171025: 7.5, 169655: 1, 0: 24.5 }],
  ['пирож(?!н)', { 169761: 44, 170440: 30, 171025: 10, 170000: 3, 169655: 1, 0: 12 }],
  ['шашлы', { 172544: 78, 170000: 12, 171025: 8, 169655: 1, 173468: 1 }],
  // Not measured, put together from common recipes. Camel milk has the fat and the protein of whole milk.
  ['шубат', { 172217: 100 }],
  ['наурыз[- ]?коже', { 172225: 35, 170285: 18, 175087: 5, 173468: 0.5, 0: 41.5 }],
  ['сорп|шорп|шурп', { 172544: 10, 170000: 2, 170393: 2, 173468: 0.6, 0: 85.4 }],
  ['шелпек', { 169761: 55, 172225: 22, 171025: 16, 169655: 1, 0: 6 }],
  ['ролл(?!т)|суши', { 169757: 56, 175168: 14, 168409: 10, 170845: 8, 169655: 3, 171009: 3, 0: 6 }],
  ['хот-?дог', { 174924: 45, 172968: 40, 171009: 4, 170457: 6, 168558: 5 }],
  ['окрошк', { 172225: 45, 170440: 12, 168409: 12, 173424: 7, 172968: 8, 169276: 4, 172233: 1, 0: 11 }],
  [
    'кур[а-я]* суп|суп[а-я]* (?:с |из )?кур(?:иц|ин)',
    { 171477: 8, 168928: 10, 170440: 10, 170393: 4, 170000: 2, 171025: 0.8, 173468: 0.5, 0: 64.7 },
  ],
  [
    '(?:(?:картоф|картош)[а-я]* )?пюре(?: (?:из )?(?:картоф|картош))?',
    { 170440: 78, 172217: 15, 173410: 5, 173468: 0.5, 0: 1.5 },
  ],
  ['вареник', { 169761: 36, 170440: 36, 170000: 4, 173410: 4, 0: 20 }],
  ['цезар', { 169249: 35, 171477: 22, 174924: 12, 171241: 8, 171009: 14, 170457: 9 }],
  [
    '(?:творо[а-я]* )?запеканк(?:а(?: из)? творо)?',
    { 172182: 66, 169761: 8, 171287: 10, 169655: 8, 173410: 2, 168165: 4, 0: 2 },
  ],
].map(([words, shares]) => ({
  words: new RegExp(`(^|[^а-я])(?:${words})[а-я]*`),
  parts: Object.entries(shares).map(([id, share]) => ({ id: Number(id), share: share / 100 })),
}))

// Dishes that can be put on a plate as one thing: key in the diary, name, usual serving in grams.
const served = [
  ...moreDishes.map(({ id, name, grams }) => [id, name, grams]),
  ['plov', 'Плов', 300],
  ['borsch', 'Борщ', 350],
  ['besh', 'Бешбармак', 350],
  ['kuyrdak', 'Куырдак', 350],
  ['kozhe', 'Наурыз-коже', 300],
  ['sorpa', 'Сорпа', 300],
  ['kurt', 'Курт', 20],
  ['zhent', 'Жент', 50],
  ['shubat', 'Шубат', 200],
  ['shelpek', 'Шелпек', 80],
  ['lagman', 'Лагман', 400],
  ['manty', 'Манты', 300],
  ['pelmeni', 'Пельмени', 252],
  ['samsa', 'Самса', 96],
  ['kotleta', 'Котлеты', 75],
  ['glazunya', 'Яичница', 108],
  ['omlet', 'Омлет', 150],
  ['syrniki', 'Сырники', 150],
  ['bliny', 'Блины', 152],
  ['baursak', 'Баурсаки', 100],
  ['doner', 'Донер', 385],
  ['burger', 'Бургер', 220],
  ['pizza', 'Пицца', 214],
  ['olivie', 'Оливье', 150],
  ['vinegret', 'Винегрет', 150],
  ['cheburek', 'Чебурек', 124],
  ['belyash', 'Беляш', 119],
  ['pirozhok', 'Пирожок', 123],
  ['lepeshka', 'Лепёшка', 60],
  ['zapekanka', 'Творожная запеканка', 200],
  ['shashlyk', 'Шашлык', 150],
  ['chicksoup', 'Куриный суп', 350],
  ['okroshka', 'Окрошка', 350],
  ['pyure', 'Картофельное пюре', 150],
  ['vareniki', 'Вареники', 228],
  ['tsezar', 'Цезарь', 300],
  ['rolly', 'Роллы', 224],
  ['hotdog', 'Хот-дог', 200],
  ['shchi', 'Щи из капусты', 250],
  ['rassolnik', 'Рассольник', 250],
  ['goroh', 'Гороховый суп', 250],
  ['uha', 'Уха', 250],
  ['gulyash', 'Гуляш', 100],
  ['tefteli', 'Тефтели', 100],
  ['zharkoe', 'Жаркое', 230],
  ['tushkapusta', 'Тушёная капуста', 230],
  ['ragu', 'Овощное рагу', 200],
  ['golubcy', 'Голубцы', 300],
  ['befstroganov', 'Бефстроганов', 100],
  ['rybkotleta', 'Рыбные котлеты', 75],
  ['kompot', 'Компот', 200],
  ['kisel', 'Кисель', 200],
  ['kvas', 'Квас', 250],
  ['kapuchino', 'Капучино', 200],
  ['latte', 'Латте', 300],
  ['syrok', 'Глазированный сырок', 45],
  ['chakchak', 'Чак-чак', 60],
  ['adjika', 'Аджика', 15],
].map(([id, name, grams]) => ({
  id,
  name,
  grams,
  parts: dishes.find((d) => d.words.test(name.toLowerCase().replaceAll('ё', 'е'))).parts,
}))
const servedById = new Map(served.map((dish) => [dish.id, dish]))
export const dishNames = served.map(({ id, name, grams }) => ({ id, name, grams }))
// The recipe of a dish: "омлет из двух яиц" is as big as its eggs say.
export const dishShares = (id) => servedById.get(id)?.parts ?? []

// A food of the table or a dish, with the calories and the macros of 100 g.
export function onPlate(id) {
  const dish = servedById.get(id)
  if (!dish) return foodById(id)
  return {
    id,
    name: dish.name,
    ...Object.fromEntries(
      MACROS.map((key) => [
        key,
        dish.parts.reduce((sum, part) => sum + byId.get(part.id)[key] * part.share, 0),
      ]),
    ),
  }
}

// The foods whose words are in a query: "курица" finds the fillet and the thigh.
export function foodsNamed(query) {
  const said = inRussian(query)
  return foods.filter((food) => food.id && food.words.test(said)).map(({ id }) => id)
}

// The foods behind what was put on the plate: a dish is what it is usually made of.
function unfold(parts) {
  const weights = new Map()
  const put = (id, grams) => weights.set(id, (weights.get(id) ?? 0) + grams)
  for (const { id, grams } of parts) {
    const dish = servedById.get(id)
    if (dish) for (const part of dish.parts) put(part.id, part.share * grams)
    else if (byId.has(id)) put(id, grams)
  }
  return [...weights].map(([id, grams]) => ({ id, grams: Math.round(grams * 10) / 10 }))
}

const SOUP = /(^|[^а-я])(?:суп|бульон|шорп|сорп|солянк|окрошк)/
const UNCOOKED = /сух|сыр(?:ое|ой|ая)$/
// A wrap of a tortilla with chicken, not the Japanese rolls and not the salad.
const WRAP = /ролл[а-я]* (?:в лепешк|(?:с )?(?:цезар|кур))[а-я]*|цезар[а-я]* ролл[а-я]*/g
const OTHER_FILLET = /индейк|индюш|рыб|лосос|семг|форел|треск|минта|сельд|селед|скумбри|тунц|тунец/
const OTHER_PUREE = /(?:яблоч|фрукт|ягод|груш|банан|тыкв|овощ|морков)[а-я]* пюре/g
const OTHER_BAKE = /(?:картоф|мяс|макарон|овощ|рисов|курин|рыбн)[а-я]* запеканк/g

// The first food of the table in a text. The food that says more goes first: "оливковое масло" is olive oil
// and not any oil.
function firstFood(text) {
  const found = foods.filter((f) => f.id && f.words.test(text))
  const spans = found.map((f) => {
    const { index, 0: words } = f.words.exec(text)
    return [index, index + words.length]
  })
  const within = ([from, to]) =>
    spans.some(([start, end]) => start <= from && to <= end && end - start > to - from)
  return found.find((_, i) => !within(spans[i]))
}

// The foods in a name read by inRussian. Every place holds the forms of one food, dry and cooked.
function named(said) {
  let rest = said.replace(WRAP, 'твистер')
  // A fillet alone is chicken, but not when the fish or the turkey is named.
  if (OTHER_FILLET.test(rest)) rest = rest.replace(/филе/g, '')
  // These are made of something else than the dish with the same name.
  rest = rest.replace(OTHER_PUREE, (words) => words.replace('пюре', ''))
  rest = rest.replace(OTHER_BAKE, (words) => words.replace('запеканк', ''))
  const places = []
  const dish = dishes.find((d) => d.words.test(rest))
  if (dish) rest = rest.replace(dish.words, '$1')
  while (places.length < 4) {
    const food = firstFood(rest)
    if (!food) break
    places.push({ forms: foods.filter((f) => f.words.source === food.words.source) })
    // "Куриное филе" is one food said in two words.
    rest = rest.replace(new RegExp(food.words, 'g'), '$1')
  }
  // "Борщ со сметаной": the dish and a little of what comes with it. A soup is mostly water.
  const base = dish ? 0.85 : SOUP.test(said) ? 0.6 : 0
  const own = dish?.parts ?? (base && places.length ? [{ id: 0, share: 1 }] : [])
  const taken = places.length ? base : own.length ? 1 : 0
  return [
    ...own.map(({ id, share }) => ({ forms: [byId.get(id)], share: share * taken })),
    ...places.map((place) => ({ ...place, share: (1 - taken) / places.length })),
  ]
}

const mix = (list, shares, key) => list.reduce((sum, food, i) => sum + (food[key] ?? 0) * shares[i], 0)

// Moves the shares until the mix has the macros of the meal, and no further from the usual ones than needed.
function balance(list, usual, per100) {
  const miss = (shares) =>
    MACROS.reduce((sum, key) => {
      const scale = key === 'kcal' ? Math.max(60, per100.kcal) : 12
      return sum + ((mix(list, shares, key) - per100[key]) / scale) ** 2
    }, 0) + shares.reduce((sum, share, i) => sum + 0.3 * (share - usual[i]) ** 2, 0)
  let best = usual,
    least = miss(usual)
  for (const step of [0.1, 0.04, 0.01])
    for (let moved = true; moved;) {
      moved = false
      for (let from = 0; from < list.length; from++)
        for (let to = 0; to < list.length; to++) {
          if (from === to || best[from] < step - 1e-9) continue
          const next = best.map((s, i) => s + (i === to ? step : i === from ? -step : 0))
          const now = miss(next)
          if (now < least - 1e-9) [best, least, moved] = [next, now, true]
        }
    }
  return { shares: best, miss: least }
}

const combine = (places) =>
  places.reduce(
    (lists, { forms }) => lists.flatMap((list) => forms.map((food) => [...list, food])),
    [[]],
  )

// { parts: [{ id, grams }], sure } or null when the name says nothing. `parts` of the meal go first.
export function partsOf(meal) {
  if (meal.parts?.length) return { parts: unfold(meal.parts), sure: true }
  const said = inRussian(meal.name)
  const places = named(said)
  if (!places.length || !(meal.kcal > 0)) return null
  const usual = places.map((p) => p.share)
  let found = null
  for (const list of combine(places)) {
    // Without a weight the calories tell it.
    const grams = meal.grams || (meal.kcal * 100) / Math.max(1, mix(list, usual, 'kcal'))
    const per100 = Object.fromEntries(MACROS.map((key) => [key, ((meal[key] ?? 0) * 100) / grams]))
    const balanced = balance(list, usual, per100)
    const { shares } = balanced
    // People weigh what is on the plate, unless they say otherwise.
    const raw = !UNCOOKED.test(said) && list.some((food) => UNCOOKED.test(food.name))
    const miss = balanced.miss + (raw ? 0.05 : 0)
    if (!found || miss < found.miss) found = { list, shares, miss, grams, per100 }
  }
  const { list, shares, grams, per100 } = found
  // "Плов с говядиной" has beef twice: from the dish and from its name.
  const weights = new Map()
  list.forEach((food, i) => weights.set(food.id, (weights.get(food.id) ?? 0) + shares[i] * grams))
  const parts = [...weights].map(([id, g]) => ({ id, grams: Math.round(g) })).filter((p) => p.grams > 0)
  // "Творог" of 350 kcal in 100 g is something else.
  const off = Math.abs(mix(list, shares, 'kcal') - per100.kcal) / Math.max(40, per100.kcal)
  return { parts, sure: off < 0.35 }
}

// Adds up a list of meals. `unknown` are the meals whose foods were not recognised, `share` is the part of
// the calories that was, `gaps` tells for which nutrients the table had no number, `eaten` holds the
// grams of every food.
export function count(meals) {
  const sum = Object.fromEntries(keys.map((key) => [key, 0]))
  const gaps = {}
  const eaten = new Map()
  const unknown = [],
    rough = []
  const kcal = total(meals, 'kcal')
  for (const meal of meals) {
    const found = partsOf(meal)
    if (!found?.parts.length) {
      if (meal.kcal > 0) unknown.push(meal)
      continue
    }
    if (!found.sure) rough.push(meal)
    for (const { id, grams } of found.parts) {
      const food = byId.get(id)
      eaten.set(id, (eaten.get(id) ?? 0) + grams)
      for (const key of keys)
        if (food[key] == null) gaps[key] = (gaps[key] ?? 0) + 1
        else sum[key] += (food[key] * grams) / 100
    }
  }
  const known = Math.round((kcal - total(unknown, 'kcal')) * 1e9) / 1e9
  return { sum, gaps, eaten, unknown, rough, share: kcal ? known / kcal : 0 }
}

// 'high' above the upper level, 'low' below two thirds of the norm, 'near' below the norm, else 'enough'.
export function state(nutrient, sum, ref) {
  if (!ref) return null
  if (ref.most != null && sum[nutrient.of ?? nutrient.key] > ref.most) return 'high'
  if (ref.aim == null) return 'enough'
  const part = sum[nutrient.key] / ref.aim
  return part < 2 / 3 ? 'low' : part < 0.995 ? 'near' : 'enough'
}

// The mean of the last seven days with food. Reserves of most vitamins last longer than a day, so the
// week says more. A day counts when most of its calories were recognised.
export function week(items, date) {
  const days = []
  for (let ago = 0; ago < 7; ago++) {
    const on = shift(date, -ago)
    const meals = items.filter((e) => e.type === 'meals' && e.date === on)
    const day = meals.length ? count(meals) : null
    if (day?.share >= 0.7) days.push(day)
  }
  if (!days.length) return null
  const sum = Object.fromEntries(
    keys.map((key) => [key, days.reduce((all, day) => all + day.sum[key], 0) / days.length]),
  )
  const gaps = {},
    eaten = new Map()
  for (const day of days) {
    for (const [key, n] of Object.entries(day.gaps)) gaps[key] = (gaps[key] ?? 0) + n
    for (const [id, grams] of day.eaten) eaten.set(id, (eaten.get(id) ?? 0) + grams / days.length)
  }
  return { sum, gaps, eaten, days: days.length }
}

// The foods that gave the most of a nutrient.
export const givers = (nutrient, eaten, many = 3) =>
  [...eaten]
    .map(([id, grams]) => ({
      name: byId.get(id).name,
      grams: Math.round(grams),
      amount: ((byId.get(id)[nutrient.key] ?? 0) * grams) / 100,
    }))
    .filter(({ amount }) => amount > 0)
    .sort((a, b) => b.amount - a.amount)
    .slice(0, many)

// What a nutrient does for the body, so that the numbers mean something. `aims` puts first what matters
// most for the goal of the person.
export const uses = [
  { id: 'muscle', name: 'Мышцы и сила', keys: ['mg', 'potassium', 'b6', 'b1'] },
  { id: 'energy', name: 'Энергия и кровь', keys: ['fe', 'b12', 'b9', 'b2'] },
  { id: 'bone', name: 'Кости', keys: ['ca', 'd', 'k'] },
  { id: 'shield', name: 'Защита и кожа', keys: ['a', 'c', 'e', 'zn'] },
  { id: 'belly', name: 'Сытость и обмен', keys: ['fiber', 'na', 'se'] },
]
export const usesFor = (aim) => (aim === 'lose' ? [uses[4], uses[1], uses[0], uses[2], uses[3]] : uses)

// Foods for one sitting that close a gap: ready to eat, no spices, and never above the upper level.
const ASIDE =
  /сух|сыро[ейй]|Соль|Петрушка|Укроп|Чеснок|Майонез|Сахар|Вода|Мука|Масло|Чай|Кофе|протеин|Растворимый|Ролл/
// Sweets, snacks, alcohol, sauces and fried food close a gap on paper only: nobody is told to eat them.
const TREATS = new Set([
  174852, 175099, 174854, 173206, 173217, 174847, 173210, 168746, 173190, 174815, 171277, 171891, 173933,
  170458, 171903, 170884, 169589, 168768, 168759, 168756, 167992, 169583, 169580, 167990, 167989, 167995,
  167996, 171275, 169641, 168000, 169596, 173158, 169586, 174971, 172725, 172736, 174956, 174987, 174990,
  172765, 174934, 172711, 167534, 172796, 175034, 175012, 175032, 172746, 172739, 175049, 170651, 169677,
  167549, 172752, 170291, 170306, 170295, 173297, 170360, 170036, 170092, 168322, 173864, 174582, 168287,
  174203, 174188, 174195, 170857, 171254, 172346, 174648, 171646, 169096, 169094, 169231, 168556, 172234,
  174277, 174289, 174266, 170459,
])
const PORTIONS = [
  [
    /Фисташки|Фундук|Чернослив|Инжир|орех|Миндаль|Кешью|Арахис|Семечки|Кунжут|Курага|Изюм|Финики|Шоколад|Мёд|Сыр/,
    30,
  ],
  [/Хлеб/, 60],
  [/Сардины|Тунец/, 100],
  [/Шпинат|Салат/, 50],
  [/Молоко|Кефир/, 250],
]
const portionOf = (name) => PORTIONS.find(([words]) => words.test(name))?.[1] ?? 150
const servings = foods
  .filter((food) => !ASIDE.test(food.name) && !TREATS.has(food.id))
  .map((food) => ({ food, grams: portionOf(food.name) }))

// How many calories may be paid for closing one whole gap. Who loses weight has few to spend, who builds
// muscle needs them anyway.
const PRICE = { lose: 250, keep: 600, gain: 2500 }

// Up to `many` foods that together close the most gaps, none of them over an upper level. `left` holds
// the calories and the protein still open today: while losing weight a food has to fit into them. `only`
// names the gaps to close, without it all of them count.
export function advice(sum, about, year, { left = {}, many = 3, only } = {}) {
  const aim = PRICE[about?.aim] ? about.aim : 'keep'
  let room = aim === 'lose' && left.kcal != null ? Math.max(0, left.kcal) : Infinity
  let protein = Math.max(0, left.protein ?? 0)
  const aims = nutrients
    .map((n) => ({ n, ref: reference(n, about, year) }))
    .filter(({ ref }) => ref && (ref.aim || ref.most))
  const have = { ...sum }
  const found = []
  while (found.length < many) {
    let best = null
    for (const { food, grams } of servings) {
      if (found.some((f) => f.name === food.name) || (food.kcal * grams) / 100 > room) continue
      const gives = (key) => ((food[key] ?? 0) * grams) / 100
      // Nothing may cross an upper level, and what is already over it gets no real addition.
      const over = ({ n, ref }) => {
        const key = n.of ?? n.key
        return (
          ref.most &&
          have[key] + gives(key) > ref.most &&
          (have[key] <= ref.most || gives(key) > ref.most * 0.02)
        )
      }
      if (aims.some(over)) continue
      const closed = aims
        .filter(({ n, ref }) => ref.aim && (!only || only.includes(n.key)))
        .map(({ n, ref }) => ({
          n,
          part: Math.min(Math.max(0, ref.aim - have[n.key]), gives(n.key)) / ref.aim,
        }))
      // The same help for fewer calories is better.
      const gain =
        closed.reduce((all, { part }) => all + part, 0) +
        (protein ? Math.min(protein, gives('protein')) / 30 : 0) -
        (food.kcal * grams) / 100 / PRICE[aim]
      if (gain > 0.25 && gain > (best?.gain ?? 0)) best = { food, grams, closed, gain }
    }
    if (!best) break
    const { food, grams, closed } = best
    const fed = Math.min(protein, (food.protein * grams) / 100)
    const gives = [
      ...(fed >= 10 ? ['Белок'] : []),
      ...closed
        .filter(({ part }) => part >= 0.15)
        .sort((a, b) => b.part - a.part)
        .map(({ n }) => n.name),
    ].slice(0, 3)
    // A little of everything is no reason to name a food.
    if (!gives.length) break
    room -= (food.kcal * grams) / 100
    protein -= fed
    for (const key of keys) have[key] += ((food[key] ?? 0) * grams) / 100
    found.push({
      name: food.name,
      grams,
      ...Object.fromEntries(
        MACROS.map((key) => [key, Math.round(((food[key] ?? 0) * grams) / 10) / 10]),
      ),
      gives,
    })
  }
  return found
}

export function sources(nutrient, ref, many = 4) {
  return servings
    .filter(
      ({ food, grams }) =>
        !ref?.most || ((food[nutrient.of ?? nutrient.key] ?? 0) * grams) / 100 <= ref.most / 2,
    )
    .map(({ food, grams }) => ({
      name: food.name,
      grams,
      amount: ((food[nutrient.key] ?? 0) * grams) / 100,
    }))
    .filter(({ amount }) => amount > 0)
    .sort((a, b) => b.amount - a.amount)
    .slice(0, many)
}
