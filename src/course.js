// A plan that changes from week to week. It lies over the plan of the week: the trainings keep their
// place and their exercises, the course brings the warm-up, the cardio, the stretches and the numbers of
// the week that the person is in.
//
//   goals.course = {
//     since, week    the course stands on `week` from the Monday of `since` on
//     weeks, until   how many weeks it has, and the last day if the person named one
//     kinds: [{ name: 'А', title: 'Ноги', days: [0], lines: [{ from: 1, to: 4, lift }] }]
//     steps: [{ from: 1, to: 1, count: 6000 }], note
//   }
//
// A lift may have `stages: [{ sec, kmh: [5.5, 6], up: [4], way: 'run' }]` for a treadmill or a run and
// `moves: [{ name, tip, sec | reps, sides: 2 }]` for stretches and joints.
import { days as datesFrom, monday, shift } from './day.js'
import { trainingDays } from './gym.js'
import { remembered, sameExercise } from './lifting.js'
import { addPart, exercises } from './parts.js'

export const MAX_WEEKS = 52
export const MAX_MINUTES = 60
const weekdayOf = (date) => (new Date(date + 'T12:00:00').getDay() + 6) % 7
const weeksBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 6048e5)

export const courseDays = (course) => [...new Set(course.kinds.flatMap((kind) => kind.days))].sort()
export const kindOn = (course, day) => course.kinds.find((kind) => kind.days.includes(day)) ?? null
const covers = (n) => (line) => line.from <= n && (line.to ?? line.from) >= n
export const linesIn = (kind, n) => kind.lines.filter(covers(n)).map((line) => line.lift)
export const stepsIn = (course, n) => course.steps?.find(covers(n))?.count ?? null

// Was the week done? At least half of its trainings, or the steps on four days of seven.
function doneIn({ course }, items, from) {
  const dates = datesFrom(from, 7).filter((date) => date >= course.since)
  const all = courseDays(course).length
  if (all) {
    const trained = trainingDays(items)
    return { done: dates.filter((date) => trained.has(date)).length, all, half: Math.ceil(all / 2) }
  }
  return { all: 7, half: 4, count: true, dates }
}
const walked = ({ dates }, items, count) =>
  dates.filter((date) => items.some((e) => e.type === 'steps' && e.date === date && e.count >= count))
    .length

// Nothing grows by itself with pain or while the coach has a lighter week in the plan. Such a pause is a
// week long, so it holds one Monday, and the plan waits there once. A pause that lay over most of the
// first week, or was ended early, holds the week after it.
function hurt({ course, ease }, items, last) {
  const next = shift(last.from, 7)
  const under = (date) => !!ease && date >= ease.since && date <= ease.until
  const all = courseDays(course)
  const due = datesFrom(last.from, 7).filter(
    (date) => date >= course.since && (!all.length || all.includes(weekdayOf(date))),
  )
  const waited = last.why === 'light' || last.why === 'pain'
  if (under(next) || (!waited && due.filter(under).length > due.length / 2))
    return ease.light ? 'light' : 'pain'
  return items.some((e) => e.type === 'feeling' && e.pain && e.date >= last.from && e.date < next)
    ? 'pain'
    : null
}

// Which week of the course every calendar week was: [{ from: Monday, week, why }]. The plan waits for the
// person: a week that was not done comes again, and `why` says so. `over` stands on a week after the last.
// It goes on from `known`, the last row of an older log, when the records before it are not here.
export function weekLog(goals, items, today, known) {
  const { course } = goals
  const log = [known ?? { from: monday(course.since), week: course.week ?? 1 }]
  for (;;) {
    const last = log.at(-1)
    const from = shift(last.from, 7)
    if (from > today || log.length > 200) return log
    const state = doneIn(goals, items, last.from)
    const done = state.count ? walked(state, items, stepsIn(course, last.week) ?? 0) : state.done
    const why = hurt(goals, items, last) ?? (done < state.half ? 'missed' : null)
    const end = last.week >= course.weeks
    log.push({
      from,
      week: why || end ? last.week : last.week + 1,
      ...(why ? { why } : end && { over: true }),
    })
  }
}

// The week of the course on a day, or null before it begins. Weeks to come count as done ones.
export function weekOn(course, date) {
  if (date < course.since) return null
  const log = course.log ?? [{ from: monday(course.since), week: course.week ?? 1 }]
  const last = log.findLast((row) => row.from <= date) ?? log[0]
  const ahead = last === log.at(-1) ? weeksBetween(last.from, monday(date)) : 0
  return Math.min(course.weeks, last.week + ahead)
}

// The training of a day with everything that the course has for this week.
export const overDay = (course, date, day) => layOver(course, weekdayOf(date), weekOn(course, date), day)
// The same for a weekday of the plan as it is in the week that goes on now.
export const overWeekday = (course, index, day) =>
  layOver(course, index, course.log?.at(-1).week ?? course.week ?? 1, day)
function layOver(course, index, week, day) {
  const kind = day && week && kindOn(course, index)
  if (!kind) return day
  if (!layers.has(kind))
    layers.set(
      kind,
      remembered((plain, n) => laid(kind, n, plain)),
    )
  return layers.get(kind)(day, week)
}
// The same day of the plan gives the same object, so a page does not redraw.
const layers = new WeakMap()
function laid(kind, week, day) {
  const now = linesIn(kind, week)
  const owned = (lift) => kind.lines.filter((l) => !l.lift.part && sameExercise(l.lift.name, lift.name))
  const lifts = day.lifts.flatMap((lift) => {
    if (lift.part || !owned(lift).length) return [lift]
    const own = now.find((l) => !l.part && sameExercise(l.name, lift.name))
    return own ? [{ ...own, ...(lift.kg && !own.kg && { kg: lift.kg }) }] : []
  })
  return { ...day, lifts: now.filter((l) => l.part).reduce(addPart, lifts) }
}

// The goals as the screens need them: the course with its log, the steps of this week.
export function onCourse(goals, log, today) {
  if (!goals.course) return goals
  const course = { ...goals.course, log }
  const steps = stepsIn(course, weekOn(course, today) ?? course.week ?? 1)
  return { ...goals, course, ...(steps && { steps }) }
}

// Where the person is: { week, weeks, why, stays, over, end }. `stays` tells why the next week will be the
// same one, as far as it is known today.
export function stateOf(goals, items, today) {
  const { course } = goals
  const last = course.log.at(-1)
  const { week, why } = last
  const over = course.until ? course.until < today : !!last.over
  // A week that began too late to be done half comes again.
  const state = doneIn(goals, items, last.from)
  const left = datesFrom(today, 7).filter(
    (d) =>
      d < shift(last.from, 7) &&
      courseDays(course).includes(weekdayOf(d)) &&
      !trainingDays(items).has(d),
  )
  const stays = hurt(goals, items, last)
  const again = stays || (!state.count && state.done + left.length < state.half) ? 1 : 0
  const end = shift(last.from, 7 * (Math.max(0, course.weeks - week) + 1 + again) - 1)
  return {
    week,
    weeks: course.weeks,
    why: why ?? null,
    stays,
    over,
    end: course.until ?? end,
    done: state.done ?? null,
    all: state.all,
  }
}

// The course goes on from another week, by a tap or at its end.
export const toWeek = ({ log, ...course }, week, today) => ({
  ...course,
  since: monday(today),
  week: Math.min(course.weeks, Math.max(1, week)),
})
export const lastAgain = ({ until, ...course }, today) => toWeek(course, course.weeks, today)
// The day of the goal, when a plan can still end on it.
export const goalDay = ({ until }, today) =>
  until >= shift(today, 6) && until <= shift(today, MAX_WEEKS * 7 - 7) ? until : null
// The plan ends together with the goal: its last week comes again until that day.
export function endOn({ log, ...course }, until, today) {
  const week = log?.at(-1).week ?? course.week ?? 1
  const weeks = Math.min(MAX_WEEKS, week + weeksBetween(monday(today), monday(until)))
  if (weeks <= course.weeks) return { ...course, until }
  const longer = (line) => (line.to === course.weeks ? { ...line, to: weeks } : line)
  return {
    ...course,
    weeks,
    until,
    kinds: course.kinds.map((kind) => ({ ...kind, lines: kind.lines.map(longer) })),
    ...(course.steps && { steps: course.steps.map(longer) }),
  }
}

const main = (stages) => stages.reduce((a, b) => (b.sec > a.sec ? b : a))
const minutesOf = (stages) => Math.round(stages.reduce((sum, s) => sum + s.sec, 0) / 6) / 10
// One careful step more than the last week: a tenth at the most, never more than the last step of the
// plan, not above an hour. Speed, incline and weight stay the way they were.
function more(lift, before) {
  if (lift.moves || lift.part === 'warm' || lift.part === 'cool') return lift
  const tenth = (now, old, unit) => {
    const step = old == null ? now / 10 : Math.min(now / 10, Math.max(0, now - old))
    return Math.floor(step / unit) * unit
  }
  if (lift.part) {
    const { minutes } = lift
    if (!minutes) return lift
    const add = Math.min(tenth(minutes, before?.minutes, 1), Math.max(0, MAX_MINUTES - minutes))
    // Turns of running and walking keep their lengths.
    if (add < 1 || lift.stages?.some((s) => s.way)) return lift
    const long = lift.stages && main(lift.stages)
    const stages = lift.stages?.map((s) => (s === long ? { ...s, sec: s.sec + add * 60 } : s))
    const now = stages ? minutesOf(stages) : minutes + add
    return {
      ...lift,
      minutes: now,
      volume: String(now).replace('.', ',') + ' мин',
      ...(stages && { stages }),
    }
  }
  const add = lift.sec
    ? tenth(lift.reps, before?.reps, 5)
    : lift.reps >= 10
      ? tenth(lift.reps, before?.reps, 1)
      : 0
  return add > 0 && !lift.volume ? { ...lift, reps: lift.reps + add } : lift
}
// Adds one week to the end and puts the person into it.
export function growOn({ log, until, ...course }, today) {
  const last = course.weeks
  const kinds = course.kinds.map((kind) => ({
    ...kind,
    lines: kind.lines.flatMap((line) => {
      if (!covers(last)(line)) return [line]
      const before = kind.lines.find(
        (l) => l.to === line.from - 1 && sameExercise(l.lift.name, line.lift.name),
      )
      const lift = line.from === last ? more(line.lift, before?.lift) : line.lift
      return lift === line.lift
        ? [{ ...line, to: last + 1 }]
        : [line, { from: last + 1, to: last + 1, lift }]
    }),
  }))
  const steps = course.steps?.flatMap((row) => {
    if (!covers(last)(row)) return [row]
    const before = course.steps.find((s) => s.to === row.from - 1)
    const add =
      Math.floor(
        Math.min(row.count / 10, before && row.from === last ? row.count - before.count : 0) / 500,
      ) * 500
    return add > 0
      ? [row, { from: last + 1, to: last + 1, count: row.count + add }]
      : [{ ...row, to: last + 1 }]
  })
  return toWeek({ ...course, kinds, ...(steps && { steps }), weeks: last + 1 }, last + 1, today)
}
export const canGrow = (course) => course.weeks < MAX_WEEKS

// What is new in a week after the one before it: the line of cardio, exercises or steps that changed.
export function changesIn(course, n) {
  if (n < 2 || n > course.weeks) return []
  const seen = new Set()
  const list = course.kinds.flatMap((kind) => {
    const old = linesIn(kind, n - 1)
    return linesIn(kind, n).flatMap((lift) => {
      const before = old.find((l) => l.part === lift.part && sameExercise(l.name, lift.name)) ?? null
      const key = JSON.stringify([before, lift])
      if ((before && JSON.stringify(before) === JSON.stringify(lift)) || seen.has(key)) return []
      seen.add(key)
      return [{ before, lift }]
    })
  })
  const [from, to] = [stepsIn(course, n - 1), stepsIn(course, n)]
  return to && from !== to ? [...list, { steps: [from, to] }] : list
}

// How long and how hard a week is, for the drawing of the way: minutes of cardio and seconds or
// repetitions of the exercises, both as a share of the hardest week.
export function loads(course) {
  const all = Array.from({ length: course.weeks }, (_, i) => {
    const lifts = course.kinds.flatMap((kind) => linesIn(kind, i + 1))
    const cardio = lifts.filter((l) => l.part === 'cardio')
    const work = cardio.reduce((sum, l) => {
      const up = l.stages
        ? l.stages.reduce(
            (s, x) => s + x.sec * (1 + (x.up?.at(-1) ?? 0) / 10 + (x.way === 'run' ? 1 : 0)),
            0,
          ) / 60
        : (l.minutes ?? 0)
      return sum + up
    }, 0)
    const sets = exercises(lifts).reduce((sum, l) => sum + l.sets * l.reps * (l.sec ? 0.2 : 1), 0)
    return {
      minutes: Math.max(0, ...cardio.map((l) => l.minutes ?? 0)),
      load: work + sets + (stepsIn(course, i + 1) ?? 0) / 100,
    }
  })
  const top = Math.max(1, ...all.map((w) => w.load))
  return all.map((w) => ({ ...w, share: w.load / top }))
}

// The weekdays that a kind of day may take: those it names, then the days the person already trains on.
const SPREAD = [
  [],
  [0],
  [0, 3],
  [0, 2, 4],
  [0, 1, 3, 4],
  [0, 1, 2, 3, 4],
  [0, 1, 2, 3, 4, 5],
  [0, 1, 2, 3, 4, 5, 6],
]
export function suggestDays(read, goals) {
  const { kinds, perWeek } = read
  const own = (goals.week ?? []).flatMap((day, i) => (day ? [i] : []))
  const named = kinds.flatMap((kind) => kind.days)
  const open = kinds.filter((kind) => !kind.days.length)
  if (!open.length) return kinds.map((kind) => kind.days)
  if (kinds.length === 1) {
    const count = perWeek ?? (own.length || 3)
    return [own.length && (!perWeek || own.length === perWeek) ? own : SPREAD[count]]
  }
  const free = (
    own.length >= open.length
      ? own
      : [...own, ...SPREAD[kinds.length]].filter((d, i, all) => all.indexOf(d) === i)
  ).filter((d) => !named.includes(d))
  const taken = new Map(kinds.map((kind) => [kind, [...kind.days]]))
  const left = [...free]
  // "День А (ноги)" belongs to the training that is already called so.
  for (const kind of open) {
    const at = left.findIndex(
      (d) => kind.title && goals.week?.[d] && sameExercise(goals.week[d].name, kind.title),
    )
    if (at >= 0) taken.get(kind).push(...left.splice(at, 1))
  }
  const waiting = open.filter((kind) => !taken.get(kind).length)
  for (const kind of waiting) if (left.length) taken.get(kind).push(left.shift())
  // Four trainings and three kinds: the first kind comes again.
  if (own.length > open.length) left.forEach((d, i) => taken.get(open[i % open.length]).push(d))
  return kinds.map((kind) => taken.get(kind).sort())
}

const bareName = (kind) => (/^(?:[А-Г]|[1-7])$/.test(kind.name) ? '' : kind.name)
// The part of the goals that changes when a course goes into the plan. `replace` takes the old warm-up,
// cardio and cool-down out of its days where the course has its own.
export function putCourse(goals, read, { days, weeks, until, replace }, today) {
  const kinds = read.kinds.map(({ name, title, lines }, i) => ({
    name,
    ...(title && { title }),
    days: [...days[i]].sort(),
    lines: lines
      .filter((l) => l.from <= weeks)
      .map((l) => ({ ...l, to: l.to >= read.weeks ? weeks : Math.min(l.to, weeks) })),
  }))
  const week = goals.week ? [...goals.week] : Array(7).fill(null)
  for (const kind of kinds)
    for (const d of kind.days) {
      const own = exercises(kind.lines.map((l) => l.lift)).filter(
        (lift, i, all) => all.findIndex((l) => sameExercise(l.name, lift.name)) === i,
      )
      const parts = new Set(kind.lines.map((l) => l.lift.part).filter(Boolean))
      const old = week[d]
      const kept = (old?.lifts ?? []).filter((l) => !(replace && l.part && parts.has(l.part)))
      const added = own.filter((lift) => !kept.some((l) => sameExercise(l.name, lift.name)))
      const at = kept.findLastIndex((l) => l.part !== 'cardio' && l.part !== 'cool') + 1
      const cardio = kind.lines.find((l) => l.lift.part === 'cardio')?.lift.name
      const label =
        bareName(kind) ||
        kind.title ||
        '' ||
        (own.length || read.strength || !cardio ? `Тренировка ${kind.name}`.trim() : cardio)
      week[d] = {
        name: (old?.name ?? label).slice(0, 40),
        lifts: [...kept.slice(0, at), ...added, ...kept.slice(at)],
      }
    }
  const planned = week.flatMap((day, i) => (day ? [i] : []))
  const before = (goals.week ?? []).flatMap((day, i) => (day ? [i] : []))
  const steps = read.steps
    .filter((s) => s.from <= weeks)
    .map((s) => ({ ...s, to: s.to >= read.weeks ? weeks : Math.min(s.to, weeks) }))
  return {
    ...(kinds.length && {
      week,
      weekSince: planned.join() === before.join() ? (goals.weekSince ?? today) : today,
      perWeek: planned.length,
    }),
    course: {
      since: today,
      week: 1,
      weeks,
      ...(until && { until }),
      kinds,
      ...(steps.length && { steps }),
      ...(read.note && { note: read.note }),
    },
  }
}
// Does the old plan have a warm-up, cardio or a cool-down where the course brings its own?
export const clashes = (goals, read, days) =>
  read.kinds.flatMap((kind, i) =>
    days[i].flatMap((d) =>
      (goals.week?.[d]?.lifts ?? []).filter(
        (l) => l.part && kind.lines.some((line) => line.lift.part === l.part),
      ),
    ),
  )

// The trainings of the week moved: a kind goes to the new weekday of its training, a new day gets the kind
// that has the fewest, a day of rest has none.
export function refit({ log, ...course }, before, after) {
  const planned = (week) => (week ?? []).flatMap((day, i) => (day ? [i] : []))
  const [old, now] = [planned(before), planned(after)]
  const gone = old.filter((d) => !now.includes(d))
  const fresh = now.filter((d) => !old.includes(d))
  // As many days as before: the first lost day becomes the first new one.
  const moved = new Map(gone.length === fresh.length ? gone.map((d, i) => [d, fresh[i]]) : [])
  const whole = old.every((d) => kindOn(course, d))
  const kinds = course.kinds.map((kind) => ({
    ...kind,
    days: kind.days.map((d) => moved.get(d) ?? d).filter((d) => now.includes(d)),
  }))
  if (whole && kinds.length)
    for (const d of now.filter((d) => !kinds.some((kind) => kind.days.includes(d))))
      kinds.reduce((a, b) => (b.days.length < a.days.length ? b : a)).days.push(d)
  return { ...course, kinds: kinds.map((kind) => ({ ...kind, days: [...kind.days].sort() })) }
}
// One line of a kind is taken out for all weeks.
export function without({ log, ...course }, name, day) {
  const kinds = course.kinds.map((kind) =>
    kind.days.includes(day)
      ? { ...kind, lines: kind.lines.filter((l) => !sameExercise(l.lift.name, name)) }
      : kind,
  )
  return kinds.some((kind) => kind.lines.length) || course.steps?.length ? { ...course, kinds } : null
}
// An exercise whose numbers come from the course is not raised by the coach as well.
export const isOwned = (goals, name) =>
  !!goals.course?.kinds.some((kind) =>
    kind.lines.some((l) => !l.lift.part && sameExercise(l.lift.name, name)),
  )
