import { findExercise } from './catalog.js'
import { shift } from './day.js'
import { exercises, kindOf } from './parts.js'

// Does this person train with weights? The plan answers first, without one the last four weeks do.
// A stray dumbbell in a plan of push-ups does not turn it into a barbell plan.
export function withWeights(goals, items, date) {
  const plan = (goals?.week ?? []).flatMap((day) => day?.lifts ?? [])
  const planned = exercises(plan)
  const done = items.filter(
    (e) => e.type === 'workouts' && e.date <= date && e.date > shift(date, -28) && !kindOf(e.name),
  )
  const heavy = planned.length
    ? planned.map(({ name }) => {
        const load = findExercise(name)?.load
        return !!load && load !== 'body'
      })
    : done.map((e) => e.kg > 0 || !!e.setsData?.some((set) => set.kg > 0))
  // A plan of warm-up and cardio needs no barbell. Nothing is known about a new diary, there the
  // barbell is the mark of the site.
  if (!heavy.length) return !plan.length
  return heavy.filter(Boolean).length * 3 >= heavy.length
}

// The exercise to show: the first one of today that has a drawing.
export const shown = (names) => names.map(findExercise).find(Boolean) ?? null
