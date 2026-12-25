import test from 'node:test'
import assert from 'node:assert/strict'
import {
  energy,
  estimateDraft,
  frequentMeals,
  makeEntry,
  mealRequest,
  mealTotals,
  usualMeals,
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

test('usual meals come back in the usual portion, those of this part of the day first', () => {
  const eat = (name, grams, date, meal, more) => ({
    ...{
      type: 'meals',
      name,
      grams,
      date,
      meal,
      kcal: grams * 1.2,
      protein: grams / 6,
      fat: 1,
      carbs: 2,
    },
    ...more,
  })
  const curd = [
    eat('Творог', 500, '2026-01-01', 'Ужин', { id: 'a', price: 900, clientId: 'x' }),
    eat('творог ', 500, '2026-01-03', 'Ужин', { id: 'b' }),
    eat('Творог', 200, '2026-01-05', 'Завтрак', { id: 'c' }),
  ]
  const eggs = [eat('Омлет', 180, '2026-01-02', 'Завтрак'), eat('Омлет', 180, '2026-01-04', 'Завтрак')]
  const once = eat('Плов', 350, '2026-01-04', 'Обед')
  const old = [eat('Борщ', 300, '2025-09-01', 'Обед'), eat('Борщ', 300, '2025-09-02', 'Обед')]
  const all = [...curd, ...eggs, once, ...old]
  const evening = usualMeals(all, '2026-01-06', 'Ужин')
  assert.deepEqual(
    evening.map((row) => [row.meal.name.trim().toLowerCase(), row.meal.grams, row.count]),
    [
      ['творог', 500, 3],
      ['омлет', 180, 2],
    ],
  )
  // Only what a new record needs: no id, date or part of the day of the old one.
  assert.deepEqual(Object.keys(evening[0].meal), ['name', 'grams', 'kcal', 'protein', 'fat', 'carbs'])
  assert.equal(usualMeals([...eggs, ...curd.slice(1)], '2026-01-06', 'Завтрак')[0].meal.name, 'Омлет')
  assert.deepEqual(usualMeals(all, '2026-01-01', 'Ужин'), [])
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
  // 700 instead of 70, the goals have the same limits.
  assert.throws(() => makeEntry('weight', date, { kg: '700' }), /В поле «Вес» нужно число от 25 до 400/)
  assert.deepEqual(makeEntry('tasks', date, { name: ' Закончить отчёт ', done: true }), {
    type: 'tasks',
    date,
    name: 'Закончить отчёт',
    done: true,
  })
})
