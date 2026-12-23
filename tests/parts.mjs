import assert from 'node:assert/strict'
import test from 'node:test'
import {
  addExercise,
  addPart,
  exercises,
  joinThings,
  makePart,
  namesOf,
  partOfEntry,
  partsLine,
  usualPart,
  withMinutes,
} from '../src/parts.js'
import { amount, balance, farFrom, trainingsOn } from '../src/schedule.js'

const squats = { name: 'Приседания', sets: 3, reps: 8 }
const names = (lifts) => lifts.map((l) => l.name)

test('a warm-up goes first, cardio and a cool-down go last', () => {
  let lifts = addPart([squats], usualPart('cool'))
  lifts = addPart(lifts, usualPart('cardio'))
  lifts = addPart(lifts, usualPart('warm'))
  assert.deepEqual(names(lifts), ['Разминка', 'Приседания', 'Кардио', 'Заминка'])
  lifts = addExercise(lifts, { name: 'Выпады', sets: 3, reps: 10 })
  // The queue of a day knows its rows by name, so a second cardio gets a number.
  lifts = addPart(lifts, usualPart('cardio'))
  assert.deepEqual(names(lifts), ['Разминка', 'Приседания', 'Выпады', 'Кардио', 'Кардио 2', 'Заминка'])
  assert.deepEqual(names(exercises(lifts)), ['Приседания', 'Выпады'])
})

test('a part shows its minutes or the words of the plan', () => {
  const walk = makePart('warm', 'Разминка', { minutes: 5, volume: '5–7 мин' })
  assert.equal(amount(walk), '5–7 мин')
  assert.equal(amount(withMinutes(walk, 10)), '10 мин')
  assert.equal(amount(makePart('cool', 'Заминка')), '')
  // A page from before this change shows `volume`, so it is always there with the minutes.
  assert.equal(usualPart('cardio').volume, '20 мин')
  assert.equal(
    partsLine([usualPart('warm'), squats, usualPart('cardio')]),
    'Разминка 10 мин, кардио 20 мин',
  )
  assert.equal(partsLine([squats]), '')
})

test('parts are not exercises in the balance of the week, but they are things to do on the day', () => {
  const day = { name: 'Ноги', lifts: [usualPart('warm'), squats, usualPart('cardio')] }
  const bare = { name: 'Ноги', lifts: [squats] }
  const week = (d) => [d, ...Array(6).fill(null)]
  assert.deepEqual(balance(week(day)), balance(week(bare)))
  assert.deepEqual(namesOf(day), ['Разминка', 'Приседания', 'Кардио'])
  assert.deepEqual(namesOf({ name: 'Футбол', lifts: [] }), ['Футбол'])
  assert.ok(namesOf({ name: 'Футбол', lifts: [usualPart('warm')] }).includes('Футбол'))
})

test('a record is a part by its name, unless it has sets', () => {
  assert.equal(partOfEntry({ name: 'Разминка', minutes: 10 }), 'warm')
  assert.equal(partOfEntry({ name: 'Разминка', sets: 3, reps: 10 }), null)
  assert.equal(partOfEntry({ name: 'Футбол', minutes: 90 }), null)
})

test('the things of Claude join the trainings of their weekdays', () => {
  const found = joinThings({
    days: [
      { days: [1, 4], name: 'Ноги', lifts: [squats] },
      { days: [5], name: 'Футбол', lifts: [] },
    ],
    things: [
      { name: 'Разминка 10 минут', days: [1, 4] },
      { name: 'Кардио 20 минут', days: [4, 6] },
      { name: '10 000 шагов', days: [1] },
    ],
    note: 'Готово',
  })
  assert.deepEqual(
    found.days.map((d) => [d.days, names(d.lifts)]),
    [
      [[1], ['Разминка', 'Приседания']],
      // Cardio is only for one of the two days.
      [[4], ['Разминка', 'Приседания', 'Кардио']],
      [[5], []],
    ],
  )
  // On a day without a training it stays a thing, and steps are always one.
  assert.deepEqual(found.things, [
    { name: 'Кардио 20 минут', days: [6] },
    { name: '10 000 шагов', days: [1] },
  ])
  assert.equal(found.note, 'Готово')
})

test('the plan names the trainings of some days and finds a free one far from them', () => {
  const week = [null, { name: 'Ноги', lifts: [] }, null, { name: 'Верх', lifts: [] }, null, null, null]
  assert.equal(trainingsOn(week, [0, 1, 3]), 'вт «Ноги», чт «Верх»')
  assert.equal(trainingsOn(week, [0]), '')
  assert.equal(trainingsOn(null, [0]), '')
  assert.equal(farFrom([1, 3]), 5)
  assert.equal(farFrom([0, 1, 2, 3, 4, 5, 6]), undefined)
})
