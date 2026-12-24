// Where a person stands on the way to a goal with a date. It always speaks of the weight of several
// days: one weigh-in after a salty dinner says nothing. It never touches the norm, that belongs to the
// check every two weeks in weight.js.
import { days, shift } from './day.js'
import { LAST, between, fastest, paceFor, planOn, wayOf } from './deadline.js'
import { bodyOf, daysTo } from './norms.js'
import { assessment, median } from './weight.js'

const WEIGHINGS = 3
// Half a kilogram is water, a dinner or the hour of the day.
const NEAR = 0.5
const tenth = (n) => Math.round(n * 10) / 10

// The middle weight of the days that end with `date`, and the middle of these days.
function middle(items, date, many) {
  const list = days(shift(date, 1 - many), many).flatMap((day) => {
    const kg = items.findLast((e) => e.type === 'weight' && e.kg && e.date === day)?.kg
    return kg ? [{ day, kg }] : []
  })
  if (list.length < WEIGHINGS) return { have: list.length }
  const ago = list.reduce((sum, { day }) => sum + between(day, date), 0) / list.length
  return { have: list.length, kg: median(list.map(({ kg }) => kg)), day: shift(date, -Math.round(ago)) }
}

// The day on which the goal comes at the pace of the diary, or at the pace of the plan when the diary
// shows none. Not faster than the limits, and not slower than half the plan: three weeks are no law.
function nextDate(goals, kg, rate, today) {
  const { weight, about } = goals
  const down = about.aim === 'lose'
  const seen = rate && rate < 0 === down ? (100 * Math.abs(rate)) / kg : goals.pace
  const top = Math.max(fastest(bodyOf(goals, kg, today), weight), goals.pace)
  const pace = Math.min(top, Math.max(goals.pace / 2, seen))
  return shift(today, daysTo(kg, weight, about.aim, pace))
}

// { state, kg, off, need, offer }: `off` is how far the weight is from the plan, `offer` is one new date
// with its pace, or null. `state` is one of
//   none (too few weigh-ins), on, near (off, but not for three weeks), behind, ahead, floor (the norm
//   stands at its minimum), there, over (the date has passed), out (a weight to keep has moved away).
export function standing(items, goals, today, a = assessment(items, goals, today)) {
  const { until, weight, about, weightSince } = goals
  if (!until || !weight || a.n.reason) return null
  const aim = about?.aim ?? 'keep'
  const from = weightSince && weightSince < until ? weightSince : shift(until, -28)
  const week = middle(items, today, 7)
  const now = week.kg ? week : middle(items, today, 14)
  const kg = now.kg ? tenth(now.kg) : null
  const passed = until <= today
  const base = { aim, from, until, goal: weight, kg, need: Math.max(0, WEIGHINGS - now.have) }
  const part = Math.min(1, Math.max(0, between(from, today) / between(from, until)))
  const say = (state, more) => ({ ...base, state, off: 0, part, place: part, offer: null, ...more })

  if (aim === 'keep') {
    const weeks = [0, 7, 14].map((n) => middle(items, shift(today, -n), 7))
    const away = weeks.map((w) => (w.kg ? w.kg - weight : 0))
    const far = Math.max(1, weight * 0.015)
    if (passed) return say('over')
    if (!kg) return say('none')
    const out = away.every((n) => n > far) || away.every((n) => n < -far)
    return say(out ? 'out' : 'on', { off: tenth(kg - weight) })
  }

  const down = aim === 'lose'
  // The person stands on the road where the plan has the same weight.
  const start = planOn(goals, from)
  const along = (value) => Math.min(1, Math.max(0, Math.log(value / start) / Math.log(weight / start)))
  if (!kg) return passed ? say('over') : say('none', { place: 0 })
  const off = now.kg - planOn(goals, now.day)
  const more = { off: tenth(off), place: along(planOn(goals, today) + off) }
  if (down ? kg <= weight : kg >= weight) return say('there', { ...more, place: 1 })
  // Nothing is offered on a diary that jumps, or while the check asks about the norm or was just
  // answered with a new one: that needs time to show.
  const fresh = goals.review?.accepted && goals.review.decided > shift(today, -14)
  const quiet = a.rapid || a.unstable || a.checkFood || a.proposal || fresh
  const offer = (date) =>
    quiet || between(today, date) < 7 || between(today, date) > LAST || wayOf(kg, weight) !== aim
      ? null
      : { until: date, pace: paceFor(kg, weight, between(today, date)) }
  const rate = a.unstable ? null : a.rate
  if (passed) return say('over', { ...more, offer: offer(nextDate(goals, kg, rate, today)) })
  const later = (date) => between(until, date) >= 7
  if (a.limited && a.eta && later(a.eta)) return say('floor', { ...more, offer: offer(a.eta) })

  const behind = [0, 7, 14].map((n) => {
    const w = middle(items, shift(today, -n), 7)
    if (!w.kg || shift(today, -n - 6) < from) return 0
    return (w.kg - planOn(goals, w.day)) * (down ? 1 : -1)
  })
  const slow = behind.every((n) => n > NEAR)
  const quick = behind.every((n) => n < -NEAR)
  if (slow || quick) {
    const date = nextDate(goals, kg, rate, today)
    // The last weeks may already lead back to the date.
    const useful = slow ? later(date) : between(date, until) >= 7
    return say(slow ? 'behind' : 'ahead', { ...more, offer: useful ? offer(date) : null })
  }
  return say(Math.abs(off) > NEAR ? 'near' : 'on', more)
}
