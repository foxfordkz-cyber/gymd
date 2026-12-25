// What a coach may rely on: the muscles of an exercise, the places it loads, what replaces it and when a
// doctor is named. The sources stand in docs/coach.md.
import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { catalog, findExercise, inSeconds, plannedInSeconds, wasInReps } from '../src/catalog.js'
import { coach, moreFor } from '../src/coach.js'
import { eased, loads } from '../src/easier.js'
import { sameExercise } from '../src/lifting.js'
import { restAnswer, tooMuch } from '../src/offers.js'
import { PLACES, soreNow } from '../src/wellbeing.js'
import { shift } from '../src/day.js'
import { entry, lift, start, today } from './made-up/summer.mjs'
import { diaryOf, gains, people } from './made-up/eightWeeks.mjs'
import { load } from './plans/score.mjs'
import { last, others, rows, understood } from './plans/names.mjs'

const reader = await load(fileURLToPath(new URL('../src', import.meta.url)))
const helps = (id) => catalog.find((item) => item.id === id).help
const id = (name) => findExercise(name)?.id
const felt = (date, pain) => entry('feeling', date, { pain })

test('the names that real pages use are understood', () => {
  const missed = (list) => list.filter((row) => !understood(row, reader).ok).map(([name]) => name)
  assert.deepEqual(missed(rows), [])
  assert.deepEqual(missed(others), [])
  assert.ok(rows.length >= 120)
  // Nobody has corrected the patterns for these two pages, a few names may stay unknown.
  assert.ok(missed(last).length <= 4, missed(last).join('\n'))
})

test('a name of another exercise is not taken for one of the catalogue', () => {
  for (const name of [
    'Тяга штанги к подбородку',
    'Тяга гантелей к подбородку',
    'Подтягивание гантелей к подбородку',
    'Подтягивание коленей к груди',
    'Разгибание ноги в упоре на коленях',
    'Пуловер с гантелью',
    'Подъём гантелей перед собой',
  ])
    assert.equal(id(name), undefined, name)
  assert.equal(id('Приседания с широкой постановкой ног'), 'squat')
  assert.equal(id('Планка без остановки'), 'plank')
  assert.equal(id('Планка с подтягиванием колена'), 'climber')
  assert.equal(id('Становая тяга'), 'deadlift')
  assert.equal(id('Подтягивания до подбородка'), 'pullup')
  assert.equal(id('Жим на скамье с отрицательным наклоном'), 'bench')
  assert.equal(id('Жим гантелей на наклонной скамье'), 'incline')
})

test('a record and a plan keep their number when a name is understood for the first time', () => {
  // These names meant nothing or another exercise before. Without a mark they were counted in repetitions.
  const plan = { sets: 3, reps: 10 }
  for (const name of ['Планка с подтягиванием колена', 'Қоссырыққа тіреліп бұрыш жасау', 'Ситап']) {
    const old = wasInReps(name, Date.parse('2026-12-20T10:00:00+05:00'))
    assert.equal(inSeconds({ name, ...(old && { inReps: true }) }), false, name)
    assert.equal(plannedInSeconds({ name, ...plan }), false, name)
    assert.equal(plannedInSeconds({ name, ...plan, sec: true }), true, name)
  }
  // Records are kept together by what the person wrote, not by the exercise of the catalogue.
  assert.ok(!sameExercise('Подъём на носочки стоя', 'Подъёмы на носки'))
  const pause = { since: today, until: today, places: ['shoulder'] }
  const day = {
    name: 'Спина',
    lifts: [lift('Тяга штанги к подбородку', 3, 10, { kg: 30 }), lift('Ситап', 3, 15)],
  }
  assert.deepEqual(eased({ ...pause, places: ['knee'] }, today, day), day)
})

test('the helping muscles that the sources name', () => {
  const has = (exercise, ...muscles) => {
    for (const m of muscles) assert.ok(helps(exercise).includes(m), `${exercise} ${m}`)
  }
  has('rdl', 'lower-back', 'trapezius', 'forearm')
  has('swing', 'lower-back', 'forearm')
  has('thrust', 'hamstring', 'quadriceps')
  has('goblet', 'lower-back')
  has('farmer', 'lower-back', 'obliques', 'abs')
  has('rower', 'lower-back')
})

test('a painful place pauses the exercises that load it', () => {
  const all = {
    wrist: ['Скалолаз', 'Планка с касанием плеч', 'Румынская тяга', 'Отжимания'],
    elbow: ['Румынская тяга', 'Подтягивания'],
    shoulder: ['Подъём ног в висе', 'Вис на турнике', 'Жим стоя'],
    back: [
      ...[
        'Прогулка фермера',
        'Гоблет-приседания',
        'Русские скручивания',
        'Подъём ног в висе',
        'Складка',
      ],
      ...['Гребной тренажёр', 'Ягодичный мост', 'Ситап', 'Становая тяга', 'Гиперэкстензия'],
    ],
    hip: ['Подъём ног в висе', 'Складка', 'Уголок', 'Скалолаз', 'Гребной тренажёр', 'Приседания'],
    knee: [
      'Гребной тренажёр',
      'Запрыгивания на тумбу',
      'Выпрыгивания',
      'Спринт',
      'Джампинг-джек',
      'Бег',
    ],
    neck: ['Скручивания', 'Складка', 'Румынская тяга'],
  }
  for (const [place, names] of Object.entries(all))
    for (const name of names) assert.ok(loads(name, place), `${name}: ${place}`)
  // Exercises of real plans that the catalogue does not have. A pull to the chin was paused as a row.
  for (const [name, ...places] of [
    ['Тяга штанги к подбородку', 'neck', 'shoulder', 'elbow', 'wrist'],
    ['Протяжка с гантелями стоя', 'neck', 'shoulder', 'elbow', 'wrist'],
    ['Подтягивание гантелей к подбородку', 'neck', 'shoulder', 'elbow', 'wrist'],
    ['Жим Арнольда', 'neck', 'shoulder', 'elbow', 'wrist'],
    ['Подъём гантелей перед собой', 'neck', 'shoulder', 'wrist'],
    ['Фронтальные махи с гантелями', 'neck', 'shoulder', 'wrist'],
    ['Пуловер с гантелью', 'shoulder', 'wrist'],
    ['Трастеры с гантелями', 'neck', 'shoulder', 'elbow', 'wrist', 'back', 'hip', 'knee', 'ankle'],
    ['Наклоны «доброе утро»', 'back', 'hip', 'knee'],
    ['Пистолетик', 'hip', 'knee', 'ankle'],
    ['Подъём ног лёжа', 'back', 'hip'],
    ['Разгибание ноги в упоре на коленях', 'hip', 'knee'],
  ]) {
    assert.equal(id(name), undefined, name)
    assert.deepEqual(
      Object.keys(PLACES).filter((place) => loads(name, place)),
      // A pain in the chest pauses every exercise.
      [...places, 'chest'],
      name,
    )
  }
  // What the sources recommend for a painful back, and names that only hold the letters of a run.
  for (const [name, place] of [
    ['Скручивания', 'back'],
    ['Планка', 'back'],
    ['Боковая планка', 'back'],
    ['Ягодичный мост без веса', 'back'],
    ['Планка', 'wrist'],
    ['Планка', 'hip'],
    ['Велотренажёр', 'knee'],
    ['Crunch', 'knee'],
    ['Triceps rope pushdown', 'knee'],
  ])
    assert.ok(!loads(name, place), `${name}: ${place}`)
})

test('a warm-up under a pause keeps its quiet part', () => {
  const warm = (name, note) => ({
    name,
    sets: 1,
    reps: 1,
    part: 'warm',
    minutes: 8,
    ...(note && { note }),
  })
  const day = {
    name: 'Верх',
    lifts: [warm('Разминка', 'Скакалка 3 мин. Круги руками'), warm('Бег'), lift('Жим лёжа', 3, 8)],
  }
  const on = (place) => eased({ since: today, until: today, places: [place] }, today, day).lifts
  assert.deepEqual(
    on('knee').map(({ name, note }) => [name, note]),
    [
      ['Разминка', 'Круги руками'],
      ['Жим лёжа', undefined],
    ],
  )
  assert.deepEqual(on('back'), day.lifts)
  assert.equal(day.lifts[0].note, 'Скакалка 3 мин. Круги руками')
})

test('every answer about pain names the signs that need a doctor at once', () => {
  const plans = [gains, { ...gains, week: null }]
  for (const place of Object.keys(PLACES))
    for (const goals of plans) {
      const answer = restAnswer({ items: [felt(today, place)], goals, today })
      // With a pain in the chest nobody waits for a doctor.
      assert.match(
        answer.urgent,
        place === 'chest'
          ? /^Не проходит, отдаёт в руку или челюсть, есть пот или одышка: сразу 103\.$/
          : /^Резкая или очень сильная боль, отёк, онемение, травма: сразу к врачу\.$/,
      )
      // Pain is answered with a pause and never with another exercise.
      assert.ok(['rest', 'ease'].includes(answer.step.kind))
    }
})

// The person whose numbers stand for eight weeks does `name` instead of the bench press, and the plan holds
// nothing else. `done` sets of it are made: when it is less than all, more weight is no answer.
function offered(name, { done = 2, kg, pain } = {}) {
  const set = (s, i) => ({ ...s, done: i < done, ...(kg === 0 && { kg: 0 }) })
  const items = diaryOf(people.same)
    .filter((e) => !e.setsData || e.name !== name)
    .map((e) => (e.name === 'Жим лёжа' ? { ...e, name, setsData: e.setsData.map(set) } : e))
  if (pain) items.push(felt(shift(today, -10), pain))
  items.sort((a, b) => a.date.localeCompare(b.date))
  const week = gains.week.map((day) => day && { ...day, lifts: [lift(name, 4, 8)] })
  const { turn } = coach(items, { ...gains, week }, start, today).step
  return turn?.from?.name === name ? turn.to.name : null
}

test('a replacement works the same part of the shoulder', () => {
  assert.equal(offered('Жим стоя'), 'Жим гантелей сидя')
  assert.equal(offered('Тяга к лицу'), 'Разведения в наклоне')
  // The side of the shoulder and the side of the hip have no second exercise in the catalogue.
  assert.equal(offered('Махи в стороны'), null)
  assert.equal(offered('Разведения ног'), null)
})

test('a place that hurt within four weeks gets no new exercise that loads it', () => {
  const easy = { done: 4, kg: 0 }
  assert.equal(offered('Скручивания', easy), 'Складка')
  assert.equal(offered('Ягодичный мост'), 'Становая тяга')
  assert.equal(offered('Жим ногами'), 'Болгарские выпады')
  for (const name of ['Скручивания', 'Ягодичный мост', 'Жим ногами', 'Жим стоя', 'Румынская тяга'])
    for (const pain of Object.keys(PLACES)) {
      const next = offered(name, { ...(name === 'Скручивания' && easy), pain })
      assert.ok(!next || !loads(next, pain), `${name}, ${pain}: ${next}`)
    }
  // After a pain in the chest nothing gets harder either: no set and no kilogram more.
  for (const name of ['Скручивания', 'Жим ногами', 'Жим лёжа'])
    assert.equal(offered(name, { ...easy, pain: 'chest' }), null, name)
  const old = [felt(shift(today, -30), 'knee'), felt(shift(today, -20), 'back')]
  assert.deepEqual(soreNow(old, today), ['back'])
})

test('bench dips are no easier step for a shoulder that hurt lately', () => {
  const week = [{ name: 'Верх', lifts: [lift('Отжимания на брусьях', 3, 8)] }, ...Array(6).fill(null)]
  const set = (reps) => ({ kg: 0, reps, done: true, feel: 'failed', aim: 8 })
  const step = (pain) => {
    const items = [-5, -2].map((n) =>
      entry('workouts', shift(today, n), { name: 'Отжимания на брусьях', setsData: [set(5), set(4)] }),
    )
    if (pain) items.unshift(felt(shift(today, -10), pain))
    return tooMuch({ items, known: items, goals: { ...gains, week }, today, end: today }).step.turn.to
  }
  assert.equal(step().name, 'Обратные отжимания')
  assert.deepEqual([step('shoulder').name, step('shoulder').reps], ['Отжимания на брусьях', 4])
})

test('a weak muscle gets no exercise that loads a place that hurt lately', () => {
  const week = [{ name: 'Верх', lifts: [lift('Жим лёжа', 3, 8, { kg: 60 })] }, ...Array(6).fill(null)]
  const press = { name: 'Жим лёжа', setsData: [{ kg: 60, reps: 8, done: true }] }
  const added = (group, pain) => {
    const items = [entry('workouts', shift(today, -9), press)]
    if (pain) items.unshift(felt(shift(today, -10), pain))
    return moreFor({ goals: { ...gains, week }, items, today }, group, 3)?.name
  }
  assert.equal(added('glutes'), 'Румынская тяга')
  assert.equal(added('glutes', 'back'), undefined)
  assert.equal(added('biceps', 'back'), 'Сгибания на бицепс')
})
