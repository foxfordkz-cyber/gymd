import assert from 'node:assert/strict'
import test from 'node:test'
import { firstSteps, firstWeight, isNew } from '../src/newDiary.js'
import { norm, normForWeek } from '../src/norms.js'

const done = (goals, items) =>
  firstSteps(goals, items)
    .filter((step) => step.done)
    .map((step) => step.id)
const lift = (ok) => ({
  type: 'workouts',
  date: '2026-12-23',
  name: 'Планка',
  setsData: [{ kg: 0, reps: 1, done: ok }],
})
const training = { name: 'Верх', lifts: [{ name: 'Отжимания', sets: 3, reps: 10 }] }
const week = (n) => Array.from({ length: 7 }, (_, i) => (i < n ? training : null))

test('the steps of a new diary tick themselves', () => {
  assert.deepEqual(done({}, []), [])
  // Answers without an age are no aim, an age below 18 is one: there will never be a norm.
  assert.deepEqual(done({ about: { sex: null, born: null, aim: 'keep' }, week: week(0) }, []), [])
  assert.deepEqual(done({ about: { sex: 'm', born: 2010, height: 170 } }, []), ['aim'])
  assert.deepEqual(
    done({ kcal: 2000, week: week(2) }, [{ type: 'weight', date: '2026-12-23', kg: 60 }]),
    ['aim', 'plan', 'weight'],
  )
  assert.deepEqual(done({}, [lift(false)]), [])
  assert.deepEqual(
    done({}, [lift(true), { type: 'meals', date: '2026-12-23', name: 'Плов', kcal: 400 }]),
    ['training', 'meal'],
  )
})

test('a plan or a training ends the first page', () => {
  assert.equal(isNew({}, [{ type: 'meals', date: '2026-12-23', name: 'Плов' }]), true)
  assert.equal(isNew({ week: week(0) }, []), true)
  assert.equal(isNew({ week: week(1) }, []), false)
  assert.equal(isNew({}, [lift(false)]), false)
})

test('the example of a goal follows the aim and never goes below the healthy weight', () => {
  assert.equal(firstWeight(60, 'gain'), 64)
  assert.equal(firstWeight(70, 'lose'), 66)
  assert.equal(firstWeight(70, 'keep'), null)
  assert.equal(firstWeight(null, 'gain'), null)
  assert.equal(firstWeight(52, 'lose', 50.4), 51)
  assert.equal(firstWeight(50, 'lose', 50.4), null)
  assert.equal(firstWeight(45, 'gain', 50.4), 51)
})

test('another number of trainings changes a norm from the formula and no other', () => {
  const about = { sex: 'm', born: 2005, height: 175, aim: 'gain' }
  const at = (trainings) => norm({ ...about, age: 21, kg: 60, pace: 0.25, trainings })
  const { kcal, protein, fat, carbs } = at(0)
  const goals = { about, pace: 0.25, weight: 66, kcal, protein, fat, carbs }
  const next = normForWeek(goals, week(3), 60, '2026-12-23')
  assert.equal(next.kcal, at(3).kcal)
  assert.ok(next.kcal > kcal)
  // The weight moved a little since the norm was counted.
  assert.equal(
    normForWeek(goals, week(3), 61, '2026-12-23').kcal,
    norm({ ...about, age: 21, kg: 61, pace: 0.25, trainings: 3 }).kcal,
  )
  assert.equal(normForWeek({ ...goals, kcal: kcal + 300 }, week(3), 60, '2026-12-23'), null)
  assert.equal(normForWeek({ ...goals, review: { accepted: true } }, week(3), 60, '2026-12-23'), null)
  assert.equal(normForWeek({ ...goals, kcal: null }, week(3), 60, '2026-12-23'), null)
  // The same number of trainings on other days, and an emptied week, change nothing.
  assert.equal(
    normForWeek({ ...goals, week: week(3), kcal: at(3).kcal }, week(3).reverse(), 60, '2026-12-23'),
    null,
  )
  assert.equal(
    normForWeek({ ...goals, week: week(3), kcal: at(3).kcal }, week(0), 60, '2026-12-23'),
    null,
  )
})
