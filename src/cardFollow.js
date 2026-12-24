// How the diary follows a task that was taken: what a day has to hold, how many such days a week needs and
// what came out at the end. What the diary cannot see is marked with a tap, and at the end the person says
// whether it worked. The rules with their numbers: docs/cards.md.
import { days, shift, total } from './day.js'
import { completedSets, sameExercise, strengthProgress } from './lifting.js'
import { trainingDays } from './gym.js'
import { count, nutrients, reference } from './micro.js'
import { formula, visibleGoals } from './norms.js'
import { kindOf } from './parts.js'
import { aboutLift } from './pickCard.js'
import { SWEETS, greens, inWords, muscleOf } from './signals.js'
import { foodDay, latestWeight } from './weight.js'

export const MOST_WEEKS = 4
const FATTY_FISH = /сельд|селёдк|скумбр|сардин|шпрот|лосос|с[её]мг|форел|горбуш|майшабақ/i

// [what a day is asked for, how many days a week, the limits]. A day without the record is no miss.
const near = (need, low = -5, high = 10) => ['kcal', need, low, high]
const protein = ['protein', 5, 1.6]
const RULES = {
  'food-fall-too-fast': near(5),
  'food-below-norm': near(5),
  'food-gain-low-appetite': near(5),
  'recovery-empty-and-underfed': near(5),
  'food-gain-strong': near(5),
  'food-stall-4-weeks': near(5),
  'food-gain-stands': near(5, 2, 15),
  'food-fall-fast-at-norm': near(5, 2, 15),
  'food-gain-too-fast': near(5, -12, 3),
  'food-day-above-norm': near(3, -10),
  'food-weekend-above': ['weekend', 2, -10, 10],
  'food-protein-in-deficit': protein,
  'food-protein-shop': protein,
  'food-protein-no-meat': protein,
  'food-protein-four-meals': ['meals', 5, 4, 25],
  'food-log-full-week': ['logged', 6],
  'food-stall-exact-week': ['logged', 6],
  'food-fibre-steps': ['fibre', 5, 25],
  'food-vegetables-300': ['greens', 5, 400],
  'food-hungry-at-norm': ['greens', 5, 400],
  'food-calcium-food': ['calcium', 5, 700],
  'food-iron-food': ['iron', 5, 80],
  'food-salt-half': ['salt', 5, 2500],
  'food-sweets-daily': ['sweets', 6, 1],
  'food-vitamin-d-winter': ['fish', 2],
  'food-water-glass': ['water', 5, 1500],
  'food-weigh-three-mornings': ['weigh', 3],
  'food-stall-2-weeks': ['weigh', 4],
  'food-goal-10-percent': ['weigh', 3],
  'food-goal-reached': ['weigh', 3],
  'food-diet-break': ['weigh', 3],
  'food-gain-start': ['weigh', 3],
  'food-winter-holidays': ['weigh', 3],
  'recovery-cycle-weight': ['weigh', 3],
  'recovery-sleep-30-minutes': ['sleep', 5, 7],
  'recovery-steps-brisk': ['steps', 5, 8000],
  'recovery-steps-plus-3000': ['walkMore', 5, 1000],
  'food-stall-steps-fell': ['walkMore', 5, 1000],
}
// Tasks that a training in the diary answers.
const TRAIN = [
  ...['food-keep-muscle', 'recovery-missed-two', 'recovery-when-and-where', 'recovery-exam-weeks'],
  ...['recovery-first-week', 'recovery-after-illness', 'recovery-after-bad-night'],
  ...[
    'recovery-cycle-first-days',
    'food-ramadan-training',
    'recovery-pain-return',
    'recovery-train-together',
  ],
]
const CARDIO = [
  ...['recovery-run-start', 'recovery-incline-walk', 'recovery-intervals-or-steady'],
  'recovery-cardio-with-strength',
]
// Their goal is to do it, a better result is not asked for.
const DONE_IS_ENOUGH = [
  ...['training-lighter-week', 'training-stall-six-weeks', 'training-minimum', 'training-failed-once'],
  ...['training-back-after-week', 'training-back-after-two-weeks', 'training-back-after-month'],
  ...['training-few-sets', 'training-plan-two-days', 'training-plan-three-days', 'training-week-slow'],
]
// The diary holds the numbers, but not the form, a video or a warm-up.
const BY_EYE = /^training-(form|film|warm-up)/

const muscleIn = (card) => card.when.find(({ signal }) => signal === 'muscle')?.value
const timesOf = ({ task }) => Math.min(7, task.timesPerWeek || 1)
export function ruleOf(card) {
  const rule = RULES[card.id]
  if (rule) return { by: rule[0], need: rule[1], a: rule[2], b: rule[3] }
  if (CARDIO.includes(card.id)) return { by: 'cardio', need: timesOf(card) }
  if (TRAIN.includes(card.id)) return { by: 'training', need: timesOf(card) }
  if (/^training-(film|warm-up)/.test(card.id)) return { by: 'tap', need: timesOf(card) }
  if (card.id.startsWith('training-')) {
    if (aboutLift(card) || card.task.exercise || muscleIn(card))
      return { by: 'lift', need: timesOf(card) }
    return { by: 'training', need: timesOf(card) }
  }
  return { by: 'tap', need: timesOf(card) }
}
export const weeksOf = (card) => Math.max(1, Math.min(MOST_WEEKS, card.task.weeks || 1))

// The exercises that answer a card: the one of the task and the one it was chosen for.
export const namesOf = (card, name) => [card.task.exercise, name].filter(Boolean)

const MEALS = [
  'protein',
  'kcal',
  'weekend',
  'meals',
  'logged',
  'fibre',
  'greens',
  'calcium',
  'iron',
  'salt',
]
const weekend = (date) => [0, 6].includes(new Date(date + 'T12:00:00').getDay())

// { state, value } of one day: done, miss, none (nothing is written) or ahead.
function dayOf(card, rule, run, date, facts) {
  const { items, saved, goals, today, kg, rest } = facts
  const { by, a, b } = rule
  if (date > today) return { date, state: 'ahead' }
  const of = (type) => items.filter((e) => e.type === type && e.date === date)
  const is = (yes, value) => ({ date, state: yes ? 'done' : 'miss', value })
  // Today can still become a good day.
  const open = date === today
  const none = { date, state: open ? 'ahead' : 'none' }
  const wait = (day) => (open && day.state === 'miss' ? { ...day, state: 'ahead' } : day)
  if (by === 'tap') return run.ticks?.includes(date) ? is(true) : none
  if (by === 'training') return trainingDays(items).has(date) ? is(true) : none
  if (by === 'cardio')
    return of('workouts').some(
      (e) => kindOf(e.name) === 'cardio' || /бег|ходьб|дорожк|вело/i.test(e.name),
    )
      ? is(true)
      : none
  if (by === 'lift') {
    const names = namesOf(card, run.name)
    const rows = of('workouts').filter((e) => completedSets(e).length)
    const muscle = muscleIn(card)
    const same = (e) =>
      names.some((name) => sameExercise(name, e.name)) || (muscle && muscleOf(e.name) === muscle)
    return (names.length || muscle ? rows.some(same) : rows.length) ? is(true) : none
  }
  if (by === 'weigh') return of('weight').some((e) => e.kg) ? is(true) : none
  if (by === 'sleep') {
    const hours = of('sleep')[0]?.hours
    return hours ? is(hours >= a, hours) : none
  }
  if (by === 'steps' || by === 'walkMore') {
    const steps = of('steps')[0]?.count
    const week = Math.floor(between(run.since, date) / 7) + 1
    const least = by === 'steps' ? a : (run.from ?? 0) + a * week
    return steps ? wait(is(steps >= least, steps)) : none
  }
  if (by === 'water') {
    const ml = of('water')[0]?.ml
    return ml ? wait(is(ml >= a, ml)) : none
  }
  const meals = of('meals')
  if (!meals.length) return none
  if (by === 'fish') return meals.some((e) => FATTY_FISH.test(inWords(e))) ? is(true) : none
  if (by === 'sweets') {
    const sweets = meals.filter((e) => SWEETS.test(inWords(e))).length
    return sweets > a ? is(false, sweets) : open ? none : is(true, sweets)
  }
  if (!MEALS.includes(by) || (by === 'weekend' && !weekend(date))) return none
  // A day where a meal is missing says nothing about its sum.
  const kcal = foodDay(meals, saved.foodDays?.[date], rest)
  const least = ['protein', 'greens', 'calcium', 'iron', 'fibre', 'meals'].includes(by)
  if (kcal === null && !(least && open)) return none
  if (by === 'logged') return is(true)
  if (by === 'kcal' || by === 'weekend') {
    if (!goals.kcal) return none
    const off = (100 * kcal) / goals.kcal - 100
    return wait(is(off >= a && off <= b, kcal))
  }
  if (by === 'protein') {
    const grams = total(meals, 'protein')
    return kg ? wait(is(grams >= a * kg, Math.round(grams))) : none
  }
  if (by === 'meals') {
    const sums = new Map()
    for (const e of meals) if (e.meal) sums.set(e.meal, (sums.get(e.meal) ?? 0) + e.protein)
    const full = [...sums.values()].filter((grams) => grams >= b).length
    return wait(is(full >= a, full))
  }
  const { sum, eaten, unknown } = count(meals)
  const year = Number(date.slice(0, 4))
  const iron = reference(
    nutrients.find(({ key }) => key === 'fe'),
    saved.about,
    year,
  )?.aim
  const value = Math.round(
    by === 'greens'
      ? greens(eaten)
      : by === 'iron'
        ? (100 * sum.fe) / iron
        : sum[{ fibre: 'fiber', calcium: 'ca', salt: 'na' }[by]],
  )
  if (!Number.isFinite(value)) return none
  if (by === 'salt') return wait(is(value < a, value))
  // Too little of a dish nobody knows is not proven.
  return value < a && unknown.length ? none : wait(is(value >= a, value))
}
const between = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 864e5)

// A day under a pause or a lighter week belongs to the body. The task waits and ends that much later.
const pausedDays = (run, ease) =>
  ease && ease.until >= run.since
    ? days(run.since, between(run.since, ease.until) + 1).filter((d) => d >= ease.since)
    : []

// What the task looks like today:
// { rule, week, weeks, over, cells, made, need, before, after, better, timed }.
export const LIFTS = ['lift', 'training']
// What is saved with the tap: { id, since, name?, from? }.
export function runOf(card, lift, steps, items, today) {
  const { by } = ruleOf(card)
  // What is already trained today belongs to the time before the task.
  const done = LIFTS.includes(by) && trainingDays(items).has(today)
  return {
    ...{ id: card.id, since: done ? shift(today, 1) : today },
    ...(lift && { name: lift }),
    ...(by === 'walkMore' && steps && { from: steps }),
  }
}

export function follow(card, run, items, saved, today) {
  const rule = ruleOf(card)
  const kg = latestWeight(items, today)?.kg
  const goals = visibleGoals(saved, kg, today)
  const facts = { items, saved, goals, today, kg, rest: formula(goals, kg, today).rest ?? Infinity }
  const paused = new Set(pausedDays(run, saved.ease))
  const weeks = weeksOf(card)
  // The days of the task, without those of a pause.
  const all = []
  for (let date = run.since; all.length < weeks * 7; date = shift(date, 1))
    if (!paused.has(date)) all.push(date)
  const over = today > all.at(-1)
  const passed = Math.max(0, all.filter((d) => d <= today).length - 1)
  const week = over ? weeks : Math.min(weeks, Math.floor(passed / 7) + 1)
  const inWeek = (n) => all.slice(7 * (n - 1), 7 * n).map((d) => dayOf(card, rule, run, d, facts))
  const cells = inWeek(week)
  const madeIn = (list) => list.filter(({ state }) => state === 'done').length
  const made = Array.from({ length: week }, (_, i) => Math.min(rule.need, madeIn(inWeek(i + 1))))
  const result = rule.by === 'lift' ? resultOf(card, run, items, today) : {}
  return {
    ...{ rule, week, weeks, over, cells, need: rule.need, made: madeIn(cells), end: all.at(-1) },
    total: made.reduce((sum, n) => sum + n, 0),
    asked: rule.need * weeks,
    paused: paused.has(today),
    ...result,
  }
}

// The best set before the task and the best one since then, compared as the records are.
function resultOf(card, { name, since }, items, today) {
  for (const own of [name, card.task.exercise].filter(Boolean)) {
    const { sessions, seconds, loaded } = strengthProgress(items, own)
    const before = sessions.filter((s) => s.date < since && s.date >= shift(since, -35)).at(-1)
    const later = sessions.filter((s) => s.date >= since && s.date <= today)
    if (!before) continue
    const after = later.reduce((best, s) => (!best || s.value > best.value ? s : best), null)
    return {
      before: before.best,
      after: after?.best ?? null,
      better: !!after && after.value > before.value + 1e-6,
      ...{ timed: seconds, loaded },
    }
  }
  return {}
}

// 'worked', 'not', 'few' (too little was done to judge) or 'ask' (only the person knows).
export function outcome(card, progress) {
  const { total, asked, need, rule, made, before, after, better } = progress
  if (total < asked / 2) return 'few'
  if (rule.by === 'lift') {
    if (DONE_IS_ENOUGH.includes(card.id)) return total >= asked * 0.75 ? 'worked' : 'not'
    if (BY_EYE.test(card.id) || !before || !after) return 'ask'
    return better ? 'worked' : 'not'
  }
  if (rule.by === 'tap' || (rule.by === 'weigh' && card.id !== 'food-weigh-three-mornings')) return 'ask'
  if (rule.by === 'training' || rule.by === 'cardio') return total >= asked * 0.75 ? 'worked' : 'not'
  return made >= need ? 'worked' : 'not'
}
