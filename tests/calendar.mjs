import assert from 'node:assert/strict'
import test from 'node:test'
import {
  covers,
  monthDays,
  monthLine,
  monthRange,
  reached,
  sameDay,
  sentence,
  trainingOn,
} from '../src/dayState.js'
import { makePart } from '../src/parts.js'
import { openSections, pageIn, sectionOf, sections } from '../src/sections.js'

// 2026-12-21 is a Monday, today is the Wednesday after it.
const start = '2026-12-01'
const today = '2026-12-23'
const on = (n) => '2026-12-' + String(n).padStart(2, '0')
const lift = (n, name = 'Приседания', done = true) => ({
  type: 'workouts',
  date: on(n),
  name,
  setsData: [{ kg: 60, reps: 8, done }],
})
const meal = (n, protein, kcal = 1000) => ({
  type: 'meals',
  date: on(n),
  kcal,
  protein,
  fat: 10,
  carbs: 20,
})
const plan = (name, ...lifts) => ({ name, lifts: lifts.map((x) => ({ name: x, sets: 3, reps: 8 })) })
// Tuesday, Thursday and Saturday.
const week = [
  null,
  plan('Ноги', 'Приседания', 'Скручивания'),
  null,
  plan('Верх', 'Жим лёжа'),
  null,
  plan('Футбол'),
  null,
]
const goals = { week, weekSince: start, kcal: 2000, protein: 120 }
const all = ['meals', 'workouts', 'weight', 'sleep', 'steps']

const month = (items, own = goals) => monthDays(items, own, start, today)
const states = (list) =>
  Object.fromEntries(list.filter((d) => d.training).map((d) => [Number(d.date.slice(8)), d.training]))

test('a month has all its days, trained, planned and missed', () => {
  const list = month([lift(1), lift(3, 'Жим лёжа'), lift(5, 'Футбол')])
  assert.equal(list.length, 31)
  assert.equal(monthDays([], {}, '2028-02-01', today).length, 29)
  const found = states(list)
  assert.deepEqual([found[1], found[3], found[5]], ['done', 'done', 'done'])
  assert.deepEqual([found[8], found[22]], ['missed', 'missed'])
  assert.deepEqual([found[24], found[26], found[31]], ['ahead', 'ahead', 'ahead'])
  assert.equal(found[2], undefined)
})

test('a planned training of today is still to come', () => {
  assert.equal(monthDays([], goals, start, on(22))[21].training, 'ahead')
  assert.equal(monthDays([lift(22)], goals, start, on(22))[21].training, 'done')
})

test('a warm-up and cardio are done but not counted as exercises', () => {
  const warm = { ...makePart('warm', 'Разминка', { minutes: 10 }) }
  const own = { ...goals, week: week.map((d, i) => (i === 1 ? { ...d, lifts: [warm, ...d.lifts] } : d)) }
  const ticked = (name) => ({ type: 'workouts', date: on(22), name, minutes: 10 })
  const day = month([ticked('Разминка'), lift(22), ticked('Бег')], own)[21]
  assert.deepEqual(day.done, ['Разминка', 'Приседания', 'Бег'])
  assert.deepEqual(day.left, ['Скручивания'])
  assert.match(sentence(day, own, today), /тренировка была, 1 упражнение/)
  const cardio = month([ticked('Бег')], own)[21]
  assert.match(sentence(cardio, own, today), /тренировка была$/)
})

test('an exercise for a time is an exercise, a planned run counts once however it was written', () => {
  const run = makePart('cardio', 'Беговая дорожка', { minutes: 20 })
  const plank = { name: 'Планка', sets: 3, reps: 40, sec: true }
  const own = {
    ...goals,
    week: week.map((d, i) => (i === 1 ? { name: 'Кор', lifts: [plank, run] } : d)),
  }
  const held = (name, reps) => ({
    type: 'workouts',
    date: on(22),
    name,
    sec: true,
    setsData: [{ kg: 0, reps, done: true }],
  })
  const ticked = { type: 'workouts', date: on(22), name: 'Беговая дорожка', minutes: 20 }
  const parts = month([held('Планка', 40), ticked], own)[21]
  assert.deepEqual([parts.done, parts.lifted, parts.left], [['Планка', 'Беговая дорожка'], 1, []])
  // With the countdown the run has a set like the plank. It closes the planned part.
  const timed = month([held('Планка', 40), held('Беговая дорожка', 1200)], own)[21]
  assert.deepEqual([timed.done, timed.lifted, timed.left], [['Планка', 'Беговая дорожка'], 2, []])
  // Both records of one day are still one run.
  const both = month([ticked, held('Беговая дорожка', 1200)], own)[21]
  assert.deepEqual([both.done, both.left], [['Беговая дорожка'], ['Планка']])
})

test('a training on another day than planned is not a missed one', () => {
  // Tuesday the 15th was made up on Wednesday, Saturday the 19th on Sunday.
  const list = month([lift(16), lift(17), lift(20)])
  const found = states(list)
  assert.deepEqual([found[15], found[16], found[17]], ['moved', 'done', 'done'])
  assert.deepEqual([found[19], found[20]], ['moved', 'done'])
  assert.equal(list[14].movedTo, on(16))
  // One extra training covers one missed day, and only of its own week.
  const twice = states(month([lift(18), lift(21)]))
  assert.deepEqual([twice[15], twice[17], twice[19]], ['moved', 'missed', 'missed'])
  // A training before the planned day does not replace it, as on the page of the day.
  assert.equal(states(month([lift(14)]))[15], 'missed')
})

test('the first and the last week of a month are read whole', () => {
  assert.deepEqual(monthRange(start), ['2026-11-30', '2027-01-03'])
  assert.deepEqual(monthRange('2026-02-01'), ['2026-01-26', '2026-03-01'])
  // Thursday the 31st is made up on Saturday the 2nd of January, which has no plan here.
  const own = { ...goals, week: week.map((day, i) => (i === 5 ? null : day)) }
  const made = { ...lift(1), date: '2027-01-02' }
  const list = monthDays([lift(29), made], own, start, '2027-01-05')
  assert.equal(list[30].training, 'moved')
  assert.equal(list[30].movedTo, '2027-01-02')
})

test('a plan that starts in the middle of the month is not missed before', () => {
  const own = { ...goals, weekSince: on(16) }
  const found = states(month([lift(3)], own))
  assert.deepEqual(found, {
    3: 'done',
    17: 'missed',
    19: 'missed',
    22: 'missed',
    24: 'ahead',
    26: 'ahead',
    29: 'ahead',
    31: 'ahead',
  })
  // Without a date nobody knows when the plan began. Only this week counts.
  const { weekSince, ...unknown } = goals
  assert.deepEqual(Object.keys(states(month([], unknown))).map(Number), [22, 24, 26, 29, 31])
})

test('a set that was only written down is not a training', () => {
  const [day] = month([lift(1, 'Приседания', false)])
  assert.equal(day.training, 'missed')
  assert.equal(day.recorded, false)
  assert.deepEqual([day.done, day.left], [[], ['Приседания', 'Скручивания']])
})

test('a day tells what is done and what is left of the plan', () => {
  const list = month([
    lift(1, 'приседания'),
    lift(1, 'Жим лёжа'),
    lift(1, 'Жим лежа'),
    { ...lift(5), name: 'Футбол', setsData: undefined, minutes: 90 },
  ])
  assert.deepEqual(list[0].done, ['приседания', 'Жим лёжа'])
  assert.deepEqual(list[0].left, ['Скручивания'])
  assert.deepEqual([list[4].training, list[4].left], ['done', []])
})

test('food is compared with the goal, a missing goal is not zero', () => {
  const [first, second] = month([meal(1, 60, 1500), meal(1, 30, 1000)])
  assert.equal(first.food.protein, 90)
  assert.equal(reached(first, goals, 'protein'), 0.75)
  assert.equal(reached(first, goals, 'kcal'), 1)
  assert.equal(reached(second, goals, 'kcal'), null)
  assert.equal(reached(first, {}, 'kcal'), null)
  assert.equal(second.food, null)
})

test('days without records stay empty', () => {
  const list = monthDays([], {}, start, today)
  assert.ok(list.every((d) => !d.training && !d.food && !d.recorded))
  const task = { type: 'tasks', date: on(1), name: 'Растяжка' }
  assert.equal(month([{ ...task, done: false }])[0].recorded, false)
  assert.equal(month([{ ...task, done: true }])[0].recorded, true)
})

test('the line of the month counts only what is recorded', () => {
  const food = [
    ...Array.from({ length: 9 }, (_, i) => meal(i + 1, 120)),
    ...[10, 11, 12].map((n) => meal(n, 108)),
    ...[13, 14].map((n) => meal(n, 107.9)),
  ]
  const items = [lift(1), lift(1, 'Жим лёжа'), lift(3), ...food]
  assert.equal(
    monthLine(month(items), goals, all),
    '2 тренировки, белка хватило в 12 днях из 14 записанных',
  )
  assert.equal(
    monthLine(month([lift(1), meal(1, 130)]), goals, all),
    '1 тренировка, белка хватило в 1 дне из 1 записанного',
  )
  assert.equal(
    monthLine(month([meal(1, 90)]), goals, all),
    'Белка хватило в 0 днях из 1 записанного, тренировок нет',
  )
  // No goals: the days with food are still worth counting.
  assert.equal(monthLine(month(items, {}), {}, all), '2 тренировки, еда записана в 14 днях')
  assert.equal(monthLine(month([]), goals, all), 'Тренировок и записей о еде нет')
})

test('a shared diary speaks only of what it shows', () => {
  const list = monthDays([lift(1)], {}, start, today)
  assert.equal(monthLine(list, {}, ['workouts']), '1 тренировка')
  assert.equal(
    monthLine(monthDays([meal(1, 90)], {}, start, today), {}, ['meals']),
    'Еда записана в 1 дне',
  )
  assert.equal(monthLine(monthDays([], {}, start, today), {}, ['sleep']), '')
  // The plan and the goals are private: nothing is planned or missed.
  assert.deepEqual(states(list), { 1: 'done' })
  assert.equal(sentence(list[7], {}, today), 'Вторник, 8 декабря: записей нет')
})

test('every day reads as a sentence', () => {
  const list = month([
    lift(1),
    meal(1, 90, 1500),
    lift(16),
    lift(17),
    { type: 'weight', date: on(2), kg: 70 },
  ])
  const say = (n) => sentence(list[n - 1], goals, today).replaceAll('\u00a0', ' ')
  assert.equal(
    say(1),
    'Вторник, 1 декабря: тренировка была, 1 упражнение, калории 1 500 из 2 000, белок 90 из 120 г',
  )
  assert.equal(say(2), 'Среда, 2 декабря: есть другие записи')
  assert.equal(say(4), 'Пятница, 4 декабря: записей нет')
  assert.equal(say(8), 'Вторник, 8 декабря: по плану было «Ноги», отметки нет')
  assert.equal(say(15), 'Вторник, 15 декабря: тренировка «Ноги» из плана сделана 16 декабря')
  assert.equal(say(24), 'Четверг, 24 декабря: по плану «Верх»')
  assert.equal(say(25), 'Пятница, 25 декабря')
})

test('a month is loaded only when every day of it is', () => {
  const recent = ['2026-09-30', '2027-01-13']
  const year = ['2025-12-24', today]
  assert.ok(covers([recent], ...monthRange(start)))
  assert.ok(covers([recent, year], '2026-08-31', '2026-10-04'))
  assert.ok(!covers([recent], '2026-08-31', '2026-10-04'))
  assert.ok(!covers([recent, year], '2025-12-01', '2026-01-04'))
  assert.ok(!covers([recent, year], '2026-12-28', '2027-01-31'))
  assert.ok(!covers([], ...monthRange(start)))
})

test('the same day of another month stays inside it', () => {
  assert.equal(sameDay('2026-12-23', 1), '2027-01-23')
  assert.equal(sameDay('2026-01-31', 1), '2026-02-28')
  assert.equal(sameDay('2026-03-31', -1), '2026-02-28')
})

test('four sections hold every page, an old tab finds its place', () => {
  assert.deepEqual(
    sections.map((s) => s.name),
    ['День', 'Тренировки', 'Еда', 'Прогресс'],
  )
  const own = openSections(true, null)
  // The six tabs before the menu was joined.
  const old = {
    day: 'День',
    plan: 'Тренировки',
    gym: 'Тренировки',
    food: 'Еда',
    body: 'Прогресс',
    progress: 'Прогресс',
  }
  for (const [id, name] of Object.entries(old)) {
    assert.equal(pageIn(own, id), id)
    assert.equal(sectionOf(own, id).name, name)
  }
  assert.equal(pageIn(own, 'something else'), 'day')
})

test('a shared diary opens only the pages it may show', () => {
  const pages = (types) => openSections(false, types).flatMap((s) => s.pages.map(([id]) => id))
  assert.deepEqual(pages(['workouts']), ['day', 'gym', 'progress', 'calendar'])
  assert.deepEqual(pages(['meals']), ['day', 'food', 'body', 'progress', 'calendar'])
  assert.deepEqual(pages(['steps']), ['day', 'body', 'progress', 'calendar'])
  // The plan, the goal and the money are private, also before the categories are known.
  for (const id of ['plan', 'aim', 'money']) assert.ok(!pages(null).includes(id))
  const shared = openSections(false, ['workouts'])
  assert.equal(pageIn(shared, 'plan'), 'gym')
  assert.equal(pageIn(shared, 'body'), 'progress')
  assert.equal(pageIn(shared, 'food'), 'day')
  assert.equal(pageIn(openSections(false, ['meals']), 'money'), 'food')
})

test('a training without a plan is called after what was done', () => {
  const cardio = { type: 'workouts', date: on(21), name: 'Велотренажёр', minutes: 20 }
  const items = [lift(21, 'Жим лёжа'), lift(21, 'Подтягивания'), lift(21, 'жим лежа'), cardio]
  const { name, lifts } = trainingOn(items, on(21))
  assert.equal(name, 'Грудь и спина')
  assert.deepEqual(
    lifts.map((l) => [l.name, l.part ?? null, l.minutes]),
    [
      ['Жим лёжа', null, undefined],
      ['Подтягивания', null, undefined],
      ['Велотренажёр', 'cardio', 20],
    ],
  )
  assert.equal(trainingOn([cardio], on(21)).name, 'Кардио')
  const football = { type: 'workouts', date: on(21), name: 'Футбол', minutes: 90 }
  assert.deepEqual(trainingOn([football], on(21)), {
    name: 'Футбол',
    lifts: [{ name: 'Футбол', minutes: 90 }],
  })
  // A set that was only written down is no training, a meal is none either.
  assert.equal(trainingOn([lift(21, 'Жим лёжа', false), meal(21, 100)], on(21)), null)
  assert.equal(trainingOn(items, on(20)), null)
})
