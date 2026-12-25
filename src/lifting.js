import { inSeconds, isTimed, plannedInSeconds, weighed } from './catalog.js'
import { shift, stretch } from './day.js'
import { byMarks, passed, whyMarks } from './feel.js'
import { exercise } from './names.js'

export { exercise }

// Screens ask the same questions about the same list of entries many times while they draw. The
// answer is kept as long as the list itself. Lists are replaced on a change, never edited.
export function remembered(ask) {
  const known = new WeakMap()
  return (items, ...rest) => {
    if (!known.has(items)) known.set(items, new Map())
    const answers = known.get(items)
    const key = JSON.stringify(rest)
    if (!answers.has(key)) answers.set(key, ask(items, ...rest))
    return answers.get(key)
  }
}

function completed(set) {
  return (
    set?.done === true &&
    Number.isFinite(set.kg) &&
    set.kg >= 0 &&
    Number.isInteger(set.reps) &&
    set.reps > 0
  )
}

export function strengthSummary(setsData) {
  const totals = { volume: 0, reps: 0, completed: 0 }
  if (!Array.isArray(setsData)) return totals
  for (const set of setsData) {
    if (!completed(set)) continue
    totals.volume += set.kg * set.reps
    totals.reps += set.reps
    totals.completed++
  }
  return totals
}

// Preserve original set positions, including unfinished ones. A legacy record
// describes identical sets without an explicit completion flag.
function session(row) {
  if (Array.isArray(row.setsData)) {
    return { date: row.date, count: row.setsData.length, at: (i) => row.setsData[i] }
  }
  const count = Number.isInteger(row.sets) && row.sets > 0 && row.sets <= 10000 ? row.sets : 0
  const set = { kg: row.kg, reps: row.reps, done: true }
  return { date: row.date, count, at: (i) => (i < count ? set : undefined) }
}

function sameCompleteSessions(a, b) {
  if (!b || !a.count || a.count !== b.count || a.date === b.date) return false
  for (let i = 0; i < a.count; i++) {
    const x = a.at(i)
    const y = b.at(i)
    if (!completed(x) || !completed(y) || x.kg !== y.kg || x.reps !== y.reps) return false
  }
  return true
}

// How the next sets of an exercise are counted: as the plan says, or as the last time, or as the
// catalogue does. Records from before the countdown (`inReps`) decide nothing.
export const nextInSeconds = remembered((items, date, name, lift = null) => {
  if (lift) return plannedInSeconds(lift)
  const last = items
    .filter((row) => row.type === 'workouts' && row.date <= date && sameExercise(row.name, name))
    .filter((row) => !row.inReps && completedSets(row).length)
    .reduce((a, b) => (a && a.date > b.date ? a : b), null)
  return last ? inSeconds(last) : isTimed(name)
})

// Seconds are never compared with repetitions: `inReps` says which records are asked for. Marks of the last
// training (feel.js) go before the usual rule, then `by` names the one that decided. `careful` is true
// while the body asks for rest.
export const targets = remembered((items, date, name, count = 3, inReps, careful = false) => {
  inReps ??= !isTimed(name)
  const key = exercise(name)
  const more = inReps ? (reps) => reps + 1 : (reps) => stretch(reps, 1)
  const history = items
    .filter((row) => row.type === 'workouts' && row.date < date && key && exercise(row.name) === key)
    .filter((row) => inSeconds(row) !== inReps)
    .map(session)
    .reverse()
    .sort((a, b) => b.date.localeCompare(a.date))
  const canProgress = sameCompleteSessions(history[0], history[1])

  const rows = Array.from({ length: count }, (_, i) => {
    const last = history.find((row) => completed(row.at(i)))
    if (!last) return { prior: null, suggestion: null, reason: 'Нет выполненного подхода' }
    const { kg, reps } = last.at(i)
    const addRep = canProgress && last === history[0] && reps < 10000
    return {
      prior: { kg, reps, date: last.date },
      suggestion: { kg, reps: addRep ? more(reps) : reps },
      reason: addRep ? 'Если было легко' : 'Повторить прошлый подход',
    }
  })
  // A plan that was saved without a single set is no training.
  const [last, before] = history
    .map(({ date, count, at }) => ({
      date,
      sets: Array.from({ length: Math.min(count, 100) }, (_, i) => at(i) ?? {}),
    }))
    .filter(({ sets }) => sets.some(passed))
  const marks = last && byMarks(rows, { name, last, before, timed: !inReps, careful })
  if (!marks) return rows
  const reason = whyMarks(marks, !inReps)
  return rows.map((row, i) => ({ ...row, suggestion: marks.suggest(row, i), reason, by: marks.by }))
})

// A weight in the plan goes before the last time until it was lifted once.
export const fromPlan = (guide, items, date, name, lift, careful = false) => {
  const lifted = (row) =>
    row.type === 'workouts' &&
    row.date < date &&
    row.date > shift(date, -28) &&
    sameExercise(row.name, name) &&
    // Tried is enough: what did not go is not asked for again.
    (completedSets(row).some((set) => set.kg >= lift.kg) ||
      !!row.setsData?.some((set) => set.feel === 'failed' && set.kg >= lift.kg))
  // What did not work out last time gets nothing heavier, and the reason of the marks (`by`) never stands
  // above the numbers of the plan.
  const less = guide.some(({ by }) => by === 'less' || by === 'easier')
  return careful || less || !lift?.kg || items.some(lifted)
    ? guide
    : guide.map((row) =>
        row.prior ? { ...row, by: undefined, suggestion: { kg: lift.kg, reps: lift.reps } } : row,
      )
}

// An exercise of a plan by weeks. If the plan changes its numbers (`leads`), the week says how much, the last
// training only with what weight. Two equal trainings or easy marks do not raise it once more, and a lighter week is
// lighter. "8–10" leaves room between its numbers. What did not go, and a body that asks for rest, still
// take away. If the plan leaves the numbers alone, they grow as always, but the coach does not raise the weight
// of such an exercise, so they stop where he would do it.
// `counts` are the repetitions of a plan that names every set.
export function ofWeek(guide, { sets, reps, volume = '', sec, leads }, counts, careful) {
  if (!leads)
    return guide.map((row) => {
      const { prior, suggestion } = row
      const most = Math.max(reps, sec ? 60 : prior?.kg > 0 ? 12 : 20)
      return prior && suggestion?.reps > Math.max(prior.reps, most)
        ? { ...row, by: undefined, suggestion: { ...suggestion, reps: Math.max(prior.reps, most) } }
        : row
    })
  const said = (volume.match(/\d+/g) ?? []).map(Number)
  // "До отказа" names no number, the last training knows more.
  if (volume && !counts.length && !said.some((n) => n === reps || (sec && n * 60 === reps))) return guide
  const [, low, high] = /(\d+)\s*[-–—]\s*(\d+)(?![\d,.]|\s*(?:кг|kg|%|мин|min))/i.exec(volume) ?? []
  const top = !counts.length && Number(low) === reps ? Math.max(reps, high) : null
  const rest = { by: 'rest', reason: whyMarks({ by: 'rest' }) }
  return guide.map((row, i) => {
    const { suggestion, by, reason } = row
    if (!suggestion) return row
    const least = counts[i] ?? reps
    const most = Math.min(suggestion.reps, top ?? least)
    const held = careful || (by && by !== 'more')
    const now = held ? most : Math.max(least, most)
    const less = careful && (least > now || sets > guide.length)
    return {
      ...row,
      suggestion: { ...suggestion, reps: now },
      ...(less && !by ? rest : { by: now === suggestion.reps ? by : undefined, reason }),
    }
  })
}
// As many sets as the week has. While the body asks for rest not more than the last time.
export function setsNow(items, date, name, { sets }, careful) {
  const rows = rowsOf(items, name).filter(
    (row) => careful && row.date < date && completedSets(row).length,
  )
  const last = rows.reduce((day, row) => (row.date > day ? row.date : day), '')
  const done = rows.filter((row) => row.date === last).map((row) => completedSets(row).length)
  return Math.min(sets, Math.max(0, ...done) || sets)
}

export const sameExercise = (a, b) => exercise(a) === exercise(b)

export function completedSets(row) {
  const { count, at } = session(row)
  return Array.from({ length: Math.min(count, 100) }, (_, i) => at(i)).filter(completed)
}

function uniqueNames(rows) {
  const seen = new Set()
  return rows
    .map((row) => row.name)
    .filter((name) => {
      const key = exercise(name)
      return key && !seen.has(key) && seen.add(key)
    })
}

const newestFirst = (a, b) => b.date.localeCompare(a.date)

// Exercises with at least one completed set, most recent first.
export const strengthNames = remembered((items) => {
  return uniqueNames(
    items.filter((row) => row.type === 'workouts' && completedSets(row).length).sort(newestFirst),
  )
})

// The last earlier day with strength work, exercises in the order they were logged.
export const lastWorkout = remembered((items, date) => {
  const rows = items.filter(
    (row) => row.type === 'workouts' && row.date < date && completedSets(row).length,
  )
  const day = rows.reduce((latest, row) => (row.date > latest ? row.date : latest), '')
  return day ? { date: day, names: uniqueNames(rows.filter((row) => row.date === day)) } : null
})

// Epley estimate. A single repetition is its own maximum. The formula overrates long sets,
// so repetitions above 12 add nothing.
export const oneRepMax = ({ kg, reps }) => (reps === 1 ? kg : kg * (1 + Math.min(reps, 12) / 30))

// The records of every exercise. A question about one of them then does not read the whole diary.
const byExercise = remembered((items) => {
  const rows = new Map()
  for (const row of items) {
    if (row.type !== 'workouts') continue
    const key = exercise(row.name)
    if (!rows.has(key)) rows.set(key, [])
    rows.get(key).push(row)
  }
  return rows
})
export const rowsOf = (items, name) => byExercise(items).get(exercise(name)) ?? []

// One point per day. Without any load the best set is judged by repetitions. Once an exercise
// has been loaded, days without load have no estimate and are only counted.
// A timed exercise is judged by its seconds, or by the weight if it is done with one. Records that are
// counted the other way are left out, `older` says on how many days. Without `inReps` the last record
// decides which of the two is asked for.
export const strengthProgress = remembered((items, name, inReps = null) => {
  const rows = rowsOf(items, name)
    .map((row) => ({ date: row.date, seconds: inSeconds(row), sets: completedSets(row) }))
    .filter((row) => row.sets.length)
  const last = rows.reduce((a, b) => (a && a.date > b.date ? a : b), null)
  const seconds = inReps === null ? !!last?.seconds : !inReps
  const byDate = new Map()
  for (const row of rows)
    if (row.seconds === seconds) byDate.set(row.date, [...(byDate.get(row.date) ?? []), ...row.sets])
  const older = new Set(rows.filter((row) => row.seconds !== seconds).map((row) => row.date)).size
  const loaded =
    (!seconds || weighed(name)) && [...byDate.values()].some((sets) => sets.some((set) => set.kg > 0))
  const score = (set) => (!loaded ? set.reps : seconds ? set.kg : oneRepMax(set))
  let record = null
  const all = [...byDate]
  const scored = all.filter(([, sets]) => sets.some((set) => score(set) > 0))
  const sessions = scored
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, sets]) => {
      const { kg, reps } = sets.reduce((best, set) => {
        const gain = score(set) - score(best)
        return gain > 1e-6 || (Math.abs(gain) <= 1e-6 && set.reps > best.reps) ? set : best
      })
      const value = score({ kg, reps })
      const improved = record !== null && value > record + 1e-6
      record = Math.max(record ?? 0, value)
      const volume = seconds ? 0 : sets.reduce((sum, set) => sum + set.kg * set.reps, 0)
      return { date, best: { kg, reps }, value, volume, sets: sets.length, record: improved }
    })
  return { loaded, sessions, unloaded: all.length - scored.length, seconds, older }
})
