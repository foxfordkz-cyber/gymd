// A daily norm from height, weight, age and sex. Mifflin and St Jeor (1990) for the energy at
// rest, then the usual factors for the number of trainings. The formula was made for adults.
const ACTIVITY = [1.2, 1.375, 1.375, 1.375, 1.55, 1.55, 1.725, 1.725]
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

export function nutrients(kcal, kg, height) {
  const base = Math.min(kg, 25 * (height / 100) ** 2)
  const protein = near(base * 1.8, 5)
  const fat = near(base * 0.9, 5)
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
  const change = weekly(kg, goal, paces[goal].includes(pace) ? pace : undefined)
  const kcal = Math.max(Math.ceil(rest), near(keep + change * energyPerWeekKg, 10))
  return { ...nutrients(kcal, kg, height), keep, rest: Math.ceil(rest), aim: goal, thin }
}

export function formula(goals, kg, today) {
  return norm({
    ...goals.about,
    kg,
    age: ageOf(goals.about, Number(today.slice(0, 4))),
    pace: goals.pace,
    trainings: goals.week?.filter(Boolean).length || goals.perWeek || 0,
  })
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
  if (
    n.reason === 'young' ||
    (goals.weight != null && goals.weight < min) ||
    (thin && goals.about?.aim === 'lose')
  )
    return {
      ...goals,
      about: { ...goals.about, aim: 'keep' },
      weight: null,
      pace: null,
      review: null,
      kcal: null,
      protein: null,
      fat: null,
      carbs: null,
    }
  const unsafe = goals.kcal < n.rest || (thin && (!n.keep || goals.kcal < n.keep))
  // A small bounce can put yesterday's accepted floor below today's rest.
  // Raise the displayed minimum only, without rewriting the saved decision.
  if (
    unsafe &&
    !thin &&
    n.aim === 'lose' &&
    goals.review?.accepted &&
    goals.review.to === goals.kcal &&
    n.rest - goals.kcal <= 60
  )
    return { ...goals, ...nutrients(n.rest, kg, goals.about.height) }
  if (unsafe && goals.kcal)
    return { ...goals, kcal: null, protein: null, fat: null, carbs: null, review: null }
  return goals
}
