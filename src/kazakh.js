import { exercise } from './names.js'

// Kazakh words of a training plan. Many people type without the letters ә ғ қ ң ө ұ ү һ і, so every
// pattern here is written without them and runs on a folded line.
const PLAIN = { ә: 'а', ғ: 'г', қ: 'к', ң: 'н', ө: 'о', ұ: 'у', ү: 'у', һ: 'х', і: 'и' }
// Folding keeps the length and the case: a place in the folded line is the same place in the line.
export const fold = (text) =>
  text.replace(/[әғқңөұүһі]/gi, (letter) => {
    const plain = PLAIN[letter.toLowerCase()]
    return letter === letter.toLowerCase() ? plain : plain.toUpperCase()
  })
// A Latin "i" or "ə" inside a Kazakh word looks right and is another letter.
export const letters = (text) =>
  text
    .normalize('NFC')
    .replace(/[əƏ]/g, (letter) => (letter === 'ə' ? 'ә' : 'Ә'))
    .replace(/([а-яёәғқңөұүһі])i|i(?=[а-яёәғқңөұүһі])/gi, (found, before = '') =>
      found.endsWith('I') ? before + 'І' : before + 'і',
    )

// Writes something else in the places that a pattern finds in the folded line. `null` leaves a place.
const change = (line, pattern, write) => {
  let done = ''
  let at = 0
  for (const found of fold(line).matchAll(pattern)) {
    const end = found.index + found[0].length
    done += line.slice(at, found.index) + (write(found, line) ?? line.slice(found.index, end))
    at = end
  }
  return done + line.slice(at)
}
// The words of the line that a group of the folded line stands for.
const own = (line, found, group) =>
  group && line.substr(found.index + found[0].indexOf(group), group.length).trim()

const N = /(\d+(?:\s*[-–—]\s*\d+)?)(?!\d|\s*[-–—]\s*\d)/.source
const SET = /(?:жиын|тасил|подход|сет)\p{L}*/u.source
const UNIT = /(сек|мин)\p{L}*/u.source
const WHAT = /(сек|мин|кайталау|рет)\p{L}*/u.source
const OF = /\s?-?\s?(?:дан|ден|тан|тен|нан|нен)(?!\p{L})/u.source
const GAP = /[\s,.:;×xх*–—-]*/.source
// "әр аяққа 10 рет"
const EACH = /((?:ар(?:бир)?|еки)\s+(?:бир\s+)?(?:аяк|кол|жак|тарап|буй)\p{L}*\s+)?/u.source
const PAUSE = /(?:демалыс|узилис|тыныг)/.source
const FAILURE =
  /шегине дейин|шаршаганша|болдырганша|барынша|канша (?:шыкса|келсе)|шама\S* (?:кел|жет)генше/.source
// "3×20 повт": the reader has to know that these are no seconds.
const pair = (sets, reps, what, each) =>
  [`${sets}×${reps}`, what && (/^[см]/i.test(what) ? what.toLowerCase() : 'повт'), each]
    .filter(Boolean)
    .join(' ')
const every = (pattern) => new RegExp(pattern, 'giu')

const COUNTS = [
  // "8-ден 12-ге дейін"
  [every(`(\\d+)${OF}\\s+(\\d+)\\s?-?\\s?[гк][ае]\\s+дейин`), ([, from, to]) => `${from}–${to}-ден`],
  // "12 қайталаудан 3 жиын", "40 секундтан 3 рет", "әр аяққа 15-тен 3 рет"
  [
    every(
      `${EACH}${N}(?:\\s*${WHAT}${GAP}${N}\\s*${SET}` +
        `|(?:\\s*${WHAT}?)??${OF}${GAP}${N}\\s*(?:${SET}|рет(?!\\p{L})))`,
    ),
    (found, line) => {
      const [, each, reps, unit, sets, other, times] = found
      return pair(sets ?? times, reps, unit ?? other, own(line, found, each))
    },
  ],
  // "3 жиын 12 қайталау", "4 рет 12-ден", "4 рет 12", "3 жиын, әр аяққа 10 рет". Kilograms and a
  // pause after the sets are no repetitions, "аптасына 3 рет" is about the week.
  [
    every(
      `${N}\\s*(?:${SET}|рет(?!\\p{L}|\\s*,))${GAP}(?:ар(?:кайсы|бир)\\p{L}*\\s+)?${EACH}${N}` +
        `(?!\\s*(?:кг|kg)|\\s*${UNIT}\\s+${PAUSE})(?:\\s*${WHAT})?(?:${OF})?`,
    ),
    (found, line) => {
      const [all, sets, each, reps, , unit] = found
      const week = /(?:аптасына|кунине|айына)\s+$/i.test(fold(line).slice(0, found.index))
      const long = /^\d+\s*рет/i.test(all) && parseInt(sets) > 10 && parseInt(reps) > 6
      return week || long ? null : pair(sets, reps, unit, own(line, found, each))
    },
  ],
  // "40 секунд × 3"
  [every(`${N}\\s*${WHAT}\\s*[×xх*]\\s*${N}`), ([, reps, unit, sets]) => pair(sets, reps, unit)],
  // "3 жиын шегіне дейін"
  [every(`${N}\\s*(?:${SET}|рет)\\s*[:–—-]?\\s*(?=макс|${FAILURE})`), ([, sets]) => sets + ' × '],
  // "Барлығын 3 рет қайтала"
  [/(\d+)\s*рет\s+кайтала(?!у\p{L})\p{L}*(?:\s+керек)?/giu, ([, times]) => times + ' айналым'],
  [every(`(\\d)${OF}`), ([, digit]) => digit],
  // "3×12 демалыс 60 сек", "3×12 60 секунд демалыс"
  [
    every(`\\s+(?=${PAUSE}\\p{L}*[\\s:–—-]*\\d|\\d+\\s*${UNIT}\\s+${PAUSE})`),
    (found, line) =>
      /\d\s*[×xх*]\s*\d[^,;(|]*[^\s,;(|]$/i.test(line.slice(0, found.index)) ? ', ' : null,
  ],
]
// The counts of a line the way the reader knows them: "4 рет 12-ден" is "4×12". Other words stay.
const COUNTED =
  /(?:^|\P{L})(?:жиын|тасил|рет(?:тен)?(?!\p{L})|кайтала)|\d\s?-?\s?(?:сек\p{L}*|мин\p{L}*)?(?:дан|ден|тан|тен|нан|нен)(?!\p{L})/iu
export function counts(source) {
  const line = change(source, /жарты минут\p{L}*/giu, () => '30 сек')
  return /\d/.test(line) && COUNTED.test(fold(line))
    ? COUNTS.reduce((now, [pattern, write]) => change(now, pattern, write), line)
    : line
}

// Warm-up, cool-down and cardio. "Жүгіру" is only likely: "Жүгіру 3x100" is an exercise.
const HOW =
  /(?:(?:женил|баяу|жылдам|жалпы|динамикалык|бастапкы|сонгы|корытынды|кыскаша?|жаяу|каркынды|орташа|интервалды|туракты|биркалыпты|узак|тангы|кешки)\s+){0,3}/
    .source
const WHEN = /(?:жаттыгу\p{L}*\s+)?(?:(?:алдында|сонында|аягында|кейин)(?:гы|ги)?\s+)?/u.source
const starting = (words) => new RegExp(`^${HOW}${WHEN}${HOW}(?:${words.source})`, 'iu')
const PARTS = [
  ['warm', true, starting(/динамикалык\s+созыл\p{L}*/u)],
  [
    'warm',
    true,
    starting(/(?:(?:дене\p{L}*|бой\p{L}*|буын\p{L}*)\s+)?кыздыр\p{L}*|бой\p{L}*\s+жаз\p{L}*/u),
  ],
  [
    'cool',
    true,
    starting(/созыл\p{L}*|(?:бой|дене|булшыкет)\p{L}*\s+(?:созу|суыт|салкында)\p{L}*|суыну/u),
  ],
  ['warm', false, starting(/буын\p{L}*\s+(?:гимнастика|жаттыгу)\p{L}*/u)],
  ['cardio', true, starting(/кардио\p{L}*/u)],
  [
    'cardio',
    false,
    starting(
      /жугир\p{L}*|журу|журис|серуен\p{L}*|секирт\p{L}*|секиргиш\p{L}*|аркан\p{L}*\s+секиру|жузу(?!\p{L})|(?:ескек|есу)\s+тренаж\p{L}*|баспалдак\p{L}*/u,
    ),
  ],
]
export function kazakhPart(line) {
  const folded = fold(line)
  for (const [kind, sure, pattern] of PARTS) {
    const found = pattern.exec(folded)
    if (found) return { kind, sure, word: line.slice(0, found[0].length) }
  }
  return null
}

// The site shows its own names in the language of the person, so the diary keeps them in Russian.
// Any other name stays the way it was written.
const named = (names) => (name) =>
  Object.keys(names).find((own) => names[own].test(fold(name.toLowerCase()).trim())) ?? null

const partIn = named({
  'Суставная разминка': /^буын\S* кыздыру$/,
  Разминка:
    /^(?:жалпы |бастапкы )?(?:жаттыгу\S* )?(?:алдында(?:гы)? )?(?:(?:дене\S*|бой\S*) )?(?:кыздыру|бой\S* жазу)(?: жасау| жаттыгулары)?$/,
  Заминка:
    /^(?:сонгы |корытынды )?(?:жаттыгу\S* )?(?:(?:сонында|аягында|кейин)(?:гы|ги)? )?(?:созылу|(?:бой|дене|булшыкет)\S* созу)(?: жасау| жаттыгулары)?$/,
  Кардио: /^кардио(?: жаттыгу\S*)?$/,
  Бег: /^жугиру$/,
  Ходьба: /^(?:жаяу )?(?:журу|журис|серуен(?:деу)?)$/,
  Плавание: /^жузу$/,
  Велосипед: /^велосипед (?:айдау|тебу)$/,
  Скакалка: /^(?:секирт\S*|секиргиш\S*|скакалка\S*|аркан\S*)(?: секиру)?$/,
})
const numbered = (name, find) => {
  const [, base, number = ''] = /^(.+?)(\s+(?:\d+|[АБВABC]))?$/su.exec(name)
  const own = find(base)
  return own && own + number
}
const MOVES = [
  [/жугир/, 'Бег'],
  [/журу|журис|серуен/, 'Ходьба'],
  [/секир/, 'Скакалка'],
  [/жузу/, 'Плавание'],
  [/^/, 'Кардио'],
]
// { name, detail }: "Жеңіл созылу" is «Заминка», `detail` says that the plan has more words for it.
export function russianPart(name) {
  const own = numbered(name, partIn)
  if (own) return { name: own, detail: false }
  const kind = kazakhPart(name)?.kind
  if (!kind) return null
  const moves = () => MOVES.find(([words]) => words.test(fold(name.toLowerCase())))[1]
  return { name: { warm: 'Разминка', cool: 'Заминка' }[kind] ?? moves(), detail: true }
}

const AMOUNTS = [
  [/(?:ар(?:бир)?\s+(?:бир\s+)?|бир\s+)аяк\p{L}*/giu, 'на ногу'],
  [/(?:ар(?:бир)?\s+(?:бир\s+)?|бир\s+)кол\p{L}*/giu, 'на руку'],
  [/(?:ар(?:бир)?\s+(?:бир\s+)?|бир\s+)(?:жак|тарап|буй)\p{L}*/giu, 'на сторону'],
  [every(FAILURE), 'до отказа'],
  [/кадам\p{L}*/giu, 'шагов'],
]
// "3 × 10 әр аяққа" is "3 × 10 на ногу".
export const russianAmount = (volume) =>
  AMOUNTS.reduce((now, [words, russian]) => change(now, words, () => russian), volume)
// "Демалыс 60 секунд", "60 секунд демалыс", "әр аяққа". A note with other words stays whole, in one language.
export function russianNote(note) {
  const amount = russianAmount(note.trim())
  if (/^на (?:ногу|руку|сторону)$/.test(amount)) return amount
  const [, before, after] =
    /^(?:демалыс|узилис|тыныгу)[\s:–—-]*(\d[\d\s–—-]*(?:сек|мин))\p{L}*[.]?$|^(\d[\d\s–—-]*(?:сек|мин))\p{L}*\s+(?:демалыс|узилис|тыныгу)[.]?$/iu.exec(
      fold(note.trim()),
    ) ?? []
  const time = before ?? after
  return time ? 'Отдых ' + time : note
}

const titleIn = named({
  'Силовая тренировка': /^куш(?:тик)? жаттыгу\S*$/,
  'Полная тренировка': /^толык жаттыгу$/,
  Тренировка: /^(?:жаттыгу|тренировка)$/,
  'Верх и низ': /^жогаргы жане томенги (?:дене|болик)$/,
  'Всё тело': /^(?:букил|толык|барлык) дене(?: жаттыгу\S*)?$|^все тело$/,
  Верх: /^(?:дененин )?(?:жогаргы|устинги) (?:дене|болик|болиги|жагы)(?: куни| жаттыгу\S*)?$|^верх$/,
  Низ: /^(?:дененин )?(?:томенги|астынгы) (?:дене|болик|болиги|жагы)(?: куни| жаттыгу\S*)?$|^низ$/,
  Грудь: /^(?:кеуде|тос|грудь)(?: куни| жаттыгу\S*)?$/,
  Спина: /^(?:арка|спина)(?: куни| жаттыгу\S*)?$/,
  Плечи: /^(?:иык|иыктар|плечи)(?: куни| жаттыгу\S*)?$/,
  Руки: /^(?:кол|колдар|руки)(?: куни| жаттыгу\S*)?$/,
  Бицепс: /^бицепс$/,
  Трицепс: /^трицепс$/,
  Ноги: /^(?:аяк|аяктар|ноги)(?: куни| жаттыгу\S*)?$/,
  Ягодицы: /^(?:боксе|жамбас|ягодицы)$/,
  Пресс: /^(?:иш|пресс|иш пресс?и|иш булшыкет\S*)(?: жаттыгу\S*)?$/,
  Жим: /^итеру(?: куни| жаттыгу\S*)?$|^жим$/,
  Тяга: /^тарту(?: куни| жаттыгу\S*)?$|^тяга$/,
  Дома: /^(?:уйде|уйдеги жаттыгу|уй жаттыгуы|дома)$/,
  Кардио: /^кардио(?: куни| жаттыгу\S*)?$/,
  Бег: /^(?:жугиру|бег)$/,
  Ходьба: /^(?:жаяу журу|ходьба)$/,
  Плавание: /^жузу$/,
  Растяжка: /^созылу(?: куни| жаттыгу\S*)?$/,
  Баланс: /^(?:тепе.?тендик|баланс)$/,
})
const small = (s) => s[0].toLowerCase() + s.slice(1)
// "Аяқ және бөксе" is "Ноги и ягодицы". A title with a word the site does not know stays as it is.
export function trainingName(name) {
  const [, title, bracket = ''] = /^(.*?)(\s*\([^()]*\))?$/su.exec(name.trim())
  const whole = title && numbered(title, titleIn)
  if (whole) return exercise(whole) === exercise(title) ? name : whole + bracket
  const pieces = title.split(/(\s+(?:және|жане|мен|пен|бен|и|and)\s+|\s*[,/+&]\s*)/iu)
  const titles = pieces.map((piece, i) => {
    if (i % 2) return /\s(?:және|жане|мен|пен|бен)\s/iu.test(piece) ? ' и ' : piece
    const title = piece && numbered(piece, titleIn)
    return title && (i ? small(title) : title)
  })
  // The person's own Russian words stay the way they are.
  const changed = titles.some((title, i) => title && exercise(title) !== exercise(pieces[i]))
  return changed && titles.every(Boolean) ? titles.join('') + bracket : name
}
