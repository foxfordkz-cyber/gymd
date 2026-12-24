// A plan by weeks for Claude: the week that the person is in, counted from the records as the phone counts it.
import { kindOn, linesIn, onCourse, weekLog } from '../src/course.js'
import { REASONS } from '../src/courseTalk.js'
import { sameExercise } from '../src/lifting.js'
import { DAY } from './shared.js'

// Read once for a question. Without a plan by weeks nothing is read.
export async function inWeek(diary) {
  const { goals, today } = diary
  if (!goals.course) return diary
  const back = Math.round((Date.parse(today) - Date.parse(goals.course.since)) / DAY)
  // The first week counts from its Monday. The phone sees a year as well.
  const items = await diary.items(Math.min(365, Math.max(0, back) + 6), ['workouts', 'feeling', 'steps'])
  return { ...diary, goals: onCourse(goals, weekLog(goals, items, today), today) }
}

const weekNow = (course) => course.log?.at(-1).week ?? course.week ?? 1
export function courseLine({ course }, today) {
  if (!course) return null
  const why = REASONS[course.log?.at(-1).why]
  return [
    today < course.since
      ? `план по неделям начнётся ${course.since}, недель: ${course.weeks}`
      : `план по неделям: неделя ${weekNow(course)} из ${course.weeks}`,
    course.until && `последний день ${course.until}`,
    why && why[0].toLowerCase() + why.slice(1),
  ]
    .filter(Boolean)
    .join(', ')
}
// What the plan by weeks brings on a weekday of this week: the exercises with their numbers, the treadmill.
export function broughtOn({ course }, index) {
  const kind = course && kindOn(course, index)
  return kind ? linesIn(kind, weekNow(course)) : []
}
// The treadmill of the plan by weeks comes by itself, a second one in the same day would be too much.
export const isBrought = (goals, index, lift) =>
  !!lift.part && broughtOn(goals, index).some((l) => l.part && sameExercise(l.name, lift.name))
