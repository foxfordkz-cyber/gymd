// Reads a weekly plan written by a person or by any AI, and writes the request for such a plan.
import { catalog, findExercise } from './catalog.js'
import { LONGEST, fmt, lasting, shift } from './day.js'
import { groupNames, plural } from './gym.js'
import { exercise, strengthNames, strengthProgress } from './lifting.js'
import { MAX_LIFTS, dayList, dayNames, plannedDays, shortDays, weekPatch } from './schedule.js'

const WEEKDAYS = [
  'понедельник|пон|пн|monday|mon',
  'вторник|вт|tuesday|tues|tue',
  'среда|ср|wednesday|wed',
  'четверг|чт|thursday|thurs|thu',
  'пятница|пт|friday|fri',
  'суббота|сб|saturday|sat',
  'воскресенье|вс|sunday|sun',
].map((names) => new RegExp(`^(?:${names})(?![a-zа-яё])\\.?`, 'i'))
const NUMBERED = /^(?:день|тренировка|day|workout|training)\s*(?:№\s*)?(?:\d+|[a-zа-я])(?![a-zа-яё])/i
const REST = /^(?:полный |активный )?(?:отдых|выходной|восстановление|rest|off|recovery)/i
// "Полная тренировка (все 21 упражнение)" in a timetable owns the exercises listed below it.
const WHOLE = /полн|основн|вс[её] тело|силов|трениров|full|workout|training/i
const LIGHT =
  /^(?:лёгк|легк|разгруз|мобильн|растяж|разминк|зарядк|активн|прогулк|light|mobility|active)/i
const PAUSE = /^(?:отдых|пауза|rest)(?![а-яёa-z]).*\d/i
const TIMES = '\\s*[xх×*]\\s*'
const RANGE = '(\\d+)(?:\\s*[-–—]\\s*\\d+)?'
const LOADED = new RegExp(`(\\d+(?:[.,]\\d+)?)\\s*(?:кг|kg)?${TIMES}(\\d+)${TIMES}(\\d+)`, 'i')
const SETS = new RegExp(
  `(\\d+)(?:\\s*[-–—]\\s*\\d+)?${TIMES}(?:по\\s*)?(?:${RANGE}|(макс|max|до отказа|amrap))`,
  'i',
)
const WORDS = new RegExp(
  `(\\d+)(?:\\s*[-–—]\\s*\\d+)?\\s*(?:подход[а-я]*|сет[а-я]*|sets?)[\\s,.:;–—-]*(?:(?:по|of|на|x|х|×)\\s*)?(?:${RANGE}|(макс|max|до отказа|amrap))`,
  'i',
)
const ONLY_SETS = /(\d+)\s*(?:подход[а-я]*|сет[а-я]*|sets?)(?![а-яa-z])/i
// What a number counts, by the words right after it. "40 с" is a time, "10 с гантелями" is not.
const TIME = "(?:сек|sec|мин|min)[а-яa-z]*\\.?|[сs](?![а-яёa-z]|\\s+[а-яёa-z])|''|[′″'\"]"
const COUNTED = {
  time: new RegExp(`^(?:s(?![a-z])|\\s*(?:${TIME}))`, 'i'),
  way: /^\s*(?:км|km|м(?:етр[а-я]*)?|m(?:et(?:er|re)s?)?)(?![а-яёa-z])/i,
  reps: /^\s*(?:повт|раз(?![а-яё])|касан|прыж|шаг|reps?(?![a-z])|times|jumps?|steps?|на (?:кажд[а-я]* )?ног|per leg|each leg)/i,
}
const LASTS = new RegExp(`${RANGE}\\s*(${TIME})`, 'i')
// "40 сек x 3", "1 мин, 3 подхода": the time comes before the sets.
const TIME_FIRST = new RegExp(
  `${RANGE}\\s*(${TIME})\\s*(?:[xх×*]\\s*(\\d+)|[,–—-]?\\s*(\\d+)\\s*(?:подход|сет|sets?|раз))`,
  'i',
)
const WARMUP = /^(?:разминк|заминк|разогрев|растяжк|warm|cool|stretch)/i
const BREAK = /отдых|пауз|перерыв|rest|break/i
const CARDIO = /кардио|cardio|аэробн/i
// Words that sets and repetitions alone would lose: "8–12 на ногу", "до отказа", "60 кг".
const SPECIAL =
  /\d\s*[-–—]\s*\d|сторон|ног[уи]|рук[уи]|кажд|отказ|макс|кг|each|side|leg|arm|max|amrap|kg/i
const LENGTH = /\d+\s*(?:[-–—]\s*\d+\s*)?(?:мин|min|км|km|шаг|step)/i
const within = (n, max) => Math.min(max, Math.max(1, Number(n)))

const plain = (line) =>
  line
    .replace(/<br\s*\/?>/gi, '; ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '')
    .replace(/^[#>\s]+/, '')
    .replace(/[*_`~]+/g, (mark, at, all) =>
      // "3*8" is a multiplication, "**bold**" is not.
      mark === '*' && /\d/.test(all[at - 1] ?? '') && /\d/.test(all[at + 1] ?? '') ? '×' : '',
    )
    .replace(/^\s*(?:[-–—•·▪◦+]|\d+[.)](?!\d)|[a-zа-я]\d[.):])\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim()
const trimmed = (s) =>
  s
    .replace(/^\s*\(([^()]*)\)\s*$/, '$1')
    .replace(/^[\s,]*(?:в\s+)?\d{1,2}[:.]\d{2}(?!\d)/i, '')
    .replace(/\d+(?:[.,]\d+)?\s*(?:кг|kg)(?![а-яa-z])/gi, '')
    .replace(/\(\s*\)/g, '')
    .replace(/^[\s\-–—:;,.|/)]+|[\s\-–—:;,.|/(@]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()

// English names become the Russian ones of the catalogue, so that the diary keeps one history.
function titled(name) {
  const item = findExercise(name)
  if (item && (!/[а-яё]/i.test(name) || exercise(item.name) === exercise(name))) return item.name
  return name[0].toUpperCase() + name.slice(1)
}

const cut = (s, max) => (s.length > max ? s.slice(0, max).replace(/[\s,.;]+\S*$/, '') + '…' : s)
const joined = (...parts) =>
  cut(
    parts
      .filter(Boolean)
      .map((p) => p.replace(/[\s.;,|]+$/, ''))
      .join('. '),
    240,
  )
const inOrder = (s) =>
  s
    .replace(/\s*(?:повт[а-я]*|раза?|reps?)(?![а-яa-z])\.?/gi, '')
    .replace(/(\d)\s*[-–—]\s*(?=\d)/g, '$1–')
    .replace(/(\d|кг|kg)\s*[xх×*]\s*(?=[\dмmпa])/gi, '$1 × ')
    .trim()

// One way to write a time: "1:30", "1,5 мин" and "1 мин 30 сек" become "90 сек".
const evenTimes = (line) =>
  line
    .replace(/(\d+[.,]\d+)\s*[-–—]\s*\d+(?:[.,]\d+)?(?=\s*(?:мин|min))/gi, '$1')
    .replace(/(\d+)\s*[-–—]\s*\d+[.,]\d+(?=\s*(?:мин|min))/gi, '$1')
    .replace(/(\d+)[.,](\d)\s*(?:мин|min)[а-яa-z]*/gi, (_, a, b) => `${a * 60 + b * 6} сек`)
    .replace(
      /(\d+)\s*(?:мин|min)[а-яa-z]*\.?\s*(\d+)\s*(?:сек|sec)/gi,
      (_, a, b) => `${a * 60 + +b} сек`,
    )
    .replace(
      /(^|[xх×*]\s*|по\s+|of\s+)(\d+):([0-5]\d)(?!\d)(?:\s*(?:мин|min)[а-яa-z]*)?/gi,
      (_, a, b, c) => `${a}${b * 60 + +c} сек`,
    )
    .replace(
      /(\d+):([0-5]\d)(?=\s*(?:[xх×*]\s*\d|мин|min))(?:\s*(?:мин|min)[а-яa-z]*)?/gi,
      (_, a, b) => `${a * 60 + +b} сек`,
    )

const inSeconds = (n, unit) => (/^(?:мин|min|[′'](?!'))/i.test(unit) ? n * 60 : Number(n))
// A number and the words after it: { n: 40, unit: 'time' }. A pause after the sets is not a time to hold.
function measure(n, after) {
  if (n === undefined) return {}
  const unit = Object.keys(COUNTED).find((key) => COUNTED[key].test(after))
  if (unit !== 'time') return { n: Number(n), unit }
  const [word] = COUNTED.time.exec(after)
  if (BREAK.test(after.slice(word.length).trim().split(' ')[0])) return {}
  return { n: inSeconds(n, word.trim()), unit }
}

// A plan may count any exercise in seconds, and `sec` says so. An exercise that is always done for a
// time gets its usual seconds when the plan counts it otherwise, and `said` keeps what the plan asked for.
function counted(name, sets, { n, unit }) {
  const item = findExercise(name)
  const lift = { name: titled(name.slice(0, 120)), sets: within(sets, 20) }
  if (unit !== 'time' && !item?.timed) return { ...lift, reps: within(n ?? 10, 1000) }
  if (n !== undefined && (unit === 'time' || !unit))
    return { ...lift, reps: within(n, LONGEST), sec: true }
  const usual = { ...lift, reps: item.aim[1], sec: true }
  if (n === undefined) return usual
  // Five hundred metres on a machine cannot become a time. The line stays a thing to do.
  if (unit === 'way' && item.cardio) return null
  const said = unit === 'way' ? n + ' м' : n + ' ' + plural(n, 'повтор', 'повтора', 'повторов')
  return { ...usual, said }
}

// The name stands before the numbers or after them.
function naming(before, after) {
  // "Поза ворона (Crow Pose)" is one exercise with one name.
  const head = /[а-яё]/i.test(before)
    ? trimmed(before.replace(/\([^()а-яё]*[a-z][^()а-яё]*\)/gi, ''))
    : before
  const leads = head.length > 2
  // "3x40 сек планка": the unit is not a part of the name.
  const name = leads ? head : trimmed(after.replace(COUNTED.time, '').split(/[,;(]/)[0])
  return name.length < 3 || !/[a-zа-яё]{3}/i.test(name) ? null : { name, leads }
}

// `volume` keeps the words of the plan where a pair of numbers is not enough, `note` what else the line
// says: "2–3 × 10–20 на руку", "отдых 2 мин".
function wording(line, numbers, after, loaded) {
  const [first, ...more] = inOrder(after).split(/\s*[;|]\s*|,(?!\d)\s*|\.\s+|\s*\(/)
  const words = inOrder(numbers + (/^\s/.test(after) ? ' ' : '') + first)
  const kg = /\d+(?:[.,]\d+)?\s*(?:кг|kg)(?![а-яa-z])/i.exec(line)?.[0]
  const volume = cut(!kg || words.includes(kg) ? words : `${words}, ${kg}`, 60)
  const note = joined(...more.map((m) => m.replace(/\)$/, '')).filter((m) => m !== kg))
  return { ...((loaded || SPECIAL.test(volume)) && { volume }), ...(note && { note }) }
}

// "Приседания 3x8-10", "4 подхода по 8 жим лёжа", "Bench press 60x8x4", "40 сек x 3 планка".
function readLift(source) {
  const line = evenTimes(source)
  const loaded = LOADED.exec(line)
  const first = loaded ? null : TIME_FIRST.exec(line)
  const found = loaded ?? first ?? WORDS.exec(line) ?? SETS.exec(line)
  if (!found) return readSets(line) ?? readLength(line)
  const after = line.slice(found.index + found[0].length)
  const named = naming(trimmed(line.slice(0, found.index)).replace(/\s+[xх×]$/i, ''), after)
  if (!named) return null
  const lift = (sets, amount) => {
    const read = counted(named.name, sets, amount)
    return read && { ...read, ...wording(line, found[0], named.leads ? after : '', loaded) }
  }
  if (first) return lift(first[3] ?? first[4], { n: inSeconds(first[1], first[2]), unit: 'time' })
  const amount = measure(loaded ? found[3] : found[2], after)
  // "24 кг x 3 x 40 сек" ends with the time.
  if (loaded && amount.unit === 'time') return lift(found[2], amount)
  // "60x8x4" begins with the weight, "5x5x80" ends with it.
  if (loaded) return lift(Number(found[3]) > 12 ? found[1] : found[3], { n: Number(found[2]) })
  // "12x3" means three sets of twelve.
  if (Number(found[1]) > 8 && amount.n < 7 && amount.unit !== 'time')
    return lift(amount.n, { ...amount, n: Number(found[1]) })
  return lift(found[1], amount)
}

// "Выпады 3 подхода", "3 подхода планка 40 сек", "Приседания 4 подхода, отдых 2 мин".
function readSets(line) {
  const found = ONLY_SETS.exec(line)
  if (!found) return null
  const after = line.slice(found.index + found[0].length)
  const time = LASTS.exec(after)
  const between = time ? after.slice(0, time.index) : after
  const named = naming(trimmed(line.slice(0, found.index)), between)
  if (!named) return null
  const held = time && findExercise(named.name)?.timed && !BREAK.test(between)
  const amount = held ? { n: inSeconds(time[1], time[2]), unit: 'time' } : {}
  return {
    ...counted(named.name, found[1], amount),
    ...wording(line, found[0], named.leads ? after : '', false),
  }
}

// "Treadmill 20 min", "20 минут на дорожке", "Кардио 15 минут (велотренажёр)": one set as long as it says.
function readLength(line) {
  const found = LASTS.exec(line)
  if (!found || WARMUP.test(line)) return null
  const amount = { n: inSeconds(found[1], found[2]), unit: 'time' }
  const before = trimmed(line.slice(0, found.index)),
    rest = line.slice(found.index + found[0].length),
    after = trimmed(rest)
  const item = findExercise(before)
  const words = wording(line, found[0], rest, false)
  if (item?.timed) return { ...counted(before, 1, amount), ...words }
  // "Бёрпи 40 сек" is a part of a circle. Minutes of such an exercise stay a thing to do.
  if (item) return amount.n < 60 ? { ...counted(before, 3, amount), ...words } : null
  const place = findExercise(after)
  if (!place?.timed || before.split(' ').length > 2) return null
  const plainName = !before || CARDIO.test(before) || !/^(?:на|в|on)\s/i.test(after)
  return counted(plainName ? place.name : `${before} ${after}`.split(/[,;(]/)[0].trim(), 1, amount)
}

// A row of a table: "Жим лёжа | 4 | 8-10" or "Жим лёжа | 4x8".
function readRow(cells) {
  if (cells.some((c) => c.split(/[;,](?!\d)/).filter(readLift).length > 1)) return null
  const at = cells.findIndex((c) => /[a-zа-яё]{3}/i.test(c))
  if (at < 0) return null
  const counts = cells.slice(at + 1).filter((c) => /^\d+/.test(c) && !/кг|kg/i.test(c))
  if (counts.length > 1 && counts.every((c) => !SETS.test(c))) {
    const [whole, n] = new RegExp('^' + RANGE).exec(evenTimes(counts[1]))
    const lift = counted(
      cells[at],
      parseInt(counts[0]),
      measure(n, evenTimes(counts[1]).slice(whole.length)),
    )
    const volume = cut(inOrder(`${counts[0]}×${counts[1]}`), 60)
    return lift && { ...lift, ...(SPECIAL.test(volume) && { volume }) }
  }
  const whole = readLift(cells.slice(at).join(' | '))
  return whole && !whole.name.includes('|') ? whole : null
}

// "Вторник и четверг: Верх", "День 1 (вт) — Ноги", "Day 2: Push". Returns the days and the rest.
function readHeading(line) {
  let rest = line
    .replace(
      /^(?:график|расписание|дни(?: тренировок)?|тренировки|schedule|training days)\s*[:–—-]\s*/i,
      '',
    )
    .replace(/^(?:в|во|on)\s+/i, '')
  const numbered = NUMBERED.exec(rest)
  if (numbered) rest = rest.slice(numbered[0].length)
  const list = []
  for (;;) {
    const next = rest.replace(/^(?:[\s,/+&(\-–—:.]|и\s|and\s)+/i, '')
    const day = WEEKDAYS.findIndex((names) => names.test(next))
    if (day < 0) break
    if (!list.includes(day)) list.push(day)
    rest = next.replace(WEEKDAYS[day], '')
  }
  if (!numbered && !list.length) return null
  // A sentence that merely begins with a weekday is not a heading.
  if (list.length && /^\s+[a-zа-яё]/i.test(rest) && rest.length > 40 && !SETS.test(rest)) return null
  return {
    list,
    label: numbered?.[0],
    rest: trimmed(rest.replace(/\([^()]*(?:мин|min|час|hour)[^()]*\)/gi, '')),
    full: trimmed(rest),
  }
}

function readNorm(text) {
  const find = (...patterns) => {
    for (const p of patterns) {
      const n = Number(p.exec(text)?.[1]?.replace(/[\s\u00a0]/g, ''))
      if (n) return n
    }
    return null
  }
  const kcal = find(/(\d[\d \u00a0]{2,5})(?:\s*[-–—]\s*\d[\d \u00a0]{2,5})?\s*(?:ккал|kcal)/i)
  // Less than this is not a norm to put into a diary without a doctor.
  if (!(kcal >= 1200 && kcal <= 6000)) return null
  const norm = {
    kcal,
    protein: find(
      /(?:белк[а-я]*|protein)[\s:–—-]*(\d{2,3})/i,
      /(\d{2,3})\s*(?:г|g)\s*(?:белк|protein)/i,
    ),
    fat: find(/(?:жир[а-я]*|fats?)[\s:–—-]*(\d{2,3})/i, /(\d{2,3})\s*(?:г|g)\s*(?:жир|fat)/i),
    carbs: find(/(?:углевод[а-я]*|carbs?)[\s:–—-]*(\d{2,3})/i, /(\d{2,3})\s*(?:г|g)\s*(?:углев|carb)/i),
  }
  return Object.fromEntries(Object.entries(norm).filter(([, n]) => n))
}

export const nameOfDay = (lifts) => groupNames(lifts, 3).slice(0, 40) || 'Тренировка'

// Returns { days: [{ days, name, lifts }], things: [{ name, days }], norm, skipped }. A lift with
// `said` was counted differently in the plan.
export function readWeek(text) {
  const days = [],
    things = [],
    skipped = []
  let current = null,
    // The exercise that the line above was about.
    last = null,
    // Weekdays listed one under another.
    run = []
  const norm = readNorm(text)
  const empty = (d) => !d.lifts.length && d.days.length > 0 && d.name
  const merge = (list) => {
    const [first, ...others] = list
    first.days = [...new Set(list.flatMap((d) => d.days))].sort()
    for (const d of others) days.splice(days.indexOf(d), 1)
    return (current = first)
  }
  // Exercises under a timetable belong to the training it names, not to its last line: "Вт, Чт, Сб:
  // полная тренировка / Ср: лёгкий день / Вс: отдых", then one list.
  const awaited = () => {
    const free = days.filter((d) => empty(d) && !REST.test(d.name) && !LIGHT.test(d.name))
    const same = free.map((d) => free.filter((o) => exercise(o.name) === exercise(d.name)))
    const rank = (list) => (WHOLE.test(list[0].name) ? 10 : 0) + list.flatMap((d) => d.days).length
    const best = same.reduce((a, b) => (a && rank(a) > rank(b) ? a : b), null)
    return best && merge(best)
  }
  const close = () => {
    const timetable = run.length > 1 && run.every(empty)
    const off = current && empty(current) && REST.test(current.name) && !/^актив/i.test(current.name)
    if (timetable || off) current = null
    run = []
    last = null
  }
  const add = (lift, line = '') => {
    if (!current && !awaited()) days.push((current = { days: [], name: '', lifts: [] }))
    const { lifts } = current
    const twice = lifts.some((l) => exercise(l.name) === exercise(lift.name))
    // Ten more minutes on the same machine at the end are kept as a thing to do.
    if (twice && LENGTH.test(line) && findExercise(lift.name)?.cardio) return null
    if (!twice) {
      if (lifts.length < MAX_LIFTS) lifts.push(lift)
      else skipped.push(lift.name)
    }
    run = []
    return lift
  }
  const put = (line, advice) => {
    const bare = [SETS, WORDS, ONLY_SETS].every((form) => !form.test(line))
    // "Разминка: 5 минут на дорожке" is not the training itself.
    if (bare && WARMUP.test(line)) return null
    // "Всё тело: приседания 3x8" names the day first.
    const title = /^([^\d:]{3,40}):\s+(?=\S)/.exec(line)
    const named = title && !findExercise(title[1]) && readLift(line.slice(title[0].length))
    const lift = named && findExercise(named.name) ? named : readLift(line)
    if (!lift) return null
    // A sentence of advice may hold numbers too.
    const words = lift.name.split(' ').length
    if (words > 10 || (words > 6 && /[.;]\s/.test(lift.name))) return null
    // "Держи планку 20 сек" below an exercise is advice, "Планка 40 сек" is the next exercise.
    if (bare && advice && exercise(findExercise(lift.name)?.name) !== exercise(lift.name)) return null
    if (!add(lift, line)) return null
    if (lift === named && current.lifts.length === 1) current.name ||= title[1].trim()
    return lift
  }
  const open = ({ list, label, rest, full }) => {
    // A table may repeat the weekday in every row. "Тренировка А" may stand in a timetable above.
    const known = list.length
      ? days.filter((d) => d.days.join() === list.join()).slice(0, 1)
      : days.filter((d) => empty(d) && (exercise(d.name) + ' ').startsWith(exercise(label) + ' '))
    if (known.length) merge(known)
    else days.push((current = { days: list, name: '', lifts: [] }))
    if (!run.includes(current)) run.push(current)
    if (!rest) return
    current.full ??= full
    if (!readLift(rest)) {
      if (known.length && !list.length) current.name = rest
      return (current.name ||= rest)
    }
    // "Вторник: Ноги. Приседания 3x8, жим ногами 3x12".
    rest.split(/[;,](?!\d)/).forEach((part, i) => {
      const title = i ? null : /^([^\d:]{3,40})[:.]\s+(?=\S)/.exec(part)
      if (title) current.name ||= title[1].trim()
      if (!put(title ? part.slice(title[0].length) : part) && !i) current.name ||= trimmed(part)
    })
  }
  for (const raw of text.split(/\r?\n/)) {
    // A table copied from a chat comes with tabs instead of lines.
    const parts = raw
      .split(/[|\t]/)
      .map(plain)
      .filter((c) => c && !/^[\s:–—-]*$/.test(c))
    if (!parts.length) {
      close()
      continue
    }
    // "Приседания 3x8 | Отдых: 90 сек" is an exercise and not a table.
    const pause = parts.filter((c) => PAUSE.test(c)).join(', ')
    const cells = parts.filter((c) => !PAUSE.test(c))
    if (!cells.length) {
      if (last) last.lift.note = joined(last.lift.note, pause)
      continue
    }
    if (cells.length > 1) {
      last = null
      const heading = readHeading(cells[0])
      const row = heading ? cells.slice(1) : cells
      const lift = readRow(row)
      if (heading) {
        const named = lift ? '' : [heading.rest, ...row].filter(Boolean).join(', ')
        open(lift ? heading : { ...heading, rest: named, full: named })
      }
      if (lift) add(pause ? { ...lift, note: joined(lift.note, pause) } : lift)
      else if (!heading && !row.map((cell) => put(cell)).some(Boolean) && /\d/.test(raw))
        skipped.push(cells.join(' '))
      continue
    }
    const [line] = cells
    const indent = /^\s*/.exec(raw)[0].length
    const marked = /^[\s#>*_]*(?:[-–—•·▪◦+*]\s|\d+[.)])/.test(raw)
    // Only the first week of a longer program fits a week that repeats.
    if (days.length && /^(?:неделя|week)\s*(?:№\s*)?[2-9]/i.test(line)) {
      skipped.push(line + ' и всё после неё')
      break
    }
    const heading = readHeading(line)
    if (heading) {
      open(heading)
      last = null
      continue
    }
    // A line without a number under a numbered exercise tells how to do it.
    const advice = last?.marked && !marked
    const lift = put(line, advice)
    if (lift) {
      if (pause) lift.note = joined(lift.note, pause)
      last = { lift, marked, indent }
      continue
    }
    if (/ккал|kcal/i.test(line) || !days.length || /^(?:отдых|rest|пауза)/i.test(line)) continue
    // "2. БАЛАНС" is a chapter of the plan.
    const chapter = !/\d/.test(line) && line.length <= 60 && line === line.toUpperCase()
    if (chapter) close()
    const same = days.filter((d) => empty(d) && exercise(d.name) === exercise(trimmed(line)))
    if (same.length) merge(same)
    if (same.length || chapter) continue
    const known = findExercise(line)
    const metres = known?.cardio && /\d\s*(?:м|m)/i.test(line)
    if (line.length <= 60 && (LENGTH.test(line) || metres)) {
      const day = current ?? awaited()
      if (day) things.push({ name: line, day })
      last = null
    } else if (!advice && line.length <= 60 && !/[:.]$/.test(line) && known) {
      last = { lift: add(counted(trimmed(line), known.aim?.[0] ?? 3, {})), marked, indent }
    } else if (
      last &&
      (marked ? indent > last.indent : advice || line.length > 40 || /[.!]$/.test(line))
    )
      last.lift.note = joined(last.lift.note, line)
    else if (current) skipped.push(line)
  }
  // A light day has nothing to count in sets. It becomes a thing to tick off.
  const light = (d) =>
    !d.lifts.length && LIGHT.test(d.name) && (!REST.test(d.name) || LENGTH.test(d.full))
  for (const day of days.filter(light)) things.push({ name: cut(day.full, 120), day })
  const training = days.filter(
    (d) => d.lifts.length || (d.name && !REST.test(d.name) && !light(d) && d.days.length),
  )
  for (const day of training) {
    const own = day.name.replace(/\s*\([^()]*(?:упражн|exercis)[^()]*\)/i, '')
    const name = REST.test(own) || !own ? nameOfDay(day.lifts) : own
    day.name = (name[0].toUpperCase() + name.slice(1)).slice(0, 40)
    delete day.full
  }
  // The same thing on several days becomes one weekly habit.
  const habits = []
  for (const { name, day } of things) {
    const same = habits.find((t) => exercise(t.name) === exercise(name))
    if (same) same.days = [...new Set([...same.days, ...day.days])].sort()
    else habits.push({ name: name[0].toUpperCase() + name.slice(1), days: [...day.days] })
  }
  return { days: training, things: habits.filter((t) => t.days.length), norm, skipped }
}

const SPREAD = [[], [0], [0, 3], [0, 2, 4], [0, 1, 3, 4], [0, 1, 2, 3, 4], [0, 1, 2, 3, 4, 5]]

// "День 1", "День 2" without weekdays take the days the person already trains on. A weekday holds
// one training: the first that asks for it.
export function spread(list, goals) {
  const taken = new Set()
  const rows = list.map((row) => {
    const free = row.days.filter((d) => !taken.has(d))
    free.forEach((d) => taken.add(d))
    return { ...row, days: free }
  })
  const own = plannedDays(goals)
  const order = [...(own.length >= list.length ? own : (SPREAD[list.length] ?? [])), 0, 1, 2, 3, 4, 5, 6]
  for (const row of rows.filter((r) => !r.days.length)) {
    const day = order.find((d) => !taken.has(d))
    if (day === undefined) break
    taken.add(day)
    row.days = [day]
  }
  return rows
}

// The part of the goals that changes when a plan that was read goes into the week.
export function weekFrom(goals, { days, things, norm }, keep, today, newId) {
  const week = keep && goals.week ? [...goals.week] : Array(7).fill(null)
  for (const row of days)
    for (const d of row.days)
      week[d] = { name: row.name, lifts: row.lifts.map(({ said, ...lift }) => lift) }
  const habits = [...(goals.habits ?? [])]
  for (const { name, days: on } of things) {
    const at = habits.findIndex((h) => exercise(h.name) === exercise(name))
    if (at >= 0) habits[at] = { ...habits[at], days: [...new Set([...habits[at].days, ...on])].sort() }
    else habits.push({ id: newId(), name, days: on, since: today })
  }
  return { ...weekPatch(goals, week, today), ...norm, ...(things.length ? { habits } : {}) }
}

const AIMS = { lose: 'похудеть и сохранить мышцы', keep: 'держать вес и форму', gain: 'набрать мышцы' }
const PLACE = { gym: 'в тренажёрном зале', home: 'дома, без оборудования' }
const number = (n) => String(Math.round(n * 10) / 10).replace('.', ',')

const timedNames = catalog
  .filter((x) => x.timed)
  .map((x) => x.name)
  .join(', ')

// The request for the person's own AI: the form of the answer and everything the diary knows.
export function askWeek({ goals, items, date, days, place, wish }) {
  const about = goals.about ?? {}
  const recent = items.filter((e) => e.date > shift(date, -30) && e.date <= date)
  const mean = (type, key) => {
    const known = recent.filter((e) => e.type === type && e.date > shift(date, -14) && e[key] != null)
    return known.length ? known.reduce((sum, e) => sum + e[key], 0) / known.length : null
  }
  const kg = items.findLast((e) => e.type === 'weight' && e.kg != null && e.date <= date)?.kg
  const sleep = mean('sleep', 'hours')
  const body = [
    about.sex && (about.sex === 'm' ? 'мужчина' : 'женщина'),
    about.born && `возраст ${Number(date.slice(0, 4)) - about.born}`,
    about.height && `рост ${number(about.height)} см`,
    kg && `вес ${number(kg)} кг`,
  ].filter(Boolean)
  const lifts = strengthNames(recent)
    .slice(0, 12)
    .map((name) => {
      const { sessions, seconds } = strengthProgress(recent, name)
      const last = sessions.at(-1)
      const best =
        last &&
        (last.best.kg ? number(last.best.kg) + ' кг × ' : '') +
          (seconds ? lasting(last.best.reps) : last.best.reps)
      return best && `${name}: ${best}, ${fmt(last.date, { day: 'numeric', month: 'long' })}`
    })
    .filter(Boolean)
  const now = plannedDays(goals).map(
    (i) =>
      `${shortDays[i]} ${goals.week[i].name} (${goals.week[i].lifts.map((l) => l.name).join(', ')})`,
  )
  const facts = [
    days.length > 0 && `Дни тренировок: ${dayList(days)}`,
    `Тренируюсь ${PLACE[place]}`,
    about.aim && `Цель: ${AIMS[about.aim]}`,
    goals.goal && `Своими словами: ${goals.goal}`,
    body.length > 0 && 'Обо мне: ' + body.join(', '),
    goals.kcal &&
      `Норма в день: ${goals.kcal} ккал` +
        (goals.protein ? `, белки ${goals.protein}, жиры ${goals.fat}, углеводы ${goals.carbs} г` : ''),
    sleep && `Сплю в среднем ${number(sleep)} ч`,
    lifts.length > 0 && 'Лучшие подходы последних тренировок:\n  ' + lifts.join('\n  '),
    now.length > 0 && 'Нынешний план: ' + now.join('; '),
  ].filter(Boolean)
  const [one, two] = days.length > 1 ? days : [1, 3]
  return [
    'Составь мне план тренировок на неделю.' + (wish.trim() ? ' ' + wish.trim() : ''),
    facts.map((f) => '- ' + f).join('\n'),
    'Ответ я вставлю в дневник Gymd, поэтому пришли только план строго в таком виде, без таблиц и пояснений:',
    `${dayNames[one]}: Ноги\nПриседания 3x8\nПланка 3x40 сек\n\n${dayNames[two]}: Верх\nЖим лёжа 4x8\nКардио 15 минут`,
    'В строке упражнения одно название, подходы и повторы. До 8 упражнений в день, без рекордных нагрузок. ' +
      `На время, а не на повторы: ${timedNames}. Там пиши «3x40 сек» или «20 минут». ` +
      'Если упражнение есть в списке, пиши его точно так: ' +
      catalog.map((x) => x.name).join(', ') +
      '.',
  ].join('\n\n')
}
