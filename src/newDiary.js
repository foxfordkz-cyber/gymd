// The first days of a diary: five things that make everything else work. They tick themselves.
import { trainingDays } from './gym.js'

// Below 18 there is no norm, so the age is an answer as well.
export const knowsAim = (goals) => !!(goals.kcal || goals.weight || goals.about?.born)

export function firstSteps(goals, items) {
  const has = (type, test = () => true) => items.some((e) => e.type === type && test(e))
  return [
    ['aim', knowsAim(goals)],
    ['plan', !!goals.week?.some(Boolean)],
    ['weight', has('weight', (e) => e.kg > 0)],
    ['training', trainingDays(items).size > 0],
    ['meal', has('meals')],
  ].map(([id, done]) => ({ id, done }))
}

// Nothing was planned or done, so there is no training to show at the top of the day.
export const isNew = (goals, items) =>
  !goals.week?.some(Boolean) && !items.some((e) => e.type === 'workouts')

// A first goal nobody has to think up: six percent more or less. The person changes it at once if it
// is wrong. Never below the healthy weight.
export function firstWeight(kg, aim, least = 0) {
  if (!(kg > 0) || !['gain', 'lose'].includes(aim)) return null
  const target = Math.round(kg * (aim === 'gain' ? 1.06 : 0.94))
  const lowest = Math.ceil(least)
  if (aim === 'gain') return Math.max(target, lowest)
  return lowest >= kg ? null : Math.max(target, lowest)
}
