// What the scales say about several days: the middle weight, how fast it moves, and whether a weight to
// keep has moved away. The page of the goal and the helper ask here, so both say the same.
import { days, shift } from './day.js'
import { between } from './deadline.js'
import { median } from './weight.js'

export const WEIGHINGS = 3
// Weigh-ins that make a trend, over at least two weeks.
export const TREND = 6

// The middle weight of the days that end with `date`, and the middle of these days.
export function middle(items, date, many) {
  const list = days(shift(date, 1 - many), many).flatMap((day) => {
    const kg = items.findLast((e) => e.type === 'weight' && e.kg && e.date === day)?.kg
    return kg ? [{ day, kg }] : []
  })
  if (list.length < WEIGHINGS) return { have: list.length }
  const ago = list.reduce((sum, { day }) => sum + between(day, date), 0) / list.length
  return { have: list.length, kg: median(list.map(({ kg }) => kg)), day: shift(date, -Math.round(ago)) }
}

// How the weight moves in kg a week: the middle of all slopes between two weigh-ins a week apart. One
// salty dinner changes few of them. Weigh-ins from before the goal belong to another plan.
export function slopeOf(items, since, end, cycle) {
  const from = shift(end, cycle ? -55 : -27)
  const rows = items.filter(
    (e) => e.type === 'weight' && e.kg && e.date <= end && e.date >= from && e.date >= (since ?? ''),
  )
  const last = rows.filter((e) => e.date > shift(end, -7))
  const long = rows.length ? between(rows[0].date, rows.at(-1).date) : 0
  const have = rows.length
  if (have < TREND || last.length < 2 || long < (cycle ? 28 : 14)) return { have, rate: null }
  // With a cycle only the same days of two months can be compared.
  const apart = (a, b) => between(a.date, b.date)
  const rates = rows.flatMap((a) =>
    rows
      .filter((b) => (cycle ? Math.abs(apart(a, b) - 28) < 4 : apart(a, b) >= 7))
      .map((b) => (7 * (b.kg - a.kg)) / apart(a, b)),
  )
  const middle = [3, 2, 1, 0]
    .map((ago) =>
      rows.filter((e) => e.date <= shift(end, -7 * ago) && e.date > shift(end, -7 * ago - 7)),
    )
    .filter((week) => week.length > 1)
    .map((week) => median(week.map((e) => e.kg)))
  const steps = middle.slice(1).map((kg, i) => kg - middle[i])
  const jumps = !cycle && steps.length > 1 && Math.max(...steps) - Math.min(...steps) > 0.9
  return { have, rate: jumps || !rates.length ? null : median(rates), jumps }
}

// More than a kilogram and 1.5 % away on the same side for three weeks.
export function movedAway(items, weight, today) {
  const off = [0, 7, 14].map((n) => (middle(items, shift(today, -n), 7).kg ?? weight) - weight)
  const far = Math.max(1, weight * 0.015)
  return off.every((n) => n > far) || off.every((n) => n < -far)
}
