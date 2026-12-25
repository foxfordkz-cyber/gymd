// What is done with a plan by weeks: it is put into the days, moved by a week, grown or ended, and it tells
// what every week brings. What the day itself needs is in course.js.
import {
  MAX_MINUTES,
  MAX_WEEKS,
  courseDays,
  covers,
  doneIn,
  hurt,
  linesIn,
  stepsIn,
  weekdayOf,
  weeksBetween,
} from './course.js'
import { days as datesFrom, monday, shift } from './day.js'
import { trainingDays } from './gym.js'
import { sameExercise } from './lifting.js'
import { exercises } from './parts.js'

// Where the person is: { week, weeks, why, stays, over, end }. `stays` tells why the next week will be the
// same one, as far as it is known today.
export function stateOf(goals, items, today) {
  const { course } = goals
  const last = course.log.at(-1)
  const { week, why } = last
  const over = course.until ? course.until < today : !!last.over
  // A week that began too late to be done half comes again.
  const state = doneIn(goals, items, last)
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

const MOST_REPS = 20
const MOST_SECONDS = 120
const main = (stages) => stages.reduce((a, b) => (b.sec > a.sec ? b : a))
const minutesOf = (stages) => Math.round(stages.reduce((sum, s) => sum + s.sec, 0) / 6) / 10
// One careful step more than the last week: a tenth at the most, never more than the last step of the
// plan, not above an hour, 20 repetitions or two minutes. Speed, incline and weight stay the way they were.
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
  const step = lift.sec
    ? tenth(lift.reps, before?.reps, 5)
    : lift.reps >= 10
      ? tenth(lift.reps, before?.reps, 1)
      : 0
  // The button may be pressed every week for a year. What the plan itself has above that stays.
  const add = Math.min(step, Math.max(0, (lift.sec ? MOST_SECONDS : MOST_REPS) - lift.reps))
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

// What is new in a week after the one before it: the line of cardio, exercises or steps that changed, and
// what does not go on.
export function changesIn(course, n) {
  if (n < 2 || n > course.weeks) return []
  const seen = new Set()
  const same = (a) => (b) => b.part === a.part && sameExercise(b.name, a.name)
  const nothing = (n) => course.kinds.every((kind) => !linesIn(kind, n).length)
  if (course.kinds.length && nothing(n)) return nothing(n - 1) ? [] : [{ rest: true }]
  const list = course.kinds.flatMap((kind) => {
    const old = linesIn(kind, n - 1)
    return linesIn(kind, n).flatMap((lift) => {
      const before = old.find(same(lift)) ?? null
      const key = JSON.stringify([before, lift])
      if ((before && JSON.stringify(before) === JSON.stringify(lift)) || seen.has(key)) return []
      seen.add(key)
      return [{ before, lift }]
    })
  })
  const gone = course.kinds.flatMap((kind) =>
    linesIn(kind, n - 1).filter((lift) => !linesIn(kind, n).some(same(lift))),
  )
  const [from, to] = [stepsIn(course, n - 1), stepsIn(course, n)]
  return [
    ...list,
    ...(to && from !== to ? [{ steps: [from, to] }] : []),
    ...gone.map((lift) => ({ gone: lift })),
  ]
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

// The week without what a plan by weeks brought into it. A day that only the plan had made is free again.
export const ownWeek = (week) =>
  week?.map((day) => {
    if (!day) return day
    const { course, ...own } = day
    const lifts = day.lifts.filter((lift) => !lift.course)
    const none = !lifts.length && (course || day.lifts.length)
    return none ? null : { ...own, lifts }
  }) ?? null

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
  const week = ownWeek(goals.week) ?? Array(7).fill(null)
  for (const kind of kinds)
    for (const d of kind.days) {
      const own = exercises(kind.lines.map((l) => l.lift)).filter(
        (lift, i, all) => all.findIndex((l) => sameExercise(l.name, lift.name)) === i,
      )
      const parts = new Set(kind.lines.map((l) => l.lift.part).filter(Boolean))
      const old = week[d]
      const kept = (old?.lifts ?? []).filter((l) => !(replace && l.part && parts.has(l.part)))
      const added = own
        .filter((lift) => !kept.some((l) => sameExercise(l.name, lift.name)))
        .map((lift) => ({ ...lift, course: true }))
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
        ...(!old && { course: true }),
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
      (ownWeek(goals.week)?.[d]?.lifts ?? []).filter(
        (l) => l.part && kind.lines.some((line) => line.lift.part === l.part),
      ),
    ),
  )
// One line of a kind is taken out for all weeks.
export function without({ log, ...course }, name, day) {
  const kinds = course.kinds.map((kind) =>
    kind.days.includes(day)
      ? { ...kind, lines: kind.lines.filter((l) => !sameExercise(l.lift.name, name)) }
      : kind,
  )
  return kinds.some((kind) => kind.lines.length) || course.steps?.length ? { ...course, kinds } : null
}
