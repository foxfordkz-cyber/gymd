import assert from 'node:assert/strict'
import test from 'node:test'
import calisthenics from '../src/calisthenics.js'
import {
  catalog,
  findExercise,
  inSeconds,
  plannedInSeconds,
  wasInReps,
  weighed,
} from '../src/catalog.js'
import { groupNames, mostRested, recovery, trainedGroups } from '../src/gym.js'
import { nextInSeconds } from '../src/lifting.js'
import { motions, shapes } from '../src/motions.js'
import { balance } from '../src/schedule.js'
import { readWeek } from '../src/weekText.js'

const today = '2026-12-23'
const lift = (date, name, more) => ({
  type: 'workouts',
  date,
  name,
  setsData: [{ kg: 0, reps: 10, done: true }],
  ...more,
})

// A home plan as an assistant writes it. The words after the arrow say what Gymd has to make of a line.
const plan = [
  ['Поза ворона (Crow Pose) — 3 × 10–30 сек', 'crow', 10, true],
  ['Стойка на руках у стены — 3 × 20–40 сек', 'handstand', 20, true],
  ['Баланс на одной ноге — 2 × 30 сек на ногу', 'balance', 30, true],
  ['Отжимания уголком (pike) — 3 × 6–10', 'pike', 6],
  ['Неравномерные отжимания — 3 × 6–8 на сторону', 'uneven', 6],
  ['Подтягивания — 3 × 6', 'pullup', 6],
  ['Казачьи приседания — 3 × 8 на сторону', 'cossack', 8],
  ['Румынская тяга на одной ноге — 3 × 10 на ногу', 'slrdl', 10],
  ['Медленные касания плеч в планке — 3 × 12–16 касаний', 'shouldertap', 12],
  ['Удержание «лодочка» на спине (hollow body) — 3 × 20 сек', 'hollow', 20, true],
  ['Вис на турнике — 3 × 30 сек', 'hang', 30, true],
  ['Сжатия эспандера (передняя сторона) — 2–3 × 10–20 повт. на руку', 'gripper', 10],
  ['Сгибания запястий — 2 × 15', 'wristcurl', 15],
  ['Обратные сгибания запястий — 2 × 15', 'wristext', 15],
  ['Вращения предплечья — 2 × 10 на руку', 'forearmturn', 10],
  ['Подтягивание подбородка назад (chin tuck) — 2 × 10', 'chintuck', 10],
  ['Изометрия шеи — 2 × 10 сек в каждую сторону', 'neckhold', 10, true],
  ['Подъём головы лёжа — 2 × 10', 'neckraise', 10],
]

test('every line of a home plan opens its own exercise, without a barbell and in the right unit', () => {
  const text =
    'Вт, Чт, Сб: Полная тренировка\n\n' + plan.map(([line], i) => `${i + 1}) ${line}`).join('\n')
  const { days, skipped } = readWeek(text)
  assert.deepEqual(skipped, [])
  assert.equal(days.length, 1)
  assert.deepEqual(
    days[0].lifts.map((l) => [findExercise(l.name)?.id, l.reps, plannedInSeconds(l)]),
    plan.map(([, id, reps, sec = false]) => [id, reps, sec]),
  )
  // Nothing here has a weight that has to be typed first.
  for (const { name } of days[0].lifts) assert.equal(findExercise(name).load, 'body', name)
})

test('the plan decides about seconds first, the catalogue only where it says nothing', () => {
  for (const { name, timed, still } of calisthenics) {
    assert.equal(plannedInSeconds({ name, sec: true }), true, name)
    // A plan that was saved without the mark meant repetitions, but nobody does a pose in repetitions.
    assert.equal(plannedInSeconds({ name }), !!still, name)
    assert.equal(inSeconds({ name, sec: false }), false, name)
    assert.equal(nextInSeconds([], today, name), !!timed, name)
    if (timed) assert.equal(weighed(name), false, name)
  }
  // Sets from before the countdown stay what they were. Sets of a pose always were seconds.
  assert.equal(wasInReps('Супермен', Date.parse('2026-12-20')), true)
  assert.equal(inSeconds({ name: 'Супермен', inReps: true }), false)
  const poses = calisthenics.filter((item) => item.still).map(({ id }) => id)
  assert.deepEqual(poses.sort(), ['balance', 'crow', 'handstand', 'lsit', 'neckhold'])
  for (const name of ['Поза ворона', 'Стойка на руках у стены', 'Стойка на руках грудью к стене']) {
    assert.equal(wasInReps(name, Date.parse('2026-12-20')), false, name)
    assert.equal(inSeconds({ name }), true, name)
  }
})

test('the neck, the grip and the balance are no training of the back, the biceps or the legs', () => {
  const small = ['Изометрия шеи', 'Сжатия эспандера', 'Баланс на одной ноге']
  const rows = small.map((name) => lift('2026-12-20', name))
  assert.deepEqual(trainedGroups(rows), [])
  assert.equal(groupNames(rows), 'Шея, предплечья и икры')
  assert.equal(groupNames([rows[0]]), 'Шея')
  assert.equal(groupNames([...rows, lift('2026-12-20', 'Подтягивания')]), 'Спина')
  assert.equal(mostRested(rows, today), null)
  assert.deepEqual(recovery([lift(today, 'Сгибания запястий')], today).forearm, { ago: null, level: 1 })

  const week = Array(7).fill(null)
  week[1] = { name: 'Дом', lifts: small.map((name) => ({ name, sets: 3, reps: 10 })) }
  const { muscles, rows: load } = balance(week)
  assert.equal(muscles.neck, 'help')
  assert.deepEqual(
    load.filter((row) => row.sets),
    [],
  )
})

test('exercises for the neck and the wrists are slow, without weight, and say when to stop', () => {
  const careful = catalog.filter((item) => item.light && item.id !== 'balance')
  assert.equal(careful.length, 9)
  for (const { id, cues } of careful) assert.match(cues.join(' '), /при боли.* остановись/i, id)
})

test('every new figure moves, and a figure that goes round ends where it began', () => {
  const at = (id, t) => JSON.stringify(shapes(id, t))
  for (const { id } of calisthenics) {
    assert.notEqual(at(id, 0), at(id, 0.3), id)
    if (motions[id].loop) assert.equal(at(id, 0), at(id, 1), id)
  }
  // The squat goes to one side and then to the other one, and so do the hands of the taps.
  for (const id of ['cossack', 'shouldertap']) assert.notEqual(at(id, 0.25), at(id, 0.75), id)
})
