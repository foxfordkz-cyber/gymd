import assert from 'node:assert/strict'
import { test } from 'node:test'
import { flagAt, news, weekOf } from '../src/sharedWeek.js'

const today = '2026-12-23' // Wednesday
const set = (done) => ({ kg: 60, reps: 8, done })
const lift = (date, done = true) => ({
  type: 'workouts',
  date,
  name: 'Приседания',
  setsData: [set(done)],
})

test('a day counts once, only when something was done and only in this week', () => {
  const { week, count, now } = weekOf(
    [
      lift('2026-12-20'), // Sunday before
      lift('2026-12-21'),
      { type: 'workouts', date: '2026-12-21', name: 'Бег', minutes: 30 },
      lift('2026-12-22', false),
      lift('2026-12-24'), // tomorrow
      { type: 'meals', date: today, name: 'Плов', kcal: 700 },
    ],
    today,
  )
  assert.equal(count, 1)
  assert.equal(now, false)
  assert.deepEqual(
    week.map((day) => +day.done),
    [1, 0, 0, 0, 0, 0, 0],
  )
  assert.deepEqual(
    week.filter((day) => day.today).map((day) => day.date),
    [today],
  )
})

test('the flag stands at the plan and moves on for whoever trains more', () => {
  assert.equal(flagAt(4, [1, 2]), 4)
  assert.equal(flagAt(3, [2, 5]), 5)
  assert.equal(flagAt(0, [0, 0]), 3)
})

test('the sentence fits every week and never compares the two', () => {
  const me = (count, now = false) => ({ count, now })
  const friend = (count, now = false, name = 'Женя') => ({ name, count, now })
  assert.equal(news(me(0), [friend(0)], true), 'Неделя только началась, дорога открыта.')
  assert.equal(news(me(1), [friend(0)], true), 'Вдвоём 1 тренировка за неделю.')
  assert.equal(news(me(2), [friend(3)], false), 'Вдвоём 5 тренировок за неделю.')
  assert.equal(
    news(me(2), [friend(1), friend(1, false, 'Айша')], false),
    'Все вместе 4 тренировки за неделю.',
  )
  assert.equal(news(me(1), [friend(1, true)], true), 'Женя: тренировка сегодня есть. Твоя впереди.')
  assert.equal(news(me(1), [friend(1, true)], false), 'Женя: тренировка сегодня есть.')
  assert.equal(news(me(1, true), [friend(1, true)], true), 'Сегодня тренировка есть у обоих.')
  assert.equal(news(me(2, true), [friend(1)], true), 'Вдвоём 3 тренировки за неделю.')
})
