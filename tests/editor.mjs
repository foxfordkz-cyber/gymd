import test from 'node:test'
import assert from 'node:assert/strict'
import {
  energy,
  estimateDraft,
  frequentMeals,
  makeEntry,
  mealRequest,
  mealTotals,
} from '../src/nutrition.js'

const meal = { meal: 'Обед', name: 'Рис', protein: '7,8', fat: '1', carbs: '72,1', grams: '150' }
const date = '2026-01-03'

test('explicit photo request accepts an image or text, never a weight alone', () => {
  const input = { configured: true, date, text: ' Омлет ', weight: '128,5' }
  const { measured, payload } = mealRequest(input)
  assert.equal(measured, 128.5)
  assert.deepEqual(payload, { mode: 'meal', date, text: 'Вес порции 128.5 г. Омлет' })
  assert.throws(() => mealRequest({ ...input, text: ' ' }))
  assert.throws(() => mealRequest({ ...input, weight: '0' }))
  assert.throws(() => mealRequest({ ...input, text: 'а'.repeat(600) }))
  const photo = { ...input, text: '', image: 'synthetic', weight: '' }
  assert.deepEqual(mealRequest(photo).payload, {
    mode: 'meal',
    date,
    text: '',
    image: 'synthetic',
  })
  assert.throws(() => mealRequest({ ...photo, configured: false }), /Claude/)
})

test('measured grams and subsequent edits use the original estimated serving exactly once', () => {
  const base = { name: 'Омлет', grams: 200, protein: 25, fat: 10, carbs: 4, kcal: 999 }
  const draft = estimateDraft(base, 150)
  assert.deepEqual(mealTotals(draft, draft.originalGrams), {
    grams: 150,
    protein: 18.75,
    fat: 7.5,
    carbs: 3,
    kcal: 154.5,
  })
  const corrected = { ...draft, meal: 'Ужин', grams: '100', image: 'local', note: 'local' }
  assert.deepEqual(makeEntry('meals', date, corrected, draft.originalGrams), {
    type: 'meals',
    date,
    name: 'Омлет',
    meal: 'Ужин',
    grams: 100,
    protein: 12.5,
    fat: 5,
    carbs: 2,
    kcal: 103,
  })
  assert.equal(mealTotals({ ...corrected, fat: 12 }, draft.originalGrams).kcal, 112)
  assert.equal(mealTotals({ ...corrected, kcal: '240' }, draft.originalGrams).kcal, 120)
  assert.equal(estimateDraft(base, null).grams, 200)
  assert.throws(() => estimateDraft({ ...base, grams: 0 }))
  assert.throws(() => estimateDraft({ ...base, protein: -2 }))
  assert.throws(() => estimateDraft(undefined))
})

test('manual entry accepts comma decimals and keeps totals if portion weight is present', () => {
  assert.deepEqual(makeEntry('meals', date, meal), {
    type: 'meals',
    date,
    meal: 'Обед',
    name: 'Рис',
    protein: 7.8,
    fat: 1,
    carbs: 72.1,
    grams: 150,
    kcal: 328.6,
  })
})

test('100 g label quantities scale to the actual serving, including fractional grams', () => {
  assert.deepEqual(mealTotals(meal, 100), {
    grams: 150,
    kcal: 492.9,
    protein: 11.7,
    fat: 1.5,
    carbs: 108.15,
  })
  assert.deepEqual(mealTotals({ ...meal, grams: '12,5', kcal: 300 }, 100), {
    grams: 12.5,
    kcal: 37.5,
    protein: 0.975,
    fat: 0.125,
    carbs: 9.0125,
  })
})

test('explicit calories override estimated calories, even at zero', () => {
  assert.equal(energy(12, 5, 9), 129)
  assert.equal(mealTotals({ ...meal, kcal: '300' }).kcal, 300)
  assert.equal(mealTotals({ ...meal, kcal: '0' }).kcal, 0)
  assert.equal(mealTotals({ ...meal, kcal: '   ' }).kcal, 328.6)
})

test('editing or reusing a previous meal never resizes it twice', () => {
  const stored = makeEntry('meals', date, meal, 100)
  assert.deepEqual(makeEntry('meals', date, stored, stored.grams), stored)
  assert.deepEqual(mealTotals({ ...stored, grams: '75' }, stored.grams), {
    grams: 75,
    kcal: 246.45,
    protein: 5.85,
    fat: 0.75,
    carbs: 54.075,
  })
  const small = makeEntry('meals', date, { ...stored, grams: 75, id: 'old', date: '2025-01-01' }, 150)
  assert.equal(small.date, date)
  assert.equal('id' in small, false)
})

test('weight is optional per serving and required when scaling', () => {
  assert.equal(mealTotals({ ...meal, grams: '' }).grams, null)
  assert.throws(() => mealTotals({ ...meal, grams: '' }, 100))
  assert.throws(() => mealTotals({ ...meal, grams: 0 }, 100))
  assert.throws(() => mealTotals({ ...meal, grams: 10000 }, 100))
})

test('invalid nutrition inputs are never converted to zero', () => {
  for (const fat of ['-1', '', null, '1,2,3', '1e3', 'NaN', '1 2', '9 г', '0x20', Infinity, 5001]) {
    assert.throws(() => mealTotals({ ...meal, fat }))
  }
  assert.throws(() => makeEntry('meals', date, { ...meal, name: ' ' }))
  assert.throws(() => mealTotals({ ...meal, kcal: 'a' }))
})

test('frequent list uses only meals and prefers the latest matching name', () => {
  const a = { ...meal, name: 'РИС ', type: 'meals', date, id: 1 }
  const b = { ...a, name: 'рис', id: 2, date: '2026-01-01' }
  const c = { ...a, name: 'Омлет', id: 3, date: '2026-01-05' }
  assert.deepEqual(frequentMeals([{ type: 'workouts' }, c, b, a]), [a, c])
})

test('workouts accept optional decimal weights and positive integer repetitions', () => {
  const exercise = { name: ' Присед ', kg: '15,5', reps: '8' }
  assert.deepEqual(makeEntry('workouts', date, exercise), {
    type: 'workouts',
    date,
    name: 'Присед',
    kg: 15.5,
    sets: null,
    minutes: null,
    reps: 8,
    note: '',
  })
  for (const reps of ['0', '2.2', '-1'])
    assert.throws(() => makeEntry('workouts', date, { ...exercise, reps }))
})

test('sleep converts minutes without decimal-hour confusion', () => {
  const sleep = (h, m) => makeEntry('sleep', date, { h, m }).hours
  assert.equal(sleep(7, 45), 7.75)
  assert.equal(sleep('', 15), 0.25)
  assert.equal(sleep(24, ''), 24)
  assert.throws(() => sleep(24, 1))
  assert.throws(() => sleep(1, 60))
  assert.throws(() => sleep(0, 0))
})

test('weight and task shapes match the diary API', () => {
  assert.equal(makeEntry('weight', date, { kg: '62,35' }).kg, 62.35)
  assert.throws(() => makeEntry('weight', date, { kg: '0' }))
  assert.deepEqual(makeEntry('tasks', date, { name: ' Закончить отчёт ', done: true }), {
    type: 'tasks',
    date,
    name: 'Закончить отчёт',
    done: true,
  })
})
