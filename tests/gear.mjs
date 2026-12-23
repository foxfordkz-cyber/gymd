import assert from 'node:assert/strict'
import { test } from 'node:test'
import { shown, withWeights } from '../src/gear.js'

const date = '2026-12-23'
const week = (...names) => ({
  week: [{ name: 'День', lifts: names.map((name) => ({ name, sets: 3, reps: 8 })) }],
})
const lift = (name, kg, on = '2026-12-21') => ({
  type: 'workouts',
  date: on,
  name,
  setsData: [{ kg, reps: 10, done: true }],
})

test('a plan of push-ups and pull-ups has no barbell, a stray dumbbell does not change it', () => {
  assert.equal(withWeights(week('Отжимания', 'Подтягивания', 'Планка'), [], date), false)
  assert.equal(
    withWeights(week('Отжимания', 'Подтягивания', 'Планка', 'Махи в стороны'), [], date),
    false,
  )
  assert.equal(withWeights(week('Отжимания', 'Жим лёжа'), [], date), true)
  // Exercises the catalogue does not know say nothing about weights.
  assert.equal(withWeights(week('Упражнение для кисти', 'Отжимания'), [], date), false)
})

test('the plan counts more than the diary, warm-up and cardio count for nothing', () => {
  const heavy = [lift('Жим лёжа', 60)]
  assert.equal(withWeights(week('Отжимания'), heavy, date), false)
  const parts = { week: [{ name: 'Кардио', lifts: [{ part: 'cardio', name: 'Кардио', minutes: 20 }] }] }
  assert.equal(withWeights(parts, [lift('Отжимания', 0)], date), false)
  assert.equal(withWeights(parts, [], date), false)
  assert.equal(withWeights(parts, [lift('Жим лёжа', 40)], date), true)
  // Warm-ups in the diary of a person without a plan say nothing.
  assert.equal(
    withWeights(null, [{ type: 'workouts', date, name: 'Разминка', minutes: 10 }], date),
    true,
  )
})

test('without a plan the last four weeks decide, a new diary keeps the barbell', () => {
  assert.equal(withWeights({}, [], date), true)
  assert.equal(withWeights(null, [lift('Жим лёжа', 60)], date), true)
  assert.equal(withWeights(null, [lift('Отжимания', 0), lift('Подтягивания', null)], date), false)
  // Older than four weeks or after the shown day.
  const old = [lift('Жим лёжа', 60, '2026-11-20'), lift('Жим лёжа', 60, '2026-12-24')]
  assert.equal(withWeights(null, [...old, lift('Отжимания', 0)], date), false)
  assert.equal(
    withWeights(null, [{ type: 'workouts', date, name: 'Жим лёжа', kg: 40, reps: 8 }], date),
    true,
  )
})

test('the figure shows the first exercise of the day that has a drawing', () => {
  assert.equal(shown(['Упражнение для кисти', 'Подтягивания', 'Отжимания']).name, 'Подтягивания')
  assert.equal(shown(['Футбол']), null)
  assert.equal(shown([]), null)
})
