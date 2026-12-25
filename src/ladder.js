// The numbers of the next training. Repetitions grow inside a range, then the weight goes up one step that
// exists in a gym and the repetitions begin again at the lower end. Without a weight the repetitions grow
// up to a top, then a harder form is named. After pain the way back begins at about half.
// Everything here is an offer in grey: a plan and a typed number are never changed.
// The rules, their sources and the numbers chosen by hand: docs/coach.md.
import { findExercise, weighed } from './catalog.js'
import { shift, stretch } from './day.js'
import { loads, spares } from './easier.js'
import { LEAST_REPS, askedBy, setMark, stepKg } from './feel.js'
import { easierForm, harderForm, topReps, withoutBar } from './forms.js'
import { completed, fromPlan, pastSets, remembered, sameExercise, targets } from './lifting.js'
import { repsBySet } from './schedule.js'
import { PLACES, REPEATS, soreNow } from './wellbeing.js'

const between = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 864e5)
const topKg = ({ sets }) => Math.max(0, ...sets.filter(completed).map((set) => set.kg))
const most = ({ sets }) => Math.max(0, ...sets.filter(completed).map((set) => set.reps))
const stopped = ({ sets }) => sets.some((set) => setMark(set) === 'failed')

// «8–12» in the words of the plan is the range that the person wants: [8, 12].
const RANGE_IN_WORDS = /^(?:\d+\s*[×xх*]\s*)?(\d{1,2})\s*[-–—]\s*(\d{1,2})(?![\d\s]*[-–—/]\s*\d)(?!\d)/i
function rangeInPlan(lift, timed) {
  const words = timed ? null : RANGE_IN_WORDS.exec(lift?.volume?.trim() ?? '')
  const [from, to] = words ? [Number(words[1]), Number(words[2])] : [0, 0]
  return from > 0 && from < to ? [from, to] : [0, 0]
}

// THE STEP OF THE WEIGHT

const LEGS = ['quadriceps', 'hamstring', 'gluteal', 'adductors', 'calves']
export const EMPTY_BAR = 20
// NASM: two to five per cent for the upper body, five to ten for the legs.
const SHARE = { legs: 0.05, upper: 0.02 }

// The next weight that can really be taken. `seen` are the weights of the diary: who has a pair of five
// kilos gets it between four and six.
export function nextKg(name, kg, seen = []) {
  const item = findExercise(name)
  const share = item?.main.some((m) => LEGS.includes(m)) ? SHARE.legs : SHARE.upper
  const unit = item?.load === 'body' ? 2.5 : stepKg(name)
  const own = Math.min(...seen.filter((other) => other > kg * (1 + SHARE.upper)))
  if (item?.load === 'dumbbell') {
    // Pairs go by two kilos, in some gyms by two and a half: 7.5 and 12.5 tell which.
    const halves = [kg, ...seen].some((n) => n % 5 === 2.5)
    const next = halves ? (Math.floor(kg / 2.5) + 1) * 2.5 : (Math.floor(kg / 2) + 1) * 2
    return Math.min(own, next)
  }
  const next = kg + unit * Math.max(1, Math.round((kg * share) / unit))
  return Math.min(own > kg + unit / 4 ? own : Infinity, next)
}

// What a set is worth (Epley), as in lifting.js, and what it leaves for another weight.
const worth = (kg, reps) => kg * (1 + reps / 30)
const repsAt = (kg, value) => Math.floor(30 * (value / kg - 1) + 1e-9)
const RANGE = 2
const LONGEST_SET = 20

// The first repetitions at the new weight and the repetitions at the old one that open it. Up to ten per
// cent more (ACSM) the plan stays the lower end. A pair of dumbbells that is half as heavy again needs a
// wider range and begins lower.
export function rangeOf(kg, next, low) {
  const start = next > kg * 1.1 ? Math.min(low, Math.max(LEAST_REPS, Math.round((low * 2) / 3))) : low
  const needed = Math.ceil(30 * (worth(next, start) / kg - 1) - 1e-9)
  const high = Math.max(low + RANGE, Math.min(needed, Math.max(LONGEST_SET, low + RANGE)))
  return { start, high }
}

// WHAT HOLDS EVERYTHING BACK FOR ONE DAY

// Craven 2022: six hours of sleep and less cost strength on the same day.
const SHORT_NIGHT = 6
const PAUSE = 8
const OWN_PAUSE = 15
// Longer than `least` days and clearly longer than usual. Who trains every nine days has no pause.
function paused(dates, date, least) {
  const list = [...new Set(dates)].sort().slice(-7)
  const gap = between(list.at(-1), date)
  const usual = list.slice(1).map((day, i) => between(list[i], day))
  const middle = usual.sort((x, y) => x - y)[Math.floor(usual.length / 2)] ?? 0
  return gap >= least && (gap > middle * 1.5 || gap >= least * 2)
}
function heldBy(items, date, sessions) {
  const today = (type) => items.filter((e) => e.type === type && e.date === date)
  if (today('sleep').some((e) => e.hours > 0 && e.hours <= SHORT_NIGHT))
    return 'Сна было мало, поэтому сегодня не больше прошлого раза.'
  if (today('feeling').some((e) => e.morning === 'empty'))
    return 'Утром не было сил, поэтому сегодня не больше прошлого раза.'
  const trained = items.filter((e) => e.type === 'workouts' && e.date < date).map((e) => e.date)
  const own = sessions.map((s) => s.date)
  return paused(trained, date, PAUSE) || paused(own, date, OWN_PAUSE)
    ? 'После перерыва начни с прошлых чисел.'
    : null
}

// AFTER PAIN

const BACK = [0.5, 0.7, 0.8, 0.9, 1]
const WATCHED = 56
// How far the way back is, or null: { kg and reps of every set, the sentence }. It is measured by the last
// training before the pain began. Pain on several days asks for two good trainings or a week on every step.
function afterPain({ items, date, name, sessions, timed, floor, held }) {
  const hurt = items.filter((e) => e.type === 'feeling' && PLACES[e.pain] && e.date <= date)
  const chains = [...new Set(hurt.map((e) => e.pain))]
    .filter((place) => loads(name, place))
    .map((place) => {
      const dates = hurt.filter((e) => e.pain === place).map((e) => e.date)
      const [last, ...older] = dates.sort().reverse()
      let first = last
      let days = 1
      for (const day of older) {
        if (between(day, first) >= REPEATS) break
        first = day
        days++
      }
      return { first, last, days }
    })
    .filter(({ last }) => between(last, date) <= WATCHED)
    .sort((a, b) => b.last.localeCompare(a.last))
  const [pain] = chains
  // A training that broke off because of the pain is no measure.
  const earlier = pain ? sessions.filter((s) => s.date <= pain.first) : []
  const was = earlier.slice(0, 3).find((s) => !stopped(s)) ?? earlier[0]
  if (!was) return null
  const [kg, reps] = [topKg(was), most(was)]
  if (!reps) return null
  const part = (s) => (kg ? topKg(s) / kg : most(s) / reps)
  const since = sessions.filter((s) => s.date > pain.last)
  if (since.some((s) => part(s) > 0.97)) return null
  const at = since.length ? part(since[0]) : 0
  const other = since.findIndex((s) => Math.abs(part(s) - at) > 0.02)
  const here = since.slice(0, other < 0 ? since.length : other)
  const enough =
    !held &&
    !!here.length &&
    !stopped(here[0]) &&
    (here.length >= (pain.days > 1 ? 2 : 1) || between(here.at(-1).date, date) >= 7)
  const step = kg ? stepKg(name) : 1
  const size = (share) =>
    kg
      ? Math.max(Math.min(floor, kg), Math.floor((kg * share) / step + 1e-9) * step, Math.min(step, kg))
      : timed
        ? Math.max(5, Math.round((reps * share) / 5) * 5)
        : Math.max(1, Math.round(reps * share))
  const now = kg ? at * kg : at * reps
  const share = !since.length ? BACK[0] : enough ? (BACK.find((x) => size(x) > now + 1e-6) ?? 1) : null
  const to = share ? size(share) : now
  // An empty bar may be more than half. Then the repetitions make up for it.
  const lighter = kg && share && to > kg * share * 1.15 ? (kg * share) / to : 1
  return {
    last: was,
    suggest: (set) =>
      kg
        ? { kg: Math.min(set.kg, to), reps: Math.max(1, Math.round(set.reps * lighter)) }
        : { kg: 0, reps: Math.min(set.reps, to) },
    reason: !since.length
      ? kg
        ? 'После боли начни примерно с половины веса. Если заболит, остановись.'
        : timed
          ? 'После боли начни примерно с половины времени. Если заболит, остановись.'
          : 'После боли начни примерно с половины повторов. Если заболит, остановись.'
      : enough
        ? kg
          ? 'Боли больше не было, поэтому вес на шаг больше.'
          : timed
            ? 'Боли больше не было, поэтому чуть дольше.'
            : 'Боли больше не было, поэтому повторов больше.'
        : 'После боли прибавляй понемногу, сегодня столько же.',
  }
}

// ONE STEP MORE

// «Тяжело» holds the numbers for three complete trainings, for two when the last five were all complete.
const ALIKE = 3
const TRUSTED = 5
const TRIED = 42
const AGAIN = 4
const LONGEST_HOLD = 60
const LONGEST_BODY = 30
const YOUNG_SET = 15

const same = (a, b) =>
  a.sets.length === b.sets.length &&
  a.sets.every((set, i) => set.kg === b.sets[i].kg && set.reps === b.sets[i].reps)
// How many trainings in a row were the same and complete.
const inRow = (sessions) => {
  const n = sessions.findIndex((s) => !s.sets.every(completed) || !same(s, sessions[0]))
  return n < 0 ? sessions.length : n
}

const bodyKg = (items) => {
  const rows = items.filter((e) => e.type === 'weight' && e.kg > 0)
  return rows.length ? rows.reduce((a, b) => (b.date > a.date ? b : a)).kg : 70
}

const MORE_KG = 'Все подходы вышли, поэтому вес больше, а повторов меньше.'
const EASY_KG = 'Все подходы дались легко, поэтому вес больше.'
const SLOWLY_ON = 'Тяжело, но всё сделано несколько раз подряд, поэтому сегодня чуть больше.'

// The next step: { sets: [{ kg, reps }], reason, by } or null when the last numbers stay.
function climb({ items, date, name, sessions, timed, lift, young, spare }) {
  const [last] = sessions
  const { sets } = last
  if (!sets.every(completed)) return null
  const asked = askedBy(sets, sessions[1]?.sets)
  const patient = asked === 'same'
  const steady = sessions.slice(0, TRUSTED).filter((s) => s.sets.every(completed) && !stopped(s)).length
  if (patient && inRow(sessions) < (steady === TRUSTED ? ALIKE - 1 : ALIKE)) return null
  const top = topKg(last)
  // Lighter sets before the heavy ones are a warm-up and stay.
  const works = sets.map((set) => set.kg >= top * 0.8)
  const ladder = lift ? repsBySet(lift) : []
  const [bottom, ceiling] = rangeInPlan(lift, timed)
  const run = sessions.findIndex((s) => topKg(s) !== top)
  const first = sessions.at(run < 0 ? -1 : run - 1).sets
  const lows = sets.map(
    (set, i) =>
      ladder[i] ||
      bottom ||
      lift?.reps ||
      (completed(first[i]) ? Math.min(first[i].reps, set.reps) : set.reps),
  )
  const spareReps = asked === 'more' ? 2 : 0
  const all = (test) => sets.every((set, i) => !works[i] || test(set, lows[i], i))
  const put = (change) => sets.map((set, i) => (works[i] ? change(set, lows[i], i) : set))
  const slow = patient && { reason: SLOWLY_ON, by: 'steady' }

  const cap = timed ? Math.max(LONGEST_HOLD, ...lows) : 0
  // Where the range of a weight ends, as long as the next one was not offered yet.
  let ends = null
  if (top > 0 && !young && (!timed || weighed(name))) {
    const load = findExercise(name)?.load
    const seen = items
      .filter((e) => e.type === 'workouts' && (load === 'dumbbell' || sameExercise(e.name, name)))
      .filter((e) => load !== 'dumbbell' || findExercise(e.name)?.load === load)
      .flatMap((e) => (e.setsData ?? []).filter(completed).map((set) => set.kg))
    const to = nextKg(name, top, seen)
    // The next weight was here lately and did not stay: a little more is needed this time.
    const tried = sessions.some((s) => s.date >= shift(date, -TRIED) && topKg(s) >= to) ? RANGE : 0
    // On a bar the own body is lifted too.
    const own = load === 'body' ? bodyKg(items) : 0
    const range = (low) => rangeOf(top + own, to + own, low)
    const highs = lows.map((low) => (timed ? cap : Math.max(range(low).high, ceiling) + tried))
    // Offered and not taken: it comes back with every fourth training, until then the repetitions grow.
    const ready = (s) =>
      s.sets.length && topKg(s) === top && s.sets.every((set, i) => !works[i] || set.reps >= highs[i])
    const waits = sessions.findIndex((s) => !ready(s))
    const offered = waits < 0 ? sessions.length : waits
    if (
      all((set, _, i) => set.reps + (timed ? 0 : spareReps) >= highs[i]) &&
      (!offered || offered % AGAIN === 1)
    ) {
      const next = put((set, low, i) => {
        const kg = set.kg + to - top
        if (timed) return { kg, reps: low }
        const { start } = range(low)
        const can = repsAt(kg + own, worth(set.kg + own, Math.min(set.reps, highs[i]) + spareReps))
        return { kg, reps: Math.min(low, Math.max(start, can)) }
      })
      const fewer = next.some((set, i) => set.reps < sets[i].reps)
      return { sets: next, reason: fewer ? MORE_KG : EASY_KG, by: 'kg' }
    }
    if (!offered) ends = highs
  }
  if (timed) {
    if (all((set) => set.reps >= cap)) return null
    return {
      sets: put((set) => ({ ...set, reps: Math.min(Math.max(cap, set.reps), stretch(set.reps, 1)) })),
      ...slow,
    }
  }
  // Without a weight the top is the end of the range, or the plan when it asks for more.
  // Without a next form the sets may grow long, close to the end they still build muscle.
  const form = !top && harderForm(name, spare)
  const end = (low, i) =>
    top > 0
      ? (ends?.[i] ?? Math.max(low, young ? YOUNG_SET : LONGEST_SET + 5))
      : Math.max(low, form ? topReps(name) : LONGEST_BODY)
  if (all((set, low, i) => set.reps >= end(low, i))) {
    return form
      ? {
          sets,
          reason: `Повторов уже много, пора на вариант сложнее: «${form}».`,
          by: 'form',
          form: { name: form, harder: true },
        }
      : null
  }
  // A weight gets two repetitions at once when the marks say that nothing was hard.
  const marks = sets.map(setMark).filter(Boolean)
  const stride = top > 0 && marks.length && marks.every((mark) => mark !== 'hard') ? 2 : 1
  // Sets that lag behind catch up first.
  const level = sets.map((set, i) => set.reps - lows[i])
  const best = Math.max(...level.filter((_, i) => works[i]))
  const even = all((_, low, i) => level[i] === best)
  return {
    sets: put((set, low, i) =>
      (even || level[i] < best) && set.reps < end(low, i)
        ? { ...set, reps: Math.min(even ? Infinity : low + best, end(low, i), set.reps + stride) }
        : set,
    ),
    ...slow,
  }
}

// THE ANSWER

const plain = ({ kg, reps }) => ({ kg, reps })

// The same rows as `targets`: { prior, suggestion, reason, by }. `careful` is true while the body asks for
// rest, `young` under eighteen, `bar` is the empty bar of the person. A form that stands in the plan
// `week` already is not offered.
export const nextSets = remembered((items, date, name, count = 3, inReps, lift = null, more = {}) => {
  const { careful = false, young = false, bar = EMPTY_BAR, week } = more
  const taken = (week ?? []).flatMap((day) => (day?.lifts ?? []).map((own) => own.name))
  const timed = !inReps
  const usual = targets(items, date, name, count, inReps, careful)
  const sessions = pastSets(items, date, name, inReps)
  const [last, before] = sessions
  if (!last) return usual
  const spare = (other) =>
    spares(other, soreNow(items, date)) && !taken.some((own) => sameExercise(own, other))
  const stay = (reason, more) =>
    usual.map((row) => ({
      ...row,
      suggestion: row.prior && plain(row.prior),
      reason,
      by: undefined,
      ...more,
    }))
  const isBar = findExercise(name)?.load === 'barbell'
  // Who trains with a lighter bar has written it down.
  const lightest = Math.min(...sessions.map(topKg).filter(Boolean))
  const floor = isBar ? Math.min(bar, lightest) : 0

  const reasonToWait = heldBy(items, date, sessions)
  const held = careful || !!reasonToWait
  const pain = afterPain({ items, date, name, sessions, timed, floor, held })
  if (pain) {
    const sets = pain.last.sets.filter(completed)
    return usual.map((row, i) => ({
      ...row,
      suggestion: row.prior && pain.suggest(sets[i] ?? sets.at(-1)),
      reason: pain.reason,
      by: 'pain',
    }))
  }

  const asked = askedBy(last.sets, before?.sets)
  if (asked === 'less' || asked === 'easier') {
    const [now, old] = [
      topKg(last) || Math.max(...last.sets.map((s) => s.kg ?? 0)),
      before ? topKg(before) : 0,
    ]
    // The first training with a new weight is allowed to be shorter.
    if (asked === 'less' && before && now > old) {
      const aim = Math.max(...last.sets.map((set) => set.aim ?? set.reps ?? 0))
      if (most(last) >= Math.min(3, aim) && most(last) >= aim / 2)
        return usual.map((row) => ({
          ...row,
          reason: 'Вес новый, поэтому повторов пока меньше, это нормально.',
          by: 'new',
        }))
      return usual.map((row, i) => ({
        ...row,
        suggestion:
          row.prior && plain(before.sets[i]?.reps ? before.sets[i] : before.sets.find(completed)),
        reason: 'Для нового веса пока рано, вернись к прошлому.',
        by: 'back',
      }))
    }
    if (!isBar || !usual.some((row) => row.suggestion?.kg > 0 && row.suggestion.kg < floor)) return usual
    const other = withoutBar(name, spare)
    return usual.map((row) => ({
      ...row,
      suggestion: row.suggestion && {
        kg: Math.max(floor, row.suggestion.kg),
        reps: Math.max(1, Math.min(row.suggestion.reps, (row.prior?.reps ?? 2) - 1)),
      },
      reason: other
        ? `Легче пустого грифа не бывает. Попробуй «${other}».`
        : 'Легче пустого грифа не бывает, поэтому повторов меньше.',
      ...(other && { form: { name: other } }),
    }))
  }

  const planned = fromPlan(usual, items, date, name, lift, careful)
  if (planned !== usual) return held ? stay('Повторить прошлый подход') : planned
  // Half of the plan and less: the numbers grow from there, and an easier form is named.
  const goal = lift && !(topKg(last) > 0) && !timed ? lift.reps : 0
  const step = climb({ items, date, name, sessions, timed, lift, young, spare })
  if (step && step.by !== 'form' && held)
    return stay(careful ? 'Пока телу нужен отдых, больше прошлого раза не нужно.' : reasonToWait, {
      by: 'rest',
    })
  const form = most(last) <= goal / 2 && easierForm(name, spare, most(last))
  const said = form
    ? {
        reason: `По плану ${goal}, а вышло ${most(last)}. Попробуй вариант легче: «${form}».`,
        by: 'form',
        form: { name: form },
      }
    : null
  if (!step)
    return said ? stay(said.reason, said) : asked === 'same' ? usual : stay('Повторить прошлый подход')
  return usual.map((row, i) => ({
    prior: row.prior,
    suggestion: row.prior && plain(step.sets[i] ?? step.sets.at(-1)),
    reason: said?.reason ?? step.reason ?? (asked === 'more' ? usual[0].reason : 'Все подходы вышли'),
    by: said?.by ?? step.by ?? (asked === 'more' ? 'more' : undefined),
    ...((said ?? step).form && { form: (said ?? step).form }),
  }))
})
