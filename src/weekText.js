// Reads a weekly plan written by a person or by any AI, and writes the request for such a plan.
import { catalog, findExercise, groups } from './catalog.js'
import { fmt, shift } from './day.js'
import { joinNames, trainedGroups } from './gym.js'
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
const MINUTES = /^\s*(?:мин|min)/i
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

// "Приседания 3x8-10", "4 подхода по 8 жим лёжа", "Bench press 60x8x4".
function readLift(line) {
  const loaded = LOADED.exec(line)
  const found = loaded ?? WORDS.exec(line) ?? SETS.exec(line) ?? ONLY_SETS.exec(line)
  if (!found) return null
  // "60x8x4" begins with the weight, "5x5x80" ends with it.
  const last = loaded && Number(found[3]) > 12
  let [sets, reps] = loaded && !last ? [found[3], found[2]] : [found[1], found[2] ?? 10]
  const after = line.slice(found.index + found[0].length)
  // "12x3" means three sets of twelve.
  if (!loaded && Number(sets) > 8 && Number(reps) < 7) [sets, reps] = [reps, sets]
  if (MINUTES.test(after)) reps = Number(reps) * 60
  const before = trimmed(line.slice(0, found.index))
  const name = before.length > 2 ? before : trimmed(after.split(/[,;(]/)[0])
  if (name.length < 3 || !/[a-zа-яё]{3}/i.test(name)) return null
  return { name: titled(name.slice(0, 120)), sets: within(sets, 20), reps: within(reps, 1000) }
}

// A row of a table: "Жим лёжа | 4 | 8-10" or "Жим лёжа | 4x8".
function readRow(cells) {
  if (cells.some((c) => c.split(/[;,](?!\d)/).filter(readLift).length > 1)) return null
  const at = cells.findIndex((c) => /[a-zа-яё]{3}/i.test(c))
  if (at < 0) return null
  const counts = cells.slice(at + 1).filter((c) => /^\d+/.test(c) && !/кг|kg/i.test(c))
  if (counts.length > 1 && counts.every((c) => !SETS.test(c)))
    return {
      name: titled(cells[at].slice(0, 120)),
      sets: within(parseInt(counts[0]), 20),
      reps: within(parseInt(counts[1]), 1000),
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

export const nameOfDay = (lifts) =>
  joinNames(
    trainedGroups(lifts)
      .slice(0, 3)
      .map((id) => groups[id][0]),
  ).slice(0, 40) || 'Тренировка'

// Returns { days: [{ days, name, lifts }], things: [{ name, days }], norm, skipped }.
export function readWeek(text) {
  const days = [],
    things = [],
    skipped = []
  let current = null
  const norm = readNorm(text)
  const put = (line) => {
    // "Всё тело: приседания 3x8" names the day first.
    const title = /^([^\d:]{3,40}):\s+(?=\S)/.exec(line)
    const named = title && !findExercise(title[1]) && readLift(line.slice(title[0].length))
    const lift = named && findExercise(named.name) ? named : readLift(line)
    if (!lift) return false
    if (!current) days.push((current = { days: [], name: '', lifts: [] }))
    if (lift === named && !current.lifts.length) current.name ||= title[1].trim()
    if (
      current.lifts.length < 15 &&
      !current.lifts.some((l) => exercise(l.name) === exercise(lift.name))
    )
      current.lifts.push(lift)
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
      if (lift) put(`${lift.name} ${lift.sets}×${lift.reps}`)
      else if (!heading && !row.map(put).some(Boolean) && /\d/.test(raw)) skipped.push(cells.join(' '))
      continue
    }
    const [line] = cells
    // Only the first week of a longer program fits a week that repeats.
    if (days.length && /^(?:неделя|week)\s*(?:№\s*)?[2-9]/i.test(line)) {
      skipped.push(line + ' и всё после неё')
      break
    }
    const heading = readHeading(line)
    if (heading) open(heading)
    else if (put(line) || /ккал|kcal/i.test(line)) continue
    else if (!current || /^(?:отдых|rest|пауза)/i.test(line)) continue
    else if (line.length <= 60 && LENGTH.test(line)) things.push({ name: line, days: current.days })
    else if (line.length <= 60 && !/[:.]$/.test(line) && findExercise(line)) put(`${trimmed(line)} 3×10`)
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
  for (const row of days) for (const d of row.days) week[d] = { name: row.name, lifts: row.lifts }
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
      const last = strengthProgress(recent, name).sessions.at(-1)
      const best = last && (last.best.kg ? number(last.best.kg) + ' кг × ' : '') + last.best.reps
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
      'Если упражнение есть в списке, пиши его точно так: ' +
      catalog.map((x) => x.name).join(', ') +
      '.',
  ].join('\n\n')
}
