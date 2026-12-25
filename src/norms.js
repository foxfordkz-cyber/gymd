// A daily norm from height, weight, age and sex. Mifflin and St Jeor (1990) for the energy at
// rest, then the usual factors for the number of trainings. The formula was made for adults.
// Every number of this file with its source: docs/numbers.md.
import { weightForDoctor } from './health.js'

export const ACTIVITY = [1.2, 1.375, 1.375, 1.375, 1.55, 1.55, 1.725, 1.725]
const near = (value, step) => Math.round(value / step) * step

export const ageOf = (about, year) => (about?.born ? year - about.born : null)
export const young = (about, year = new Date().getFullYear()) =>
  about?.born != null && ageOf(about, year) < 18
// 132 g of 135 is enough. The coach, the calendar and the story of the week count by the same line.
export const enoughProtein = (grams, goal) => goal > 0 && grams >= goal * 0.9
export const minimumWeight = (height) => 18.5 * (height / 100) ** 2
export const paces = { lose: [0.25, 0.5, 0.7], gain: [0.1, 0.25, 0.4], keep: [0] }
export const weekly = (kg, aim, pace = paces[aim][1] ?? 0) =>
  (kg * pace * (aim === 'lose' ? -1 : aim === 'gain' ? 1 : 0)) / 100
export const energyPerWeekKg = 7700 / 7
export const PROTEIN = 1.8
export const FAT = 0.9
// WHO: adults need at least 15 % of the energy from fat. Matters for a light person who trains a lot.
export const LEAST_FAT = 0.15
// Eating plans for losing weight without a doctor start at 1200 kcal for women and 1500 for men (NHLBI,
// AHA/ACC/TOS 2013). A small or an older person has less than that at rest, so the energy at rest alone
// is no safe lower limit.
export const LEAST = { m: 1500, f: 1200 }
// The lowest norm that anybody may set here, by hand or through the helper. Without a profile nothing is known
// but the smaller number of these two. Only who spends less than that may eat less.
export const lowestNorm = ({ least = 0, keep = Infinity } = {}) =>
  Math.max(least, Math.min(keep, LEAST.f))
// Days until the weight reaches the goal at a steady share of the body weight a week.
export const daysTo = (kg, weight, aim, pace) =>
  Math.ceil((7 * Math.log(weight / kg)) / Math.log(1 + weekly(1, aim, pace)))
// The same at a steady loss in kg a week. Under 50 g a week no day is named.
export const daysAt = (kg, weight, rate) =>
  rate <= -0.05 && kg > weight ? Math.ceil((7 * (kg - weight)) / -rate) : null

const baseOf = (kg, height) => Math.min(kg, 25 * (height / 100) ** 2)
const usualFat = (kg, height) => near(baseOf(kg, height) * FAT, 5)

export function nutrients(kcal, kg, height) {
  const protein = near(baseOf(kg, height) * PROTEIN, 5)
  const fat = Math.max(usualFat(kg, height), Math.ceil((kcal * LEAST_FAT) / 9 / 5) * 5)
  const carbs = Math.max(0, near((kcal - protein * 4 - fat * 9) / 4, 5))
  return { kcal, protein, fat, carbs }
}

// Returns { reason } when a norm would only mislead.
export function norm({ sex, age, height, kg, aim = 'keep', pace, trainings = 0 }) {
  if (age != null && age < 18) return { reason: 'young' }
  if (!sex || !(age > 0) || !(height > 0) || !(kg > 0)) return { reason: 'empty' }
  const rest = 10 * kg + 6.25 * height - 5 * age + (sex === 'm' ? 5 : -161)
  const keep = near(rest * ACTIVITY[Math.min(7, trainings)], 10)
  const thin = kg < minimumWeight(height)
  // Eating less is not offered to someone who already weighs too little.
  const goal = aim === 'lose' && thin ? 'keep' : (aim ?? 'keep')
  // A pace that follows from a date stands between the ones of the buttons, never above the fastest.
  const change = weekly(kg, goal, pace > 0 && pace <= paces[goal].at(-1) ? pace : undefined)
  // Somebody who spends less than the usual minimum keeps the weight with less, so no deficit is left.
  const least = Math.max(Math.ceil(rest), goal === 'lose' ? Math.min(keep, LEAST[sex]) : 0)
  const wanted = near(keep + change * energyPerWeekKg, 10)
  const kcal = Math.max(least, wanted)
  // The norm cannot go low enough for the pace: `rate` is what it really gives, in kg a week.
  const limited = goal === 'lose' && wanted < least
  const rate = limited ? Math.min(0, Math.round((100 * (kcal - keep)) / energyPerWeekKg) / 100) : change
  const parts = nutrients(kcal, kg, height)
  return {
    ...parts,
    moreFat: parts.fat > usualFat(kg, height),
    keep,
    rest: Math.ceil(rest),
    least,
    aim: goal,
    thin,
    limited,
    rate,
  }
}

// What the norm is counted from, except the aim and its pace.
export const bodyOf = ({ about, week, perWeek }, kg, today) => ({
  sex: about?.sex,
  height: about?.height,
  kg,
  age: ageOf(about, Number(today.slice(0, 4))),
  trainings: week?.filter(Boolean).length || perWeek || 0,
})

export function formula(goals, kg, today) {
  return norm({ ...bodyOf(goals, kg, today), aim: goals.about?.aim, pace: goals.pace })
}

// More or fewer trainings need another norm. Only a norm that came from the formula follows the plan:
// numbers typed by hand and a norm corrected by the diary stay.
export function normForWeek(goals, week, kg, today) {
  if (!goals.kcal || goals.review?.accepted) return null
  const before = formula(goals, kg, today)
  const after = formula({ ...goals, week, perWeek: null }, kg, today)
  if (before.reason || after.reason || after.kcal === before.kcal) return null
  if (!week?.some(Boolean) || Math.abs(goals.kcal - before.kcal) > 60) return null
  const { kcal, protein, fat, carbs } = after
  return { kcal, protein, fat, carbs }
}

// A new weigh-in or an age correction can invalidate a previously saved target.
export function visibleGoals(goals, kg, today) {
  const n = formula(goals, kg, today)
  const min = minimumWeight(goals.about?.height)
  const thin = kg > 0 && kg < min
  const loses = goals.about?.aim === 'lose'
  const low = (goals.weight != null && goals.weight < min) || (thin && loses)
  if (n.reason === 'young' || low || (loses && weightForDoctor(goals)))
    return {
      ...goals,
      // Never stored. The coaching cards read here why the goal is gone (src/signals.js).
      ...(loses && { held: low ? 'lowWeight' : 'lose' }),
      about: { ...goals.about, aim: 'keep' },
      weight: null,
      pace: null,
      ...(goals.until && { until: null }),
      review: null,
      kcal: null,
      protein: null,
      fat: null,
      carbs: null,
    }
  const unsafe = goals.kcal < n.least || (thin && (!n.keep || goals.kcal < n.keep))
  // A small bounce can put yesterday's accepted floor below today's minimum, and a norm saved before
  // the minimum of 1200 and 1500 kcal can be below it too.
  // Raise the displayed minimum only, without rewriting the saved decision.
  if (
    unsafe &&
    !thin &&
    n.aim === 'lose' &&
    (goals.kcal >= n.rest ||
      (goals.review?.accepted && goals.review.to === goals.kcal && n.least - goals.kcal <= 60))
  )
    return { ...goals, ...nutrients(n.least, kg, goals.about.height) }
  if (unsafe && goals.kcal)
    return { ...goals, kcal: null, protein: null, fat: null, carbs: null, review: null }
  return goals
}
