import assert from 'node:assert/strict'
import test from 'node:test'
import { catalog, findExercise, groupOf, programs } from '../src/catalog.js'
import {
  daySummary,
  joinNames,
  nextWorkout,
  mostRested,
  newRecord,
  plates,
  plural,
  records,
  recovery,
  streak,
  trainedGroups,
  warmup,
  weekTraining,
} from '../src/gym.js'

const lift = (date, name, ...sets) => ({
  type: 'workouts',
  date,
  name,
  setsData: sets.map(([kg, reps, done = true]) => ({ kg, reps, done })),
})

test('plates for one side add up to the weight on the bar', () => {
  assert.deepEqual(plates(82.5), { list: [25, 5, 1.25], rest: 0 })
  assert.deepEqual(plates(180), { list: [25, 25, 25, 5], rest: 0 })
  assert.deepEqual(plates(20), { list: [], rest: 0 })
  assert.deepEqual(plates(60, 15), { list: [20, 2.5], rest: 0 })
  assert.equal(plates(81).rest, 1)
  assert.equal(plates(15).rest, -5)
  assert.ok(plates(5000).list.length <= 20)
  for (let kg = 20; kg <= 300; kg += 2.5) {
    const { list, rest } = plates(kg)
    assert.equal(rest, 0, String(kg))
    assert.equal(20 + 2 * list.reduce((a, b) => a + b, 0), kg)
    assert.deepEqual(
      list,
      [...list].sort((a, b) => b - a),
    )
  }
})

test('warm-up climbs to the working weight and never reaches it', () => {
  assert.deepEqual(warmup(100), [
    { kg: 20, reps: 10 },
    { kg: 50, reps: 5 },
    { kg: 70, reps: 3 },
    { kg: 85, reps: 2 },
  ])
  assert.deepEqual(warmup(25), [])
  assert.deepEqual(warmup(0), [])
  assert.deepEqual(warmup(NaN), [])
  for (let kg = 30; kg <= 300; kg += 2.5) {
    const sets = warmup(kg)
    sets.forEach((set, i) => {
      assert.ok(set.kg < kg)
      assert.equal(plates(set.kg).rest, 0)
      if (i) assert.ok(set.kg > sets[i - 1].kg)
    })
  }
})

test('every exercise can be found by its own name and has a complete description', () => {
  for (const item of catalog) {
    assert.equal(findExercise(item.name)?.id, item.id)
    assert.ok(item.match.test(item.name.toLowerCase().replaceAll('ё', 'е')), item.name)
    assert.equal(item.cues.length, 3)
    assert.ok(item.main.length)
    for (const muscle of [...item.main, ...item.help]) assert.ok(groupOf(muscle), muscle)
  }
  for (const program of programs) assert.ok(program.names.every(findExercise))
})

test('typed names lead to the right exercise', () => {
  const cases = {
    'Жим штанги лежа': 'bench',
    'Жим гантелей лёжа': 'bench',
    'жим гантелей на наклонной скамье': 'incline',
    'Жим гантелей сидя': 'dbpress',
    'Армейский жим': 'ohp',
    'Жим ногами': 'legpress',
    Присед: 'squat',
    'Становая тяга': 'deadlift',
    'Румынская тяга с гантелями': 'rdl',
    'Тяга горизонтального блока': 'cablerow',
    'Тяга гантели в наклоне': 'row',
    'Тяга верхнего блока': 'pulldown',
    'Отжимания на брусьях': 'dips',
    'Сгибания ног лёжа': 'legcurl',
    'Подъём гантелей на бицепс': 'curl',
    'Разгибания рук на трицепс': 'pushdown',
    'Разгибания ног в тренажёре': 'legext',
    'Подъём на носки стоя': 'calf',
    'Махи гантелями в стороны': 'lateral',
  }
  for (const [name, id] of Object.entries(cases)) assert.equal(findExercise(name)?.id, id, name)
  for (const name of ['Велотренажёр', 'Плавание', '', null]) assert.equal(findExercise(name), null)
})

test('a week counts days, not records, and ignores a plan without finished sets', () => {
  const items = [
    lift('2026-12-21', 'Жим лёжа', [60, 8]),
    lift('2026-12-21', 'Приседания', [80, 8]),
    lift('2026-12-22', 'Жим лёжа', [60, 8, false]),
    { type: 'workouts', date: '2026-12-23', name: 'Бег', minutes: 30 },
    { type: 'meals', date: '2026-12-24', name: 'Обед' },
    lift('2026-12-28', 'Жим лёжа', [60, 8]),
  ]
  assert.deepEqual(weekTraining(items, '2026-12-27'), ['2026-12-21', '2026-12-23'])
})

test('the row of weeks survives an empty start of the current week', () => {
  const items = ['2026-12-02', '2026-12-09', '2026-12-20'].map((d) => lift(d, 'Жим лёжа', [60, 8]))
  assert.equal(streak(items, '2026-12-20'), 3)
  assert.equal(streak(items, '2026-12-23'), 3)
  assert.equal(streak([...items, lift('2026-12-23', 'Жим лёжа', [60, 8])], '2026-12-23'), 4)
  assert.equal(streak(items, '2026-12-30'), 0)
  assert.equal(streak([], '2026-12-30'), 0)
  assert.equal(streak([lift('2027-01-05', 'Жим лёжа', [60, 8])], '2026-12-30'), 0)
})

test('muscles recover by days, helping muscles one step faster', () => {
  const items = [
    lift('2026-12-22', 'Жим лёжа', [60, 8]),
    lift('2026-12-20', 'Приседания', [80, 8]),
    lift('2026-12-10', 'Тяга верхнего блока', [40, 10]),
    lift('2026-12-24', 'Подтягивания', [0, 10]),
  ]
  const map = recovery(items, '2026-12-23')
  assert.deepEqual(map.chest, { ago: 1, level: 2 })
  assert.deepEqual(map.triceps, { ago: null, level: 1 })
  assert.deepEqual(map.quadriceps, { ago: 3, level: 1 })
  assert.equal(map.hamstring.level, 0)
  assert.deepEqual(map['upper-back'], { ago: 13, level: 0 })
  assert.deepEqual(mostRested(items, '2026-12-23'), { id: 'back', name: 'Спина', ago: 13 })
  assert.equal(mostRested(items.slice(0, 1), '2026-12-23'), null)
  assert.equal(mostRested([], '2026-12-23'), null)
})

test('names of the trained groups read as a phrase', () => {
  const rows = [lift('2026-12-22', 'Жим лёжа'), lift('2026-12-22', 'Разгибания на блоке')]
  assert.deepEqual(trainedGroups(rows), ['chest', 'triceps'])
  assert.equal(joinNames(['Грудь', 'Трицепс']), 'Грудь и трицепс')
  assert.equal(joinNames(['Ноги', 'Ягодицы', 'Пресс']), 'Ноги, ягодицы и пресс')
  assert.equal(joinNames([]), '')
  const weeks = (n) => n + ' ' + plural(n, 'неделя', 'недели', 'недель')
  assert.deepEqual([1, 3, 5, 11, 21, 52].map(weeks), [
    '1 неделя',
    '3 недели',
    '5 недель',
    '11 недель',
    '21 неделя',
    '52 недели',
  ])
})

test('a record needs something to beat and is announced once', () => {
  const items = [
    lift('2026-12-10', 'Жим лёжа', [80, 8]),
    lift('2026-12-15', 'Жим лёжа', [82.5, 5]),
    lift('2026-12-23', 'Жим лёжа', [82.5, 8]),
  ]
  const now = (sets, i) =>
    newRecord(
      items,
      '2026-12-23',
      'жим лежа',
      sets.map(([kg, reps, done = true]) => ({ kg, reps, done })),
      i,
    )
  assert.deepEqual(now([[82.5, 8]], 0), {
    was: { kg: 80, reps: 8 },
    date: '2026-12-10',
    now: { kg: 82.5, reps: 8 },
  })
  assert.equal(now([[80, 8]], 0), null)
  assert.equal(
    now(
      [
        [82.5, 8],
        [82.5, 8],
      ],
      1,
    ),
    null,
  )
  assert.ok(
    now(
      [
        [82.5, 8],
        [85, 8],
      ],
      1,
    ),
  )
  assert.equal(newRecord([], '2026-12-23', 'Жим лёжа', [{ kg: 100, reps: 1, done: true }], 0), null)
})

test('the day offers the training of the muscles that rested longest', () => {
  const items = [
    lift('2026-12-14', 'Приседания', [80, 8]),
    lift('2026-12-19', 'Приседания', [82.5, 8]),
    lift('2026-12-19', 'Скручивания', [0, 20]),
    lift('2026-12-21', 'Жим лёжа', [80, 8]),
  ]
  assert.deepEqual(nextWorkout(items, '2026-12-23'), {
    date: '2026-12-19',
    names: ['Приседания', 'Скручивания'],
  })
  // Nothing has rested for two days yet, or the exercise is unknown: the latest training it is.
  assert.equal(nextWorkout(items.slice(3), '2026-12-22').date, '2026-12-21')
  assert.deepEqual(nextWorkout([lift('2026-12-01', 'Моё упражнение', [10, 8])], '2026-12-23').names, [
    'Моё упражнение',
  ])
  assert.equal(nextWorkout([], '2026-12-23'), null)
})

test('the wall of records keeps the best day of each exercise', () => {
  const wall = records([
    lift('2026-12-01', 'Жим лёжа', [80, 8]),
    lift('2026-12-08', 'Жим лёжа', [85, 8]),
    lift('2026-12-15', 'Жим лёжа', [70, 8]),
    lift('2026-12-10', 'Подтягивания', [0, 10]),
  ])
  assert.deepEqual(
    wall.map((r) => [r.name, r.date, r.best.kg, r.best.reps, r.beaten]),
    [
      ['Подтягивания', '2026-12-10', 0, 10, false],
      ['Жим лёжа', '2026-12-08', 85, 8, true],
    ],
  )
})

test('the summary of a day adds up finished sets only', () => {
  const items = [
    lift('2026-12-10', 'Жим лёжа', [80, 8]),
    lift('2026-12-23', 'Жим лёжа', [82.5, 8], [82.5, 8], [82.5, 8, false]),
    lift('2026-12-23', 'Разгибания на блоке', [35, 12]),
    { type: 'workouts', date: '2026-12-23', name: 'Велотренажёр', minutes: 20 },
  ]
  const day = daySummary(items, '2026-12-23')
  assert.equal(day.sets, 3)
  assert.equal(day.volume, 82.5 * 16 + 35 * 12)
  assert.deepEqual(day.groups, ['chest', 'triceps'])
  assert.deepEqual(day.records, [{ name: 'Жим лёжа', kg: 82.5, reps: 8 }])
})
