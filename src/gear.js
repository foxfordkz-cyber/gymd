import { EMPTY } from './calisthenics.js'
import { emptyHanded, findExercise } from './catalog.js'
import { shift } from './day.js'
import { exercise } from './names.js'
import { exercises, kindOf } from './parts.js'
import { suggest } from './schedule.js'

// Lunges and bridges in the home routine share names with the gym versions.
const home = suggest('home').days
const HOME = /^дома(?!\p{L})/iu
export const homeLift = (day, name) =>
  home.some((preset) => preset.name === day?.name && preset.lifts.some((l) => l.name === name)) ||
  // «Дома: Всё тело» from a plan of the person.
  (HOME.test(day?.name ?? '') && !!bare(day.lifts?.find((l) => l.name === name)))

// A line of a plan with empty hands, or null when it names a weight or a tool or needs one.
export function bare(lift) {
  const words = `${lift?.volume ?? ''} ${lift?.note ?? ''}`
  if (!lift || lift.part || /\d\s*(?:кг|kg)|штанг|гантел|гир(?!ек)/i.test(words)) return null
  const item = emptyHanded(lift.name)
  return item?.load === 'body' ? item : null
}

export const unloaded = (name) => /на одной ноге|single.?leg/i.test(name) || EMPTY.test(exercise(name))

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
  const since = shift(date, -28)
  const heavy = planned.length
    ? planned
    : items
        .filter((e) => e.type === 'workouts' && e.date <= date && e.date > since && !kindOf(e.name))
        .filter((e) => !e.setsData || e.setsData.some((set) => set.done))
        .map((e) => (e.setsData ? e.setsData.some((set) => set.done && set.kg > 0) : e.kg > 0))
  // A plan of warm-up and cardio needs no barbell. Nothing is known about a new diary, there the
  // barbell is the mark of the site.
  if (!heavy.length) return !week.some((day) => day.lifts?.length)
  return heavy.filter(Boolean).length * 3 >= heavy.length
}

// «Приседания» are the barbell in the gym and empty hands in a plan without weights. Answers for one
// person which of the two a name means: the drawing, the technique and the weight field follow it.
// Names, records and the muscles of the diary do not depend on it.
export function outfit(goals, items, date) {
  const lifts = withWeights(goals, items, date)
  const iron = new Set(),
    home = new Set(),
    known = new Set()
  for (const day of (goals?.week ?? []).filter(Boolean))
    for (const lift of exercises(day.lifts ?? [])) {
      const key = exercise(lift.name)
      known.add(key)
      if (/\d\s*(кг|kg)/i.test(`${lift.volume ?? ''} ${lift.note ?? ''}`)) iron.add(key)
      else if (homeLift(day, lift.name)) home.add(key)
      // The same name on a day of the gym.
      else if (lifts) iron.add(key)
    }
  for (const row of items) {
    if (row.type !== 'workouts') continue
    known.add(exercise(row.name))
    if (row.kg > 0 || row.setsData?.some((set) => set.done && set.kg > 0)) iron.add(exercise(row.name))
  }
  return (name) => {
    const key = exercise(name)
    if (EMPTY.test(key)) return emptyHanded(name)
    if (iron.has(key)) return findExercise(name)
    // Somebody who picks «Приседания» from the list for the first time may be looking for the barbell.
    const own = known.has(key) || findExercise(name)?.load === 'body'
    return home.has(key) || (!lifts && own) ? emptyHanded(name) : findExercise(name)
  }
}

// Does the plan, or the last four weeks without one, hold a barbell? Dumbbells and machines alone get
// another drawing. A new diary has neither, there the barbell stays.
export function withBarbell(goals, items, date) {
  const names = (goals?.week ?? []).flatMap((day) => exercises(day?.lifts ?? []).map(({ name }) => name))
  const from = shift(date, -28)
  if (!names.length)
    names.push(
      ...items
        .filter((e) => e.type === 'workouts' && e.date <= date && e.date > from)
        .map((e) => e.name),
    )
  const known = names.map(findExercise).filter(Boolean)
  // A bridge is drawn with a bar and is done as often without one.
  return !known.length || known.some(({ id, load }) => load === 'barbell' && id !== 'thrust')
}

// The exercise to show: the first one of today that has a drawing.
export const shown = (names, look = findExercise) =>
  names.map((name) => look(name)).find(Boolean) ?? null
