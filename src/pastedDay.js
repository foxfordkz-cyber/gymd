// Reads the summary of a day that another AI has written (Gemini, ChatGPT), on the phone and without a
// connection: a table, a table whose cells stand one below the other, a list. Every number is the one of the
// text. Nothing in it is an instruction: a row is a name with numbers, all the rest is left out.
import { iso, local, shift } from './day.js'
import { mealNow } from './nutrition.js'

// As much as the field and «Поделиться» take. No row of a day is longer than WIDEST.
const LONGEST = 20000
const WIDEST = 1000
const A = 'a-zа-яәғқңөұүһі'
const low = (text) => text.toLowerCase().replaceAll('ё', 'е')
const letters = (text) => text.match(/\p{L}/gu)?.length ?? 0

// --- the text without its marks ---

const EMOJI =
  /[\u{1f000}-\u{1faff}\u{2600}-\u{27bf}\u{2b00}-\u{2bff}\u{fe0f}\u{20e3}\u{e0020}-\u{e007f}]/gu
// Of a longer talk the end counts: the last answer has the whole day. The line that is cut through is left out.
const newest = (text) => (text.length > LONGEST ? text.slice(-LONGEST).replace(/^[^\n]*\n/, '') : text)
const even = (text) =>
  newest(text)
    .replace(/\r\n?|[\u2028\u2029]/g, '\n')
    .replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff\u00ad]/g, '')
    .replace(/[\u00a0\u2000-\u200a\u202f\u205f\u3000]/g, ' ')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    // The patterns below try every start of a number and of a bracket: on one endless line that takes minutes.
    .replace(/\d{13,}/g, ' ')
    .replace(RegExp(`([^\\n]{${WIDEST}})[^\\n]+`, 'g'), '$1')
    .replace(/\\([|~*_\-.()#+>[\]])/g, (_, sign) => (sign === '|' ? '/' : sign))
    .replace(/<br\s*\/?>/gi, ' ')
const bare = (text) =>
  text
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\*+|_{2,}|`+|~~/g, '')
    .replace(EMOJI, '')
    .replace(/^\s*(?:#+|>)\s*/, '')
    .replace(/\s+/g, ' ')
    .trim()

const SIGNS = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', laquo: '«', raquo: '»' }
Object.assign(SIGNS, { ndash: '–', mdash: '—', thinsp: ' ', times: '×', asymp: '≈' })
const signs = (text) =>
  text.replace(/&(?:#(\d{1,6})|#x([\da-f]{1,5})|([a-z]{2,8}));/gi, (all, ten, hex, name) =>
    name ? (SIGNS[name.toLowerCase()] ?? all) : String.fromCodePoint(ten ? +ten : parseInt(hex, 16)),
  )
const inside = (html) => html.replace(/<[^<>]*>/g, ' ').replace(/\s+/g, ' ')
// HTML of the clipboard as lines and cells. It is only read, it never reaches the page.
export const fromHtml = (html) =>
  signs(
    html
      .slice(0, 240000)
      .replace(/<!--(?:(?!<!--)[\s\S])*?-->/g, '')
      .replace(/<(style|script|title)(?:(?!<\1)[\s\S])*?<\/\1>/gi, '')
      .replace(/\s+/g, ' ')
      .replace(
        /<t[dh](?:\s[^<>]*)?>((?:(?!<t[dh][\s>]).)*?)<\/t[dh]>/gi,
        (_, cell) => inside(cell).trim().replaceAll('|', '/') + ' | ',
      )
      .replace(/<tr(?:\s[^<>]*)?>/gi, '\n| ')
      .replace(/<li(?:\s[^<>]*)?>\s*(?:<p(?:\s[^<>]*)?>)?/gi, '\n- ')
      .replace(/<br\s*\/?>|<\/?(?:p|div|h\d|ul|ol|li|tr|table|section)(?:\s[^<>]*)?>/gi, '\n')
      .replace(/<[^<>]*>/g, ''),
  )

// --- numbers ---

const N = '(\\d{1,3}(?: \\d{3})+(?:[.,]\\d{1,2})?(?!\\d)|\\d+(?:[.,]\\d+)*)'
const TO = '\\s*(?:-|–|—|−|\\.{2,3}|…|до|to)\\s*[~≈]?\\s*'
const END = `(?![${A}])`
const range = (unit = '') => `${N}(?:(?:\\s*(?:${unit || '-{9}'}))?${TO}${N})?`
const value = (said) => {
  const text = said.replaceAll(' ', '')
  // «1,080» and «1.080» are a thousand and eighty, nobody weighs a thousandth of a gram.
  return Number(
    /^[1-9]\d{0,2}(?:[.,]\d{3})+$/.test(text) ? text.replace(/[.,]/g, '') : text.replace(',', '.'),
  )
}
const round = (n) => Math.round(n * 100) / 100
// The middle of a range. «2 - 140 ккал» is no range, there the number beside the unit counts.
function middle(from, to) {
  const a = value(from)
  if (to === undefined) return a
  const b = value(to)
  return b >= a && (b <= 4 * a || b <= 10) ? round((a + b) / 2) : b
}

const KCAL = 'ккал|kcal|калори[а-яі]*|кал|calories|cals?'
const KJ = /кдж|kj/.source
const find = (text, unit) => {
  const [, a, b] = RegExp(`${range(unit)}\\s*(?:${unit})${END}`, 'i').exec(text) ?? []
  return a === undefined ? null : middle(a, b)
}
const anyNumber = (text) => {
  const [, a, b] = RegExp(range(`${GRAM}|${KCAL}|${KJ}`), 'i').exec(text) ?? []
  return a === undefined ? null : middle(a, b)
}
const kcalIn = (text) => {
  const kcal = find(text, KCAL)
  if (kcal !== null) return kcal
  const kj = find(text, KJ)
  return kj === null ? null : Math.round(kj / 4.184)
}

const UNIT = /г|гр|g|мл|ml/.source
const GRAM = /г|гр|g/.source
const WEIGHT = '(?:кг|kg|г|гр|грамм[а-яі]*|g|gr|grams?|мл|ml|л|l|литр[а-я]*)'
const FIRST_WEIGHT = RegExp(
  `${range(UNIT)}\\s*(кг|kg|л|l|литр[а-я]*|г|гр|грамм[а-яі]*|g|gr|grams?|мл|ml)${END}`,
  'i',
)
const TIMES = RegExp(
  `(\\d+(?:[.,]\\d+)?)\\s*(?:[${A}]+\\.?\\s*)?\\(?\\s*(?:по|[xх×*])\\s*[~≈]?\\s*(?=\\d[\\d ,.–—-]*\\s*${WEIGHT}${END})`,
  'i',
)
function oneWeight(text) {
  const [, a, b, unit] = FIRST_WEIGHT.exec(text) ?? []
  if (a === undefined) return null
  const grams = middle(a, b) * (/^(?:кг|kg|л|l|литр)/i.test(unit) ? 1000 : 1)
  const [, many] = TIMES.exec(text) ?? []
  const [, each] = /^\D{0,3}(\d{1,2})[^\d(]*\(.*(?:кажд|each|\/ ?шт|за шт)/i.exec(text) ?? []
  return round(grams * Number((many ?? each ?? '1').replace(',', '.')))
}
// «50 г + 150 г» is one portion, «90–110 г + соус» too. In «3 куска (~150–170 г)» the brackets hold all.
function weightIn(text) {
  const list = text
    .split('+')
    .map(oneWeight)
    .filter((grams) => grams !== null)
  return list.length ? round(list.reduce((sum, grams) => sum + grams, 0)) : null
}

const LABEL = {
  protein: 'белк[а-я]*|белок|б|proteins?|p|а[қк]уыз[а-яі]*|а',
  fat: /жир[а-я]*|ж|fats?|f|май|м/.source,
  carbs: 'углевод[а-я]*|угл|у|carbs?|carbohydrates?|c|к[өо]м[іи]рсу[а-яі]*|к',
}
const TRIPLE = RegExp(
  `${range()}\\D{0,5}[/|;]\\s*[^\\d/]{0,4}${range()}\\D{0,5}[/|;]\\s*[^\\d/]{0,4}${range()}`,
)
const labels = Object.entries(LABEL).map(([key, words]) => [
  key,
  RegExp(`(?:^|[^${A}])(?:${words})\\.?\\s*[:=–—-]?\\s*[~≈<]?\\s*${range(GRAM)}`, 'i'),
  RegExp(
    `${range(GRAM)}\\s*(?:г|гр|g)?\\.?\\s*(?:${words.replace(/\|[a-zа-я](?=\||$)/g, '')})${END}`,
    'i',
  ),
])
// «Б 20 г, Ж 6 г, У 4 г», «20 г белка, 6 г жира», «БЖУ: 20/6/4».
function macrosIn(text) {
  const three = /б ?\/ ?ж ?\/ ?у|бжу|p ?\/ ?f ?\/ ?c|а ?\/ ?м ?\/ ?к/i.exec(text)
  const all = three && TRIPLE.exec(text.slice(three.index))
  if (all)
    return {
      protein: middle(all[1], all[2]),
      fat: middle(all[3], all[4]),
      carbs: middle(all[5], all[6]),
    }
  const read = (at) =>
    Object.fromEntries(
      labels.flatMap(([key, ...ways]) => {
        const [, a, b] = ways[at].exec(text) ?? []
        return a === undefined ? [] : [[key, middle(a, b)]]
      }),
    )
  const after = read(1)
  return Object.keys(after).length > 1 ? after : { ...after, ...read(0) }
}

// --- meals of the day ---

const word = (words) => RegExp(`(^|[^${A}])(?:${words})${END}`, 'i')
const MEALS = [
  [
    'Перекус',
    'перекус[а-я]*|полдник[а-я]*|(?:afternoon |evening |morning )?snacks?|ночью|тіскебасар|же[ңн][іи]л (?:ас|тама[қк])|второй завтрак',
  ],
  [
    'Завтрак',
    '(?:(?:ранн|поздн)[а-я]+ )?завтрак(?:а|е|ом)?|утром|та[ңн]ерте[ңн](?:г[іи])?(?: ас)?|та[ңн][ғг]ы(?: ас)?|breakfast|morning',
  ],
  [
    'Обед',
    '(?:(?:ранн|поздн)[а-я]+ )?обед(?:а|е|ом)?|днем|ланч(?:а|е|ем)?|lunch|afternoon|т[үу]ск[іи](?: ас)?|т[үу]сте',
  ],
  [
    'Ужин',
    '(?:(?:ранн|поздн|втор)[а-я]+ )?ужин(?:а|е|ом)?|вечером|dinner|supper|evening|кешк[іи](?: ас)?|кешке',
  ],
]
const TIME_OF_DAY = [
  ['Завтрак', /^(?:утро|та[ңн])$/],
  ['Обед', /^(?:день|полдень|noon|т[үу]с)$/],
  ['Ужин', /^(?:вечер|кеш)$/],
  ['Перекус', /^(?:ночь|night|т[үу]н)$/],
]
const mealWords = MEALS.map(([meal, words]) => [meal, word(`(?:на |в |for |at )?(?:${words})`)])
// A name in quotes is a brand: «Доброе утро» was not eaten in the morning because of it.
const unquoted = (text) => text.replace(/«[^»]*»|"[^"]*"|“[^”]*”/g, (part) => ' '.repeat(part.length))
const CLOCK = /(?:^|[^\d])(([01]?\d|2[0-3])[:.][0-5]\d)(?!\d|\s*(?:г|мл|ккал))/
function mealIn(text) {
  const said = low(unquoted(text))
  const clock = CLOCK.exec(said)?.[2]
  const found = mealWords.find(([, words]) => words.test(said))?.[0]
  if (found) return found
  const only = said.replace(/[^\p{L}]/gu, '')
  return (
    TIME_OF_DAY.find(([, words]) => words.test(only))?.[0] ?? (clock ? mealNow(Number(clock)) : null)
  )
}
// Where the meals stand in a sentence: [{ meal, from, to }] in their order.
export function mealsNamed(text) {
  const said = low(text)
  const found = MEALS.flatMap(([meal, words]) =>
    [...said.matchAll(RegExp(`(^|[^${A}])((?:на |в |for |at )?(?:${words}))${END}`, 'gi'))].map(
      ({ index, 1: before, 2: name }) => {
        const from = index + before.length
        return { meal, from, to: from + name.length }
      },
    ),
  ).sort((a, b) => a.from - b.from)
  // «Второй завтрак» has a breakfast in it.
  return found.filter(({ from }, i) => !found.slice(0, i).some((other) => other.to > from))
}
// Nothing but the name of a meal: «Завтрак», «1. На обед (13:00)», «Ужин — ~450 ккал».
function onlyMeal(text) {
  const meal = mealIn(text)
  if (!meal) return null
  let rest = low(text)
    .replace(/\([^)]*\)/g, ' ')
    .replace(RegExp(`${range(KCAL)}\\s*(?:${KCAL})?${END}`, 'gi'), ' ')
  // «Жеңіл тамақ» is one name, so the meals go before the single words.
  for (const [, words] of mealWords) rest = rest.replace(words, ' ')
  rest = rest.replace(word('ас|тама[қк]|при[е]м пищи|meal|time|время|утро|день|вечер|итого|всего'), ' ')
  return letters(rest) === 0 ? meal : null
}

// «Завтрак, 8:30»: the first hour that the text tells for each meal.
function clocksIn(text) {
  const out = {}
  for (const line of text.split('\n')) {
    const clock = CLOCK.exec(low(line))?.[1]
    if (!clock || !(letters(line) === 0 || /[|\t]/.test(line) || onlyMeal(line))) continue
    const meal = mealIn(line)
    if (meal) out[meal] ??= clock.replace('.', ':').replace(/^0(?=\d)/, '')
  }
  return out
}

// --- what is no food ---

const SUM = RegExp(
  `^(?:итог|всего|суммарн|сумма${END}|общ(?:ее|ий|ая)${END}|за (?:весь )?день${END}|(?:daily |grand )?total|sum${END}|overall|барлы[ғг]|жиын|жалпы|[қк]орытынды)`,
)
const GOAL = RegExp(
  `^(?:(?:тво[а-я]+ |дневн[а-я]+ |суточн[а-я]+ )*(?:цель|норма|лимит)${END}|(?:daily |your )*(?:goal|target)|(?:к[үу]нд[іи]к )?(?:ма[қк]сат|норма))`,
)
const LEFT = RegExp(
  `^(?:остал[оа]?с|остает|остаток(?:$|\\s*[:–—]| (?:до|дн|калор|ккал|на|по|норм|цел))|не хватает|дефицит|профицит|разниц|до (?:цел|норм)|left|remain|deficit|surplus|difference|[қк]алды|[қк]ал[ғг]ан|баланс|процент|%|прогресс|статус|выполнен)`,
)
const NUTRIENT =
  /^(?:калори[а-я]*|ккал|энергия|энергетическая ценность|белк?о?к?и?|жиры?|углеводы|бжу|кбжу|клетчатка|сахара|соль|натрий|calories|kcal|energy|protein|proteins|fats?|carbs|carbohydrates|fib(?:er|re)|sugars?|sodium|[қк]уат|калория|а[қк]уыз|май|майлар|к[өо]м[іи]рсу(?:лар)?)$/
const WATER = RegExp(`^(?:(?:обычная |чистая |питьевая )?вода|water|су)${END}`)
function kindOf(name) {
  const said = low(name).replace(/^[^\p{L}%]+/u, '')
  if (SUM.test(said)) return mealWords.some(([, words]) => words.test(said)) ? 'part' : 'sum'
  if (GOAL.test(said)) return 'goal'
  if (LEFT.test(said)) return 'left'
  const only = said
    .replace(/\([^)]*\)|,.*$/g, '')
    .replace(/[^\p{L} ]/gu, '')
    .trim()
  return NUTRIENT.test(only) ? 'nutrient' : 'food'
}

// «Съедено: 610 ккал», «Ваша цель», «Тренировка: −300 ккал»: every word tells about the day, no word is a food.
const TELLS = RegExp(
  `^(?:съеден[а-я]*|съел[аи]?|потребл[а-я]*|набран[а-я]*|набрал[аи]?|получ[а-я]*|вышло|выходит|сумм[аеу]|итог[а-я]*|калори[а-я]*|сегодня|вчера|примерно|можно|доступно|свободно|осталось|дефицит[а-я]*|сожжен[а-я]*|потрачен[а-я]*|расход[а-я]*|тренировк[а-я]*|активност[а-я]*|кардио|ходьб[а-я]*|бег|прогулк[а-я]*|шаг[а-я]*|обмен[а-я]*|поддержан[а-я]*|норм[аыу]|цел[ьи]|лимит|ориентир|среднее|погрешность|eaten|consumed|burn(?:ed|t)|exercise|workout|maintenance|желін[${A}]*|жеген[${A}]*|жеді[${A}]*|норма[${A}]*|ма[қк]сат[${A}]*|б[үу]г[іи]н[${A}]*|кеше|болады|жатты[ғг][${A}]*|ж[ұу]мсал[${A}]*|тапшылы[қк][${A}]*|белсенд[${A}]*|орташа)$`,
)
const BESIDE = RegExp(
  `^(?:в|на|за|до|по|из|и|с|у|о|вы|ты|я|уже|еще|весь|всего|общ[а-я]*|ваш[а-я]*|тво[а-я]+|дневн[а-я]*|суточн[а-я]*|рекомендуем[а-я]*|день|дня|недел[а-я]*|съесть|вес[а]?|базов[а-я]*|основн[а-я]*|силов[а-я]*|зале?|минут[а-я]*|час[а-я]*|около|ккал|you|your|have|daily|so|far|calories|с[іи]з[${A}]*|сен[${A}]*|к[үу]н[${A}]*|та[ғг]ы|жеуге|шамамен|апта[${A}]*|[қк]адам[${A}]*)$`,
)
function aboutDay(name) {
  const words = low(name).match(/\p{L}+/gu) ?? []
  const meal = (said) => mealWords.some(([, is]) => is.test(said))
  return (
    words.some((said) => TELLS.test(said)) &&
    words.every((said) => TELLS.test(said) || BESIDE.test(said) || meal(said))
  )
}

const upper = (text) => text.replace(/^[«"“(]*\p{Ll}/u, (start) => start.toUpperCase())
function nameOf(text, weighed) {
  let name = bare(text)
    .replace(/^\d{1,2}[.)]\s+/, '')
    .replace(/^[-–—•·+]\s+/, '')
  // «Каша (утром)» and «Кофе на завтрак» have said their meal, «Утренний мюсли» is a name.
  name = name.replace(/\s*[([]([^)\]]*)[)\]]/g, (all, part) =>
    onlyMeal(part) ||
    (weighed && /^[~≈\s]*[\d ,.–—-]+\s*\S{1,6}\.?$/.test(part) && weightIn(part) !== null)
      ? ''
      : all,
  )
  if (weighed)
    name = name.replace(RegExp(`(\\S),?\\s+[~≈]?\\s*${range(UNIT)}\\s*${WEIGHT}\\.?$`, 'i'), '$1')
  for (const [, words] of MEALS) {
    const tail = RegExp(`\\s*[,–—-]?\\s+(?:на |в |for |at )?(?:${words})\\s*$`, 'i')
    if (tail.test(low(name)) && letters(name.slice(0, tail.exec(low(name)).index)) > 1)
      name = name.slice(0, tail.exec(low(name)).index)
  }
  name = name
    .replace(/\s+/g, ' ')
    .replace(/[\s:;,–—-]+$/, '')
    .trim()
  if (name.length > 110) name = name.slice(0, 110).replace(/\s+\S*$/, '')
  return upper(name)
}

// --- columns ---

const HEADS = [
  [
    'skip',
    /клетчатк|fib(?:er|re)|сахар|sugar|^соль|salt|натри|sodium|примечан|коммент|заметк|note|^№|^#|^n$|гликем/,
  ],
  ['macros', /б ?\/ ?ж ?\/ ?у|бжу|p ?\/ ?f ?\/ ?c|а ?\/ ?м ?\/ ?к|макро|macro/],
  ['kcal', RegExp(`калор|ккал|kcal|calor|энерг|energy|[қк]уат|(^|[^a-z])cals?(?![a-z])|${KJ}`)],
  ['protein', /белк|белок|protein|а[қк]уыз|н[әа]руыз|^[бpа]$/],
  ['fat', /жир|^fats?$|total fat|^май|^[жfм]$/],
  ['carbs', /углевод|carb|к[өо]м[іи]рсу|^[уcк]$/],
  [
    'name',
    /продукт|блюд|еда|food|item|product|dish|наименован|назван|описан|descript|съеден|напит|та[ғг]ам|тама[қк](?!тан)|[өо]н[іи]м|азы[қк]|^что/,
  ],
  [
    'grams',
    /порци|^вес|масса|кол-?во|количеств|грамм|об[ъ]?ем|amount|portion|weight|serving|quantit|^size|м[өо]лшер|салма[қкғг]|к[өо]лем|сколько/,
  ],
  ['meal', /при[е]м|тама[қк]тан|врем|meal|time|when|когда|уа[қк]ыт|мезг[іи]л|кезе[ңн]/],
]
function columnOf(cell) {
  const said = low(bare(cell))
  const only = said.replace(/\s*[(,].*$/, '').trim()
  if (!only || said.length > 60) return null
  const key = HEADS.find(([, words]) => words.test(only))?.[0]
  if (!key) return null
  return {
    key,
    per: /(?:на|\/|per|в)\s*100/.test(said),
    kj: /кдж|kj/.test(said) && !/ккал|kcal|калор|calor/.test(said),
    grams: /(?:^|[^а-яa-z])(?:г|g|гр|грамм[а-я]*|мл|ml)$/.test(said.replace(/[)\s]+$/, '')),
  }
}
const isValue = (cell) => /^[~≈<>\s]*\d/.test(bare(cell))
function headerOf(cells) {
  const list = cells.map(columnOf)
  const known = new Set(list.filter(Boolean).map(({ key }) => key))
  if (known.size < 2 || cells.some(isValue)) return null
  if (!known.has('kcal') && !known.has('macros') && !(known.has('protein') && known.has('fat')))
    return null
  const at = {}
  list.forEach((column, i) => {
    if (!column) return
    const before = at[column.key]
    // The portion counts, a column for 100 g only when there is no other.
    if (!before || (before.per && !column.per)) at[column.key] = { i, ...column }
  })
  // «Приём пищи» alone names the rows. A column without a known heading does it when nothing else can.
  if (!at.name) {
    const free = list.findIndex((column, i) => !column && bare(cells[i]))
    if (free >= 0) at.name = { i: free }
    else if (at.meal) {
      at.name = at.meal
      delete at.meal
    } else if (list[0] === null) at.name = { i: 0 }
    else return null
  }
  return at
}
// A table that was copied without its first row: the units tell what stands where.
function guess(rows) {
  const wide = Math.max(...rows.map((row) => row.length))
  const share = (i, is) => rows.filter((row) => is(row[i] ?? '')).length / rows.length
  const at = {}
  const kcal = Array.from({ length: wide }, (_, i) => share(i, (cell) => find(cell, KCAL) !== null))
  const best = kcal.indexOf(Math.max(...kcal))
  if (kcal[best] < 0.6) return null
  at.kcal = { i: best, key: 'kcal' }
  const name = Array.from({ length: wide }, (_, i) => i).find(
    (i) => share(i, (cell) => letters(cell) > 2 && !isValue(cell)) > 0.6,
  )
  if (name === undefined || name === best) return null
  at.name = { i: name }
  const heavy = Array.from({ length: best }, (_, i) => i).find(
    (i) => i !== name && share(i, (cell) => weightIn(cell) !== null) > 0.4,
  )
  if (heavy !== undefined) at.grams = { i: heavy }
  const more = Array.from({ length: wide - best - 1 }, (_, i) => best + 1 + i).filter(
    (i) => share(i, (cell) => anyNumber(cell) !== null) > 0.6,
  )
  if (more.length >= 3) ['protein', 'fat', 'carbs'].forEach((key, i) => (at[key] = { i: more[i] }))
  return at
}

// --- lines into tables ---

const cellsOf = (line) => {
  if (line.includes('|') && (line.match(/\|/g).length > 1 || /^\s*\|/.test(line)))
    return line
      .replace(/^\s*\|/, '')
      .replace(/\|\s*$/, '')
      .split('|')
  const cells = line.split('\t')
  return cells.length > 2 ? cells : null
}
const isRule = (cells) => cells.every((cell) => /^[\s:=–—-]*$/.test(cell)) && /-/.test(cells.join(''))

// Cells that stand one below the other, the way some phones copy a table: from its heading on every row has as
// many lines as there are columns. An empty cell may be missing altogether.
function stacked(lines, rest, from) {
  const seen = []
  const keys = new Set()
  let i = from
  for (; i < lines.length && seen.length < 12; i++) {
    const cell = lines[i].trim()
    if (!cell) continue
    const column = cell.length < 50 && !isValue(cell) && columnOf(cell)
    if (!column || (keys.has(column.key) && !column.per && column.key !== 'skip')) break
    keys.add(column.key)
    seen.push(cell)
  }
  const at = seen.length > 2 && headerOf(seen)
  if (!at || !['name', 'meal'].includes(columnOf(seen[0])?.key)) return null
  const numbers = ['kcal', 'protein', 'fat', 'carbs'].filter((key) => at[key]).map((key) => at[key].i)
  const numeric = (cell) =>
    /^[~≈<>\s]*\d/.test(cell) ? letters(cell) < 14 : /^[\s–—-]*$/.test(cell) && cell !== ''
  const fits = (cells) =>
    cells.length === seen.length &&
    letters(cells[at.name.i]) > 0 &&
    !/^[~≈\s]*\d[\d ,.–—-]*\s*(?:г|мл|ккал|g|ml|kcal)?$/i.test(cells[at.name.i]) &&
    numbers.every((n) => numeric(cells[n]))
  const rows = [seen]
  let next = i
  const start = rest.findIndex(([, n]) => n >= i)
  for (let r = start < 0 ? rest.length : start; r < rest.length;) {
    const take = (many) => rest.slice(r, r + many).map(([cell]) => cell)
    let cells = take(seen.length)
    let many = seen.length
    // «Завтрак» on a line of its own, its foods come after it.
    if (at.name.i === 0 && onlyMeal(rest[r][0])) {
      rows.push([rest[r][0]])
      next = rest[r++][1] + 1
      continue
    }
    if (!fits(cells)) {
      many--
      const short = take(many)
      const hole = seen.findIndex(
        (_, n) =>
          n !== at.name.i && !numbers.includes(n) && fits([...short.slice(0, n), '', ...short.slice(n)]),
      )
      if (hole < 0) {
        if (!onlyMeal(rest[r][0])) break
        rows.push([rest[r][0]])
        next = rest[r++][1] + 1
        continue
      }
      cells = [...short.slice(0, hole), '', ...short.slice(hole)]
    }
    rows.push(cells)
    r += many
    next = rest[r - 1][1] + 1
  }
  return rows.length > 1 ? { rows, next } : null
}

// The text as a row of tables and lines, in its order.
function piecesOf(text) {
  const lines = text.split('\n')
  // The filled lines with their places, once for all: a table is looked for from every line on.
  const filled = lines.map((line, n) => [bare(line), n]).filter(([cell]) => cell)
  const out = []
  for (let i = 0; i < lines.length; i++) {
    const cells = cellsOf(lines[i])
    if (cells) {
      const last = out.at(-1)
      // The line under a heading: a second table begins right below the first one.
      if (last?.rows?.length > 1 && isRule(cells)) out.push({ rows: [last.rows.pop()] })
      else if (last?.rows) last.rows.push(cells)
      else out.push({ rows: [cells] })
      continue
    }
    if (!lines[i].trim()) continue
    const table = stacked(lines, filled, i)
    if (table) {
      out.push({ rows: table.rows })
      i = table.next - 1
    } else out.push({ line: lines[i] })
  }
  // «Итого: 410 ккал | Б 13 г | Ж 18 г» is a line with bars in it.
  return out.map((piece) => (piece.rows?.length === 1 ? { line: piece.rows[0].join(', ') } : piece))
}

// --- the foods of a table ---

const empty = () => ({ rows: [], sum: null, goal: null, water: 0, lost: [], bare: [] })
const pair = (text, unit) => {
  const [, a, b] = RegExp(`${range(unit)}\\s*(?:${unit})?`, 'i').exec(text) ?? []
  return a === undefined ? null : [value(a), value(b ?? a)]
}

function readTable(table, state) {
  const out = empty()
  let at = null
  let from = 0
  // «Показатель | Значение»: the day standing upright, no foods.
  const rows = table.map((row) => row.map(bare)).filter((row) => row.some(Boolean) && !isRule(row))
  if (!rows.length) return out
  const upright = rows.filter((row) => kindOf(row[0]) === 'nutrient').length > 1
  if (upright && !headerOf(rows[0])) {
    const energy = rows.find((row) => /калор|ккал|энерг|calor|kcal|energy|[қк]уат/.test(low(row[0])))
    const goal = rows[0].findIndex((cell) => GOAL.test(low(cell)))
    const eaten = energy?.slice(1).findIndex((cell, i) => i + 1 !== goal && anyNumber(cell) !== null)
    if (eaten >= 0) out.sum = { kcal: kcalIn(energy[eaten + 1]) ?? anyNumber(energy[eaten + 1]) }
    if (energy && goal > 0) out.goal = pair(energy[goal], KCAL)
    return out
  }
  at = headerOf(rows[0])
  if (at) from = 1
  else at = guess(rows)
  if (!at) return out
  // A meal that may turn out to be a row of its own.
  let alone = null
  let column = null
  const settle = () => {
    if (alone) out.rows.push(alone)
    alone = null
  }
  for (const row of rows.slice(from)) {
    const again = headerOf(row)
    if (again) {
      at = again
      continue
    }
    const cell = (key) => (at[key] ? (row[at[key].i] ?? '') : '')
    const heading = row.filter(Boolean).length === 1 ? row.find(Boolean) : null
    if (heading) {
      const meal = onlyMeal(heading)
      if (meal) {
        settle()
        state.meal = meal
        column = null
      } else if (!isValue(heading)) settle()
      continue
    }
    if (at.meal && cell('meal')) column = mealIn(cell('meal')) ?? column
    const name = cell('name') || (kindOf(cell('meal')) === 'food' ? '' : cell('meal'))
    if (!name) continue
    const kind = at.meal && kindOf(cell('meal')) === 'sum' ? 'sum' : kindOf(name)
    const read = numbersOf(cell, at)
    if (kind === 'sum') {
      settle()
      if (read.kcal !== null) out.sum = { kcal: read.kcal }
      continue
    }
    if (kind === 'goal') out.goal = pair(cell('kcal'), KCAL) ?? out.goal
    if (kind !== 'food') continue
    const meal = onlyMeal(name)
    if (meal) {
      settle()
      state.meal = meal
      // «Завтрак | 450 ккал» without foods below it is all that is known about the breakfast.
      if (read.kcal !== null) alone = { ...read, name: meal, portion: '', meal, by: 'heading' }
      continue
    }
    alone = null
    addFood(out, {
      name,
      portion: cell('grams'),
      read,
      meal: mealIn(name),
      heading: column ?? state.meal,
    })
  }
  settle()
  return out
}

function numbersOf(cell, at) {
  const kcal = cell('kcal')
  // «КБЖУ: 330 / 46 / 15 / 3».
  const four = at.macros && !at.kcal && cell('macros').split(/[/|;]/)
  if (four?.length === 4 && four.every((part) => anyNumber(part) !== null)) {
    const [all, protein, fat, carbs] = four.map(anyNumber)
    return { kcal: all, protein, fat, carbs, grams: weightIn(cell('grams')) }
  }
  const more = at.macros
    ? macrosIn('p/f/c ' + cell('macros'))
    : at.protein || at.fat || at.carbs
      ? {}
      : macrosIn(kcal)
  const own = Object.keys(more).length || !at.macros ? more : macrosIn(cell('macros'))
  const read = { kcal: kcalIn(kcal) ?? anyNumber(kcal) }
  if (read.kcal !== null && at.kcal && kcalIn(kcal) === null && at.kcal.kj)
    read.kcal = Math.round(read.kcal / 4.184)
  for (const key of ['protein', 'fat', 'carbs'])
    read[key] = at[key] ? anyNumber(cell(key)) : (own[key] ?? null)
  const portion = cell('grams')
  read.grams = weightIn(portion)
  if (read.grams === null && /^[~≈\s]*\d[\d ,.–—-]*$/.test(portion)) {
    const n = anyNumber(portion)
    // «Порция: 2» is two pieces, «Граммы: 200» a weight.
    if (at.grams.grams || n > 10) read.grams = n
  }
  // Numbers for 100 g say nothing without the weight of the portion.
  for (const key of ['kcal', 'protein', 'fat', 'carbs'])
    if (read[key] !== null && at[key]?.per)
      read[key] = read.grams ? round((read[key] * read.grams) / 100) : null
  return read
}

const SANE = { grams: 10000, kcal: 10000, protein: 1000, fat: 1000, carbs: 1000 }
function addFood(out, { name: said, portion, read, meal, heading }) {
  if (aboutDay(said)) return
  const own = read.grams === null ? weightIn(said) : null
  const grams = read.grams ?? own
  const name = nameOf(said, own !== null || read.grams !== null)
  if (letters(name) < 2) return
  let { kcal, protein, fat, carbs } = read
  const some = [protein, fat, carbs].some((n) => n !== null)
  if (WATER.test(low(name)) && !(kcal > 5)) {
    out.water += grams ?? 0
    return
  }
  if (kcal === null && !some) {
    out.lost.push(name)
    // It may be a dish of the person, whose numbers the site knows.
    out.bare.push({ name, grams: grams > 0 ? grams : null, meal: meal ?? heading ?? null })
    return
  }
  if (some) [protein, fat, carbs] = [protein ?? 0, fat ?? 0, carbs ?? 0]
  kcal ??= Math.round(4 * protein + 9 * fat + 4 * carbs)
  // «– | – | –» of a tea.
  if (kcal === 0 && !some) [protein, fat, carbs] = [0, 0, 0]
  const row = { name, grams: grams > 0 ? grams : null, kcal, protein, fat, carbs }
  if (Object.entries(SANE).some(([key, most]) => row[key] > most)) {
    out.lost.push(name)
    return
  }
  out.rows.push({
    ...row,
    portion: row.grams === null ? bare(portion ?? '').slice(0, 40) : '',
    meal: meal ?? heading ?? null,
    by: meal ? 'word' : heading ? 'heading' : null,
  })
}

// --- the foods of a list ---

const BULLET = /^\s*(?:[-–—•·*+▪◦‣]|\d{1,2}[.)])\s+/
const ADVICE =
  /^(?:если|добав|вычт|до |остал|остает|можно|можешь|совет|рекоменд|примечан|учти|учт|итак|или |так |это |по |ты |тебе|тво[йяеи]|на |if |add |you |your |note|tip|егер|қал)/
const KEY = RegExp(
  `^(?:${KCAL}|энерги[а-я]*|energy|[қк]уат|белк[а-я]*|белок|жир[а-я]*|углевод[а-я]*|бжу|кбжу|порци[а-я]*|вес|масса|proteins?|fats?|carbs?|carbohydrates?|portion|weight|serving|а[қк]уыз|май|к[өо]м[іи]рсу|м[өо]лшер[іи]?|салма[ғг]ы)\\s*(?:\\([^)]*\\))?\\s*[:–—=-]\\s*[~≈<]?\\s*\\d`,
  'i',
)
const MARK = '\u0001'
function readList(lines, state) {
  const out = empty()
  // A food whose numbers stand on the lines below it.
  let open = null
  // How far in every row stands, and whether a dash goes before it.
  const deep = []
  const put = (food, at) => {
    addFood(out, food)
    if (deep.length < out.rows.length) deep.push(at)
  }
  const close = () => {
    if (open && (open.read.kcal !== null || Object.keys(open.macros).length > 1))
      put({ ...open, read: { ...blank, ...open.read, ...open.macros } }, open.at)
    open = null
  }
  const blank = { kcal: null, protein: null, fat: null, carbs: null, grams: null }
  for (const line of lines) {
    const text = bare(line.replace(BULLET, ''))
    const dashed = BULLET.test(line)
    if (!text) continue
    const at = { left: line.search(/\S/), dash: /^\s*[-–—•·*+▪◦‣]\s/.test(line) }
    if (KEY.test(low(text))) {
      if (!open) continue
      open.read.kcal ??= kcalIn(text)
      if (RegExp(`^(?:${KCAL}|энерг|energy)`, 'i').test(text)) open.read.kcal ??= anyNumber(text)
      if (/^(?:порц|вес|масс|portion|weight|serving|м[өо]лш|салм)/i.test(text))
        open.read.grams ??= weightIn(text)
      Object.assign(open.macros, { ...macrosIn(text), ...open.macros })
      continue
    }
    const meal = onlyMeal(text)
    if (meal) {
      close()
      state.meal = meal
      continue
    }
    const kcal = kcalIn(text)
    const kind = kindOf(text)
    if (kind === 'sum') {
      close()
      if (kcal !== null || anyNumber(text) > 200) out.sum = { kcal: kcal ?? anyNumber(text) }
      continue
    }
    if (kind !== 'food' || ADVICE.test(low(text))) {
      close()
      continue
    }
    if (kcal === null) {
      close()
      if (dashed || /^\s*\*\*/.test(line))
        open = {
          name: headOf(text),
          portion: '',
          read: { ...blank, grams: weightIn(text) },
          macros: {},
          meal: mealIn(headOf(text)),
          heading: state.meal,
          at,
        }
      continue
    }
    close()
    // «Завтрак: гречка 150 г — 165 ккал, яйцо — 85 ккал»: the meal goes first, then one food after another.
    let rest = text
    let heading = state.meal
    const [start, before] = /^([^:–—]{2,40}?)\s*[:–—]\s*/.exec(text) ?? []
    const first = before && onlyMeal(before)
    if (first) {
      heading = first
      rest = text.slice(start.length)
    }
    const unit = RegExp(`((?:${KCAL})${END}\\s*\\)?(?:\\s*\\([^)]*\\))?)\\s*[,;+]\\s*`, 'gi')
    for (const part of joined(rest.replace(unit, `$1${MARK}`).split(MARK))) {
      const name = headOf(part)
      const left = low(part.slice(name.length))
        .replace(/\([^)]*\)/g, ' ')
        .replace(
          RegExp(
            `${KCAL}|${KJ}|белк[а-я]*|жир[а-я]*|углевод[а-я]*|protein|fat|carbs?|а[қк]уыз|май|к[өо]м[іи]рсу`,
            'gi',
          ),
          ' ',
        )
      // A sentence with calories in it is no row.
      if (letters(name) < 2 || name.length > 70 || letters(left) > (dashed || first ? 30 : 14)) continue
      if (!dashed && !first && /[.!?]\s*$/.test(part) && name.split(' ').length > 5) continue
      const read = { ...blank, ...macrosIn(part.slice(name.length)) }
      Object.assign(read, { kcal: kcalIn(part), grams: weightIn(part) })
      put({ name, portion: '', read, meal: mealIn(name), heading }, at)
    }
  }
  close()
  out.rows = whole(out.rows, deep)
  return out
}
// «Плов — 485 ккал» and below it its rice, meat and oil: when they add up to the dish, only the dish counts.
function whole(rows, deep) {
  const parts = new Set()
  rows.forEach((row, i) => {
    if (parts.has(i)) return
    const under = (at) =>
      at.left > deep[i].left + 1 || (at.left === deep[i].left && at.dash && !deep[i].dash)
    let end = i + 1
    while (end < rows.length && under(deep[end])) end++
    const sum = rows.slice(i + 1, end).reduce((all, { kcal }) => all + kcal, 0)
    // Without a step to the right a single food with the same number may stand for itself.
    const sure = end - i > 2 || (end - i === 2 && deep[i + 1].left > deep[i].left)
    if (sure && Math.abs(sum - row.kcal) <= Math.max(5, row.kcal * 0.05))
      for (let n = i + 1; n < end; n++) parts.add(n)
  })
  return rows.filter((_, i) => !parts.has(i))
}
// The pieces after a comma that have no calories belong to the food before them.
const joined = (parts) =>
  parts.reduce((list, part) => {
    if (list.length && kcalIn(part) === null) list[list.length - 1] += ', ' + part
    else list.push(part)
    return list
  }, [])
// The name goes up to its numbers: «Хумус 9% (70 г) — 200 ккал», «Мёд, 1 ч. л. (~8 г) — 25 ккал».
function headOf(text) {
  const weight = RegExp(`^[~≈]?\\s*${range(UNIT)}\\s*${WEIGHT}${END}\\s*`, 'i').exec(text)
  const from = weight ? weight[0].length : 0
  const rest = text.slice(from)
  const ends = [
    /\s+[–—-]\s+/,
    /:/,
    /\s*[([][^)\]]*\d/,
    /,\s+[~≈]?\d/,
    RegExp(`\\s[~≈]?${range(UNIT)}\\s*${WEIGHT}${END}`, 'i'),
    RegExp(`\\s[~≈]?${range(KCAL)}\\s*(?:${KCAL})${END}`, 'i'),
  ].map((end) => end.exec(rest)?.index ?? rest.length)
  const name = rest.slice(0, Math.min(...ends))
  return from ? name : rest.slice(0, Math.min(...ends))
}

// --- the day and the goal ---

const MONTHS = [
  /^(?:янв|jan|[қк]а[ңн]тар)/,
  /^(?:фев|feb|а[қк]пан)/,
  /^(?:мар|mar|наурыз)/,
  /^(?:апр|apr|с[әа]у[іи]р)/,
  /^(?:ма[йя]|may|мамыр)/,
  /^(?:июн|jun|маусым)/,
  /^(?:июл|jul|ш[іи]лде)/,
  /^(?:авг|aug|тамыз)/,
  /^(?:сен|sep|[қк]ырк[үу]йек)/,
  /^(?:окт|oct|[қк]азан)/,
  /^(?:ноя|nov|[қк]араша)/,
  /^(?:дек|dec|желто[қк]сан)/,
]
const NAME =
  '(?:янв|фев|мар|апр|мая|май|июн|июл|авг|сен|окт|ноя|дек|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|[қк]а[ңн]тар|а[қк]пан|наурыз|с[әа]у[іи]р|мамыр|маусым|ш[іи]лде|тамыз|[қк]ырк[үу]йек|[қк]азан|[қк]араша|желто[қк]сан)'
const DATES = [
  [
    RegExp(
      `(?:^|[^\\d])(\\d{1,2})(?:-?(?:го|е|th|st|nd|rd))?\\s+(${NAME}[${A}]*)\\.?(?:\\s+(20\\d\\d))?`,
    ),
    1,
    2,
    3,
  ],
  [RegExp(`(?:^|[^${A}])(${NAME}[${A}]*)\\.?\\s+(\\d{1,2})(?!\\d)(?:[^\\d]{0,4}(20\\d\\d))?`), 2, 1, 3],
  [/(?:^|[^\d])(20\d\d)-(\d\d)-(\d\d)(?!\d)/, 3, 2, 1],
  [/(?:^|[^\d.])(\d{1,2})\.(\d{2})\.(20\d\d|\d\d)(?!\d)/, 1, 2, 3],
  [/(?:^|за |на |\()(\d{1,2})\.(0[1-9]|1[0-2])(?![\d.]|\s*(?:г|мл|ккал))/, 1, 2, 9],
]
function dateIn(line, today) {
  for (const [words, d, m, y] of DATES) {
    const found = words.exec(line)
    if (!found) continue
    const month = /\d/.test(found[m])
      ? Number(found[m]) - 1
      : MONTHS.findIndex((name) => name.test(found[m]))
    const make = (year) => iso(new Date(year, month, Number(found[d]), 12))
    const said = found[y] && Number(found[y].length === 2 ? '20' + found[y] : found[y])
    if (said) return make(said)
    // Without a year it is the nearest one: in January «24 декабря» was last year.
    const year = local(today).getFullYear()
    return [make(year), make(year - 1), make(year + 1)].sort(
      (a, b) => Math.abs(local(a) - local(today)) - Math.abs(local(b) - local(today)),
    )[0]
  }
  return null
}
const WEEKDAY = word(
  'понедельник|вторник|среда|четверг|пятница|суббота|воскресенье|пн|вт|ср|чт|пт|сб|вс|д[үу]йсенб[іи]|сейсенб[іи]|с[әа]рсенб[іи]|бейсенб[іи]|ж[ұу]ма|сенб[іи]|жексенб[іи]|(?:mon|tues|wednes|thurs|fri|satur|sun)day',
)
// «Вторник», «20 декабря», «Пт, 18.12»: the name of a day is no food.
function onlyDay(text) {
  const said = low(bare(text))
  const rest = said.replace(WEEKDAY, ' ').replace(RegExp(`${NAME}[${A}]*`), ' ')
  return letters(said) > 0 && letters(rest) === 0
}
// A menu of the week has a line for every day. A recipe is made for several people.
const RECIPE = /рецепт|на \d+ порци|recipe|serves \d/
function otherList(text) {
  const names = text
    .split('\n')
    .filter((line) => letters(line) < 24 && onlyDay(line))
    .map((line) => WEEKDAY.exec(low(line))?.[0].trim())
  return new Set(names.filter(Boolean)).size > 1 || RECIPE.test(low(text.slice(0, 200)))
}
const TODAY = word("сегодня[а-я]*|today|today's|б[үу]г[іи]н(?:г[іи])?")
const PAST = [
  [2, word('позавчера|алды[ңн][ғг]ы к[үу]н[іи]?')],
  [1, word('вчера|вчерашн[а-я]*|yesterday|кеше(?:г[іи])?')],
]
const TOMORROW = word('завтра|завтрашн[а-я]*|tomorrow|ерте[ңн](?:г[іи])?')
// «Вчера», «Сегодня, 25 декабря»: a line that only names a day.
function dayOnly(line, now) {
  if (/[|\t]/.test(line) || letters(line) > 40 || kcalIn(line) !== null) return null
  const said = low(bare(line))
  const day = dayIn([said], now)
  const today = TODAY.test(said)
  if (!day.said && !today) return null
  let rest = said.replace(WEEKDAY, ' ').replace(RegExp(`${NAME}[${A}]*`), ' ')
  for (const words of [TODAY, TOMORROW, ...PAST.map(([, words]) => words)])
    rest = rest.replace(words, ' ')
  return letters(rest) <= 12 ? day.date : null
}
// The lines of every day that has foods, when the text tells more than one.
function daysOf(text, now) {
  const days = new Map()
  const first = text.split('\n')
  let date = dayIn(first.filter((line) => line.trim()).slice(0, 12), now).date
  const named = first.findIndex((line) => dayOnly(line, now))
  if (named < 0) return []
  // What stands above the first name of a day belongs to that day, unless it has foods of its own.
  if (!collect(first.slice(0, named).join('\n')).rows.length) date = dayOnly(first[named], now)
  else if (named < 12) date = dayIn(first.slice(0, named), now).date
  for (const line of first) {
    date = dayOnly(line, now) ?? date
    if (!days.has(date)) days.set(date, [])
    days.get(date).push(line)
  }
  if (days.size < 2) return []
  return [...days]
    .map(([date, lines]) => ({ date, text: lines.join('\n') }))
    .filter(({ text }) => collect(text).rows.length)
}
// The lines above the first food tell the day.
function dayIn(lines, { today, hour }) {
  for (const line of lines.map(low)) {
    const date = dateIn(line, today)
    const now = TODAY.test(line)
    if (date && !(now && date > today)) return { date, said: true }
    if (now) break
    const ago = PAST.find(([, words]) => words.test(line))?.[0]
    if (ago) return { date: shift(today, -ago), said: true }
    if (TOMORROW.test(line)) return { date: shift(today, 1), said: true }
  }
  // After midnight a day that is told as a whole is the one that has just ended.
  return hour < 4 ? { date: shift(today, -1), said: false } : { date: today, said: false }
}

export const dayOf = (text, now) => dayIn([text], now)

const AIM = RegExp(
  `(?:^|[^${A}])(?:цел[ьи]ю?|норм[аыу]|лимит[а-я]*|goal|target|ма[қк]сат[а-яіңғ]*)${END}`,
  'i',
)
const NOT_YET = /остал|остае|осталось|не хватает|еще|добра|left|remain|short|[қк]ал[ғгд]|[әа]л[іи]/
function goalIn(lines) {
  for (const line of lines) {
    const said = low(line)
    const at = AIM.exec(said)
    if (!at) continue
    const after = said.slice(at.index + at[0].length, at.index + at[0].length + 110)
    const found = RegExp(`${range(KCAL)}\\s*(?:${KCAL})${END}`, 'i').exec(after)
    if (found && !NOT_YET.test(after.slice(0, found.index)))
      return [value(found[1]), value(found[2] ?? found[1])]
    const before = said.slice(0, at.index)
    const [, a, b] =
      RegExp(
        `(?:из|of|reach|hit|meet)\\s+(?:your |the )?${range(KCAL)}\\s*(?:${KCAL})\\D{0,20}$`,
        'i',
      ).exec(before) ?? []
    if (a) return [value(a), value(b ?? a)]
  }
  return null
}

// --- everything together ---

const IDEAS =
  /вариант|предлаг|предлож|рекоменд|иде[яи]|что (?:можно|ещё|еще) |что (?:съесть|добавить|поесть)|чем (?:добрать|закрыть)|можно (?:съесть|добавить|добрать)|пример(?:ный|ное|ы)? |меню на|план на|на завтра|suggest|idea|option|could eat|ұсын|жеуге болады|ерте[ңн]/
const key = ({ name }) =>
  low(name)
    .replace(/\([^)]*\)/g, '')
    .replace(/[^\p{L}\d%]/gu, '')

function collect(text) {
  const state = { meal: null }
  const tables = []
  let lines = []
  const all = []
  for (const piece of piecesOf(text)) {
    if (piece.line !== undefined) {
      const line = bare(piece.line)
      all.push(piece.line)
      lines.push(line)
      const meal = letters(line) < 40 && onlyMeal(line)
      if (meal) state.meal = meal
      continue
    }
    const near = lines.slice(-2).map(low).join(' ')
    const first = low(bare(piece.rows[0]?.[0] ?? ''))
    tables.push({
      ...readTable(piece.rows, state),
      idea: IDEAS.test(near) || /^(?:вариант|идея|option|idea)/.test(first),
    })
    lines = []
    state.meal = null
  }
  // «Завтрак | 290 | …» in a second table is the sum of a meal, its foods stand in the first one.
  const bySum = ({ name }) => !!onlyMeal(name)
  for (const table of tables) table.rows = table.rows.filter(({ name }) => !onlyDay(name))
  const real = tables.some(({ rows }) => rows.some((row) => !bySum(row)))
  if (real) for (const table of tables) table.rows = table.rows.filter((row) => !bySum(row))
  let read = tables.filter(({ rows }) => rows.length)
  if (read.some(({ idea }) => !idea)) read = read.filter(({ idea }) => !idea)
  // A copied talk holds the same day twice, the last answer has all of it.
  read = read.filter(({ rows }, i) => {
    const later = new Set(read.slice(i + 1).flatMap(({ rows }) => rows.map(key)))
    return rows.filter((row) => later.has(key(row))).length < Math.max(1, rows.length * 0.6)
  })
  const kept = read.length > 0
  const list = kept ? null : readList(all, { meal: null })
  const parts = kept ? [...read, ...tables.filter(({ rows }) => !rows.length)] : [list, ...tables]
  return {
    table: kept,
    all,
    rows: parts.flatMap(({ rows }) => rows),
    sums: parts.map(({ sum }) => sum).filter(Boolean),
    goal: parts.find(({ goal }) => goal)?.goal ?? null,
    water: parts.reduce((sum, { water }) => sum + water, 0),
    lost: parts.flatMap(({ lost }) => lost),
    bare: parts.flatMap(({ bare }) => bare),
  }
}

// { date, said, many, rest, rows, sum, goal, water, lost, clocks, ahead } or null when the text is no list of eaten foods. The
// meal of a row is null when the text does not tell it.
export function readPasted(text, { today, hour }) {
  if (!/\d/.test(text) || text.length < 20) return null
  const all = even(text)
  if (otherList(all)) return null
  // Of several days one makes the card: today, or else the last one that is over.
  const days = daysOf(all, { today, hour })
  const many = days.length > 1
  const past = days.filter(({ date }) => date <= today).sort((a, b) => (a.date < b.date ? 1 : -1))
  const one = many ? (past[0] ?? days[0]) : null
  const day = readDay(one?.text ?? all, { today, hour }, one && { date: one.date, said: true, many })
  if (!day || !many) return day
  // The other days that are over wait behind the card, the latest first.
  const rest = past
    .slice(1, 7)
    .map(({ date, text }) => readDay(text, { today, hour }, { date, said: true }))
    .filter(Boolean)
  return { ...day, rest }
}
function readDay(clean, { today, hour }, only) {
  const { table, all, rows, sums, goal, water, lost, bare: empty } = collect(clean)
  if (!rows.length || rows.length > 60) return null
  if (!table) {
    const strong = only || rows.length > 1 || (rows[0].protein !== null && rows[0].grams !== null)
    // Two foods and a question mark are a question for the helper.
    const asks = rows.length < 3 && !sums.length && clean.length < 240 && clean.includes('?')
    if (!strong || asks) return null
  }
  const first = clean.search(/\n\s*\||\t/)
  const above = (first > 0 && table ? clean.slice(0, first) : clean).split('\n').filter((l) => l.trim())
  // In a list the day stands above the first food or in its line. «Вчера было больше овощей» below it is talk.
  const until = all.findIndex((line) => kcalIn(bare(line)) !== null) + 1
  const top = table ? above.slice(0, 12) : all.slice(0, Math.min(4, until || 4))
  const day = only ?? dayIn(top, { today, hour })
  const real = goal ?? goalIn(all)
  return {
    ...day,
    ahead: day.date > today,
    rows,
    // The parts of the day come before its whole.
    sum: sums.length ? Math.max(...sums.map(({ kcal }) => kcal)) : null,
    goal: real && real[0] >= 800 && real[1] <= 8000 ? real : null,
    water,
    lost: lost.slice(0, 5),
    ...(empty.length && { bare: empty.slice(0, 5) }),
    clocks: clocksIn(clean),
  }
}

// What the clipboard or another app has given. A table of the HTML knows its rows and empty cells, the plain text
// beside it may be cells in a row.
export function pastedFrom({ text = '', html = '' }, now) {
  const other = html && fromHtml(html)
  const ways = /<table/i.test(html) ? [other, text] : [text, other]
  // The talk trims what it gets. A table that begins with an empty cell would fall apart there and go on to Claude
  // as a question that nobody has asked.
  const kept = (way) => way && way.replace(/^\s*?(?=\t)/, '·').trim()
  return ways.map(kept).find((way) => way && readPasted(way, now)) || null
}
