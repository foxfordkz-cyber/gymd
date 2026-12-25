import test from 'node:test'
import assert from 'node:assert/strict'
import {
  targets,
  strengthSummary,
  strengthNames,
  strengthProgress,
  lastWorkout,
  nextInSeconds,
} from '../src/lifting.js'
import { newRecord } from '../src/gym.js'
import { inSeconds, isTimed, plannedInSeconds, underPlan, wasInReps } from '../src/catalog.js'
import { clock, lasting, seconds, stretch } from '../src/day.js'

const today = '2026-12-23'
const name = 'Подъём гантелей'
const set = (kg, reps, done = true) => ({ kg, reps, done })
const workout = (date, setsData) => ({ date, type: 'workouts', name, setsData })
const first = workout('2026-12-01', [set(0, 12), set(15.5, 8)])
const second = { ...first, date: '2026-12-14', name: '  ПОДЪЕМ   ГАНТЕЛЕЙ ' }

test('empty history and missing positions give nulls, default count is three', () => {
  const rows = targets([], today, name)
  assert.equal(rows.length, 3)
  for (const row of rows) {
    assert.equal(row.prior, null)
    assert.equal(row.suggestion, null)
    assert.ok(row.reason)
  }
  assert.deepEqual(targets([first], today, name, 0), [])
  assert.deepEqual(targets([first], today, name)[2], rows[2])
})

test('selects past exercise by name, ignoring today, future, other exercises and non-workouts', () => {
  const items = [
    { ...second, type: 'tasks' },
    { ...second, name: 'Подъём штанги' },
    { ...second, date: today },
    first,
    { ...second, date: '2027-01-01' },
  ]
  const result = targets(items, today, '  Подъем\tГАНТЕЛЕЙ  ', 2)
  assert.deepEqual(result[0].prior, { kg: 0, reps: 12, date: first.date })
  assert.deepEqual(result[1].suggestion, { kg: 15.5, reps: 8 })
})

test('two identical complete sessions offer one optional extra rep at the same weight', () => {
  const items = [second, first]
  const snapshot = structuredClone(items)
  const rows = targets(items, today, name, 2)
  assert.deepEqual(rows[0].prior, { kg: 0, reps: 12, date: second.date })
  assert.deepEqual(rows[0].suggestion, { kg: 0, reps: 13 })
  assert.deepEqual(rows[1].suggestion, { kg: 15.5, reps: 9 })
  assert.match(rows[1].reason, /Если было легко/)
  assert.deepEqual(items, snapshot)
})

test('incomplete sessions preserve original set positions, including across skipped sets', () => {
  const third = workout('2026-12-20', [set(99, 2, false), set(12, 7)])
  const rows = targets([second, first, third], today, name)
  assert.deepEqual(rows[0].prior, { kg: 0, reps: 12, date: second.date })
  assert.deepEqual(rows[0].suggestion, { kg: 0, reps: 12 })
  assert.deepEqual(rows[1].prior, { kg: 12, reps: 7, date: third.date })
  assert.deepEqual(rows[1].suggestion, { kg: 12, reps: 7 })
  assert.equal(targets([third], today, name)[0].prior, null)
})

test('any difference or an incomplete session rules out progression even outside the requested count', () => {
  for (const data of [
    [set(0, 12)],
    [set(0, 12), set(16, 8)],
    [set(0, 12), set(15.5, 9)],
    [set(0, 12), set(15.5, 8, false)],
  ]) {
    const changed = { ...second, setsData: data }
    assert.deepEqual(targets([first, changed], today, name, 1)[0].suggestion, { kg: 0, reps: 12 })
  }
  assert.equal(targets([first, first], today, name)[0].suggestion.reps, 12)
})

test('legacy summaries with known count, reps and load are comparable with detailed sets', () => {
  const legacy = { type: 'workouts', name, date: first.date, sets: 2, kg: 0, reps: 8 }
  assert.deepEqual(targets([legacy], today, name)[1].suggestion, { kg: 0, reps: 8 })
  const detail = workout(second.date, [set(0, 8), set(0, 8)])
  assert.deepEqual(targets([legacy, detail], today, name)[0].suggestion, { kg: 0, reps: 9 })
  assert.equal(targets([{ ...legacy, kg: null }], today, name)[0].prior, null)
  assert.equal(targets([{ ...legacy, sets: null }], today, name)[0].prior, null)
})

test('summary counts only completed sets and gives bodyweight sets zero external volume', () => {
  const summary = strengthSummary([set(0, 12), set(22.5, 7), set(25, 6, false), set(10, 3)])
  assert.deepEqual(summary, { volume: 187.5, reps: 22, completed: 3 })
  assert.deepEqual(strengthSummary(), { volume: 0, reps: 0, completed: 0 })
  assert.deepEqual(strengthSummary([set(35, 5, false)]), { volume: 0, reps: 0, completed: 0 })
})

test('strength names and the last workout ignore cardio, untouched rows and today', () => {
  const row = (date, name, setsData, more) => ({ date, name, type: 'workouts', setsData, ...more })
  const items = [
    row('2026-12-10', 'Присед', [set(60, 5)]),
    row('2026-12-18', 'Жим', [set(40, 10)]),
    row('2026-12-18', 'Тяга', [set(35, 12), set(null, null, false)]),
    row('2026-12-18', ' жим ', [set(42.5, 8)]),
    row('2026-12-20', 'Выпады', [set(20, 10, false)]),
    { date: '2026-12-21', name: 'Бег', type: 'workouts', minutes: 30 },
    { date: '2026-12-21', name: 'Жим', type: 'tasks' },
    row(today, 'Бицепс', [set(10, 10)]),
  ]
  assert.deepEqual(lastWorkout(items, today), { date: '2026-12-18', names: ['Жим', 'Тяга'] })
  assert.equal(lastWorkout(items, '2026-12-10'), null)
  assert.deepEqual(strengthNames(items), ['Бицепс', 'Жим', 'Тяга', 'Присед'])
})

test('strength progress estimates one-rep max, sums volume and marks only real records', () => {
  const day = (date, ...setsData) => ({ date, name, type: 'workouts', setsData })
  const { loaded, sessions } = strengthProgress(
    [
      day('2026-12-08', set(100, 1), set(90, 3)),
      day('2026-12-01', set(90, 3), set(200, 5, false)),
      day('2026-12-15', set(100, 1)),
      day('2026-12-20', set(60, 10)),
      { date: '2026-12-20', name: 'другое', type: 'workouts', setsData: [set(300, 5)] },
    ],
    name,
  )
  assert.equal(loaded, true)
  assert.deepEqual(
    sessions.map((s) => [s.date, s.best, s.volume, s.sets, s.record]),
    [
      ['2026-12-01', { kg: 90, reps: 3 }, 270, 1, false],
      ['2026-12-08', { kg: 100, reps: 1 }, 370, 2, true],
      ['2026-12-15', { kg: 100, reps: 1 }, 100, 1, false],
      ['2026-12-20', { kg: 60, reps: 10 }, 600, 1, false],
    ],
  )
  assert.ok(Math.abs(sessions[0].value - 99) < 1e-9)
  assert.equal(sessions[1].value, 100)
  assert.ok(Math.abs(sessions[3].value - 80) < 1e-9)
})

test('bodyweight work is judged by repetitions, older summary rows still count', () => {
  const rows = [
    { date: '2026-12-01', name, type: 'workouts', sets: 3, reps: 8, kg: 0 },
    { date: '2026-12-05', name, type: 'workouts', setsData: [set(0, 11), set(0, 9)] },
  ]
  const { loaded, sessions } = strengthProgress(rows, name)
  assert.equal(loaded, false)
  assert.deepEqual(
    sessions.map((s) => [s.value, s.sets, s.volume, s.record]),
    [
      [8, 3, 0, false],
      [11, 2, 0, true],
    ],
  )
  assert.deepEqual(strengthProgress([], name).sessions, [])
})

test('equal estimates, long sets and days without load never fake a record', () => {
  const on = (date, ...setsData) => ({ date, name, type: 'workouts', setsData })
  const equal = strengthProgress([on('2026-12-01', set(20, 4)), on('2026-12-02', set(21.25, 2))], name)
  assert.deepEqual(
    equal.sessions.map((s) => s.record),
    [false, false],
  )
  const long = strengthProgress([on('2026-12-01', set(60, 5)), on('2026-12-02', set(30, 50))], name)
  assert.equal(long.sessions[1].record, false)
  assert.equal(long.sessions[1].value, 42)
  const mixed = strengthProgress([on('2026-12-01', set(0, 12)), on('2026-12-02', set(10, 5))], name)
  assert.deepEqual(
    mixed.sessions.map((s) => s.date),
    ['2026-12-02'],
  )
  assert.equal(mixed.unloaded, 1)
})

test('one flag says what is counted in seconds, by any name of the exercise', () => {
  for (const name of ['Планка', 'Боковая планка', 'Скалолаз', 'Mountain climbers', 'Бег на дорожке'])
    assert.equal(isTimed(name), true, name)
  for (const name of ['Бёрпи', 'Приседания', 'Махи гирей', 'Моё упражнение', ''])
    assert.equal(isTimed(name), false, name)
  // Planks were always seconds. The other timed exercises held repetitions before the countdown came.
  const before = Date.parse('2026-12-01'),
    after = Date.parse('2027-01-10')
  assert.equal(wasInReps('Скалолаз', before), true)
  assert.equal(wasInReps('Скалолаз', after), false)
  assert.equal(wasInReps('Планка', before), false)
  assert.equal(wasInReps('Боковая планка', before), false)
  assert.equal(wasInReps('Приседания', before), false)
  assert.equal(inSeconds({ name: 'Скалолаз' }), true)
  assert.equal(inSeconds({ name: 'Скалолаз', inReps: true }), false)
})

test('what a plan or a record says itself wins over the catalogue', () => {
  assert.equal(inSeconds({ name: 'Флажок', sec: true }), true)
  assert.equal(inSeconds({ name: 'Флажок' }), false)
  assert.equal(inSeconds({ name: 'Скалолаз', sec: false }), false)
  assert.equal(plannedInSeconds({ name: 'Флажок', sec: true }), true)
  assert.equal(plannedInSeconds({ name: 'Скалолаз', sec: true }), true)
  // A plan that was saved without the mark meant repetitions. Planks were always seconds.
  assert.equal(plannedInSeconds({ name: 'Скалолаз' }), false)
  assert.equal(plannedInSeconds({ name: 'Планка' }), true)

  const on = (date, name, more) => ({ date, type: 'workouts', name, setsData: [set(0, 20)], ...more })
  const next = (items, name, lift) => nextInSeconds(items, today, name, lift)
  const pose = [on('2026-12-20', 'Флажок', { sec: true })]
  assert.equal(next([], 'Флажок', { name: 'Флажок', sec: true }), true)
  assert.equal(next([], 'Флажок'), false)
  // Without a plan it goes on as the last time.
  assert.equal(next(pose, 'Флажок'), true)
  assert.equal(next([...pose, on('2026-12-21', 'Флажок')], 'Флажок'), false)
  assert.equal(next([on('2026-12-20', 'Скалолаз', { sec: false })], 'Скалолаз'), false)
  // Repetitions from before the countdown decide nothing.
  assert.equal(next([on('2026-12-20', 'Скалолаз', { inReps: true })], 'Скалолаз'), true)
})

test('an exercise that only the plan counts in seconds has targets and records of its own', () => {
  const on = (date, reps, more) => ({
    date,
    type: 'workouts',
    name: 'Флажок',
    setsData: [set(0, reps)],
    ...more,
  })
  const items = [
    on('2026-12-01', 50),
    on('2026-12-10', 10, { sec: true }),
    on('2026-12-15', 10, { sec: true }),
  ]
  const first = (inReps) => targets(items, today, 'Флажок', 1, inReps)[0].suggestion
  assert.deepEqual(first(false), { kg: 0, reps: 15 })
  assert.deepEqual(first(true), { kg: 0, reps: 50 })
  const { seconds: timed, older, sessions } = strengthProgress(items, 'Флажок')
  assert.deepEqual([timed, older, sessions.map((s) => s.value)], [true, 1, [10, 10]])
  // Fifteen seconds beat ten seconds, whatever was done in repetitions.
  assert.equal(newRecord(items, today, 'Флажок', [set(0, 15)], 0, false).was.reps, 10)
  assert.equal(newRecord(items, today, 'Флажок', [set(0, 15)], 0, true), null)
})

test('a time is written and read as seconds or minutes', () => {
  assert.deepEqual([5, 59, 60, 90, 1200].map(lasting), [
    '5 сек',
    '59 сек',
    '1 мин',
    '1:30 мин',
    '20 мин',
  ])
  assert.deepEqual([0, 9, 60, 1199].map(clock), ['0:00', '0:09', '1:00', '19:59'])
  assert.deepEqual(['40', '90', '1:30', ' 20:00 ', '0:05'].map(seconds), [40, 90, 90, 1200, 5])
  for (const text of ['', '1:75', '1.5', '-5', 'минута', '1:', ':30'])
    assert.ok(Number.isNaN(seconds(text)))
  assert.deepEqual(
    [40, 42, 115, 120, 580, 1200].map((n) => stretch(n, 1)),
    [45, 45, 120, 135, 585, 1260],
  )
  assert.deepEqual(
    [45, 42, 120, 135, 600, 1200, 5, 3].map((n) => stretch(n, -1)),
    [40, 40, 115, 120, 585, 1140, 5, 3],
  )
})

test('a time grows in steps and is never compared with repetitions', () => {
  const on = (date, reps, more) => ({
    date,
    type: 'workouts',
    name: 'Скалолаз',
    setsData: [set(0, reps)],
    ...more,
  })
  const old = [on('2026-12-01', 20, { inReps: true }), on('2026-12-05', 20, { inReps: true })]
  const now = [on('2026-12-10', 40), on('2026-12-15', 40)]
  const first = (items, inReps) => targets(items, today, 'Скалолаз', 1, inReps)[0].suggestion
  assert.equal(first(old), null)
  assert.deepEqual(first(old, true), { kg: 0, reps: 21 })
  assert.deepEqual(first([...old, ...now]), { kg: 0, reps: 45 })
  assert.deepEqual(first([...old, ...now], true), { kg: 0, reps: 21 })

  const both = strengthProgress([...old, ...now, on('2026-12-20', 50)], 'Скалолаз')
  assert.deepEqual([both.seconds, both.older, both.loaded], [true, 2, false])
  assert.deepEqual(
    both.sessions.map((s) => [s.value, s.record]),
    [
      [40, false],
      [40, false],
      [50, true],
    ],
  )
  const before = strengthProgress(old, 'Скалолаз')
  assert.deepEqual([before.seconds, before.older, before.sessions.length], [false, 0, 2])
})

test('a walk with dumbbells is judged by their weight and gives no lifted volume', () => {
  const on = (date, kg, reps) => ({
    date,
    type: 'workouts',
    name: 'Прогулка фермера',
    setsData: [set(kg, reps)],
  })
  const { seconds: timed, sessions } = strengthProgress(
    [on('2026-12-01', 24, 60), on('2026-12-08', 28, 40)],
    'Прогулка фермера',
  )
  assert.equal(timed, true)
  assert.deepEqual(
    sessions.map((s) => [s.value, s.volume, s.record]),
    [
      [24, 0, false],
      [28, 0, true],
    ],
  )
})

// «Флажок» stands for an exercise that only the plan knows. «Супермен» came into the catalogue later, the
// server marks its records from before the countdown.
for (const pose of ['Флажок', 'Супермен'])
  test('sets of the days before the countdown follow the plan they were made with: ' + pose, () => {
    const on = (date, name, more) => ({
      date,
      type: 'workouts',
      name,
      setsData: [set(0, 10)],
      ...(wasInReps(name, Date.parse(date)) && { inReps: true }),
      ...more,
    })
    const week = [
      null,
      {
        name: 'Баланс',
        lifts: [
          { name: pose, sets: 3, reps: 10, sec: true },
          { name: 'Приседания', sets: 3, reps: 8 },
        ],
      },
    ]
    const seconds = (row, plan = week) => underPlan([row], plan).map(inSeconds)[0]
    assert.equal(seconds(on('2026-12-24', pose)), true)
    assert.equal(seconds(on('2026-12-24', pose), null), false)
    assert.equal(seconds(on('2026-12-24', 'Приседания')), false)
    // Before the first plans in seconds, and what says itself how it was counted.
    assert.equal(seconds(on('2026-11-24', pose)), false)
    assert.equal(seconds(on('2026-12-24', pose, { sec: false })), false)
    // The rest of the diary stays the same object.
    const rows = [on('2026-12-24', 'Приседания')]
    assert.equal(underPlan(rows, [null]), rows)
  })

test('nobody does the crow pose in repetitions, whatever an old plan or an old record says', () => {
  const pose = { type: 'workouts', name: 'Поза ворона', setsData: [set(0, 10)] }
  const plan = [null, { name: 'Баланс', lifts: [{ name: pose.name, sets: 3, reps: 10 }] }]
  for (const date of ['2026-11-24', '2026-12-24', '2027-02-01']) {
    assert.equal(wasInReps(pose.name, Date.parse(date)), false)
    assert.equal(inSeconds(underPlan([{ ...pose, date }], plan)[0]), true, date)
  }
  assert.equal(nextInSeconds([], '2026-12-24', pose.name, plan[1].lifts[0]), true)
  assert.equal(inSeconds({ ...pose, sec: false }), false)
})
