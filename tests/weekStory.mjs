import assert from 'node:assert/strict'
import test from 'node:test'
import { days } from '../src/day.js'
import { inShort, shortSpan, span, toldOn, toldWeeks, weekStory } from '../src/weekStory.js'

// 2026-12-14 is a Monday, the week is over on the 21st.
const start = '2026-12-14'
const today = '2026-12-21'
const on = (n) => '2026-12-' + String(n).padStart(2, '0')
const lift = (n, name, sets, minutes) => ({
  type: 'workouts',
  date: on(n),
  name,
  minutes,
  setsData: sets.map(([kg, reps, done = true]) => ({ kg, reps, done })),
})
const meal = (n, name, protein, kcal, price) => ({
  type: 'meals',
  date: on(n),
  name,
  kcal,
  protein,
  fat: 10,
  carbs: 20,
  price,
})
const goals = { perWeek: 3, protein: 120, kcal: 2500, weight: 70, sleep: 8, budget: 20000 }

test('a week adds up what was written down and nothing else', () => {
  const items = [
    lift(8, 'Приседания', [[60, 8]]),
    lift(15, 'Приседания', [
      [70, 8],
      [70, 8],
      [70, 8, false],
    ]),
    lift(17, 'Отжимания', [[0, 12]]),
    lift(22, 'Приседания', [[200, 8]]),
    meal(15, 'Плов', 130, 2400, 900),
    meal(16, 'Плов', 60, 1200),
    meal(16, 'плов ', 40, 800, 700),
    { type: 'weight', date: on(9), kg: 64 },
    { type: 'weight', date: on(16), kg: 64.4 },
    { type: 'weight', date: on(18), kg: 64.8 },
    { type: 'sleep', date: on(15), hours: 7 },
    { type: 'sleep', date: on(19), hours: 9 },
    { type: 'steps', date: on(16), count: 10000 },
    { type: 'steps', date: on(20), count: 4000 },
  ]
  const story = weekStory(items, goals, start, today)
  assert.deepEqual(story.pages, [
    'cover',
    'training',
    'records',
    'food',
    'weight',
    'sleep',
    'steps',
    'money',
    'end',
  ])
  assert.equal(story.live, false)
  assert.deepEqual(story.training.days, [on(15), on(17)])
  assert.equal(story.training.sets, 3)
  assert.equal(story.training.volume, 1120)
  assert.equal(story.training.reps, 28)
  assert.deepEqual(
    story.training.records.map(({ name, kg, reps }) => [name, kg, reps]),
    [['Приседания', 70, 8]],
  )
  assert.equal(story.food.kcal, 2200)
  assert.equal(story.food.enough, 1)
  assert.deepEqual(story.food.often, { name: 'плов', count: 3 })
  assert.deepEqual(story.weight, { kg: 64.6, was: 64, change: 0.6, goal: 70, left: 5.4 })
  assert.equal(story.sleep.hours, 8)
  assert.equal(story.sleep.best.date, on(19))
  assert.equal(story.steps.all, 14000)
  assert.equal(story.steps.km, 10)
  assert.equal(story.steps.best.day, on(16))
  assert.equal(story.money.sum, 1600)
  assert.equal(inShort(story), '2\u00a0тренировки, 1\u00a0рекорд и 10\u00a0км пешком')
})

test('one training alone is told together with the food', () => {
  const items = [
    { type: 'workouts', date: on(15), name: 'Ходьба', minutes: 40 },
    meal(15, 'Борщ', 80, 1450),
    meal(16, 'Борщ', 80, 1450),
  ]
  const line = (protein) =>
    inShort(weekStory(items, { protein }, start, today)).replaceAll('\u00a0', ' ')
  assert.equal(line(120), '1 тренировка и 2 дня с едой в дневнике')
  assert.equal(line(70), '1 тренировка и белок в норме 2 дня')
})

test('steps are longer for a tall person', () => {
  const items = [
    { type: 'steps', date: on(16), count: 10000 },
    { type: 'sleep', date: on(16), hours: 8 },
  ]
  assert.equal(weekStory(items, { about: { height: 190 } }, start, today).steps.km, 8)
  assert.equal(weekStory(items, {}, start, today).steps.km, 7)
})

test('an unfinished day does not spoil the mean, unless it is the only one', () => {
  const items = [
    meal(15, 'Плов', 130, 2400),
    meal(16, 'Чай', 1, 50),
    { type: 'sleep', date: on(15), hours: 8 },
  ]
  const story = weekStory(items, goals, start, on(16))
  assert.equal(story.live, true)
  assert.equal(story.food.kcal, 2400)
  assert.equal(story.food.counted, 1)
  assert.equal(weekStory(items.slice(1), goals, start, on(16)).food.kcal, 50)
})

test('an exercise beaten twice in a week is one record', () => {
  const items = [
    lift(8, 'Приседания', [[60, 8]]),
    lift(15, 'Приседания', [[65, 8]]),
    lift(18, 'Приседания', [[70, 8]]),
  ]
  const { records } = weekStory(items, goals, start, today).training
  assert.deepEqual(
    records.map(({ kg }) => kg),
    [70],
  )
})

test('an empty week and a single number are not a story', () => {
  assert.equal(weekStory([], goals, start, today), null)
  assert.equal(weekStory([{ type: 'weight', date: on(15), kg: 64 }], goals, start, today), null)
})

test('a saved plan without a finished set is not a training', () => {
  const items = [
    lift(15, 'Приседания', [[70, 8, false]]),
    { type: 'sleep', date: on(15), hours: 7 },
    { type: 'weight', date: on(15), kg: 64 },
  ]
  assert.equal(weekStory(items, goals, start, today).training, null)
})

test('the week is offered from Sunday evening to Tuesday', () => {
  assert.equal(toldOn(on(20), 17), null)
  assert.equal(toldOn(on(20), 18), start)
  assert.equal(toldOn(on(21), 7), start)
  assert.equal(toldOn(on(22), 23), start)
  assert.equal(toldOn(on(23), 12), null)
})

test('only weeks with something to tell are listed, the newest first', () => {
  const full = (date) => [
    { type: 'sleep', date, hours: 8 },
    { type: 'steps', date, count: 5000 },
  ]
  const items = [...full(on(2)), ...full(on(16)), { type: 'sleep', date: on(9), hours: 8 }]
  assert.deepEqual(
    toldWeeks(items, goals, today).map((story) => story.start),
    [start, '2026-11-30'],
  )
  assert.equal(toldWeeks([], goals, today).length, 0)
})

test('the dates of a week name the month once', () => {
  assert.equal(span(start), '14 – 20 декабря')
  assert.equal(span('2026-11-30'), '30 ноября – 6 декабря')
  assert.equal(days(start, 7).at(-1), on(20))
})

test('the label under a small circle is right for a week of two months', () => {
  assert.equal(shortSpan('2026-12-14').replaceAll('\u00a0', ' '), '14–20 дек.')
  assert.equal(shortSpan('2026-11-30'), '30.11–6.12')
  assert.equal(shortSpan('2026-12-28'), '28.12–3.01')
})

test('protein is enough from nine tenths of the norm on', () => {
  const items = [
    meal(15, 'Плов', 108, 2200),
    meal(16, 'Плов', 107, 2200),
    { type: 'sleep', date: on(15), hours: 8 },
  ]
  assert.equal(weekStory(items, { protein: 120 }, start, today).food.enough, 1)
})
