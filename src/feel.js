// How hard one set was, if the person wants to say it. A set of `setsData` may keep `feel`, and when it did
// not work out also `aim`, what was planned: { kg: 60, reps: 8, done: true, feel: 'failed', aim: 12 }.
// A set that gave nothing at all is over but not done: { kg: 60, reps: null, done: false, feel, aim }.
//
// What the next training makes of the marks. Sources and chosen numbers: docs/coach.md.
//   all sets easy          one step more. ACSM 2009: more is due when the work goes beyond the plan.
//   right                  as without marks: one more after two equal trainings.
//   a hard set             the same again. Helms 2016: few repetitions left in reserve, the load is enough.
//   did not work out       as many sets, fewer repetitions. Refalo 2023: going to failure brings no more
//                          muscle. If the first set went well, a longer rest too: Grgic 2018.
//   twice in a row         an easier step. Greig 2020: the plan follows what the person can do.
//   pain or a pause        nothing becomes more, whatever the marks say.
// People misjudge how much is left by about one repetition (Halperin 2022), so one training alone never
// changes the plan of the week.
import { findExercise } from './catalog.js'
import { stretch } from './day.js'
import { exercise } from './names.js'

export const FEEL = {
  easy: 'Легко',
  right: 'В самый раз',
  hard: 'Тяжело',
  failed: 'Не вышло',
}
const MOST = 10000

// The mark of a set, or null. A mark that cannot be true counts as none.
export function setMark(set) {
  if (!set?.feel || !Object.hasOwn(FEEL, set.feel)) return null
  if (set.feel !== 'failed') return set.done === true && set.aim == null ? set.feel : null
  const { aim, reps, done } = set
  if (!Number.isInteger(aim) || aim < 1 || aim > MOST) return null
  return (done ? reps > 0 && reps < aim : reps == null) ? 'failed' : null
}

// Nothing is left to do in this set.
export const passed = (set) => set.done === true || set.feel === 'failed'

// What a page from before the marks sends has no word about them. The marks of the record it began with
// stay where they can still be true. The new page names every set, there `null` means "no mark".
export const withMarks = (sets, before) =>
  sets.map((set, i) => {
    const { feel, aim } = before?.[i] ?? {}
    if (!set || set.feel !== undefined || !feel) return set
    const marked = { ...set, feel, ...(aim != null && { aim }) }
    return setMark(marked) ? marked : set
  })

// One tap on a mark. `plan` is what the set was meant to be. A second tap on the same mark takes it back,
// and with it what «Не вышло» changed: `kept` holds that number as long as the screen is open.
export function tapMark({ kept, ...set }, feel, plan, timed) {
  const own = set.feel === 'failed' && kept ? { ...set, reps: kept, done: true } : set
  const plain = { ...own, feel: null, aim: null }
  if (feel === set.feel) return plain
  if (feel !== 'failed') return { ...plain, done: true, reps: plain.done ? own.reps : set.aim, feel }
  // A number that is not the one of the plan was typed: that is what came out, the aim was higher.
  const typed = own.reps > 0 && own.reps !== plan
  const more = typed ? Math.min(MOST, timed ? stretch(own.reps, 1) : own.reps + 1) : 0
  const aim = Math.max(plan || 0, more) || 1
  const reps = own.reps > 0 && own.reps < aim ? own.reps : oneLess(aim, timed)
  return { ...plain, ...some(reps), feel, aim, kept: own.reps }
}
// «Сколько вышло», one step up or down between nothing and one below the plan.
export function stepMark(set, way, timed) {
  const now = set.reps || 0
  const next = way < 0 ? oneLess(now, timed) : timed ? stretch(now, 1) : now + 1
  return next < set.aim ? { ...set, ...some(next) } : set
}
const oneLess = (n, timed) => (timed ? (n > 5 ? stretch(n, -1) : 0) : Math.max(0, n - 1))
const some = (reps) => (reps > 0 ? { reps, done: true } : { reps: null, done: false })

// "8 из 12"
export const outOf = ({ reps, aim }) => `${reps ?? 0} из ${aim}`

// The next lighter weight that can really be put on: at least one step and at least five per cent.
export const NEXT_KG = { barbell: 2.5, dumbbell: 2, machine: 5 }
export const stepKg = (name) => NEXT_KG[findExercise(name)?.load] ?? 2.5
export function lighterKg(name, kg) {
  const step = stepKg(name)
  return Math.max(0, Math.floor((kg * 0.95) / step + 1e-9) * step)
}

// `last` and `before` are the sets of the last two trainings of one exercise.
export function askedBy(last = [], before = []) {
  const stopped = (sets) => sets.some((set) => setMark(set) === 'failed')
  if (stopped(last)) return stopped(before) ? 'easier' : 'less'
  if (last.some((set) => setMark(set) === 'hard')) return 'same'
  return last.length && last.every((set) => setMark(set) === 'easy') ? 'more' : null
}

// What can be asked for after a set that did not work out: what came out, or two thirds of the plan.
function possible(sets, set, timed) {
  if (set.reps) return set.reps
  const part = (set.aim * 2) / 3
  const done = sets.filter((s) => s.done && s.reps > 0).map((s) => s.reps)
  return Math.max(1, Math.min(...done, timed ? Math.floor(part / 5) * 5 : Math.floor(part)))
}

// The numbers of the next training by the marks of the last one, or null when they decide nothing.
// `rows` are { prior } and what would be suggested without marks, one for every set.
export function byMarks(rows, { name, last, before, timed, careful }) {
  const by = askedBy(last.sets, before?.sets)
  if (careful) {
    const raised = by === 'more' || rows.some((r) => r.prior && r.suggestion.reps > r.prior.reps)
    if (by !== 'less' && by !== 'easier')
      return raised ? { by: 'rest', suggest: ({ prior }) => pick(prior) } : null
  }
  if (!by) return null
  if (by === 'same') return { by, suggest: ({ prior }) => pick(prior) }
  if (by === 'more')
    return {
      by,
      suggest: ({ prior }) =>
        prior?.date === last.date && prior.reps < MOST
          ? { kg: prior.kg, reps: timed ? stretch(prior.reps, 1) : prior.reps + 1 }
          : pick(prior),
    }
  const stopped = last.sets.filter((set) => setMark(set) === 'failed')
  const low = Math.min(...stopped.map((set) => possible(last.sets, set, timed)))
  const kg = Math.min(...stopped.map((set) => set.kg ?? Infinity))
  const suggest = ({ prior }, i) => {
    const set = last.sets[i]
    const now = setMark(set) === 'failed'
    // A set that was not reached last time is not asked for with its old number.
    const base = now
      ? { kg: set.kg ?? prior?.kg ?? 0, reps: possible(last.sets, set, timed) }
      : prior?.date === last.date || !prior
        ? pick(prior)
        : { kg: Math.min(prior.kg, kg), reps: Math.min(prior.reps, low) }
    if (!base || by === 'less') return base
    if (base.kg > 0) return { ...base, kg: lighterKg(name, base.kg) }
    return {
      ...base,
      reps: timed ? stretch(stretch(base.reps, -1), -1) : Math.max(1, base.reps - 2),
    }
  }
  return { by, suggest, tired: setMark(last.sets[0]) !== 'failed', loaded: kg > 0 && kg < Infinity }
}
const pick = (prior) => prior && { kg: prior.kg, reps: prior.reps }

export function whyMarks({ by, tired, loaded }, timed) {
  if (by === 'more')
    return `В прошлый раз все подходы дались легко, поэтому ${timed ? 'чуть дольше' : 'на повтор больше'}.`
  if (by === 'same') return 'В прошлый раз было тяжело, повтори столько же.'
  if (by === 'rest') return 'Пока телу нужен отдых, больше прошлого раза не нужно.'
  if (by === 'less')
    return (
      `В прошлый раз вышло не всё: подходов столько же, ${timed ? 'время короче' : 'повторов меньше'}.` +
      (tired ? ' Отдыхай между подходами на 30 секунд дольше.' : '')
    )
  return loaded
    ? 'Вышло не всё два раза подряд, поэтому вес на шаг меньше.'
    : 'Вышло не всё два раза подряд, поэтому оставь немного в запасе.'
}

const marksOf = (rows) => rows.flatMap((row) => (row.setsData ?? []).map(setMark)).filter(Boolean)

// How the training went by its marks: what more than half of the marked sets say, otherwise "right". `rows`
// are all exercises of the day. Null when fewer than half of the sets have a mark: they do not speak for
// the others.
export function guessAfter(rows) {
  const marks = marksOf(rows)
  const all = rows.flatMap((row) => (row.setsData ?? []).filter(passed)).length
  if (!marks.length || marks.length < all / 2) return null
  const more = (list) => marks.filter((mark) => list.includes(mark)).length > marks.length / 2
  return more(['easy']) ? 'easy' : more(['hard', 'failed']) ? 'hard' : 'right'
}

// For the coach and the helper: how hard an exercise was in its last trainings up to `today`.
// `easy`, `right`, `hard` and `failed` are shares of the marked sets from 0 to 1, `marked` says how many
// there are. `failedInRow` counts the last trainings in a row where something did not work out, `last` is the
// lowest such set of the latest one: { date, did, aim, kg }. Null when the exercise was never trained.
export function effort(items, name, today, trainings = 3) {
  const key = exercise(name)
  const byDate = new Map()
  for (const row of items)
    if (row.type === 'workouts' && row.date <= today && key && exercise(row.name) === key) {
      const sets = (row.setsData ?? []).filter(passed)
      if (sets.length) byDate.set(row.date, [...(byDate.get(row.date) ?? []), ...sets])
    }
  const all = [...byDate].sort(([a], [b]) => b.localeCompare(a))
  if (!all.length) return null
  const seen = all.slice(0, trainings)
  const marks = seen.flatMap(([, sets]) => sets.map(setMark)).filter(Boolean)
  const share = (mark) => (marks.length ? marks.filter((m) => m === mark).length / marks.length : 0)
  const stopped = ([, sets]) => sets.filter((set) => setMark(set) === 'failed')
  const good = all.findIndex((day) => !stopped(day).length)
  const failedInRow = good < 0 ? all.length : good
  const [low] = failedInRow
    ? stopped(all[0]).sort((a, b) => (a.reps ?? 0) / a.aim - (b.reps ?? 0) / b.aim)
    : []
  return {
    trainings: seen.length,
    sets: seen.reduce((sum, [, sets]) => sum + sets.length, 0),
    marked: marks.length,
    ...{ easy: share('easy'), right: share('right'), hard: share('hard'), failed: share('failed') },
    failedInRow,
    last: low ? { date: all[0][0], did: low.reps ?? 0, aim: low.aim, kg: low.kg } : null,
  }
}
