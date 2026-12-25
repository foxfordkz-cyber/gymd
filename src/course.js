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
// In the week itself `course: true` marks the exercises and the days that the plan brought: they go when it
// goes, whatever the person had before stays.
//
// A lift may have `stages: [{ sec, kmh: [5.5, 6], up: [4], way: 'run' }]` for a treadmill or a run and
// `moves: [{ name, tip, sec | reps, sides: 2 }]` for stretches and joints.
import { days as datesFrom, monday, shift } from './day.js'
import { trainingDays } from './gym.js'
import { remembered, sameExercise } from './lifting.js'
import { addPart } from './parts.js'

export const MAX_WEEKS = 52
export const MAX_MINUTES = 60
export const weekdayOf = (date) => (new Date(date + 'T12:00:00').getDay() + 6) % 7
export const weeksBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 6048e5)

export const courseDays = (course) => [...new Set(course.kinds.flatMap((kind) => kind.days))].sort()
export const kindOn = (course, day) => course.kinds.find((kind) => kind.days.includes(day)) ?? null
export const covers = (n) => (line) => line.from <= n && (line.to ?? line.from) >= n
export const linesIn = (kind, n) => kind.lines.filter(covers(n)).map((line) => line.lift)
export const stepsIn = (course, n) => course.steps?.find(covers(n))?.count ?? null

// The days that have something to do in a week of the course. A week of rest has none, so it is done by itself.
const dueDays = (course, n) => courseDays(course).filter((d) => linesIn(kindOn(course, d), n).length)
// Was the week done? At least half of its trainings, or the steps on four days of seven.
export function doneIn(goals, items, { from, week }) {
  const { course } = goals
  const dates = datesFrom(from, 7).filter((date) => date >= course.since)
  if (courseDays(course).length) {
    const trained = trainingDays(items)
    const all = dueDays(course, week).length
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
export function hurt({ course, ease }, items, last) {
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
    const state = doneIn(goals, items, last)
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
// Does the plan itself change how much an exercise asks for? A week with fewer sets alone is no such change.
// The answer goes with the exercise as `leads`, src/lifting.js.
function changes([{ lift: first }, ...others]) {
  const words = ({ volume }) => volume?.replace(/^\d+(?!\d|\s*[-–])/, '')
  return others.some(
    ({ lift }) => lift.reps !== first.reps || lift.sets > first.sets || words(lift) !== words(first),
  )
}
function laid(kind, week, day) {
  const now = linesIn(kind, week)
  const owned = (lift) => kind.lines.filter((l) => !l.lift.part && sameExercise(l.lift.name, lift.name))
  const lifts = day.lifts.flatMap((lift) => {
    const lines = lift.part ? [] : owned(lift)
    if (!lines.length) return [lift]
    const own = now.find((l) => !l.part && sameExercise(l.name, lift.name))
    // A weight that the coach raised belongs to its own repetitions, not to more of them.
    const kg = !own?.kg && lift.reps >= own?.reps && lift.kg
    return own ? [{ ...own, leads: changes(lines), ...(kg && { kg }) }] : []
  })
  const all = now.filter((l) => l.part).reduce(addPart, lifts)
  // Nothing in this week, "Неделя 4: отдых": a day of rest, not a training without exercises.
  return all.length || (!day.course && !day.lifts.length) ? { ...day, lifts: all } : null
}

// The goals as the screens need them: the course with its log, the steps of this week.
export function onCourse(goals, log, today) {
  if (!goals.course) return goals
  const course = { ...goals.course, log }
  const steps = stepsIn(course, weekOn(course, today) ?? course.week ?? 1)
  return { ...goals, course, ...(steps && { steps }) }
}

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
// A pasted week took the place of some trainings. The plan by weeks stays with the others, or ends.
export function leftOver({ log, ...course }, before, after) {
  const same = (d) => JSON.stringify(before?.[d]) === JSON.stringify(after?.[d])
  const kinds = course.kinds.map((kind) => ({ ...kind, days: kind.days.filter(same) }))
  return !course.kinds.length || kinds.some((kind) => kind.days.length) ? { ...course, kinds } : null
}
// An exercise whose numbers come from the course is not raised by the coach as well.
export const isOwned = (goals, name) =>
  !!goals.course?.kinds.some((kind) =>
    kind.lines.some((l) => !l.lift.part && sameExercise(l.lift.name, name)),
  )
