import { days, shift } from './day.js'
import { trainingDays } from './gym.js'
import { strengthNames, strengthProgress } from './lifting.js'
import { findExercise } from './catalog.js'
import { daysAt, energyPerWeekKg, formula, nutrients, visibleGoals, weekly } from './norms.js'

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

// Compare like days, four weeks apart. With sparse, disjoint weigh-ins
// compare corresponding weeks instead of extrapolating from a few pairs.
function cycleRate(weeks) {
  const rows = weeks.flatMap((w) => w.rows)
  const pairs = []
  for (let i = 0; i < 28; i++) {
    const a = rows[i].kg,
      b = rows[i + 28].kg
    if (a && b) pairs.push((b - a) / 4)
  }
  if (pairs.length < 12) return median(weeks.slice(4).map((w, i) => (w.kg - weeks[i].kg) / 4))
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

export function latestWeight(items, today) {
  return items.reduce(
    (last, r) =>
      r.type === 'weight' && r.kg && r.date <= today && (!last || r.date >= last.date) ? r : last,
    null,
  )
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
    return {
      date,
      i,
      trained: trained.has(date),
      kg: entries.findLast((e) => e.type === 'weight' && e.kg)?.kg,
      kcal: foodDay(
        entries.filter((e) => e.type === 'meals'),
        goals.foodDays?.[date],
        baseline.rest ?? Infinity,
      ),
    }
  })
  const weeks = Array.from({ length: 8 }, (_, i) => week(rows.slice(i * 7, i * 7 + 7)))
  const recent = rows.slice(-14)
  const rapid = recent.filter((r) => r.kg).length >= 6 && slope(recent) < -kg * 0.01
  const result = { last, n, weeks, end, rapid, spend: n.keep, confidence: 'низкая' }
  if (n.reason) return result
  // Stop at a gap. Do not connect two stretches separated by illness or a holiday.
  const usable = []
  for (const w of [...weeks].reverse()) {
    if (w.foodDays < 5 || w.weighIns < 3) break
    usable.unshift(w)
  }
  const cycle = goals.about.cycle === true
  const required = cycle ? 8 : 2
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
  const rate = paired ? trend : slope(window.slice(elapsed >= 21 ? -21 : -14))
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
    result.limited = gap <= 60 && target <= kcal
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
  const next = Math.max(n.least, goals.kcal - 150, Math.min(goals.kcal + 150, target))
  // Intake may differ from the saved norm. Don't suggest a step in the wrong direction.
  if (
    (next - goals.kcal) * delta <= 0 ||
    Math.abs(next - goals.kcal) > 150 ||
    Math.abs(next - goals.kcal) < 50 ||
    ((result.checkFood || result.limited) && next < goals.kcal) ||
    (n.thin && next < Math.max(spend, n.keep, goals.kcal)) ||
    (losingStrength && next < goals.kcal) ||
    (stalled && next > goals.kcal)
  )
    return result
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
export const canUndo = ({ kcal, review }, today) =>
  !!review?.accepted && !!review.before && review.to === kcal && today < shift(review.decided, 7)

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
