import { days, shift } from './day.js'
import { trainingDays } from './gym.js'
import { strengthNames, strengthProgress } from './lifting.js'
import { findExercise } from './catalog.js'
import { energyPerWeekKg, formula, nutrients, weekly } from './norms.js'

const mean = (values) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null)
function median(values) {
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
  const recent = items.filter((e) => e.date >= start && e.date < end && e.type === 'workouts')
  const middle = shift(end, -14)
  const changes = []
  for (const name of strengthNames(recent)) {
    if (!['bench', 'squat', 'deadlift'].includes(findExercise(name)?.id)) continue
    const { sessions, loaded } = strengthProgress(recent, name)
    if (!loaded) continue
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

export function assessment(items, goals, today) {
  const last = latestWeight(items, today)
  const kg = last?.kg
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
  const missing = weeks.slice(-2)
  result.needFood = missing.reduce((sum, w) => sum + Math.max(0, 5 - w.foodDays), 0)
  result.needWeight = missing.reduce((sum, w) => sum + Math.max(0, 3 - w.weighIns), 0)
  if (usable.length < 2) return result
  const window = usable.flatMap((w) => w.rows)
  const eaten = window.filter((r) => r.kcal != null).map((r) => r.kcal)
  const intake = mean(eaten)
  const trend = slope(window)
  const observed = intake - energyPerWeekKg * trend
  const trust =
    Math.min(0.95, eaten.length / 56) *
    Math.min(1, window.filter((r) => r.kg).length / (4 * usable.length))
  const spend = Math.round(Math.max(n.rest, baseline.keep + (observed - baseline.keep) * trust))
  const rate = slope(window.slice(elapsed >= 21 ? -21 : -14))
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
    !goals.kcal ||
    !goals.weightSince ||
    elapsed < 14 ||
    rapid ||
    (n.thin && n.aim !== 'gain') ||
    goals.review?.date >= end ||
    goals.review?.decided > shift(today, -7) ||
    last.date < shift(today, -7)
  )
    return result
  const loss = n.aim === 'lose'
  const current = weeks.at(-1).kg
  const reached = loss ? current <= goals.weight : current >= goals.weight
  const desired = reached ? 0 : weekly(current, n.aim, goals.pace)
  const delta = desired - rate
  if (Math.abs(delta) < Math.max(0.05, Math.abs(desired) * 0.2)) return result
  const target = Math.round((spend + desired * energyPerWeekKg) / 10) * 10
  const next = Math.max(n.rest, goals.kcal - 150, Math.min(goals.kcal + 150, target))
  // Intake may differ from the saved norm. Don't suggest a step in the wrong direction.
  if (
    (next - goals.kcal) * delta <= 0 ||
    Math.abs(next - goals.kcal) > 150 ||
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

export function decide(items, goals, today, decision) {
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
    },
  }
}
