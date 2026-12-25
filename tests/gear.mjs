import assert from 'node:assert/strict'
import { test } from 'node:test'
import { catalog, findExercise, groupOf, programs, shelfPlace } from '../src/catalog.js'
import { homeLift, shown, withBarbell, withWeights } from '../src/gear.js'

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

test('dumbbells and machines alone are no barbell', () => {
  assert.equal(withBarbell(week('Жим гантелей сидя', 'Жим ногами', 'Отжимания'), [], date), false)
  assert.equal(withBarbell(week('Жим гантелей сидя', 'Приседания'), [], date), true)
  assert.equal(withBarbell(week('Приседания с гантелью', 'Ягодичный мост'), [], date), false)
  // The plan counts more than the diary. Without a plan the last four weeks do.
  assert.equal(withBarbell(week('Жим гантелей сидя'), [lift('Жим лёжа', 60)], date), false)
  assert.equal(withBarbell(null, [lift('Жим лёжа', 60)], date), true)
  assert.equal(withBarbell(null, [lift('Жим гантелей сидя', 10)], date), false)
  assert.equal(withBarbell(null, [lift('Жим лёжа', 60, '2026-11-20')], date), true)
  assert.equal(withBarbell({}, [], date), true)
})

test('the ready sets without weights need no iron, every name has a drawing', () => {
  const free = programs.filter((p) => p.free)
  assert.deepEqual(
    free.map((p) => p.name),
    programs.filter((p) => !p.free).map((p) => p.name),
  )
  for (const name of programs.flatMap((p) => p.names)) assert.ok(findExercise(name), name)
  for (const name of free.flatMap((p) => p.names)) assert.equal(findExercise(name).load, 'body', name)
})

test('the shelf begins with what the person trains with', () => {
  const shelf = (group, free) =>
    catalog
      .filter((item) => !item.light && !item.cardio && groupOf(item.main[0]) === group)
      .sort((a, b) => shelfPlace(a, free) - shelfPlace(b, free))
  assert.equal(shelf('chest', false)[0].name, 'Жим лёжа')
  for (const group of ['chest', 'back', 'shoulders', 'triceps', 'legs', 'abs']) {
    const loads = shelf(group, true).map(({ load }) => load === 'body')
    assert.equal(loads[0], true, group)
    assert.deepEqual(
      loads,
      [...loads].sort((a, b) => b - a),
      group,
    )
  }
})

test('a day of the person that is called «Дома» asks for no weight, unless the plan names one', () => {
  const day = (name, ...lifts) => ({ name, lifts })
  const squat = { name: 'Приседания', sets: 3, reps: 15 }
  assert.equal(homeLift(day('Дома: Всё тело', squat), 'Приседания'), true)
  assert.equal(homeLift(day('Дома', squat), 'Приседания'), true)
  assert.equal(homeLift(day('Ноги', squat), 'Приседания'), false)
  assert.equal(homeLift(day('Домашние дела', squat), 'Приседания'), false)
  assert.equal(homeLift(day('Дома', { ...squat, note: '20 кг' }), 'Приседания'), false)
  assert.equal(homeLift(day('Дома', { ...squat, note: 'с гантелями' }), 'Приседания'), false)
  // Nobody presses a bench without a barbell.
  assert.equal(homeLift(day('Дома', { name: 'Жим лёжа', sets: 3, reps: 8 }), 'Жим лёжа'), false)
})
