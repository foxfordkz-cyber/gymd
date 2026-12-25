// Where a person stands on the way to a goal with a date. It always speaks of the weight of several
// days: one weigh-in after a salty dinner says nothing. It never touches the norm, that belongs to the
// check every two weeks in weight.js.
import { shift } from './day.js'
import { LAST, between, fastest, paceFor, planOn, soonest, wayOf } from './deadline.js'
import { bodyOf, daysTo, paces } from './norms.js'
import { WEIGHINGS, middle, movedAway, slopeOf } from './scales.js'
import { assessment } from './weight.js'

// Half a kilogram is water, a dinner or the hour of the day.
const NEAR = 0.5
const tenth = (n) => Math.round(n * 10) / 10

// The first day that the form of the goal takes, from the weight of these days and from the last weigh-in,
// which is what the form shows. Null when the lowest norm leaves no way.
function firstDay(goals, weights, today) {
  const { weight, about } = goals
  const list = weights
    .filter((kg) => wayOf(kg, weight) === about.aim)
    .map((kg) => soonest(bodyOf(goals, kg, today), weight, today))
  return list.length && !list.includes(null) ? list.sort().at(-1) : null
}

// The day on which the goal comes at the pace of the diary, or at the pace of the plan while the diary
// shows none. Not slower than half the plan: three weeks are no law. And never faster than the plan: the
// water of the first week is no reason to hurry.
function nextDate(goals, kg, rate, today) {
  const { weight, about, pace } = goals
  const seen = rate == null ? pace : (100 * (about.aim === 'lose' ? -rate : rate)) / kg
  const best = Math.min(fastest(bodyOf(goals, kg, today), weight), pace, Math.max(pace / 2, seen))
  return best > 0 ? shift(today, daysTo(kg, weight, about.aim, best)) : null
}

// Has the weight fallen faster than the limit over the last four weeks? The middles of these weeks can tell
// it, and so can the slope that the coach reads. The coach keeps one answer for a week, so every day of the
// last week counts. The coach then asks to slow down, and nothing here may ask to hurry.
function tooFast(items, from, now, rate, today, cycle) {
  const before = middle(items, [shift(from, 6), shift(today, -21)].sort().at(-1), 7)
  const fell =
    before.kg && before.day < now.day && (now.kg - before.kg) / (between(before.day, now.day) / 7)
  const slopes = [0, 1, 2, 3, 4, 5, 6, 7].map((n) => slopeOf(items, from, shift(today, -n), cycle).rate)
  return [fell || 0, rate, ...slopes].some((kg) => kg < (-now.kg * paces.lose.at(-1)) / 100)
}

// { state, kg, off, need, offer }: `off` is how far the weight is from the plan, `offer` is one new date
// with its pace, or null. `state` is one of
//   none (too few weigh-ins), on, near (off, but not for three weeks), behind, ahead, floor (the norm
//   stands at its minimum), there, today (the day of the goal), over (that day has passed), out (a weight to
//   keep has moved away).
export function standing(items, goals, today, a = assessment(items, goals, today)) {
  const { until, weight, about, weightSince } = goals
  if (!until || !weight || a.n.reason) return null
  const aim = about?.aim ?? 'keep'
  const from = weightSince && weightSince < until ? weightSince : shift(until, -28)
  const week = middle(items, today, 7)
  const now = week.kg ? week : middle(items, today, 14)
  const kg = now.kg ? tenth(now.kg) : null
  const passed = until <= today
  const end = until === today ? 'today' : 'over'
  const base = { aim, from, until, goal: weight, kg, need: Math.max(0, WEIGHINGS - now.have) }
  const part = Math.min(1, Math.max(0, between(from, today) / between(from, until)))
  const say = (state, more) => ({ ...base, state, off: 0, part, place: part, offer: null, ...more })

  if (aim === 'keep') {
    if (passed) return say(end)
    if (!kg) return say('none')
    return say(movedAway(items, weight, today) ? 'out' : 'on', { off: tenth(kg - weight) })
  }

  const down = aim === 'lose'
  // The person stands on the road where the plan has the same weight.
  const start = planOn(goals, from)
  const along = (value) => Math.min(1, Math.max(0, Math.log(value / start) / Math.log(weight / start)))
  if (!kg) return passed ? say(end) : say('none', { place: 0 })
  const off = now.kg - planOn(goals, now.day)
  const more = { off: tenth(off), place: along(planOn(goals, today) + off) }
  if (down ? kg <= weight : kg >= weight) return say('there', { ...more, place: 1 })
  // Nothing is offered on a diary that jumps, or while the check asks about the norm or was just
  // answered with a new one: that needs time to show.
  const fresh = goals.review?.accepted && goals.review.decided > shift(today, -14)
  const quiet = a.fast != null || a.eats < 0.9 || a.unstable || a.checkFood || a.proposal || fresh
  const first = firstDay(goals, [kg, a.last.kg], today)
  const allowed = (date) => (date && first ? [date, first].sort().at(-1) : null)
  const offer = (date) =>
    quiet || !date || between(today, date) < 7 || between(today, date) > LAST
      ? null
      : { until: date, pace: paceFor(kg, weight, between(today, date)) }
  // Without food in the diary the scales tell the pace, as for the coach.
  const cycle = about.cycle === true
  const own = slopeOf(items, from, today, cycle).rate
  const rate = a.unstable ? null : (a.rate ?? own)
  const next = allowed(nextDate(goals, kg, rate, today))
  if (passed) return say(end, { ...more, offer: offer(next) })
  const later = (date) => between(until, date) >= 7
  if (a.limited && a.eta && later(a.eta)) return say('floor', { ...more, offer: offer(allowed(a.eta)) })

  const behind = [0, 7, 14].map((n) => {
    const w = middle(items, shift(today, -n), 7)
    if (!w.kg || shift(today, -n - 6) < from) return 0
    return (w.kg - planOn(goals, w.day)) * (down ? 1 : -1)
  })
  const slow = behind.every((n) => n > NEAR)
  const quick = behind.every((n) => n < -NEAR)
  if (slow || quick) {
    // The last weeks may already lead back to the date.
    const useful =
      next &&
      (slow
        ? later(next)
        : between(next, until) >= 7 && !(down && tooFast(items, from, now, a.rate, today, cycle)))
    return say(slow ? 'behind' : 'ahead', { ...more, offer: useful ? offer(next) : null })
  }
  return say(Math.abs(off) > NEAR ? 'near' : 'on', more)
}
