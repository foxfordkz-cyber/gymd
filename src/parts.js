// Warm-up, cardio and cool-down: the parts of a training that are measured in minutes. A part keeps
// `sets` and `reps` of 1, so a page from before this file can still open the plan.
import { catalog, findExercise, isMachine } from './catalog.js'
import { LONGEST, lasting } from './day.js'
import { kazakhPart } from './kazakh.js'
import { sameExercise } from './lifting.js'
import { evenClock } from './times.js'

export const PARTS = { warm: 'Разминка', cardio: 'Кардио', cool: 'Заминка' }
export const MAX_PARTS = 10
// The lines below one heading, "Разминка:" and its moves.
const MAX_ITEMS = 30
const USUAL = { warm: 10, cardio: 20, cool: 5 }

const shown = (n) => String(Math.round(n * 10) / 10).replace('.', ',')
const inMinutes = (n) => shown(n) + ' мин'
export const makePart = (kind, name, { minutes, volume, note } = {}) => ({
  name,
  sets: 1,
  reps: 1,
  part: kind,
  ...(minutes && { minutes }),
  ...((volume || minutes) && { volume: volume || inMinutes(minutes) }),
  ...(note && { note }),
})
// New minutes replace the words that the plan had for them.
export const withMinutes = (part, minutes) => ({ ...part, minutes, volume: inMinutes(minutes) })
export const partAmount = ({ volume, minutes }) => volume || (minutes ? inMinutes(minutes) : '')

export const exercises = (lifts) => lifts.filter((l) => !l.part)
const small = (s) => s[0].toLowerCase() + s.slice(1)
const large = (s) =>
  s && s[0].toUpperCase() + (s === s.toUpperCase() ? s.slice(1).toLowerCase() : s.slice(1))
// "Разминка 10 мин, кардио 20 мин"
export const partsLine = (lifts) =>
  lifts
    .filter((l) => l.part)
    .map((l, i) => [i ? small(l.name) : l.name, partAmount(l)].filter(Boolean).join(' '))
    .join(', ')

// Records of a day are found by their names, so a name stands in a training once.
function unique(lifts, part) {
  let { name } = part
  for (let i = 2; lifts.some((l) => sameExercise(l.name, name)); i++) name = part.name + ' ' + i
  return name === part.name ? part : { ...part, name }
}
export const append = (lifts, part) => lifts.push(unique(lifts, part))
const insert = (list, at, ...rows) => [...list.slice(0, at), ...rows, ...list.slice(at)]
// A warm-up goes first, a cool-down last, cardio after the exercises.
export function addPart(lifts, part) {
  let at = part.part === 'warm' ? 0 : lifts.length
  if (part.part === 'warm') while (lifts[at]?.part === 'warm') at++
  if (part.part === 'cardio') while (lifts[at - 1]?.part === 'cool') at--
  return insert(lifts, at, unique(lifts, part))
}
export const usualPart = (kind) => makePart(kind, PARTS[kind], { minutes: USUAL[kind] })
// "Беговая дорожка" chosen from the list of exercises goes into a planned day as cardio with minutes.
export function partNamed(name) {
  const item = findExercise(name)
  // A skipping rope is counted in sets.
  const kind = !item ? kindOf(name) : isMachine(item) && 'cardio'
  return kind && makePart(kind, name, { minutes: isMachine(item) ? item.aim[1] / 60 : USUAL[kind] })
}
// A planned run as one set for the countdown. "Бег 5 км" has no minutes, there the usual ones stand.
export function asLift({ name, part, minutes = USUAL[part], volume, note }) {
  const reps = Math.min(LONGEST, Math.round(minutes * 60))
  return { name, sets: 1, reps, sec: true, volume, note }
}
const lastWarm = (lifts) => lifts.findLastIndex((l) => l.part === 'warm')
// A new exercise stands before the cardio and the cool-down.
export function addExercise(lifts, lift) {
  const last = lifts.findLastIndex((l) => !l.part)
  return insert(lifts, (last < 0 ? lastWarm(lifts) : last) + 1, lift)
}
// What a planned day asks for. Football has no exercises, its own name stands for it.
export function namesOf({ name, lifts }) {
  const names = lifts.map((l) => l.name)
  if (exercises(lifts).length || (lifts.length && kindOf(name))) return names
  return insert(names, lastWarm(lifts) + 1, name)
}

const END = '(?!\\p{L})'
// "Суставная разминка", "лёгкое кардио"
const HOW = '(?:\\p{L}+(?:ая|ое|ый|ий|ой|ие|ые)\\s+)?'
const starting = (words) => new RegExp(`^${HOW}(?:${words})`, 'iu')
const SURE = {
  warm: starting(
    'разминк\\p{L}*|разогрев\\p{L}*|warm[\\s-]?ups?' +
      END +
      '|warming up|(?:дене |бой )?қыздыр\\p{L}*|бой жаз\\p{L}*',
  ),
  cool: starting(
    'заминк\\p{L}*|растяжк\\p{L}*|стретчинг\\p{L}*|cool[\\s-]?downs?' +
      END +
      '|stretch(?:ing|es)?' +
      END +
      '|созыл\\p{L}*|бой созу',
  ),
  cardio: starting('кардио\\p{L}*|cardio' + END),
}
const LIKELY = {
  warm: starting('суставн\\p{L}* гимнастик\\p{L}*|гимнастик\\p{L}* для суставов|mobility' + END),
  cardio: starting(
    [
      'бег' + END,
      'бега' + END,
      'пробежк\\p{L}*',
      '(?:бегов\\p{L}* )?дорожк\\p{L}*',
      'ходьб\\p{L}*',
      'эллипс\\p{L}*',
      'эллиптич\\p{L}*',
      'орбитрек\\p{L}*',
      'вело(?:тренаж|эргометр|прогулк|сипед)\\p{L}*',
      'сайкл\\p{L}*',
      'степпер\\p{L}*',
      '(?:степ-)?аэробик\\p{L}*',
      'гребл\\p{L}*',
      'гребн\\p{L}* тренаж\\p{L}*',
      '(?:прыжки (?:на|со|через) )?скакалк\\p{L}*',
      'плавани\\p{L}*',
      'жүгір\\p{L}*',
      'жүру' + END,
      ...['run(?:ning)?', 'jog(?:ging)?', '(?:incline |brisk )?walk(?:ing)?', 'treadmill'],
      ...['elliptical', '(?:stationary |exercise |air )?bike', 'cycling', 'rowing', 'rower'],
      ...['jump rope', 'jumping rope', 'stair ?(?:master|climber|mill)', 'swimming', 'hiit', 'liss'],
    ]
      .map((word) => (/^[a-z(]/.test(word) && !/\\p/.test(word) ? word + END : word))
      .join('|'),
  ),
}
const CARRIED = /^\p{L}*\s*ходьб\p{L}*\s+(?:выпад|фермер|с гир|с гантел|с вес)/iu

// Which part of a training a line begins with: { kind, sure, word } or null. "Бег" is only likely.
function sortOf(line) {
  const kazakh = kazakhPart(line)
  if (kazakh) {
    const known = !kazakh.sure && findExercise(line)
    return known && !known.cardio ? null : kazakh
  }
  const lively = /^динамическ\p{L}* растяжк\p{L}*/iu.exec(line)
  if (lively) return { kind: 'warm', sure: true, word: lively[0] }
  for (const [list, sure] of [
    [SURE, true],
    [LIKELY, false],
  ])
    for (const kind of Object.keys(list)) {
      const word = list[kind].exec(line)?.[0]
      if (!word) continue
      const known = !sure && findExercise(line)
      return CARRIED.test(line) || (known && !known.cardio) ? null : { kind, sure, word }
    }
  return null
}
// The diary asks for the same few names again and again. The patterns above take a phone long to prepare,
// so the names of the catalogue go without them.
const kinds = new Map(catalog.map(({ name, cardio }) => [name, cardio ? 'cardio' : null]))
export function kindOf(name) {
  const line = name.trim()
  if (kinds.has(line)) return kinds.get(line)
  const kind = sortOf(line)?.kind ?? null
  if (kinds.size < 2000) kinds.set(line, kind)
  return kind
}
// A record without sets, repetitions and weight is a part when the plan or its name says so. Whatever has
// sets counts as an exercise, also a run with the countdown. `planned` is the line of the plan with this name.
export const partOfEntry = (e, planned) =>
  e.setsData || e.sets || e.reps || e.kg != null ? null : (planned?.part ?? kindOf(e.name ?? ''))

const NUMBER = '\\d{1,6}(?:[.,]\\d{1,6})?'
const SPAN =
  `(${NUMBER})(?:\\s*[-–—]\\s*(${NUMBER}))?[\\s-]*` +
  // "5:30 мин/км" is a pace.
  `(мин|min|час(?!т)|са[ғг]ат|hour|ч${END}|h${END})\\p{L}*(?!\\p{L}|\\s*/\\s*(?:км|km))\\.?`
const TIME = new RegExp(SPAN, 'giu')
// Safari before 16.4 has no look-behind, so the signs before a number are looked at here. "30 мин" of
// "5:30 мин" is no time of its own.
function timesIn(line) {
  const list = []
  const next = new RegExp(TIME)
  for (let time; (time = next.exec(line));) {
    if (/\d:?$/.test(line.slice(0, time.index))) {
      next.lastIndex = time.index + 1
      continue
    }
    const [about] = /[~≈]?\s*$/.exec(line.slice(0, time.index))
    time.index -= about.length
    time[0] = about + time[0]
    list.push(time)
  }
  return list
}
const ROUNDS = new RegExp(
  '(\\d{1,6})\\s*(?:[xх×*]|(?:подход|сет|раунд|круг)\\p{L}*|sets?|rounds?)[\\s,:–—-]*' +
    `(?:(?:по|of|на|[xх×])\\s*)?${SPAN}`,
  'iu',
)
const WAY = new RegExp(
  `(${NUMBER})(?:\\s*[-–—]\\s*(${NUMBER}))?\\s*(?:км|km|километр\\p{L}*)(?![\\p{L}/])`,
  'iu',
)
const value = (s) => Number(s.replace(',', '.'))
const range = (from, to, scale = 1) =>
  shown(value(from) * scale) + (to ? '–' + shown(value(to) * scale) : '')

// "5–7 минут", "1x10 мин", "3 км" with the place in the line. The smaller number of a range counts.
function readTime(line) {
  const found = ROUNDS.exec(line)
  const spans = found ? [found] : timesIn(line)
  const way = !spans.length && WAY.exec(line)
  if (way)
    return { at: way.index, end: way.index + way[0].length, volume: range(way[1], way[2]) + ' км' }
  const times = spans.map((time) => {
    const [from, to, unit] = time.slice(found ? 2 : 1)
    const scale = /^(?:[чh]|са)/i.test(unit) ? 60 : 1
    const rounds = found ? Number(found[1]) : 0
    const each = value(from) * scale
    return {
      at: time.index,
      end: time.index + time[0].length,
      rounds,
      each,
      minutes: Math.round(each * (rounds || 1) * 10) / 10,
      volume: (rounds > 1 ? rounds + ' × ' : '') + range(from, to, scale) + ' мин',
    }
  })
  // "1 мин бег, 1 мин ходьба, 20 минут": the longest is the whole time. Short turns alone tell nothing.
  const time = times.reduce((a, b) => (a && a.minutes >= b.minutes ? a : b), null)
  if (!time || (times.length > 1 && time.minutes < 5)) return null
  return time.minutes > 0 && time.minutes <= 1440 ? time : null
}
const even = (line) =>
  evenClock(line, (n) => shown(n / 60) + ' мин')
    .replace(/(?:^|\s)(?:от|from)\s+(\d{1,6})\s+(?:до|to)\s+(?=\d)/giu, ' $1–')
    .replace(/жарты са[ғг]ат\p{L}*/giu, inMinutes(30))
    .replace(
      /(\d{1,6})\s*(?:час\p{L}*|са[ғг]ат\p{L}*|ч\.?|h)\s*(\d{1,6})\s*(?:мин|min)\p{L}*/giu,
      (_, h, m) => `${h * 60 + +m} мин`,
    )
    // "1:30 ч"
    .replace(/(\d{1,6}):([0-5]\d)\s*(?:ч|h)(?:ас|our)?\p{L}*/giu, (_, h, m) => `${h * 60 + +m} мин`)
    // "5 мин x 3"
    .replace(
      /(\d{1,6}(?:[.,]\d{1,6})?)\s*(?:мин|min)\p{L}*\.?\s*[xх×*]\s*(\d{1,2})(?!\d)/giu,
      '$2x$1 мин',
    )
    .trim()

const MAX_NOTE = 500
const cut = (s, max) => (s.length > max ? s.slice(0, max - 1).replace(/[\s,.;]+\S*$/, '') + '…' : s)
const tidy = (s) =>
  s
    .trim()
    .replace(/(^|[\s,(])1\s*(?:подход\p{L}*|сет\p{L}*|sets?|жиын\p{L}*)(?!\p{L})/giu, '$1')
    .replace(/\(\s*\)/g, '')
    .replace(/^\(([^()]*)\)$/, '$1')
    .replace(/^[\s\-–—:;,.|/)]+|[\s\-–—:;,.|/(]+$/g, '')
    // A bracket whose other half stayed with the minutes.
    .replace(/^([^()]*)\)/, '$1')
    .replace(/\(([^()]*)$/, '$1')
    .replace(/\s+/g, ' ')
    .trim()
// "20 минут ходьбы в гору" leaves "ходьбы в гору" for the note.
const CASES = { ходьбы: 'ходьба', растяжки: 'растяжка', бега: 'бег', разминки: 'разминка', йоги: 'йога' }
const named = (line) =>
  line.replace(/^[а-яё]+/i, (word) => (Object.hasOwn(CASES, word) ? CASES[word] : word))
const notes = (list) =>
  cut(
    list
      .map(tidy)
      .filter(Boolean)
      .map((line) => large(named(line)))
      .join('. '),
    MAX_NOTE,
  )
// The colon inside "5:30" separates nothing, a pace begins the note.
const SEPARATOR = /\s*(?:[(,;|:]|\s[-–—]+\s|[-–—]\s|\.\s)|\s(?=\d{1,6}:\d\d\s*(?:мин|min)\p{L}*\s*\/)/giu
const gaps = (text) =>
  [...text.matchAll(SEPARATOR)].filter(
    ({ 0: sign, index }) =>
      sign !== ':' || !/\d$/.test(text.slice(0, index)) || !/^\d/.test(text.slice(index + 1)),
  )
const cutUp = (text) => {
  let from = 0
  const pieces = gaps(text).map((gap) => {
    const piece = text.slice(from, gap.index)
    from = gap.index + gap[0].length
    return piece
  })
  return [...pieces, text.slice(from)]
}
const LINK = /\s+(?:до|около|примерно|минимум|по|на|в течение|for|about|~)$/iu
const PLAIN = [
  [/^warm(?:[\s-]?ups?|ing up)$/i, PARTS.warm],
  [/^cool[\s-]?downs?$/i, PARTS.cool],
  [/^stretching$/i, 'Растяжка'],
  [/^cardio$/i, PARTS.cardio],
]
// "Время: 40 минут" is about the whole training, "Разминка перед каждой тренировкой" about the whole plan.
const ABOUT =
  /^(?:общее |общая |примерное |total |жалпы |жатты[ғг]у )?(?:время|длительность|продолжительность|duration|time|уа[қк]ыт\p{L}*|[ұу]за[қк]ты[ғг]\p{L}*)(?!\p{L})/iu
const ALWAYS = new RegExp(
  '(?:кажд|всех|всеми|люб)\\p{L}*\\s+(?:\\p{L}+\\s+)?(?:трениров|треньк|заняти)|раз\\p{L}*\\s+в\\s+неделю' +
    '|(?:every|each)\\s+(?:workout|training|session)|times\\s+(?:a|per)\\s+week' +
    '|(?:[әа]р(?:б[іи]р)?|барлы[қк])\\s+жатты[ғг]у|аптасына\\s+\\d{1,6}(?:\\s*[-–—]\\s*\\d{1,6})?\\s+(?:рет|к[үу]н)',
  'iu',
)
export const isGeneral = (line) => ABOUT.test(line) || ALWAYS.test(line)
const NONE = /[:–—-]\s*(?:нет|не нужн\p{L}*|без не[её]|жо[қк]|керек емес|none|no)[.\s]*$/iu
// The line a part was read from, for the days on which it is only a thing to do.
const said = new WeakMap()
const STEPS = /шаг|steps?(?!\p{L})|\d\s*[қк]адам/iu

// "Кардио 1:30" may be an hour and a half or ninety seconds. The words stay, the minutes are left open.
function readClock(line) {
  const found = /\p{L}([\s:–—-]+)(\d{1,3}:[0-5]\d)$/u.exec(line)
  if (!found) return null
  const at = found.index + found[0].length - found[1].length - found[2].length
  if (/(?:^|\s)(?:в|at|с)$/iu.test(line.slice(0, at))) return null
  return { at, end: line.length, volume: found[2], open: true }
}
// "20 минут на дорожке", "15 min on the bike": the machine stands behind its time.
function onMachine(source, lift) {
  const line = even(source)
  const time = readTime(line)
  if (lift || !time?.minutes || /[\p{L}\d]/u.test(line.slice(0, time.at)) || ALWAYS.test(line))
    return null
  const [, words] = /^\s*(?:на|в|on|in)\s+(?:the\s+)?(.+)$/iu.exec(line.slice(time.end)) ?? []
  const [name, ...more] = cutUp(words ?? '')
  const item = name.split(' ').length <= 3 && findExercise(name)
  if (!item || !isMachine(item)) return null
  const part = makePart('cardio', item.name, { ...time, note: notes(more) })
  said.set(part, source.trim())
  return { part, sure: false, timed: true, heading: false }
}

// One line about a warm-up, cardio or a cool-down: { part, sure, timed, heading } or null. `lift` is
// what the same line says as an exercise: "Скакалка 3x100" stays an exercise.
export const readPart = (source, lift) => readNamed(source, lift) ?? onMachine(source, lift)
function readNamed(source, lift) {
  const line = even(source)
  const time = readTime(line) ?? readClock(line)
  const leads = !!time && !/[\p{L}\d]/u.test(line.slice(0, time.at))
  const body = leads ? tidy(line.slice(time.end)) : line
  const sort = sortOf(body)
  if (!sort || ALWAYS.test(line) || NONE.test(line) || (!time && STEPS.test(line))) return null
  const { kind, sure, word } = sort
  const before = leads ? body : line.slice(0, time?.at)
  const after = leads || !time ? '' : line.slice(time.end)
  // "Разминка: приседания 2x10, махи 2x15" lists the warm-up itself.
  const listed = sure && (/^\s*[:(]/.test(body.slice(word.length)) || /^\s*\)?\s*[:(]/.test(after))
  if (lift && !listed) {
    const own = time?.rounds || lift.sets === 1
    // "Беговая дорожка 3x5 мин" are three sets, but half an hour is not a set.
    if (!time?.minutes || !own || (time.rounds > 1 && !sure && time.each < 17)) return null
  }
  const [gap] = gaps(before)
  const head = tidy(gap ? before.slice(0, gap.index) : before).replace(LINK, '')
  const more = gap ? before.slice(gap.index + gap[0].length) : ''
  const bare = sure && tidy(before) === word.trim() && !tidy(after)
  // "Разминка", "Разминка:" and "Разминка (5 минут)" have their words in the lines below.
  const heading = /:\s*$/.test(line) || (bare && (!time || /\(\s*$/.test(before)))
  // Without a time only a short line is a part. A sentence is advice.
  if (!time && !listed && !heading && (head.split(' ').length > 5 || more || /[.!?]$|\d/.test(line)))
    return null
  const short = head.length <= 40 && head.split(' ').length <= 5
  // "10 минут разминка на дорожке"
  const rest = /^(?:разминк|заминк|кардио|warm|cool|cardio)|[қк]ызды|созыл/i.test(word)
    ? head.slice(word.length)
    : head
  // "20 минут жүгіру" names the run, "20 минут бега" has it in another case.
  const [name, extra] = leads
    ? kind === 'cardio' && short && kazakhPart(head)
      ? [large(head), '']
      : [PARTS[kind], rest]
    : short
      ? [large(head), '']
      : [large(word), head.slice(word.length)]
  // English names become the Russian ones of the catalogue, as they do for exercises.
  const machine = kind === 'cardio' && !/[а-яё]/i.test(name) && findExercise(name)
  const usual = PLAIN.find(([pattern]) => pattern.test(name))?.[1] ?? (machine ? machine.name : name)
  const note = notes([extra, more, after])
  const part = makePart(kind, usual, { ...time, note })
  said.set(part, source.trim())
  return { part, sure, timed: !!time && !time.open, heading }
}

const AMOUNT =
  /^[~≈]?\s*\d{1,6}(?:[.,]\d{1,6})?(?:\s*[-–—]\s*\d{1,6})?\s*(?:мин|min|км|km|час|hour)\p{L}*\.?$/iu

// "Ноги + кардио 20 минут" is a training called "Ноги" that has cardio.
export function partsIn(title) {
  const pieces = title
    .split(
      /\s*[;,+](?!\d)\s*(?![^(]*\))|\s+(?:и|and|ж[әа]не|мен|пен|бен)\s+(?=кардио|разминк|заминк|растяжк|cardio|stretch|[қк]ызды|созыл|ж[үу]г[іи]р)/iu,
    )
    // "Лёгкий бег 5 км, 30 минут" is one thing.
    .reduce((all, piece) => {
      if (AMOUNT.test(piece) && all.length && kindOf(all.at(-1))) all.push(all.pop() + ', ' + piece)
      else all.push(piece)
      return all
    }, [])
    .map((piece) => ({ piece, found: readPart(piece) }))
  const parts = pieces.filter(({ found }) => found?.timed).map(({ found }) => found.part)
  const name = pieces.filter(({ found }) => !found?.timed).map(({ piece }) => piece)
  return parts.length ? { name: name.join(', ') || parts[0].name, parts } : null
}

// "Разминка | 10 мин" and "Ноги | Кардио | 1 | 20 мин" in a table: the line and what stands before it.
export function partRow(row, read) {
  const at = row.findIndex((c) => kindOf(c))
  if (at < 0 || row.some((c) => !kindOf(c) && read(c)?.sets > 1)) return null
  const [name, ...more] = row.slice(at)
  const about = more
    .join(', ')
    .replace(/^(\d{1,6})\s*,\s*(?=\d{1,6}(?:[.,]\d{1,6})?[^,\d]*(?:мин|min|са[ғг]ат))/i, '$1x')
  const line = about ? name + ': ' + about : name
  const before = row.slice(0, at).filter((c) => /\p{L}{2}/u.test(c))
  return readPart(line, read(line)) && { line, before: before.join(', ') }
}

// "Основная часть (40 минут):" ends a warm-up. It is understood, so it is not a lost line.
const BODY = new RegExp(
  '^(?:(?:основн|главн|силов|рабоч)\\p{L}*(?:\\s+(?:част|блок|трениров|работ|комплекс)\\p{L}*)?' +
    '|упражнения|(?:main|strength|working)(?:\\s+(?:part|block|workout|sets|training))?|exercises' +
    '|нег[іи]зг[іи](?:\\s+\\p{L}+)?|к[үу]ш(?:\\s+\\p{L}+)?|жатты[ғг]улар)' +
    `\\s*(?:\\([^()]*\\))?\\s*[:–—-]?\\s*(?:[~≈]?\\s*${SPAN})?\\s*[:.]?$`,
  'iu',
)
const LIGHTLY = /без вес|пуст|лёгк|легк|разминоч|салма[қк]сыз|бос |же[ңн][іи]л|bodyweight|empty|light/i

// "Кардио:" gives one part for every line below it that names a machine or a time.
function machines(own, lines) {
  const list = []
  for (const { line, time, lift } of lines) {
    const found = readNamed(line)
    if (!time && !lift && (!found || (own.minutes && lines.length > 1))) {
      const row = list.at(-1) ?? own
      row.note = notes([row.note ?? '', line])
      continue
    }
    const text = even(line)
    const head = tidy(cutUp(lift && !time ? lift.name : text.slice(0, time?.at))[0])
    const name = /\p{L}{3}/u.test(head) ? large(cut(head, 120)) : PARTS.cardio
    const note = time ? notes([text.slice(time.end)]) : lift?.note
    const volume = lift && !time ? (lift.volume ?? `${lift.sets} × ${lasting(lift.reps)}`) : time?.volume
    list.push(found?.part ?? makePart('cardio', name, { minutes: time?.minutes, volume, note }))
  }
  if (!list.length) return null
  // "Кардио (20 минут):" with one machine below.
  if (list.length === 1 && !list[0].volume && own.volume)
    list[0] = { ...list[0], minutes: own.minutes, volume: own.volume }
  if (own.note) list[0] = { ...list[0], note: notes([own.note, list[0].note ?? '']) }
  return list
}

// What a heading and the lines below it mean together.
function build({ part, sure, items }, withSets = true) {
  if (!items.length) return [part]
  let own = { ...part }
  const lines = []
  for (const item of items) {
    if (item.lift && !withSets) continue
    const time = readTime(even(item.line))
    // "Время: 20 минут" below the heading tells how long this part takes.
    if (ABOUT.test(item.line) && time?.minutes)
      own = { ...own, minutes: time.minutes, volume: time.volume }
    else lines.push({ ...item, time })
  }
  const list = part.part === 'cardio' && sure && machines({ ...own }, lines)
  if (list) return list
  const timed = own.volume ? [] : lines.filter((l) => l.time?.minutes)
  const minutes = own.minutes ?? timed.reduce((sum, l) => sum + l.time.minutes, 0)
  // The only line gives its words to the note and its time to the part.
  const alone = lines.length === 1 && timed.length === 1 && timed[0]
  const words = lines.map(({ line }) =>
    alone
      ? (tidy(even(line).slice(0, alone.time.at)) + ' ' + even(line).slice(alone.time.end)).replace(
          /\s+\.\s*|\s{2,}(?=\p{Lu})/u,
          '. ',
        )
      : line,
  )
  const volume = own.volume ?? (alone && alone.time.volume)
  return [makePart(own.part, own.name, { minutes, volume, note: notes([own.note ?? '', ...words]) })]
}

// Follows the lines of a plan and keeps a warm-up together with the lines below its heading.
//   home()  the list of the training that the plan talks about now
//   put(s)  takes one piece of a line, read(s) only tells which exercise it is
//   known(s) is the exercise that a line without numbers names
//   skip(s) shows a line to the person as not understood
export function follow({ home, put, read, skip, known }) {
  let now = null
  // Sets that stand inside a warm-up. If the training has no other exercises, they were not a warm-up.
  const unsure = []

  function end(broken = false) {
    if (!now) return
    const section = now
    now = null
    const { lifts } = section
    const sets = section.part.part === 'cardio' ? [] : section.items.flatMap((item) => item.lift ?? [])
    const built = build(section, !broken)
    const at = lifts.indexOf(section.part)
    lifts.splice(at, 1)
    built.forEach((part, i) => lifts.splice(at + i, 0, unique(lifts, part)))
    if (broken) lifts.splice(at + built.length, 0, ...fresh(lifts, sets))
    else if (sets.length) unsure.push({ section, sets, part: lifts[at] })
  }
  const fresh = (lifts, sets) => sets.filter((s) => !lifts.some((l) => sameExercise(l.name, s.name)))

  // Does the line belong to the part above it?
  function inside(line, { marker, indent, lift }, found) {
    const deeper = (marker && marker !== now.marker) || indent > now.indent
    const { open, soft, items } = now
    if (/ккал|kcal/i.test(line) || (STEPS.test(line) && !lift && /\d{3}/.test(line))) return false
    // "1. Разминка" with its own list, and then "2. Баланс".
    if (marker && marker === now.marker && indent <= now.indent && items.length && marker !== now.last)
      return false
    if (found?.sure && !deeper && !(open && found.part.part === now.part.part)) return false
    // "Растяжка груди 2×30 сек" below "Заминка"
    const stretch = !!lift?.sec && !!sortOf(line)
    if (
      soft &&
      ((lift && !stretch) ||
        !(items.length ? marker && marker === now.last : marker || found || readTime(line)))
    )
      return false
    if (lift) {
      if (!open && !deeper) return false
      const item = findExercise(lift.name)
      const strange = !item || item.cardio
      if (now.part.part === 'cardio' && now.sure) return !!lift.sec && strange
      return stretch || (lift.sets < 3 && (strange || LIGHTLY.test(line)))
    }
    if (deeper) return true
    // "Разминка 10 минут" and then "Приседания" without numbers: that is the next exercise.
    if (known(line) || (!found && findExercise(line)?.cardio)) return false
    const words = !readTime(line) && (!found || found.part.part === now.part.part)
    return open || (words && !(marker && marker === now.marker))
  }

  function take(line, place) {
    const { marker, indent, lift, bold } = place
    const found = readPart(line, lift)
    const body = !lift && BODY.test(line)
    if (now && !body && inside(line, place, found)) {
      if (now.items.length >= MAX_ITEMS) {
        skip(line)
        return true
      }
      now.items.push({ line, lift: lift ?? (now.part.part === 'cardio' ? null : known(line)) })
      now.last = marker
      now.soft = false
      return true
    }
    end(!!lift && !!now && !now.soft)
    if (body) {
      const more = /\(([^()]*)\)/.exec(line)?.[1]
      if (more && !readTime(more)) skip(line)
      return true
    }
    if (!found) {
      // "Разминка 10 минут, приседания 4x12, кардио 20 минут" in one line.
      const pieces = lift ? line.split(/\s*[;,](?!\d)\s*/) : []
      if (pieces.length < 2 || !pieces.some((p) => readPart(p, read(p))?.timed)) return false
      for (const piece of pieces) if (piece && !put(piece)) skip(piece)
      return true
    }
    const { part, sure, heading } = found
    const lifts = home()
    lifts.push(part)
    const colon = bold || /:\s*$/.test(line)
    now = { part, sure, lifts, marker, indent, open: heading, colon, items: [] }
    return true
  }

  return {
    take,
    end: () => end(),
    // An empty line. Below "Разминка:" or a heading in bold it only separates the heading from its list.
    gap() {
      if (now && (now.items.length || !now.colon)) now.soft = true
    },
    // The plan has been read to its end.
    settle(days) {
      end()
      for (const { section, sets, part } of unsure) {
        const day = days.find((d) => d.lifts.includes(part))
        if (!day || exercises(day.lifts).length) continue
        const [own] = build(section, false)
        day.lifts.splice(
          day.lifts.indexOf(part),
          1,
          { ...own, name: part.name },
          ...fresh(day.lifts, sets),
        )
      }
    },
  }
}

// The words of a part for a day that has no training: there it is a thing to tick off.
export const partText = (part) =>
  said.get(part)?.slice(0, 120) ??
  cut([part.name, partAmount(part)].filter(Boolean).join(' ') + (part.note ? ': ' + part.note : ''), 120)

// The same training named on several days keeps one of its equal parts.
export function moveParts(from, to) {
  const same = (a) => (b) => a.part === b.part && partText(a) === partText(b)
  for (const part of from) if (part.part && !to.some(same(part))) to.push(unique(to, part))
}

// Claude counts a run as one long set. In a plan it is a part with minutes, like everywhere else.
const TWO_MINUTES = 120
function fromLift(lift) {
  const kind = lift.sec && !lift.part && lift.sets === 1 && lift.reps >= TWO_MINUTES && kindOf(lift.name)
  return kind ? makePart(kind, lift.name, { minutes: lift.reps / 60, note: lift.note }) : lift
}
// Claude answers with trainings and things next to them. A warm-up on a day of training belongs to it.
export function joinThings({ days, things, ...answer }) {
  const rows = days.map((d) => ({ ...d, lifts: d.lifts.map(fromLift) }))
  const left = []
  for (const thing of things) {
    const found = readPart(thing.name)
    if (!found) {
      left.push(thing)
      continue
    }
    for (const row of [...rows]) {
      const on = row.days.filter((d) => thing.days.includes(d))
      if (!on.length) continue
      const lifts = addPart(row.lifts, found.part)
      if (on.length === row.days.length) row.lifts = lifts
      else {
        // Only some days of this training have the part.
        row.days = row.days.filter((d) => !on.includes(d))
        rows.splice(rows.indexOf(row) + 1, 0, { ...row, days: on, lifts })
      }
    }
    const free = thing.days.filter((d) => !rows.some((r) => r.days.includes(d)))
    if (free.length) left.push({ ...thing, days: free })
  }
  return { ...answer, days: rows, things: left }
}
