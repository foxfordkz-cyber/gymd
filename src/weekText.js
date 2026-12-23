// Reads a weekly plan written by a person or by any AI, and writes the request for such a plan.
import { catalog, findExercise } from './catalog.js'
import { LONGEST, fmt, lasting, shift } from './day.js'
import { groupNames, plural } from './gym.js'
import { exercise, strengthNames, strengthProgress } from './lifting.js'
import { dayList, dayNames, plannedDays, shortDays, weekPatch } from './schedule.js'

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
const TIMES = '\\s*[xх×*]\\s*'
const RANGE = '(\\d+)(?:\\s*[-–—]\\s*\\d+)?'
const LOADED = new RegExp(`(\\d+(?:[.,]\\d+)?)\\s*(?:кг|kg)?${TIMES}(\\d+)${TIMES}(\\d+)`, 'i')
const SETS = new RegExp(`(\\d+)${TIMES}(?:по\\s*)?(?:${RANGE}|(макс|max|до отказа|amrap))`, 'i')
const WORDS = new RegExp(
  `(\\d+)(?:\\s*[-–—]\\s*\\d+)?\\s*(?:подход[а-я]*|сет[а-я]*|sets?)[\\s,.:;–—-]*(?:(?:по|of|на|x|х|×)\\s*)?(?:${RANGE}|(макс|max|до отказа|amrap))`,
  'i',
)
const ONLY_SETS = /(\d+)\s*(?:подход[а-я]*|сет[а-я]*|sets?)(?![а-яa-z])/i
// What a number counts, by the words right after it. "40 с" is a time, "10 с гантелями" is not.
const TIME = "(?:сек|sec|мин|min)[а-яa-z]*\\.?|[сs](?![а-яёa-z]|\\s+[а-яёa-z])|''|[′″'\"]"
const COUNTED = {
  time: new RegExp(`^\\s*(?:${TIME})`, 'i'),
  way: /^\s*(?:км|km|м(?:етр[а-я]*)?|m(?:et(?:er|re)s?)?)(?![а-яёa-z])/i,
  reps: /^\s*(?:повт|раз(?![а-яё])|прыж|шаг|reps?(?![a-z])|times|jumps?|steps?|на (?:кажд[а-я]* )?ног|per leg|each leg)/i,
}
const LASTS = new RegExp(`${RANGE}\\s*(${TIME})`, 'i')
// "40 сек x 3", "1 мин, 3 подхода": the time comes before the sets.
const TIME_FIRST = new RegExp(
  `${RANGE}\\s*(${TIME})\\s*(?:[xх×*]\\s*(\\d+)|[,–—-]?\\s*(\\d+)\\s*(?:подход|сет|sets?|раз))`,
  'i',
)
const WARMUP = /^(?:разминк|заминк|разогрев|растяжк|warm|cool|stretch)/i
const PAUSE = /отдых|пауз|перерыв|rest|break/i
const CARDIO = /кардио|cardio|аэробн/i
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
  if (PAUSE.test(after.slice(word.length).trim().split(' ')[0])) return {}
  return { n: inSeconds(n, word.trim()), unit }
}

// The catalogue says whether an exercise is counted in seconds or in repetitions. A plan that counts
// it the other way gets the usual number instead, and `said` keeps what the plan has asked for.
function counted(name, sets, { n, unit }) {
  const item = findExercise(name)
  const lift = { name: titled(name.slice(0, 120)), sets: within(sets, 20) }
  if (!item?.timed) {
    if (unit === 'time') return { ...lift, reps: 10, said: lasting(n) }
    return { ...lift, reps: within(n ?? 10, 1000) }
  }
  if (n === undefined) return { ...lift, reps: item.aim[1] }
  if (unit === 'time' || !unit) return { ...lift, reps: within(n, LONGEST) }
  // Five hundred metres on a machine cannot become a time. The line stays a thing to do.
  if (unit === 'way' && item.cardio) return null
  const said = unit === 'way' ? n + ' м' : n + ' ' + plural(n, 'повтор', 'повтора', 'повторов')
  return { ...lift, reps: item.aim[1], said }
}
const nameIn = (before, after) => {
  // "3x40 сек планка": the unit is not a part of the name.
  const rest = after.replace(COUNTED.time, '')
  const name = before.length > 2 ? before : trimmed(rest.split(/[,;(]/)[0])
  return name.length < 3 || !/[a-zа-яё]{3}/i.test(name) ? null : name
}

// "Приседания 3x8-10", "4 подхода по 8 жим лёжа", "Bench press 60x8x4", "40 сек x 3 планка".
function readLift(source) {
  const line = evenTimes(source)
  const loaded = LOADED.exec(line)
  const first = loaded ? null : TIME_FIRST.exec(line)
  const found = loaded ?? first ?? WORDS.exec(line) ?? SETS.exec(line)
  if (!found) return readSets(line) ?? readLength(line)
  const after = line.slice(found.index + found[0].length)
  const name = nameIn(trimmed(line.slice(0, found.index)).replace(/\s+[xх×]$/i, ''), after)
  if (!name) return null
  if (first) {
    const n = inSeconds(first[1], first[2])
    return counted(name, first[3] ?? first[4], { n, unit: 'time' })
  }
  const amount = measure(loaded ? found[3] : found[2], after)
  // "24 кг x 3 x 40 сек" ends with the time.
  if (loaded && amount.unit === 'time') return counted(name, found[2], amount)
  // "60x8x4" begins with the weight, "5x5x80" ends with it.
  if (loaded)
    return Number(found[3]) > 12
      ? counted(name, found[1], { n: Number(found[2]) })
      : counted(name, found[3], { n: Number(found[2]) })
  // "12x3" means three sets of twelve.
  if (Number(found[1]) > 8 && amount.n < 7 && amount.unit !== 'time')
    return counted(name, amount.n, { ...amount, n: Number(found[1]) })
  return counted(name, found[1], amount)
}

// "Выпады 3 подхода", "3 подхода планка 40 сек", "Приседания 4 подхода, отдых 2 мин".
function readSets(line) {
  const found = ONLY_SETS.exec(line)
  if (!found) return null
  const before = trimmed(line.slice(0, found.index)),
    after = line.slice(found.index + found[0].length)
  const time = LASTS.exec(after)
  const between = time ? after.slice(0, time.index) : after
  const name = nameIn(before, between)
  if (!name) return null
  const held = time && findExercise(name)?.timed && !PAUSE.test(between)
  return counted(name, found[1], held ? { n: inSeconds(time[1], time[2]), unit: 'time' } : {})
}

// "Treadmill 20 min", "20 минут на дорожке", "Кардио 15 минут (велотренажёр)": one set as long as it says.
function readLength(line) {
  const found = LASTS.exec(line)
  if (!found || WARMUP.test(line)) return null
  const amount = { n: inSeconds(found[1], found[2]), unit: 'time' }
  const before = trimmed(line.slice(0, found.index)),
    after = trimmed(line.slice(found.index + found[0].length))
  const item = findExercise(before)
  if (item?.timed) return counted(before, 1, amount)
  // "Бёрпи 40 сек" is a part of a circle. Minutes of such an exercise stay a thing to do.
  if (item) return amount.n < 60 ? counted(before, 3, amount) : null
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
    const amount = measure(n, evenTimes(counts[1]).slice(whole.length))
    return counted(cells[at], parseInt(counts[0]), amount)
  }
  const whole = readLift(cells.slice(at).join(' | '))
  return whole && !whole.name.includes('|') ? whole : null
}

// "Вторник и четверг: Верх", "День 1 (вт) — Ноги", "Day 2: Push". Returns the days and the rest.
function readHeading(line) {
  let rest = line.replace(/^(?:в|во|on)\s+/i, '')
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
  return { list, rest: trimmed(rest.replace(/\([^()]*(?:мин|min|час|hour)[^()]*\)/gi, '')) }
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
  let current = null
  const norm = readNorm(text)
  const put = (line, ready) => {
    // "Разминка: 5 минут на дорожке" is not the training itself.
    if (!ready && WARMUP.test(line) && [SETS, WORDS, ONLY_SETS].every((form) => !form.test(line)))
      return false
    // "Всё тело: приседания 3x8" names the day first.
    const title = /^([^\d:]{3,40}):\s+(?=\S)/.exec(line)
    const named = title && !findExercise(title[1]) && readLift(line.slice(title[0].length))
    const lift = ready ?? (named && findExercise(named.name) ? named : readLift(line))
    if (!lift) return false
    if (!current) days.push((current = { days: [], name: '', lifts: [] }))
    if (lift === named && !current.lifts.length) current.name ||= title[1].trim()
    const twice = current.lifts.some((l) => exercise(l.name) === exercise(lift.name))
    // Ten more minutes on the same machine at the end are kept as a thing to do.
    if (twice && LENGTH.test(line) && findExercise(lift.name)?.cardio) return false
    if (current.lifts.length < 15 && !twice) current.lifts.push(lift)
    return true
  }
  const open = ({ list, rest }) => {
    // A table may repeat the weekday in every row.
    const same = list.length && days.find((d) => d.days.join() === list.join())
    current = same || { days: list, name: '', lifts: [] }
    if (!same) days.push(current)
    if (!rest) return
    if (!readLift(rest)) return (current.name ||= rest)
    // "Вторник: Ноги. Приседания 3x8, жим ногами 3x12".
    rest.split(/[;,](?!\d)/).forEach((part, i) => {
      const title = i ? null : /^([^\d:]{3,40})[:.]\s+(?=\S)/.exec(part)
      if (title) current.name ||= title[1].trim()
      if (!put(title ? part.slice(title[0].length) : part) && !i) current.name ||= trimmed(part)
    })
  }
  for (const raw of text.split(/\r?\n/)) {
    // A table copied from a chat comes with tabs instead of lines.
    const cells = raw
      .split(/[|\t]/)
      .map(plain)
      .filter((c) => c && !/^[\s:–—-]*$/.test(c))
    if (!cells.length) continue
    if (cells.length > 1) {
      const heading = readHeading(cells[0])
      const row = heading ? cells.slice(1) : cells
      const lift = readRow(row)
      if (heading)
        open(lift ? heading : { ...heading, rest: [heading.rest, ...row].filter(Boolean).join(', ') })
      if (lift) put(cells.join(' '), lift)
      else if (!heading && !row.map((cell) => put(cell)).some(Boolean) && /\d/.test(raw))
        skipped.push(cells.join(' '))
      continue
    }
    const [line] = cells
    // Only the first week of a longer program fits a week that repeats.
    if (days.length && /^(?:неделя|week)\s*(?:№\s*)?[2-9]/i.test(line)) {
      skipped.push(line + ' и всё после неё')
      break
    }
    const heading = readHeading(line),
      known = findExercise(line)
    if (heading) open(heading)
    else if (put(line) || /ккал|kcal/i.test(line)) continue
    else if (!current || /^(?:отдых|rest|пауза)/i.test(line)) continue
    else if (line.length <= 60 && (LENGTH.test(line) || (/\d\s*(?:м|m)/i.test(line) && known?.cardio)))
      things.push({ name: line, days: current.days })
    else if (line.length <= 60 && !/[:.]$/.test(line) && known)
      put(line, counted(trimmed(line), known.aim?.[0] ?? 3, {}))
    else skipped.push(line)
  }
  const training = days.filter((d) => d.lifts.length || (d.name && !REST.test(d.name) && d.days.length))
  for (const day of training) {
    const name = REST.test(day.name) || !day.name ? nameOfDay(day.lifts) : day.name
    day.name = (name[0].toUpperCase() + name.slice(1)).slice(0, 40)
  }
  // The same thing on several days becomes one weekly habit.
  const joined = []
  for (const thing of things) {
    const same = joined.find((t) => exercise(t.name) === exercise(thing.name))
    if (same) same.days = [...new Set([...same.days, ...thing.days])].sort()
    else joined.push({ ...thing, days: [...thing.days] })
  }
  return { days: training, things: joined.filter((t) => t.days.length), norm, skipped }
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
      week[d] = {
        name: row.name,
        lifts: row.lifts.map(({ name, sets, reps }) => ({ name, sets, reps })),
      }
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
