// How hard one set was, if the person wants to say it. A set of `setsData` may keep `feel`, and when it did
// not work out also `aim`, what was planned: { kg: 60, reps: 8, done: true, feel: 'failed', aim: 12 }.
// A set that gave nothing at all is over but not done: { kg: 60, reps: null, done: false, feel, aim }.
//
// What the next training makes of the marks. Sources and chosen numbers: docs/coach.md.
//   all sets easy          one step more. ACSM 2009: more is due when the work goes beyond the plan.
//   right                  as without marks: one more after two equal trainings.
//   half of the sets hard  the same again. Helms 2016: few repetitions left in reserve, the load is enough.
//                          One hard set, above all the last one, is what a good training looks like.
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

// A warm-up set, { kg: 20, reps: 10, done: true, warm: true }, only prepares for the others. It is no record,
// no volume and has no mark, and the next training is counted without it.
export const workingSets = (row) => (row.setsData ?? []).filter((set) => !set?.warm)

// The mark of a set, or null. A mark that cannot be true counts as none.
export function setMark(set) {
  if (set?.warm || typeof set?.feel !== 'string' || !Object.hasOwn(FEEL, set.feel)) return null
  if (set.feel !== 'failed') return set.done === true && set.aim == null ? set.feel : null
  const { aim, reps, done } = set
  if (!Number.isInteger(aim) || aim < 1 || aim > MOST) return null
  return (done ? reps > 0 && reps < aim : reps == null) ? 'failed' : null
}

// How many more repetitions could have been done. This is a finer word for the same mark and never says
// something else: `left` 0 and 1 is hard, 2 and 3 is right, from 4 on it was easy. docs/coach.md
export const LEFT = { easy: [4, 10], right: [2, 3], hard: [0, 1] }
export const leftOf = (set) => {
  const [from, to] = LEFT[setMark(set)] ?? []
  return Number.isInteger(set?.left) && set.left >= from && set.left <= to ? set.left : null
}
// One step of «Ещё смогу». Over the edge of a mark the next one begins.
export function stepLeft(set, way) {
  const [from, to] = LEFT[setMark(set)]
  const now = leftOf(set)
  const left =
    now === null ? (way < 0 ? from : Math.min(to, from + 1)) : Math.min(10, Math.max(0, now + way))
  return { ...set, left, feel: Object.keys(LEFT).find((id) => left >= LEFT[id][0]) }
}

// Nothing is left to do in this set.
export const passed = (set) => set.done === true || set.feel === 'failed'

// What a page from before the marks sends has no word about them. The marks of the record it began with
// stay where they can still be true. The new page names every set, there `null` means "no mark". The same
// goes for the warm-up sets and for how many more could have been done.
export const withMarks = (sets, before) =>
  sets.map((set, i) => {
    const { feel, aim, warm, left } = before?.[i] ?? {}
    if (!set) return set
    if (warm && set.warm === undefined) return { ...set, warm, feel: null, aim: null }
    const marked = { ...set, feel, ...(aim != null && { aim }) }
    const known = set.feel === undefined && feel && setMark(marked) ? marked : set
    const finer = { ...known, left }
    return left != null && set.left === undefined && leftOf(finer) === left ? finer : known
  })

// One tap on a mark. `plan` is what the set was meant to be. A second tap on the same mark takes it back,
// and with it what «Не вышло» changed: `kept` holds that number as long as the screen is open.
export function tapMark({ kept, ...set }, feel, plan, timed) {
  // As many typed as were planned: the mark is no longer true, see `typeOut`.
  const now = setMark({ ...set, reps: set.reps || null })
  const own = now === 'failed' && kept ? { ...set, reps: kept, done: true } : set
  const plain = { ...own, feel: null, aim: null, ...(own.left != null && { left: null }) }
  if (feel === now) return plain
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

// What is typed into a set that did not work out is what came out. The mark stays, the number in `kept`
// does not come back. Nothing, or 0, is nothing done. The row holds the text of its fields.
export function typeOut(row, changes) {
  const next = { ...row, ...changes }
  if (row.feel !== 'failed' || next.reps === row.reps) return next
  const nothing = /^[\s0:]*$/.test(next.reps)
  return { ...next, ...(nothing && { reps: '' }), done: !nothing, kept: null }
}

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
  const hard = last.filter((set) => setMark(set) === 'hard').length
  if (hard && hard >= last.filter(passed).length / 2) return 'same'
  return last.length && last.every((set) => setMark(set) === 'easy') ? 'more' : null
}

// What can be asked for after a set that did not work out: what came out, or two thirds of the plan.
function possible(sets, set, timed) {
  if (set.reps) return set.reps
  const part = (set.aim * 2) / 3
  const done = sets.filter((s) => s.done && s.reps > 0).map((s) => s.reps)
  return Math.max(1, Math.min(...done, timed ? Math.floor(part / 5) * 5 : Math.floor(part)))
}

// When the weight goes down the repetitions do not shrink below this, or below a plan of fewer.
export const LEAST_REPS = 5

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
    const least = Math.min(LEAST_REPS, now ? set.aim : prior.reps)
    if (base.kg > 0) return { kg: lighterKg(name, base.kg), reps: Math.max(base.reps, least) }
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

const marksOf = (rows) => rows.flatMap((row) => workingSets(row).map(setMark)).filter(Boolean)

// How the training went by its marks: "hard" when half of all sets were hard or did not work out, "easy"
// when more than half were easy, otherwise "right". `rows` are all exercises of the day. Null when fewer
// than half of the sets have a mark: they do not speak for the others.
export function guessAfter(rows) {
  const marks = marksOf(rows)
  const all = rows.flatMap((row) => workingSets(row).filter(passed)).length
  if (!marks.length || marks.length < all / 2) return null
  const share = (...list) => marks.filter((mark) => list.includes(mark)).length / all
  return share('easy') > 0.5 ? 'easy' : share('hard', 'failed') >= 0.5 ? 'hard' : 'right'
}

// For the coach and the helper: how hard an exercise was in its last trainings up to `today`.
// `easy`, `right`, `hard` and `failed` are shares of all `sets` from 0 to 1, `marked` says how many have a
// mark. `failedInRow` counts the last trainings in a row where something did not work out, `last` is the
// lowest such set of the latest one: { date, did, aim, kg }. Null when the exercise was never trained.
export function effort(items, name, today, trainings = 3) {
  const key = exercise(name)
  const byDate = new Map()
  for (const row of items)
    if (row.type === 'workouts' && row.date <= today && key && exercise(row.name) === key) {
      const sets = workingSets(row).filter(passed)
      if (sets.length) byDate.set(row.date, [...(byDate.get(row.date) ?? []), ...sets])
    }
  const all = [...byDate].sort(([a], [b]) => b.localeCompare(a))
  if (!all.length) return null
  const seen = all.slice(0, trainings)
  const marks = seen.flatMap(([, sets]) => sets.map(setMark)).filter(Boolean)
  const sets = seen.reduce((sum, [, sets]) => sum + sets.length, 0)
  const share = (mark) => marks.filter((m) => m === mark).length / sets
  const stopped = ([, sets]) => sets.filter((set) => setMark(set) === 'failed')
  const good = all.findIndex((day) => !stopped(day).length)
  const failedInRow = good < 0 ? all.length : good
  const [low] = failedInRow
    ? stopped(all[0]).sort((a, b) => (a.reps ?? 0) / a.aim - (b.reps ?? 0) / b.aim)
    : []
  return {
    trainings: seen.length,
    sets,
    marked: marks.length,
    ...{ easy: share('easy'), right: share('right'), hard: share('hard'), failed: share('failed') },
    failedInRow,
    last: low ? { date: all[0][0], did: low.reps ?? 0, aim: low.aim, kg: low.kg } : null,
  }
}
