// The two people of the sixty questions and two more for the later ones: a goal with a date, and marks under the
// sets. All made up.
import { paceFor, between } from '../../src/deadline.js'
import * as before from './people.mjs'

export const { today, hour } = before
const { he, she } = before.people
const until = '2027-05-01'
const weightSince = '2026-11-16'
const set = (kg, reps, feel, aim) => ({ kg, reps, done: true, feel, ...(aim && { aim }) })
const on = (date, name, ...setsData) => ({ id: date + name, date, type: 'workouts', name, setsData })
export const people = {
  ...{ he, she },
  dated: {
    ...she,
    goals: {
      ...she.goals,
      ...{ until, weightSince },
      pace: paceFor(71.4, 63, between(weightSince, until)),
    },
  },
  marks: {
    goals: she.goals,
    items: [
      ...she.items.filter(
        ({ type, date }) => type !== 'workouts' && !(type === 'sleep' && date === '2026-12-20'),
      ),
      { id: 'night', type: 'sleep', date: '2026-12-20', hours: 5.5 },
      on('2026-12-13', 'Жим лёжа', set(35, 10, 'right'), set(35, 10, 'hard'), set(35, 9, 'hard')),
      on('2026-12-16', 'Жим лёжа', set(35, 11, 'right'), set(35, 10, 'hard'), set(35, 10, 'hard')),
      on('2026-12-20', 'Жим лёжа', set(40, 8, 'hard'), set(40, 6, 'failed', 8), set(40, 5, 'failed', 8)),
      on('2026-12-16', 'Подтягивания', set(0, 4, 'hard'), set(0, 3, 'failed', 4)),
      on('2026-12-20', 'Подтягивания', set(0, 4, 'hard'), set(0, 2, 'failed', 4)),
      on('2026-12-16', 'Отжимания', set(0, 12, 'hard'), set(0, 10, 'hard')),
      on('2026-12-20', 'Приседания', set(40, 12, 'easy'), set(40, 12, 'easy'), set(40, 12, 'easy')),
    ],
  },
}
