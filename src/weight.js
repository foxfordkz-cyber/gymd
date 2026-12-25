import { days, shift } from './day.js'
import { canUndo, latestWeight } from './lastWeight.js'
import { trainingDays } from './gym.js'
import { strengthNames, strengthProgress } from './lifting.js'
import { findExercise } from './catalog.js'
import { daysAt, energyPerWeekKg, formula, nutrients, visibleGoals, weekly } from './norms.js'

export { canUndo, latestWeight }

const mean = (values) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null)
export function median(values) {
  const sorted = [...values].sort((a, b) => a - b)
  return mean(sorted.slice(Math.floor((sorted.length - 1) / 2), Math.floor(sorted.length / 2) + 1))
}

export function foodDay(meals, mark, rest) {
  const kcal = meals.reduce((sum, row) => sum + row.kcal, 0)
  const mealsKnown = new Set(meals.map((row) => row.meal).filter(Boolean))
  const enough = mealsKnown.size >= 3 || (!mealsKnown.size && meals.length >= 3)
  const complete = kcal > 0 && (mark ?? (enough && kcal >= rest * 0.85))
  return complete ? kcal : null
}

// Theil–Sen slope, in kg/week. A one-day jump should affect few of the pairs.
function slope(rows) {
  const points = rows.filter((r) => r.kg)
  const rates = []
  for (const a of points)
    for (const b of points) {
      if (b.i - a.i >= 5) rates.push((7 * (b.kg - a.kg)) / (b.i - a.i))
    }
  return median(rates)
}

// Kilograms a week that are too many: 0.7 % of the body when losing, 0.5 % when gaining, unless the plan
// itself is close to it.
export const quick = (aim, kg, plan) =>
  aim === 'gain' ? Math.max(kg * 0.005, 2 * plan) : Math.max(kg * 0.007, -1.5 * plan)

// A fall that is no water. A slope has a range (Sen 1968): the answer is yes only when even the slow end
// of it is over the limit. The numbers were chosen on made-up diaries, docs/coach.md.
const SURE = 1.64
const UNWANTED = 0.005
function surely(rows, limit) {
  const points = rows.filter((r) => r.kg)
  const n = points.length
  if (n < 8 || points.at(-1).i - points[0].i < 13) return null
  const rates = points
    .flatMap((a, k) => points.slice(k + 1).map((b) => (7 * (b.kg - a.kg)) / (b.i - a.i)))
    .sort((a, b) => a - b)
  const reach = SURE * Math.sqrt((n * (n - 1) * (2 * n + 5)) / 18)
  const slow = rates[Math.min(rates.length - 1, Math.ceil((rates.length + reach) / 2))]
  return slow < -limit ? median(rates) : null
}

// The same for a cycle: only equal days of two months tell a loss from its water.
function monthly(rows, limit) {
  const rates = rows.flatMap((b) => {
    const a = b.kg && rows.find((r) => r.kg && Math.abs(b.i - r.i - 28) < 2)
    return a ? (7 * (b.kg - a.kg)) / (b.i - a.i) : []
  })
  if (rates.length < 8) return null
  const rate = mean(rates)
  const spread = Math.sqrt(mean(rates.map((r) => (r - rate) ** 2)))
  // Neighbouring days are alike, so they count for half.
  return rate + (SURE * spread) / Math.sqrt(rates.length / 2) < -limit ? rate : null
}

// How fast the weight falls when that is too fast for sure, in kg a week, else null. After a goal to lose
// the body gives water first: its first week does not count for 1 % of the body a week, its first two not
// for the limit of the plan. Two weeks at 2 % are too much from the first day. A cycle moves the water every
// month, so before two months can be compared both limits are higher.
function falls(rows, { about, pace, weightSince: since }, kg) {
  const last = rows.slice(-14).filter((r) => r.kg)
  const steep = last.length >= 6 ? slope(last) : null
  const loss = about?.aim === 'lose'
  const cycle = about?.cycle === true
  const [steepest, most] = cycle ? [0.025, 0.015] : [0.02, 0.01]
  const after = (n, from = -28) =>
    rows.slice(from).filter((r) => !loss || !since || r.date < since || r.date >= shift(since, n))
  // Who does not want to lose at all is told earlier: the reason may be an illness.
  const limit = loss ? quick('lose', kg, weekly(kg, 'lose', pace || undefined)) : kg * UNWANTED
  const rapid = steep < -kg * steepest ? steep : surely(after(7), kg * most)
  const fast = rapid ?? (cycle ? monthly(after(7, -56), limit) : surely(after(14), limit))
  return { rapid: rapid != null, fast }
}

// Compare like days, four weeks apart. With sparse, disjoint weigh-ins
// compare corresponding weeks instead of extrapolating from a few pairs.
function cycleRate(weeks) {
  const rows = weeks.flatMap((w) => w.rows)
  const pairs = []
  for (let i = 0; i < 28; i++) {
    const a = rows[i].kg,
      b = rows[i + 28]?.kg
    if (a && b) pairs.push((b - a) / 4)
  }
  if (pairs.length < 12)
    return median(
      weeks
        .slice(4)
        .flatMap((w, i) => (w.weighIns > 1 && weeks[i].weighIns > 1 ? (w.kg - weeks[i].kg) / 4 : [])),
    )
  const trim = Math.floor(pairs.length / 10)
  return mean(pairs.sort((a, b) => a - b).slice(trim, -trim))
}

// A large reversal is evidence against acting on a short slope, regardless
// of the person's sex. Do not infer or persist a cycle from the readings.
function unstable(weeks, loss) {
  const changes = weeks.slice(1).map((w, i) => w.kg - weeks[i].kg)
  // Opposite sides of a water peak can have nearly identical weekly medians.
  const swings = []
  for (const w of weeks) {
    const kg = w.rows.map((r) => r.kg)
    const start = kg.slice(0, 3).filter(Boolean),
      end = kg.slice(-3).filter(Boolean)
    if (start.length === 3 && end.length === 3) swings.push(median(end) - median(start))
  }
  // Be especially reluctant to deepen a deficit on a short history.
  return (
    Math.max(...changes) - Math.min(...changes) > 0.9 ||
    Math.max(...swings) - Math.min(...swings) > (loss && weeks.length < 4 ? 0.5 : 1)
  )
}

function week(rows) {
  const weights = rows.filter((r) => r.kg)
  const meals = rows.filter((r) => r.kcal != null)
  return {
    date: rows[0].date,
    rows,
    kg: median(weights.map((r) => r.kg)),
    kcal: mean(meals.map((r) => r.kcal)),
    trained: rows.filter((r) => r.trained).length,
    foodDays: meals.length,
    weighIns: weights.length,
  }
}

function lifts(items, end) {
  const start = shift(end, -28)
  const recent = items.filter(
    (e) => e.date >= start && e.date < end && e.type === 'workouts' && !e.part && !e.minutes,
  )
  const middle = shift(end, -14)
  const changes = []
  for (const name of strengthNames(recent)) {
    const { sessions, loaded } = strengthProgress(recent, name)
    // Unloaded workouts store both repetitions and timed holds in reps.
    if (loaded && !['bench', 'squat', 'deadlift'].includes(findExercise(name)?.id)) continue
    const best = (list) => Math.max(0, ...list.map((s) => s.value))
    const before = best(sessions.filter((s) => s.date < middle))
    const after = best(sessions.filter((s) => s.date >= middle))
    if (before && after) changes.push(after / before - 1)
  }
  return median(changes)
}

// How the waist has changed in six weeks, from two measurements at least two weeks apart.
export function waistOf(items, end) {
  const rows = items
    .filter((e) => e.type === 'weight' && e.waist && e.date <= end && e.date > shift(end, -42))
    .sort((a, b) => a.date.localeCompare(b.date))
  const last = rows.at(-1)
  const days = (from) => Math.round((Date.parse(last.date) - Date.parse(from)) / 864e5)
  const first = last && rows.find((e) => days(e.date) >= 14)
  return first && last.date > shift(end, -14)
    ? { change: Math.round((last.waist - first.waist) * 10) / 10, days: days(first.date) }
    : null
}

// The weight that the chosen pace gives today, counted from the first weight after the goal was set.
export function onPlan(start, goals, today) {
  const { weight, pace, about } = goals
  const gone = start ? (Date.parse(today) - Date.parse(start.date)) / 864e5 : 0
  if (!(pace > 0) || !weight || gone < 7) return null
  const rate = weekly(1, about?.aim, pace)
  if ((weight - start.kg) * rate <= 0) return null
  const kg = start.kg * (1 + rate) ** (gone / 7)
  return Math.round(10 * (rate < 0 ? Math.max(weight, kg) : Math.min(weight, kg))) / 10
}

// With a cycle the last two weeks are compared with the same days four weeks before.
const SIX = 6

export function assessment(items, saved, today) {
  const last = latestWeight(items, today)
  const kg = last?.kg
  const goals = visibleGoals(saved, kg, today)
  const n = formula(goals, kg, today)
  // Freeze the comparison on the anniversary weekday of the goal.
  const since = goals.weightSince ?? today
  const elapsed = Math.floor((Date.parse(today) - Date.parse(since)) / 86400000)
  const end = shift(today, -Math.max(0, elapsed % 7))
  // New readings can trigger safety checks immediately. The prior for a completed
  // week uses only data available when that week closed.
  const reference = latestWeight(items, shift(end, -1))?.kg ?? kg
  const baseline = formula(goals, reference, end)
  const trained = trainingDays(items)
  const grouped = new Map()
  for (const entry of items) {
    if (!grouped.has(entry.date)) grouped.set(entry.date, [])
    grouped.get(entry.date).push(entry)
  }
  const rows = days(shift(end, -56), 56 + Math.max(0, elapsed % 7)).map((date, i) => {
    const entries = grouped.get(date) ?? []
    const meals = entries.filter((e) => e.type === 'meals')
    const mark = goals.foodDays?.[date]
    return {
      date,
      i,
      trained: trained.has(date),
      kg: entries.findLast((e) => e.type === 'weight' && e.kg)?.kg,
      kcal: foodDay(meals, mark, baseline.rest ?? Infinity),
      // The same without the lowest sum: here a day with very little food counts too.
      ate: foodDay(meals, mark, 0),
    }
  })
  const weeks = Array.from({ length: 8 }, (_, i) => week(rows.slice(i * 7, i * 7 + 7)))
  const { rapid, fast } = falls(rows, goals, kg)
  // The part of the norm that was eaten in the last two weeks, 1 while the diary does not tell it.
  const fed = rows.slice(-14).flatMap((r) => r.ate ?? [])
  const eats = goals.kcal > 0 && fed.length >= 8 ? mean(fed) / goals.kcal : 1
  const result = { last, n, weeks, end, rapid, fast, eats, spend: n.keep, confidence: 'низкая' }
  if (n.reason) return result
  // Stop at a gap. Do not connect two stretches separated by illness or a holiday.
  const usable = []
  for (const w of [...weeks].reverse()) {
    if (w.foodDays < 5 || w.weighIns < 3) break
    usable.unshift(w)
  }
  const cycle = goals.about.cycle === true
  const required = cycle ? SIX : 2
  // The same days of two months: a bad week between them does not matter.
  if (cycle && usable.length < SIX) {
    const six = weeks.slice(-SIX)
    const weighed = [0, 1, 4, 5].every((i) => six[i].weighIns >= 3)
    if (weighed && six.filter((w) => w.foodDays >= 4).length >= 4)
      usable.splice(0, usable.length, ...six)
  }
  result.required = required
  // The norm stands at the minimum and the pace would need less. The weight of a morning moves the
  // minimum by a few kcal, so a small distance is the same thing.
  result.limited =
    n.aim === 'lose' &&
    goals.weight < kg &&
    goals.pace > 0 &&
    (goals.kcal === n.least || (n.limited && goals.kcal > 0 && goals.kcal - n.least <= 60))
  const missing = weeks.slice(-required)
  result.needFood = missing.reduce((sum, w) => sum + Math.max(0, 5 - w.foodDays), 0)
  result.needWeight = missing.reduce((sum, w) => sum + Math.max(0, 3 - w.weighIns), 0)
  if (usable.length < required) return result
  const window = usable.flatMap((w) => w.rows)
  const eaten = window.filter((r) => r.kcal != null).map((r) => r.kcal)
  const intake = mean(eaten)
  const active = usable.filter((w) => w.date >= since)
  const loss = n.aim === 'lose'
  const noisy = unstable(active.slice(-4), loss)
  const paired = cycle || (active.length === 8 && unstable(active.slice(-5), loss))
  result.unstable = noisy && !paired
  const trend = paired ? cycleRate(usable) : slope(window)
  const observed = intake - energyPerWeekKg * trend
  const trust =
    Math.min(1, (eaten.length / 28) ** 1.5) *
    Math.min(1, window.filter((r) => r.kg).length / (4 * usable.length))
  const spend = Math.round(Math.max(n.rest, baseline.keep + (observed - baseline.keep) * trust))
  // The first week of a loss is mostly water.
  const rate = paired ? trend : slope(window.slice(elapsed >= (loss ? 28 : 21) ? -21 : -14))
  const strength = lifts(items, end)
  const losingStrength = n.aim === 'lose' && rate < 0 && strength != null && strength < -0.03
  const stalled = n.aim === 'gain' && rate > 0 && strength != null && strength <= 0
  Object.assign(result, {
    trend,
    rate,
    intake,
    spend,
    trust,
    losingStrength,
    stalled,
    confidence: trust >= 0.7 ? 'высокая' : trust >= 0.4 ? 'средняя' : 'низкая',
  })
  if (
    !goals.pace ||
    !goals.weight ||
    !saved.kcal ||
    !goals.weightSince ||
    elapsed < required * 7 ||
    rapid ||
    (n.thin && n.aim !== 'gain') ||
    last.date < shift(today, -7)
  )
    return result
  const current = weeks.at(-1).kg
  const reached = loss ? current <= goals.weight : current >= goals.weight
  const desired = reached ? 0 : weekly(current, n.aim, goals.pace)
  const target = Math.round((spend + desired * energyPerWeekKg) / 10) * 10
  const kcal = Math.max(saved.kcal, n.least)
  const gap = kcal - n.least
  if (result.unstable) return result
  if (loss && !reached) {
    const marked = window.filter((r) => r.kcal && goals.foodDays?.[r.date] === true).length >= 10
    result.checkFood =
      active.length >= 4 &&
      gap <= (marked ? 150 : 60) &&
      Math.abs(trend) <= (marked ? 0.12 : 0.06) &&
      Math.abs(intake - kcal) <= 150
    result.limited = gap <= 60 && target < kcal
    if (result.limited) {
      // Project the same ten-gram pace shown on the card.
      result.feasible = Math.min(0, Math.round((100 * (kcal - spend)) / energyPerWeekKg) / 100)
      const left = daysAt(kg, goals.weight, result.feasible)
      if (!result.checkFood && left) result.eta = shift(today, left)
    }
  }
  if (!goals.kcal || goals.review?.date >= end || goals.review?.decided > shift(today, -7)) return result
  const delta = desired - rate
  if (Math.abs(delta) < Math.max(0.05, Math.abs(desired) * 0.2)) return result
  // Two noisy weeks can justify reversing an actual loss on a gain plan.
  // A small miss, or a possible early water gain, needs more evidence.
  if (active.length < 4 && Math.abs(delta) > 0.6) return result
  if (active.length < 4 && !loss && !reached && rate > 0 && rate < 2 * desired) return result
  // The water of the first weeks is no reason for more food.
  if (active.length < 4 && loss && !reached && delta > 0) return result
  const next = Math.max(n.least, goals.kcal - 150, Math.min(goals.kcal + 150, target))
  // Intake may differ from the saved norm. Don't suggest a step in the wrong direction.
  if (
    (next - goals.kcal) * delta <= 0 ||
    Math.abs(next - goals.kcal) > 150 ||
    Math.abs(next - goals.kcal) < 50 ||
    ((result.checkFood || result.limited) && next < goals.kcal) ||
    (n.thin && next < Math.max(spend, n.keep, goals.kcal)) ||
    (losingStrength && next < goals.kcal) ||
    (fast != null && next < goals.kcal) ||
    (stalled && next > goals.kcal)
  )
    return result
  // The norm was not eaten, so another one would change nothing: first this one.
  if (!reached && (next > goals.kcal ? eats < 0.9 : eats > 1.1)) {
    result.unmet = eats < 1 ? 'less' : 'more'
    return result
  }
  // Less than the norm is written down and the weight hardly falls: that is a gap in the diary, or a body
  // that saves. A lower norm answers neither.
  if (loss && !reached && next < goals.kcal && eats < 0.9 && rate > desired / 2) {
    result.unmet = 'less'
    return result
  }
  // The waist gets smaller while the scales stand: the fat goes, less food is not needed.
  if (loss && next < goals.kcal && waistOf(items, shift(today, -1))?.change <= -2) {
    result.unmet = 'waist'
    return result
  }
  const reason = reached
    ? 'Вес у цели, пора перейти к поддержанию.'
    : loss
      ? delta > 0
        ? 'Вес снижается быстрее плана.'
        : 'Вес снижается медленнее плана.'
      : delta > 0
        ? 'Вес растёт медленнее плана.'
        : 'Вес растёт быстрее плана.'
  result.proposal = { ...nutrients(next, current, goals.about.height), reason }
  return result
}

// The norm from before the last accepted answer comes back, and with it nothing else: the goal, its
// beginning and the day of the next check stay.
function undone(items, goals, today) {
  const { review } = goals
  const { least } = formula(goals, latestWeight(items, today)?.kg, today)
  if (!canUndo(goals, today) || !(review.before.kcal >= least))
    throw Error('Эту норму уже не вернуть. Обнови дневник.')
  const { before, ...rest } = review
  return { ...before, review: { ...rest, accepted: false } }
}

export function decide(items, goals, today, decision) {
  if (decision.undo === true) return undone(items, goals, today)
  const { proposal, end } = assessment(items, goals, today)
  if (
    !proposal ||
    decision.end !== end ||
    proposal.kcal !== decision.kcal ||
    typeof decision.accept !== 'boolean'
  )
    throw Error('Расчёт изменился. Обнови дневник.')
  const { reason, ...values } = proposal
  return {
    ...(decision.accept ? values : {}),
    review: {
      date: end,
      decided: today,
      from: goals.kcal,
      to: values.kcal,
      accepted: decision.accept,
      reason,
      ...(decision.accept && {
        before: Object.fromEntries(
          ['kcal', 'protein', 'fat', 'carbs'].map((key) => [key, goals[key] ?? null]),
        ),
      }),
    },
  }
}
