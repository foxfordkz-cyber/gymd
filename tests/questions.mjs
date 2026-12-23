import test from 'node:test'
import assert from 'node:assert/strict'
import { wayToSummer } from '../src/coach.js'
import { goals as checkedGoals } from '../server/shared.js'
import {
  eating,
  lacks,
  muscles,
  questionsFor,
  reaches,
  restsToday,
  tired,
  training,
} from '../src/questions.js'
import { all, diary, down, entry, he, last, legs, she, steady, today, work } from './made-up/summer.mjs'

const his = diary(he, steady),
  hers = diary(she, down)
const meal = (fields) =>
  entry('meals', today, { meal: 'Обед', grams: 300, protein: 20, fat: 10, carbs: 40, ...fields })

test('all six questions are there, the first one depends on the goal', () => {
  for (const aim of ['gain', 'lose', 'keep', undefined])
    assert.deepEqual(
      [...questionsFor(aim)].sort(),
      ['eat', 'muscles', 'summer', 'training', 'vitamins', 'week'],
      aim,
    )
  assert.equal(questionsFor('gain')[0], 'training')
  assert.equal(questionsFor('lose')[0], 'eat')
})

test('a plate is offered only while the day has room and the norm is known', () => {
  assert.equal(eating({}, []), 'aim')
  assert.equal(eating(he, []), 'idea')
  assert.equal(eating(he, [meal({ kcal: 2500 })]), 'idea')
  assert.equal(eating(he, [meal({ kcal: 2600 })]), 'full')
  assert.equal(eating(she, [meal({ kcal: 2600 })]), 'full')
  const child = { ...he, about: { ...he.about, born: new Date().getFullYear() - 15 } }
  assert.equal(eating(child, []), 'young')
})

test('the way to summer is a yes only when the slow end arrives as well', () => {
  const lose = (low, high) => reaches({ aim: 'lose', goal: 58, low, high })
  assert.equal(lose(58, 58), 'yes')
  assert.equal(lose(58, 59.5), 'maybe')
  assert.equal(lose(59, 60.5), 'part')
  const gain = (low, high) => reaches({ aim: 'gain', goal: 82, low, high })
  assert.equal(gain(82, 82), 'yes')
  assert.equal(gain(80, 82), 'maybe')
  assert.equal(gain(77.5, 80), 'part')
  // A goal that is no half kilogram.
  assert.equal(reaches({ aim: 'gain', goal: 81.8, low: 82, high: 82 }), 'yes')
  assert.equal(reaches({ aim: 'lose', goal: 58, low: null, why: 'flat' }), 'flat')
  assert.equal(reaches(wayToSummer(his, he, today)), 'part')
  assert.equal(reaches(wayToSummer(hers, she, today)), 'maybe')
})

test('he: nothing lags, the step makes the plan of the weaker group longer', () => {
  const { rows, planned, start } = muscles(his, he, today, 10)
  assert.equal(start, '2026-12-14')
  assert.equal(planned, true)
  assert.deepEqual(
    rows.map(({ id, count, weak }) => [id, count, !!weak]),
    [
      ['biceps', 7, false],
      ['legs', 8.5, false],
    ],
  )
  const { step } = rows[1]
  assert.equal(step.button, 'Поставить 5\u00a0×\u00a020')
  const lift = checkedGoals({ ...he, week: step.week }).week[5].lifts.find((l) => l.name === step.name)
  assert.equal(lift.sets, 5)
  // Only this one exercise changed.
  assert.deepEqual(
    step.week.map((day, i) => i !== 5 && day),
    he.week.map((day, i) => i !== 5 && day),
  )
})

test('a group that the plan trains enough only has to be done', () => {
  // The day of the legs was left out in the last week.
  const { rows } = muscles(diary(he, last(steady, { train: [1, 3] })), he, today, 10)
  for (const id of ['legs', 'glutes']) {
    const row = rows.find((row) => row.id === id)
    assert.deepEqual([!!row.weak, row.short, row.enough, row.step], [false, true, true, null])
  }
  // Weeks without that day are another matter: the group lags and gets an exercise.
  const never = muscles(diary(he, all(steady, { train: [1, 3] })), he, today, 10).rows[0]
  assert.deepEqual([never.id, never.weak, never.enough, never.step.kind], ['legs', true, false, 'week'])
})

test('an empty diary gets no muscles, no vitamins and no made-up number', () => {
  const found = muscles([], {}, today, 10)
  assert.equal(found.rows, undefined)
  assert.equal(found.planned, false)
  assert.deepEqual(lacks([], {}, today), { missing: 'meal' })
  assert.equal(wayToSummer([], {}, today), null)
})

test('vitamins ask for the one record that is missing', () => {
  assert.deepEqual(lacks([meal({ name: 'Ыыы', kcal: 400 })], he, today), { missing: 'names' })
  assert.deepEqual(lacks(his, {}, today), { missing: 'person' })
})

test('the two lowest vitamins come with foods that fit into the day', () => {
  for (const [items, goals] of [
    [his, he],
    [hers, she],
  ]) {
    const { low, foods, days, full, all } = lacks(items, goals, today)
    assert.equal(low.length, 2)
    assert.ok(low[0].part <= low[1].part && low[1].part < 1)
    assert.ok(foods.length > 0)
    assert.ok(foods.every((food) => food.kcal <= goals.kcal))
    assert.equal(days, 6)
    assert.ok(full.length < all)
    assert.ok(!full.includes(low[0].n.key))
  }
  // Too much is said even when much else is missing: 150 g of beef liver every day.
  const liver = ['2026-12-19', '2026-12-20', today].map((date) =>
    entry('meals', date, {
      meal: 'Обед',
      name: 'Печень говяжья',
      grams: 150,
      kcal: 260,
      protein: 40,
      fat: 7,
      carbs: 7,
    }),
  )
  assert.ok(lacks(liver, she, today).high.some(({ n }) => n.key === 'a'))
})

test('the question about training is the next one on a day of rest', () => {
  assert.equal(restsToday(he, today), true)
  assert.equal(restsToday(he, '2026-12-22'), false)
  assert.equal(restsToday(she, today), false)
  assert.equal(restsToday({}, today), false)
})

test('the training of today, a finished one, a missed one, rest and no plan', () => {
  const queue = legs.lifts.map(({ name }) => name)
  const next = { date: '2026-12-22', day: he.week[1] }
  const ask = (more) => training({ queue: [], entries: [], schedule: { next }, offer: null, ...more })
  assert.equal(ask({ queue }).next, queue[0])
  assert.equal(ask({ queue }).started, false)
  const done = work(today, legs, (l) => l.reps)
  assert.equal(ask({ queue, entries: done.slice(0, 1) }).next, queue[1])
  assert.equal(ask({ queue, entries: done.slice(0, 1) }).started, true)
  assert.deepEqual(ask({ queue, entries: done }), { kind: 'done', ahead: next })
  assert.deepEqual(ask({}), { kind: 'rest', ahead: next })
  assert.deepEqual(ask({ offer: { title: 'Толкай' } }), { kind: 'offer', ahead: next })
  assert.deepEqual(ask({ offer: { title: 'Толкай' }, schedule: null }), { kind: 'offer', ahead: null })
  assert.deepEqual(ask({ schedule: null }), { kind: 'plan' })
})

test('muscles of yesterday are named as tired, those of three days ago are not', () => {
  const names = ['Отжимания', 'Подтягивания']
  const pushed = (date) => [
    entry('workouts', date, { name: 'Отжимания', setsData: [{ kg: 0, reps: 12, done: true }] }),
  ]
  assert.ok(tired(names, pushed('2026-12-20'), today).includes('Грудь'))
  assert.ok(!tired(names, pushed('2026-12-20'), today).includes('Спина'))
  assert.deepEqual(tired(names, pushed('2026-12-17'), today), [])
})
