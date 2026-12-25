// Where the weight stands and when the goal comes, for a question about it. The page and Claude's tool count
// with this one function.
import { shift } from './day.js'
import { daysTo, minimumWeight, weekly } from './norms.js'
import { assessment, latestWeight } from './weight.js'

const DAY = 86400000
const between = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY)

export function weightWay(items, goals, today) {
  const last = latestWeight(items, today)
  if (!last) return null
  const is = assessment(items, goals, today)
  const rows = items.filter((e) => e.type === 'weight' && e.kg && e.date <= today)
  // The first record of the last thirty days.
  const start = rows
    .filter((e) => e.date >= shift(last.date, -30))
    .reduce((a, b) => (a && a.date <= b.date ? a : b), null)
  const aim = is.n.aim
  const left = goals.weight ? goals.weight - last.kg : 0
  const planned =
    goals.pace > 0 && left * weekly(1, aim, 1) > 0 && daysTo(last.kg, goals.weight, aim, goals.pace)
  // The pace of the diary, only when it leads to the goal.
  const real =
    Math.abs(is.rate) >= 0.05 && is.rate * left > 0 && !is.unstable && Math.ceil((7 * left) / is.rate)
  return {
    ...{ last, is, rows, start, left },
    apart: start ? between(start.date, last.date) : 0,
    planned: planned ? shift(today, planned) : null,
    real: real ? shift(today, real) : null,
    // The lower edge of a healthy weight.
    least: goals.about?.height ? Math.ceil(minimumWeight(goals.about.height) * 10) / 10 : null,
  }
}
