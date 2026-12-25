// Validation of a plan that changes from week to week, see src/course.js.
import { MAX_WEEKS } from '../src/course.js'
import { dateKey, number, planLift, requireValue, text } from './shared.js'

const wrong = 'Проверьте план по неделям.'
const listOf = (rows, max, read) => {
  requireValue(Array.isArray(rows) && rows.length <= max, wrong)
  return rows.map(read)
}
const week = (v) => number(v, MAX_WEEKS, { positive: true, integer: true })
const span = ({ from, to }) => {
  const row = { from: week(from), to: week(to ?? from) }
  requireValue(row.from <= row.to, wrong)
  return row
}
// One number or the two ends of a range: "5,5–6,0 км/ч".
const range = (v, max) => {
  requireValue(Array.isArray(v) && v.length > 0 && v.length < 3, wrong)
  return v.map((n) => number(n, max))
}
const stage = (row) => ({
  sec: number(row?.sec, 14400, { positive: true, integer: true }),
  ...(row.kmh && { kmh: range(row.kmh, 25) }),
  ...(row.up && { up: range(row.up, 40) }),
  ...((row.way === 'run' || row.way === 'walk') && { way: row.way }),
})
const move = (row) => ({
  name: text(row?.name, 120),
  ...(row.tip && { tip: text(row.tip, 240) }),
  ...(row.sec && { sec: number(row.sec, 600, { positive: true, integer: true }) }),
  ...(row.reps && { reps: number(row.reps, 200, { positive: true, integer: true }) }),
  ...(row.sides === 2 && { sides: 2 }),
})
const line = (row) => ({
  ...span(row ?? {}),
  lift: {
    ...planLift(row.lift),
    ...(row.lift.stages && { stages: listOf(row.lift.stages, 60, stage) }),
    ...(row.lift.moves && { moves: listOf(row.lift.moves, 20, move) }),
  },
})

export function course(v) {
  requireValue(typeof v === 'object' && !Array.isArray(v), wrong)
  const weeks = week(v.weeks)
  const now = week(v.week ?? 1)
  requireValue(now <= weeks, wrong)
  const kinds = listOf(v.kinds ?? [], 7, (kind) => ({
    name: text(kind?.name, 40, false),
    ...(kind.title && { title: text(kind.title, 40) }),
    days: [...new Set(listOf(kind.days, 7, (d) => number(d, 6, { integer: true })))].sort(),
    lines: listOf(kind.lines, 600, line),
  }))
  const days = kinds.flatMap((kind) => kind.days)
  requireValue(new Set(days).size === days.length, wrong)
  const steps = listOf(v.steps ?? [], MAX_WEEKS, (row) => ({
    ...span(row ?? {}),
    count: number(row.count, 200000, { positive: true, integer: true }),
  }))
  requireValue(kinds.length || steps.length, wrong)
  return {
    since: dateKey(v.since),
    week: now,
    weeks,
    ...(v.until && { until: dateKey(v.until) }),
    kinds,
    ...(steps.length && { steps }),
    ...(v.note && { note: text(v.note, 500) }),
  }
}
