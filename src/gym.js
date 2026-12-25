import { findExercise, groupOf, groups, inSeconds, isTimed, muscleNames, tires } from './catalog.js'
import { days, lasting, monday, shift } from './day.js'
import { passed } from './feel.js'
import {
  completedSets,
  lastWorkout,
  remembered,
  rowsOf,
  rowsOn,
  sameExercise,
  strengthNames,
  strengthProgress,
} from './lifting.js'

// Pairs that a normal gym has. Red 25, blue 20, yellow 15 as in competitions.
const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25]

// Plates for one side of the bar, heaviest first. `rest` is what the plates cannot make up in total.
export function plates(kg, bar = 20) {
  const list = []
  let grams = Math.round(((kg - bar) / 2) * 1000)
  if (!(grams > 0)) return { list, rest: Math.min(0, Math.round((kg - bar) * 1000) / 1000) }
  for (const plate of PLATES)
    while (grams >= plate * 1000 && list.length < 20) {
      list.push(plate)
      grams -= plate * 1000
    }
  return { list, rest: (grams * 2) / 1000 }
}

// Lighter sets before the working one, each heavier than the one before and loadable with plates.
export function warmup(kg, bar = 20) {
  if (!(kg >= bar + 10)) return []
  const sets = [{ kg: bar, reps: 10 }]
  for (const [share, reps] of [
    [0.5, 5],
    [0.7, 3],
    [0.85, 2],
  ]) {
    const load = Math.round((kg * share) / 2.5) * 2.5
    if (load >= sets.at(-1).kg + 5 && load <= kg - 2.5) sets.push({ kg: load, reps })
  }
  return sets
}

// What is still open on a day: `left` of the plan, the exercise in the middle of its sets and the next one.
export function openWork(entries, queue) {
  const left = queue.filter((name) => !entries.some((e) => sameExercise(e.name, name)))
  const open = entries.find((e) => e.setsData?.some((s) => !passed(s)))
  const started = entries.some((e) => !e.setsData || completedSets(e).length > 0)
  return { left, open, next: open?.name ?? left[0], started }
}

// A saved plan without a single finished set is not a training day yet.
export const trained = (row) =>
  row.type === 'workouts' && (!Array.isArray(row.setsData) || completedSets(row).length > 0)

export const trainingDays = remembered((items) => new Set(items.filter(trained).map((row) => row.date)))

export function weekTraining(items, date) {
  const all = trainingDays(items)
  return days(monday(date), 7).filter((day) => all.has(day))
}

// Weeks in a row with at least one training. The current week counts only once it has one,
// and does not break the row before that.
export const streak = remembered((items, today) => {
  const weeks = new Set([...trainingDays(items)].filter((day) => day <= today).map(monday))
  let week = monday(today)
  if (!weeks.has(week)) week = shift(week, -7)
  let count = 0
  while (weeks.has(week)) {
    count++
    week = shift(week, -7)
  }
  return count
})

const DAY = 86400000
const between = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / DAY)

// For every muscle: how many days ago it worked and how tired it looks on the map.
// 2 is today or yesterday, 1 is two or three days ago. A helping muscle rests one step faster.
export const recovery = remembered((items, date) => {
  const map = {}
  for (const row of items) {
    if (!trained(row) || row.date > date) continue
    const found = findExercise(row.name)
    if (!found) continue
    const ago = between(row.date, date)
    const base = ago <= 1 ? 2 : ago <= 3 ? 1 : 0
    for (const [muscles, main] of [
      [found.main, tires(found)],
      [found.help, false],
    ])
      for (const muscle of muscles) {
        const now = (map[muscle] ??= { ago: null, level: 0 })
        if (main) now.ago = now.ago === null ? ago : Math.min(now.ago, ago)
        now.level = Math.max(now.level, main ? base : base - 1)
      }
  }
  return map
})

// The group that has rested longest among those the person really trains.
export const mostRested = remembered((items, date) => {
  const from = shift(date, -45)
  const map = recovery(
    items.filter((row) => row.date >= from),
    date,
  )
  let best = null
  for (const [id, [name, muscles]] of Object.entries(groups)) {
    const ago = Math.min(...muscles.map((m) => map[m]?.ago ?? Infinity))
    if (Number.isFinite(ago) && ago >= 2 && (!best || ago > best.ago)) best = { id, name, ago }
  }
  return best
})

// What to repeat today: the latest training that worked the muscles with the longest rest.
export const nextWorkout = remembered((items, date) => {
  const group = mostRested(items, date)?.id
  const latest = lastWorkout(items, date)
  for (
    let day = latest;
    group && day && day.date >= shift(date, -45);
    day = lastWorkout(items, day.date)
  )
    if (trainedGroups(day.names.map((name) => ({ name }))).includes(group)) return day
  return latest
})

// Muscle groups of the given exercises, in the order they were trained. Cardio and light exercises
// belong to none.
export function trainedGroups(rows) {
  const ids = []
  for (const item of rows.map((row) => findExercise(row.name)))
    for (const muscle of item && tires(item) ? item.main : []) {
      const id = groupOf(muscle)
      if (id && !ids.includes(id)) ids.push(id)
    }
  return ids
}

export function joinNames(names) {
  const list = names.map((name, i) => (i ? name.toLowerCase() : name))
  return list.length < 2 ? (list[0] ?? '') : list.slice(0, -1).join(', ') + ' и ' + list.at(-1)
}

// "Грудь и спина". A training without anything else is called "Кардио" or after its small muscles:
// "Шея и предплечья".
export function groupNames(rows, most) {
  const names = trainedGroups(rows).map((id) => groups[id][0])
  if (names.length) return joinNames(names.slice(0, most))
  const items = rows.map((row) => findExercise(row.name)).filter(Boolean)
  if (items.some((item) => item.cardio)) return 'Кардио'
  const small = joinNames(
    [...new Set(items.flatMap((item) => item.main))].slice(0, most).map((m) => muscleNames[m]),
  )
  return small && small[0].toUpperCase() + small.slice(1)
}

// One set in words: "60 кг × 8", "8 повт.", "40 сек", "24 кг × 40 сек".
export const inWords = ({ kg, reps }, seconds) =>
  (kg > 0 ? String(kg).replace('.', ',') + ' кг × ' : '') +
  (seconds ? lasting(reps) : kg > 0 ? reps : reps + ' повт.')

export const plural = (n, one, few, many) => {
  const tens = n % 100
  const last = n % 10
  if (tens > 10 && tens < 20) return many
  return last === 1 ? one : last > 1 && last < 5 ? few : many
}

// Tells whether set `index` beats everything before it. The very first training of an exercise
// has nothing to beat. Returns the previous best set or null.
export function newRecord(items, date, name, sets, index, inReps = !isTimed(name)) {
  const before = rowsOf(items, name).filter((row) => row.date < date)
  const old = strengthProgress(before, name, inReps)
  if (!old.sessions.length) return null
  const session = (setsData) =>
    strengthProgress(
      [...before, { type: 'workouts', date, name, setsData, sec: !inReps }],
      name,
      inReps,
    ).sessions.at(-1)
  const others = session(sets.filter((_, i) => i !== index))
  const now = session(sets)
  if (now?.date !== date || !now.record) return null
  if (others?.date === date && others.record && others.value >= now.value - 1e-6) return null
  const best = old.sessions.reduce((a, b) => (b.value >= a.value ? b : a))
  return { was: best.best, date: best.date, now: now.best }
}

// The best result of every exercise, the freshest record first.
export const records = remembered((items) => {
  return strengthNames(items)
    .map((name) => {
      const { loaded, sessions, seconds } = strengthProgress(items, name)
      if (!sessions.length) return null
      const best = sessions.reduce((a, b) => (b.value > a.value + 1e-6 ? b : a))
      return {
        name,
        loaded,
        seconds,
        best: best.best,
        value: best.value,
        date: best.date,
        beaten: best.record,
      }
    })
    .filter(Boolean)
    .sort((a, b) => b.date.localeCompare(a.date))
})

// The day of an exercise as it looked on that evening. Later records change it only when they brought the
// first weight, and only then the older ones are gone through again.
function dayOf(items, date, row) {
  const inReps = !inSeconds(row)
  const on = ({ loaded, seconds, sessions }) => ({
    loaded,
    seconds,
    last: sessions.find((s) => s.date === date),
  })
  const now = on(strengthProgress(items, row.name, inReps))
  if (now.last || !now.loaded) return now
  const until = rowsOf(items, row.name).filter((x) => x.date <= date)
  return on(strengthProgress(until, row.name, inReps))
}

// Totals of one day for the summary screen.
export const daySummary = remembered((items, date) => {
  const rows = rowsOn(items, date).filter(trained)
  let volume = 0,
    sets = 0
  const beaten = []
  for (const row of rows) {
    const done = completedSets(row)
    sets += done.length
    if (!inSeconds(row)) volume += done.reduce((sum, set) => sum + set.kg * set.reps, 0)
    const { last, seconds } = dayOf(items, date, row)
    if (last?.record && !beaten.some((x) => sameExercise(x.name, row.name)))
      beaten.push({ name: row.name, ...last.best, ...(seconds && { seconds }) })
  }
  return { rows, sets, volume, records: beaten, groups: trainedGroups(rows) }
})
