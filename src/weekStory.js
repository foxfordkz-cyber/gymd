// A week told as a story. It repeats what the diary holds and gives no advice.
import { inSeconds } from './catalog.js'
import { days, fmt, monday, shift, total } from './day.js'
import { daySummary, joinNames, plural, trainedGroups } from './gym.js'
import { completedSets, rowsOn, sameExercise } from './lifting.js'
import { enoughProtein } from './norms.js'
import { partOfEntry } from './parts.js'
import { receipt } from './products.js'
import { weekday } from './schedule.js'

export const CAR = 1300
// Without a height a step is 70 cm.
const STEP = 0.7
const mean = (list) => list.reduce((sum, n) => sum + n, 0) / list.length
const tenth = (n) => Math.round(n * 10) / 10

export const span = (start) => {
  const end = shift(start, 6)
  const month = start.slice(0, 7) === end.slice(0, 7) ? undefined : 'long'
  return `${fmt(start, { day: 'numeric', month })} – ${fmt(end)}`
}

// The same under a small circle: "14–20 дек.", and "30.11–6.12" when two months do not fit.
export function shortSpan(start) {
  const end = shift(start, 6)
  const digits = (date) => Number(date.slice(8)) + '.' + date.slice(5, 7)
  return start.slice(0, 7) === end.slice(0, 7)
    ? `${Number(start.slice(8))}–${fmt(end, { day: 'numeric', month: 'short' })}`
    : `${digits(start)}–${digits(end)}`
}

// The week that waits to be told: this one from Sunday evening, the last one on Monday and Tuesday.
export function toldOn(today, hour) {
  const day = weekday(today)
  if (day === 6) return hour >= 18 ? monday(today) : null
  return day < 2 ? shift(monday(today), -7) : null
}

function training(items, goals, dates) {
  const list = dates
    .map((date) => ({ date, ...daySummary(items, date) }))
    .filter(({ rows }) => rows.length)
  if (!list.length) return null
  const rows = list.flatMap((day) => day.rows)
  let reps = 0
  for (const row of rows)
    if (!inSeconds(row)) reps += completedSets(row).reduce((sum, set) => sum + set.reps, 0)
  // An exercise beaten twice in a week is one record, the last one.
  const records = []
  for (const day of list)
    for (const record of day.records) {
      const same = records.findIndex((r) => sameExercise(r.name, record.name))
      if (same >= 0) records.splice(same, 1)
      records.push(record)
    }
  return {
    days: list.map(({ date }) => date),
    goal: goals.perWeek || 3,
    rows,
    sets: total(list, 'sets'),
    volume: total(list, 'volume'),
    reps,
    minutes: total(rows, 'minutes'),
    cardio: rows.filter((row) => partOfEntry(row)),
    groups: trainedGroups(rows),
    records,
  }
}

function food(items, goals, dates, today) {
  const fed = dates
    .map((date) => {
      const meals = rowsOn(items, date).filter((e) => e.type === 'meals')
      return { date, meals, kcal: total(meals, 'kcal'), protein: total(meals, 'protein') }
    })
    .filter(({ meals }) => meals.length)
  if (!fed.length) return null
  // Today may still have its dinner ahead.
  const whole = fed.filter(({ date }) => date !== today)
  const counted = whole.length ? whole : fed
  const names = new Map()
  for (const { name } of fed.flatMap(({ meals }) => meals)) {
    const key = name.trim().toLowerCase()
    names.set(key, { name: name.trim(), count: (names.get(key)?.count ?? 0) + 1 })
  }
  const often = [...names.values()].sort((a, b) => b.count - a.count)[0]
  return {
    days: fed,
    counted: counted.length,
    kcal: Math.round(mean(counted.map((day) => day.kcal))),
    enough:
      goals.protein > 0
        ? counted.filter(({ protein }) => enoughProtein(protein, goals.protein)).length
        : null,
    often: often.count > 1 ? often : null,
  }
}

function weight(items, goals, dates) {
  const of = (list) =>
    list.flatMap((date) => rowsOn(items, date)).filter((e) => e.type === 'weight' && e.kg)
  const now = of(dates)
  if (!now.length) return null
  const before = of(days(shift(dates[0], -7), 7))
  const kg = tenth(mean(now.map((e) => e.kg)))
  const was = before.length ? tenth(mean(before.map((e) => e.kg))) : null
  return {
    kg,
    was,
    change: was == null ? null : tenth(kg - was),
    goal: goals.weight || null,
    ...(goals.weight && goals.until > dates.at(-1) && { until: goals.until }),
    left: goals.weight ? tenth(Math.abs(goals.weight - kg)) : null,
  }
}

function nights(items, dates) {
  const week = dates.map((date) => ({
    date,
    value: rowsOn(items, date).find((e) => e.type === 'sleep')?.hours ?? null,
  }))
  const known = week.filter(({ value }) => value != null)
  if (!known.length) return null
  return {
    week,
    count: known.length,
    hours: mean(known.map(({ value }) => value)),
    best: known.reduce((a, b) => (b.value > a.value ? b : a)),
  }
}

function steps(items, goals, dates) {
  const week = dates.map((day) => ({
    day,
    count: rowsOn(items, day).find((e) => e.type === 'steps')?.count ?? 0,
  }))
  const all = total(week, 'count')
  if (!all) return null
  const height = goals.about?.height
  return {
    week,
    all,
    km: Math.round((all * (height > 0 ? (height * 0.414) / 100 : STEP)) / 1000),
    best: week.reduce((a, b) => (b.count > a.count ? b : a)),
  }
}

export function weekStory(items, goals, start, today) {
  const all = days(start, 7)
  const dates = all.filter((date) => date <= today)
  const bill = receipt(items, { dates, today, budget: goals.budget })
  const facts = {
    training: training(items, goals, dates),
    food: food(items, goals, dates, today),
    weight: weight(items, goals, dates),
    sleep: nights(items, all),
    steps: steps(items, goals, all),
    money: bill.sum > 0 ? bill : null,
  }
  const pages = ['training', 'records', 'food', 'weight', 'sleep', 'steps', 'money'].filter((id) =>
    id === 'records' ? facts.training?.records.length : facts[id],
  )
  // One number is not a story yet.
  if (pages.length < 2) return null
  return { start, today, live: today < all[6], dates: all, ...facts, pages: ['cover', ...pages, 'end'] }
}

// The week in one sentence, the best things first.
export function inShort({ training: gym, steps: walk, food: eaten, sleep }) {
  const parts = []
  const say = (n, ...forms) => parts.push(`${n}\u00a0${plural(n, ...forms)}`)
  if (gym) {
    say(gym.days.length, 'тренировка', 'тренировки', 'тренировок')
    if (gym.records.length) say(gym.records.length, 'рекорд', 'рекорда', 'рекордов')
  }
  if (walk?.km > 0) parts.push(walk.km + '\u00a0км пешком')
  if (parts.length < 2 && eaten)
    parts.push(
      eaten.enough
        ? `белок в\u00a0норме ${eaten.enough}\u00a0${plural(eaten.enough, 'день', 'дня', 'дней')}`
        : `${eaten.days.length}\u00a0${plural(eaten.days.length, 'день', 'дня', 'дней')} с\u00a0едой в\u00a0дневнике`,
    )
  if (!parts.length && sleep) say(sleep.count, 'ночь в дневнике', 'ночи в дневнике', 'ночей в дневнике')
  return joinNames(parts)
}

// The weeks that can be told, the newest first.
export function toldWeeks(items, goals, today, many = 8) {
  const first = items.reduce((min, e) => (e.date < min ? e.date : min), today)
  const list = []
  for (
    let start = monday(today);
    list.length < many && shift(start, 6) >= first;
    start = shift(start, -7)
  ) {
    const story = weekStory(items, goals, start, today)
    if (story) list.push(story)
  }
  return list
}
