import test from 'node:test'
import assert from 'node:assert/strict'
import { targets, strengthSummary } from '../src/lifting.js'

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
