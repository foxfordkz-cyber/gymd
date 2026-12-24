import { findExercise } from './catalog.js'
import { shift } from './day.js'
import { exercises, kindOf } from './parts.js'
import { suggest } from './schedule.js'

// Lunges and bridges in the home routine share names with the gym versions.
const home = suggest('home').days
export const homeLift = (day, name) =>
  home.some((preset) => preset.name === day?.name && preset.lifts.some((l) => l.name === name))

export const unloaded = (name) =>
  /на одной ноге|single.?leg|без веса|без отягощения|со своим весом/i.test(name)

// Does this person train with weights? The plan answers first, without one the last four weeks do.
// A stray dumbbell in a plan of push-ups does not turn it into a barbell plan.
export function withWeights(goals, items, date) {
  const week = (goals?.week ?? []).filter(Boolean)
  const planned = week.flatMap((day) =>
    exercises(day.lifts ?? []).map(({ name }) => {
      const load = findExercise(name)?.load
      return !homeLift(day, name) && !unloaded(name) && !!load && load !== 'body'
    }),
  )
  const done = items.filter(
    (e) => e.type === 'workouts' && e.date <= date && e.date > shift(date, -28) && !kindOf(e.name),
  )
  const heavy = planned.length
    ? planned
    : done
        .filter((e) => !e.setsData || e.setsData.some((set) => set.done))
        .map((e) => (e.setsData ? e.setsData.some((set) => set.done && set.kg > 0) : e.kg > 0))
  // A plan of warm-up and cardio needs no barbell. Nothing is known about a new diary, there the
  // barbell is the mark of the site.
  if (!heavy.length) return !week.some((day) => day.lifts?.length)
  return heavy.filter(Boolean).length * 3 >= heavy.length
}

// Does the plan, or the last four weeks without one, hold a barbell? Dumbbells and machines alone get
// another drawing. A new diary has neither, there the barbell stays.
export function withBarbell(goals, items, date) {
  const names = (goals?.week ?? []).flatMap((day) => exercises(day?.lifts ?? []).map(({ name }) => name))
  if (!names.length)
    names.push(
      ...items
        .filter((e) => e.type === 'workouts' && e.date <= date && e.date > shift(date, -28))
        .map((e) => e.name),
    )
  const known = names.map(findExercise).filter(Boolean)
  // A bridge is drawn with a bar and is done as often without one.
  return !known.length || known.some(({ id, load }) => load === 'barbell' && id !== 'thrust')
}

// The exercise to show: the first one of today that has a drawing.
export const shown = (names) => names.map(findExercise).find(Boolean) ?? null
