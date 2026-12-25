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
const within = (day, date, days) => day <= date && between(day, date) < days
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
  // The answer about a week that was missed stands on its first day, so this is that week and the next one.
  if (items.some((e) => e.type === 'feeling' && e.missed === 'ill' && within(e.date, date, 14)))
    return 'После болезни сегодня не больше прошлого раза.'
  const trained = items.filter((e) => e.type === 'workouts' && e.date < date).map((e) => e.date)
  const own = sessions.map((s) => s.date)
  return paused(trained, date, PAUSE) || paused(own, date, OWN_PAUSE)
    ? 'После перерыва начни с прошлых чисел.'
    : null
}

// THE WAY BACK, AFTER PAIN AND AFTER A LONG BREAK

const BACK = [0.5, 0.7, 0.8, 0.9, 1]
const WATCHED = 56
// The way back to the training `was`, or null at its end: { kg and reps of every set, the sentence }.
// `since` are the trainings after it, `from` is the share it begins with. One good training makes a step,
// on a `slow` way two of them or a week.
function wayBack({ was, since, from, slow, words, by, name, date, timed, floor, held }) {
  const [kg, reps] = [topKg(was), most(was)]
  if (!reps) return null
  const part = (s) => (kg ? topKg(s) / kg : most(s) / reps)
  if (since.some((s) => part(s) > 0.97)) return null
  const at = since.length ? part(since[0]) : 0
  const other = since.findIndex((s) => Math.abs(part(s) - at) > 0.02)
  const here = since.slice(0, other < 0 ? since.length : other)
  const enough =
    !held &&
    !!here.length &&
    !stopped(here[0]) &&
    (here.length >= (slow ? 2 : 1) || between(here.at(-1).date, date) >= 7)
  const step = kg ? stepKg(name) : 1
  const size = (share) =>
    kg
      ? Math.max(Math.min(floor, kg), Math.floor((kg * share) / step + 1e-9) * step, Math.min(step, kg))
      : timed
        ? Math.max(5, Math.round((reps * share) / 5) * 5)
        : Math.max(1, Math.round(reps * share))
  const now = kg ? at * kg : at * reps
  const share = !since.length ? from : enough ? (BACK.find((x) => size(x) > now + 1e-6) ?? 1) : null
  const to = share ? size(share) : now
  // An empty bar may be more than half. Then the repetitions make up for it.
  const lighter = kg && share && to > kg * share * 1.15 ? (kg * share) / to : 1
  const kind = kg && lighter === 1 ? 'kg' : timed ? 'time' : 'reps'
  return {
    last: was,
    by,
    to,
    suggest: (set) =>
      kg
        ? { kg: Math.min(set.kg, to), reps: Math.max(1, Math.round(set.reps * lighter)) }
        : { kg: 0, reps: Math.min(set.reps, to) },
    reason: !since.length ? words.begin[kind] : enough ? words.step[kind] : words.same,
  }
}
// A training that broke off is no measure.
const measure = (sessions) => sessions.slice(0, 3).find((s) => !stopped(s)) ?? sessions[0]

const PAIN = {
  begin: {
    kg: 'После боли начни примерно с половины веса. Если заболит, остановись.',
    time: 'После боли начни примерно с половины времени. Если заболит, остановись.',
    reps: 'После боли начни примерно с половины повторов. Если заболит, остановись.',
  },
  step: {
    kg: 'Боли больше не было, поэтому вес на шаг больше.',
    time: 'Боли больше не было, поэтому чуть дольше.',
    reps: 'Боли больше не было, поэтому повторов больше.',
  },
  same: 'После боли прибавляй понемногу, сегодня столько же.',
}
// Measured by the last training before the pain began. Who has not come back to the exercise yet begins
// at half, however long ago the pain was.
function afterPain({ items, sessions, ...about }) {
  const { name, date } = about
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
      return { first, last, days, since: sessions.filter((s) => s.date > last) }
    })
    .filter(({ last, since }) => !since.length || between(last, date) <= WATCHED)
    .sort((a, b) => b.last.localeCompare(a.last))
  const [pain] = chains
  const was = pain && measure(sessions.filter((s) => s.date <= pain.first))
  if (!was) return null
  return wayBack({
    ...{ ...about, was, since: pain.since, from: BACK[0], slow: pain.days > 1 },
    ...{ words: PAIN, by: 'pain' },
  })
}

// Up to a month off about a fifth less, longer much less and more slowly back.
const LONG = 28
const VERY_LONG = 56
const BREAK = {
  begin: {
    kg: 'Перерыв был долгим, поэтому вес меньше прошлого.',
    time: 'Перерыв был долгим, поэтому времени меньше.',
    reps: 'Перерыв был долгим, поэтому повторов меньше.',
  },
  step: {
    kg: 'После перерыва всё вышло, поэтому вес на шаг больше.',
    time: 'После перерыва всё вышло, поэтому чуть дольше.',
    reps: 'После перерыва всё вышло, поэтому повторов больше.',
  },
  same: 'После перерыва прибавляй понемногу, сегодня столько же.',
}
function afterBreak({ items, sessions, ...about }) {
  const { name, date } = about
  const main = findExercise(name)?.main ?? []
  // While another exercise trains the same muscles, as in a plan by phases, there is no break.
  const worked = (from, to) =>
    items
      .filter((e) => e.type === 'workouts' && e.date > from && e.date < to)
      .filter((e) => findExercise(e.name)?.main.some((m) => main.includes(m)))
      .filter((e) => !e.setsData || e.setsData.some(completed))
      .reduce((last, e) => (e.date > last ? e.date : last), from)
  for (const [i, was] of sessions.entries()) {
    const back = i ? sessions[i - 1].date : date
    if (between(back, date) > WATCHED) return null
    const own = sessions.slice(i)
    if (
      !paused(
        own.map((s) => s.date),
        back,
        LONG,
      )
    )
      continue
    const gap = between(worked(was.date, back), back)
    if (gap < LONG) continue
    const slow = gap >= VERY_LONG
    return wayBack({
      ...{ ...about, was: measure(own), since: sessions.slice(0, i), from: slow ? 0.5 : 0.8, slow },
      ...{ words: BREAK, by: 'pause' },
    })
  }
  return null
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

const SMALL = ['neck', 'forearm', 'abs', 'obliques', 'lower-back']
const NECK = /(^|[^а-яё])ше(я|и|ю|е|ей)(?![а-яё])|мойын/i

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
  const { load, main = [] } = findExercise(name) ?? {}
  // The neck gets more repetitions and never more weight.
  const neck = main.includes('neck') || NECK.test(name)
  if (top > 0 && !young && !neck && (!timed || weighed(name))) {
    const seen = items
      .filter((e) => e.type === 'workouts' && (load === 'dumbbell' || sameExercise(e.name, name)))
      .filter((e) => load !== 'dumbbell' || findExercise(e.name)?.load === load)
      .flatMap((e) => (e.setsData ?? []).filter(completed).map((set) => set.kg))
    const to = nextKg(name, top, seen)
    // The next weight was here lately and did not stay: a little more is needed this time.
    const tried = sessions.some((s) => s.date >= shift(date, -TRIED) && topKg(s) >= to) ? RANGE : 0
    // On a bar the own body is lifted too, in exercises for the trunk, the wrists and the neck it is not.
    const own = load === 'body' && !SMALL.some((m) => main.includes(m)) ? bodyKg(items) : 0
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

// A TYPING ERROR IS NO TRAINING LOAD

// 200 instead of 20, or pounds instead of kilos. A weight counts when one of the three trainings before or
// after it came to at least half of it. With a single other training a third is enough, and within the very
// first one a quarter of it. Without a weight the repetitions are compared, and only a large jump counts.
const NEAR = 3
const MUCH = { reps: 15, time: 60 }
function believed(items, date, name, inReps) {
  const sessions = pastSets(items, date, name, inReps)
  const wrong = new Map()
  for (const [i, { row, sets }] of sessions.entries()) {
    const near = [...sessions.slice(Math.max(0, i - NEAR), i), ...sessions.slice(i + 1, i + 1 + NEAR)]
    const own = sets.filter(completed)
    const usual = near.length
      ? Math.max(...near.map(topKg))
      : (own.map((set) => set.kg).sort((a, b) => b - a)[1] ?? 0)
    const limit = usual * (near.length > 1 ? 2 : near.length ? 3 : 4)
    const longest = near.length ? Math.max(...near.map(most)) : 0
    const far = longest && Math.max(longest * 3, longest + (inReps ? MUCH.reps : MUCH.time))
    const right = Math.max(0, ...own.filter((set) => set.kg <= limit).map((set) => set.kg)) || usual
    const fix = (set) =>
      usual && set?.kg > limit
        ? { ...set, kg: right }
        : !usual && far && !(set?.kg > 0) && set?.reps > far
          ? { ...set, reps: longest }
          : set
    const fixed = sets.map(fix)
    if (fixed.some((set, n) => set !== sets[n])) wrong.set(row, { ...row, setsData: fixed })
  }
  return wrong.size
    ? { items: items.map((e) => wrong.get(e) ?? e), last: wrong.has(sessions[0].row) }
    : { items }
}

// The same rows as `targets`: { prior, suggestion, reason, by }. `careful` is true while the body asks for
// rest, `young` under eighteen, `bar` is the empty bar of the person. A form that stands in the plan
// `week` already is not offered.
export const nextSets = remembered((items, date, name, count = 3, inReps, lift = null, more = {}) => {
  const told = believed(items, date, name, inReps)
  const rows = numbers(told.items, date, name, count, inReps, lift, more)
  if (told.items === items) return rows
  // «Last time» still shows what stands in the diary, there it can be corrected.
  const written = targets(items, date, name, count, inReps)
  const typo = told.last && !['pain', 'pause', 'form'].includes(rows[0]?.by)
  return rows.map((row, i) => ({
    ...row,
    prior: written[i].prior,
    ...(typo && { reason: TYPO, by: 'typo' }),
  }))
})
const TYPO = 'Прошлая запись похожа на опечатку, поэтому числа от обычной тренировки.'
function numbers(items, date, name, count, inReps, lift, more) {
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
  const about = { items, date, name, sessions, timed, floor, held }
  // The lower one of the two, for who was away on the way back after pain.
  const way = [afterPain(about), afterBreak(about)].filter(Boolean).sort((a, b) => a.to - b.to)[0]
  if (way) {
    const sets = way.last.sets.filter(completed)
    return usual.map((row, i) => ({
      ...row,
      suggestion: row.prior && way.suggest(sets[i] ?? sets.at(-1)),
      reason: way.reason,
      by: way.by,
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
}
