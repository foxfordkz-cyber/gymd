// A daily norm from height, weight, age and sex. Mifflin and St Jeor (1990) for the energy at
// rest, then the usual factors for the number of trainings. The formula was made for adults.
const ACTIVITY = [1.2, 1.375, 1.375, 1.375, 1.55, 1.55, 1.725, 1.725]
const near = (value, step) => Math.round(value / step) * step

export const ageOf = (about, year) => (about?.born ? year - about.born : null)

// Returns { reason } when a norm would only mislead.
export function norm({ sex, age, height, kg, aim = 'keep', trainings = 0 }) {
  if (!sex || !(age > 0) || !(height > 0) || !(kg > 0)) return { reason: 'empty' }
  if (age < 18) return { reason: 'young' }
  const rest = 10 * kg + 6.25 * height - 5 * age + (sex === 'm' ? 5 : -161)
  const keep = rest * ACTIVITY[Math.min(7, trainings)]
  const square = (height / 100) ** 2
  const thin = kg / square < 18.5
  // Eating less is not offered to someone who already weighs too little.
  const goal = aim === 'lose' && thin ? 'keep' : aim
  const kcal = near(
    goal === 'lose' ? Math.max(rest, keep * 0.85) : goal === 'gain' ? keep * 1.1 : keep,
    10,
  )
  // Protein and fat follow the weight, but not above the one that is normal for the height.
  const base = Math.min(kg, 25 * square)
  const protein = near(base * 1.8, 5)
  const fat = near(base * 0.9, 5)
  const carbs = Math.max(0, near((kcal - protein * 4 - fat * 9) / 4, 5))
  return { kcal, protein, fat, carbs, keep: near(keep, 10), aim: goal, thin }
}
