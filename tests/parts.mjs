import assert from 'node:assert/strict'
import test from 'node:test'
import {
  addExercise,
  addPart,
  asLift,
  exercises,
  joinThings,
  kindOf,
  makePart,
  namesOf,
  partNamed,
  partOfEntry,
  partsLine,
  usualPart,
  withMinutes,
} from '../src/parts.js'
import { catalog } from '../src/catalog.js'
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

test('the names of the catalogue go around the patterns with the same answer', () => {
  // Written small they are not known by heart.
  for (const { name } of catalog) assert.equal(kindOf(name.toLowerCase()), kindOf(name), name)
  assert.equal(kindOf('Приседания'), null)
  assert.equal(kindOf('Беговая дорожка'), 'cardio')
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
  // The plan knows a part by any name. Sets make an exercise of a planned run as well.
  const own = makePart('cardio', 'Лёгкий круг', { minutes: 15 })
  assert.equal(partOfEntry({ name: 'Лёгкий круг', minutes: 15 }, own), 'cardio')
  assert.equal(partOfEntry({ name: 'Лёгкий круг', setsData: [{ kg: 0, reps: 900 }] }, own), null)
})

test('a planned run gives its minutes to the countdown', () => {
  const run = makePart('cardio', 'Бег', { minutes: 20, volume: '20–30 мин', note: 'Пульс 120' })
  assert.deepEqual(asLift(run), {
    name: 'Бег',
    sets: 1,
    reps: 1200,
    sec: true,
    volume: '20–30 мин',
    note: 'Пульс 120',
  })
  // Five kilometres have no minutes, there the usual twenty stand.
  assert.equal(asLift(makePart('cardio', 'Бег', { volume: '5 км' })).reps, 1200)
  assert.equal(asLift(makePart('cardio', 'Поход', { minutes: 600 })).reps, 10000)
})

test('a machine from the list goes into a day with minutes, a rope with sets', () => {
  assert.deepEqual(partNamed('Беговая дорожка'), makePart('cardio', 'Беговая дорожка', { minutes: 20 }))
  assert.equal(partNamed('Гребной тренажёр').minutes, 10)
  assert.equal(partNamed('Растяжка').part, 'cool')
  for (const name of ['Прыжки на скакалке', 'Планка', 'Приседания', 'Моё упражнение'])
    assert.ok(!partNamed(name), name)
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

test('a long set of cardio from Claude becomes a part, a plank stays an exercise', () => {
  const lifts = [
    { name: 'Планка', sets: 1, reps: 120, sec: true },
    { name: 'Прыжки на скакалке', sets: 3, reps: 60, sec: true },
    { name: 'Беговая дорожка', sets: 1, reps: 1200, sec: true, note: 'Пульс до 130' },
  ]
  const [day] = joinThings({ days: [{ days: [1], name: 'Кор', lifts }], things: [] }).days
  assert.deepEqual(day.lifts, [
    lifts[0],
    lifts[1],
    makePart('cardio', 'Беговая дорожка', { minutes: 20, note: 'Пульс до 130' }),
  ])
})

test('the plan names the trainings of some days and finds a free one far from them', () => {
  const week = [null, { name: 'Ноги', lifts: [] }, null, { name: 'Верх', lifts: [] }, null, null, null]
  assert.equal(trainingsOn(week, [0, 1, 3]), 'вт «Ноги», чт «Верх»')
  assert.equal(trainingsOn(week, [0]), '')
  assert.equal(trainingsOn(null, [0]), '')
  assert.equal(farFrom([1, 3]), 5)
  assert.equal(farFrom([0, 1, 2, 3, 4, 5, 6]), undefined)
})
