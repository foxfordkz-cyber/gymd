import assert from 'node:assert/strict'
import test from 'node:test'
import { findExercise } from '../src/catalog.js'
import { linesIn, onCourse, refit, weekLog, weekOn } from '../src/course.js'
import {
  changesIn,
  clashes,
  growOn,
  lastAgain,
  loads,
  putCourse,
  stateOf,
  suggestDays,
  toWeek,
  without,
} from '../src/coursePlan.js'
import { readCourse } from '../src/courseText.js'
import { exercise } from '../src/lifting.js'
import { amount, plannedOn } from '../src/schedule.js'
import { goals as checked } from '../server/shared.js'
import { aside } from './plans/aside.mjs'
import { shown } from './plans/shown.mjs'
import { weeksAside } from './plans/weeksAside.mjs'
import { scoreWeeks } from './plans/weeksScore.mjs'
import { weeksShown } from './plans/weeksShown.mjs'

const today = '2026-12-21' // Monday
const modules = { readCourse, findExercise, exercise }
for (const plan of [...weeksShown, ...weeksAside])
  test('a plan that changes by week is read as a person reads it: ' + plan.id, () =>
    assert.deepEqual(scoreWeeks([plan], modules).wrong, []),
  )

test('a plan for one repeating week stays with its own reader', () => {
  for (const { id, text } of [...shown, ...aside]) assert.equal(readCourse(text, today), null, id)
  assert.equal(readCourse('', today), null)
  assert.equal(readCourse('План на 4 недели\nПонедельник: приседания 3x10', today), null)
})

test('twenty thousand signs of anything are read quickly and never break the reader', () => {
  const units = ['1', '1 ', '1-', '1x', '1:30 ', 'а', '- ', '(', '|', '\t', '\n', '**', 'и ', '→ ']
  units.push(
    'Неделя 1 ',
    'Неделя 1\n',
    '1 мин бег ',
    '5 км/ч ',
    '| 1 | 2 |\n',
    'А күні: ',
    'Растяжка\n1. ',
  )
  for (const unit of units)
    for (const head of ['', 'Неделя 1: приседания 3x10\nНеделя 2: ', 'Растяжка:\n- ']) {
      const from = performance.now()
      readCourse((head + unit.repeat(20000)).slice(0, 20000), today)
      assert.ok(performance.now() - from < 5000, JSON.stringify(unit))
    }
})

const text = weeksShown.find((p) => p.id === 'ru-three-days').text
const read = readCourse(text, today)
const lift = (name, reps = 10) => ({ name, sets: 3, reps })
const base = {
  week: [
    { name: 'Верх', lifts: [lift('Жим лёжа')] },
    null,
    {
      name: 'Ноги',
      lifts: [{ name: 'Разминка', sets: 1, reps: 1, part: 'warm', minutes: 5 }, lift('Приседания')],
    },
    null,
    { name: 'Всё тело', lifts: [lift('Выпады')] },
    null,
    null,
  ],
  weekSince: '2026-12-01',
  perWeek: 3,
}
const put = (goals, own = {}, from = read, on = today) => {
  const days = own.days ?? suggestDays(from, goals)
  return { ...goals, ...putCourse(goals, from, { weeks: from.weeks, ...own, days }, on) }
}
const trained = (...dates) =>
  dates.map((date, i) => ({ id: String(i), type: 'workouts', date, name: 'Приседания', kg: 40 }))
const names = (goals, date) => plannedOn(goals, date).lifts.map((l) => l.name)
const seen = (goals, items, date) => onCourse(goals, weekLog(goals, items, date), date)

test('days А, Б and В go to the trainings that are already there', () => {
  assert.deepEqual(suggestDays(read, base), [[2], [0], [4]])
  assert.deepEqual(suggestDays(read, {}), [[0], [2], [4]])
  const four = { week: base.week.map((d, i) => (i === 5 ? base.week[0] : d)) }
  assert.equal(suggestDays(read, four).flat().sort().join(), '0,2,4,5')
  assert.deepEqual(suggestDays({ kinds: [{ days: [] }], perWeek: 3 }, {}), [[0, 2, 4]])
  assert.deepEqual(suggestDays({ kinds: [{ days: [1, 3] }] }, base), [[1, 3]])
})

test('the parts are added and nothing of the old plan is replaced without asking', () => {
  assert.equal(clashes(base, read, suggestDays(read, base)).length, 1)
  const kept = put(base)
  assert.deepEqual(kept.week, base.week)
  assert.deepEqual(names(kept, '2026-12-23'), [
    'Разминка',
    'Разминка 2',
    'Суставная разминка',
    'Приседания',
    'Беговая дорожка',
    'Растяжка',
  ])
  const replaced = put(base, { replace: true })
  assert.deepEqual(names(replaced, '2026-12-23'), [
    'Разминка',
    'Суставная разминка',
    'Приседания',
    'Беговая дорожка',
    'Растяжка',
  ])
  assert.equal(plannedOn(kept, '2026-12-22'), null)
  assert.deepEqual(plannedOn(base, today), base.week[0])
})

test('without a plan the days of the text become trainings', () => {
  const goals = put({})
  assert.deepEqual(
    goals.week.map((d) => d?.name ?? null),
    ['Ноги', null, 'Верх тела', null, 'Всё тело', null, null],
  )
  assert.equal(goals.perWeek, 3)
  assert.equal(goals.weekSince, today)
})

test('a week done by half moves the plan on, a missed one comes again', () => {
  const goals = put(base)
  const at = (items, date) =>
    weekLog(goals, items, date).map((r) => [r.week, r.why ?? (r.over ? 'over' : '')])
  assert.deepEqual(at([], today), [[1, '']])
  assert.deepEqual(at(trained('2026-12-21', '2026-12-23'), '2026-12-28'), [
    [1, ''],
    [2, ''],
  ])
  assert.deepEqual(at(trained('2026-12-21'), '2026-12-28'), [
    [1, ''],
    [1, 'missed'],
  ])
  // The plan waits for as long as it takes.
  const later = trained('2026-12-21', '2027-01-04', '2027-01-06')
  assert.deepEqual(at(later, '2027-01-11'), [
    [1, ''],
    [1, 'missed'],
    [1, 'missed'],
    [2, ''],
  ])
  // A training on another day of the week counts too.
  assert.deepEqual(at(trained('2026-12-22', '2026-12-27'), '2026-12-28').at(-1), [2, ''])
})

test('nothing grows after a week with pain or a lighter one', () => {
  const goals = put(base)
  const done = trained('2026-12-21', '2026-12-23', '2026-12-25')
  const pain = [...done, { type: 'feeling', date: '2026-12-25', pain: 'knee' }]
  assert.deepEqual(weekLog(goals, pain, '2026-12-28').at(-1), {
    from: '2026-12-28',
    week: 1,
    why: 'pain',
  })
  const ill = { ...goals, ease: { since: '2026-12-26', until: '2027-01-01', light: true } }
  assert.equal(weekLog(ill, done, '2026-12-28').at(-1).why, 'light')
  assert.equal(weekLog(goals, done, '2026-12-28').at(-1).week, 2)
})

test('the cardio of the day is the one of the week', () => {
  const goals = put(base)
  const minutes = (items, date) =>
    plannedOn(seen(goals, items, date), date).lifts.find((l) => l.part === 'cardio').minutes
  assert.equal(minutes([], '2026-12-21'), 15)
  const done = trained('2026-12-21', '2026-12-23')
  assert.equal(minutes(done, '2026-12-28'), 20)
  // The days to come are shown as if every week were done.
  assert.equal(weekOn(seen(goals, [], today).course, '2027-01-11'), 4)
  assert.equal(weekOn(seen(goals, [], today).course, '2027-03-01'), 4)
})

test('the plan knows its week, its last day and its end', () => {
  const goals = put(base)
  assert.deepEqual(stateOf(seen(goals, [], today), [], today), {
    week: 1,
    weeks: 4,
    why: null,
    stays: null,
    over: false,
    end: '2027-01-17',
    done: 0,
    all: 3,
  })
  // Pasted on a Friday the first week is too short and comes again.
  const friday = put(base, {}, read, '2026-12-25')
  assert.equal(stateOf(seen(friday, [], '2026-12-25'), [], '2026-12-25').end, '2027-01-24')
  const every = [0, 7, 14, 21]
    .flatMap((n) => [21 + n, 23 + n])
    .map((d) => (d > 31 ? `2027-01-${String(d - 31).padStart(2, '0')}` : `2026-12-${d}`))
  const items = trained(...every)
  const end = stateOf(seen(goals, items, '2027-01-18'), items, '2027-01-18')
  assert.equal(end.over, true)
  assert.equal(end.week, 4)
  const may = put(base, { until: '2027-05-01' })
  assert.equal(stateOf(seen(may, items, '2027-01-18'), items, '2027-01-18').over, false)
  assert.equal(stateOf(seen(may, items, '2027-05-02'), items, '2027-05-02').over, true)
})

test('at the end the last week comes again or one careful week more', () => {
  const goals = put(base)
  const again = lastAgain(goals.course, '2027-01-20')
  assert.deepEqual([again.since, again.week, again.weeks], ['2027-01-18', 4, 4])
  const more = growOn(goals.course, '2027-01-18')
  assert.deepEqual([more.week, more.weeks], [5, 5])
  const cardio = linesIn(more.kinds[0], 5).find((l) => l.part === 'cardio')
  // Week four is 25 minutes, three more than week three. A tenth of 25 is two.
  assert.equal(cardio.minutes, 27)
  assert.deepEqual(
    cardio.stages.map((s) => s.sec / 60),
    [2, 23, 2],
  )
  assert.deepEqual(cardio.stages[1].up, [8])
  assert.equal(linesIn(more.kinds[0], 5).filter((l) => l.part === 'warm').length, 2)
  let long = goals.course
  for (let i = 0; i < 40; i++) long = growOn(long, today)
  assert.equal(linesIn(long.kinds[0], long.weeks).find((l) => l.part === 'cardio').minutes <= 60, true)
  assert.equal(toWeek(goals.course, 9, today).week, 4)
  assert.equal(toWeek(goals.course, 0, today).week, 1)
})

test('exercises that change by week keep the others of the training', () => {
  const plank = readCourse(weeksShown.find((p) => p.id === 'ru-strength-table').text, today)
  const goals = put(base, {}, plank)
  assert.deepEqual(names(goals, today), ['Жим лёжа', 'Приседания'])
  assert.equal(amount(plannedOn(goals, today).lifts[0]), '5 × 5')
  const done = seen(goals, trained('2026-12-21', '2026-12-24'), '2026-12-28')
  assert.equal(amount(plannedOn(done, '2026-12-28').lifts[0]), '4 × 5')
  // Taken out of the training it does not come back.
  const week = goals.week.map((d, i) => (i ? d : { ...d, lifts: d.lifts.slice(1) }))
  assert.deepEqual(names({ ...goals, week }, today), ['Приседания'])
})

test('steps grow with the weeks and need four days', () => {
  const steps = readCourse(weeksShown.find((p) => p.id === 'kk-steps').text, today)
  const goals = { ...base, steps: 5000, ...putCourse(base, steps, { days: [], weeks: 4 }, today) }
  assert.deepEqual(goals.week, base.week)
  assert.equal(seen(goals, [], today).steps, 6000)
  const walked = (n) =>
    Array.from({ length: n }, (_, i) => ({ type: 'steps', date: '2026-12-2' + (i + 1), count: 6100 }))
  assert.equal(seen(goals, walked(3), '2026-12-28').steps, 6000)
  assert.equal(seen(goals, walked(4), '2026-12-28').steps, 7000)
})

test('one sentence tells what the next week changes, the way shows every week', () => {
  const { course } = put(base)
  const [change, ...others] = changesIn(course, 2)
  assert.equal(others.length, 0)
  assert.deepEqual([change.before.minutes, change.lift.minutes], [15, 20])
  assert.deepEqual(changesIn(course, 1), [])
  assert.deepEqual(changesIn(course, 5), [])
  const way = loads(course)
  assert.deepEqual(
    way.map((w) => w.minutes),
    [15, 20, 22, 25],
  )
  assert.ok(way.every((w, i) => !i || w.share > way[i - 1].share))
  assert.equal(way.at(-1).share, 1)
})

test('a kind moves with its training and a line can be taken out', () => {
  const { course, week } = put(base)
  const moved = (change) => refit(course, week, change(week)).kinds.map((k) => k.days)
  assert.deepEqual(
    moved((week) => [week[0], null, null, week[2], week[4], null, null]),
    [[3], [0], [4]],
  )
  // A day of rest loses its kind, a day more gets the kind with the fewest.
  assert.deepEqual(
    moved((week) => [null, ...week.slice(1)]),
    [[2], [], [4]],
  )
  assert.deepEqual(
    moved((week) => [null, ...week.slice(1, 6), week[2]]),
    [[2], [6], [4]],
  )
  assert.deepEqual(
    moved((week) => [...week.slice(0, 6), week[2]]),
    [[2, 6], [0], [4]],
  )
  const less = without(course, 'Беговая дорожка', 2)
  assert.equal(
    less.kinds[0].lines.some((l) => l.lift.part === 'cardio'),
    false,
  )
  assert.equal(
    less.kinds[1].lines.some((l) => l.lift.part === 'cardio'),
    true,
  )
})

test('the server keeps the whole course and refuses a broken one', () => {
  for (const { id, text } of [...weeksShown, ...weeksAside]) {
    const found = readCourse(text, today)
    const goals = put({}, { until: found.until }, found)
    const saved = checked(JSON.parse(JSON.stringify(goals)))
    assert.deepEqual(saved.course, JSON.parse(JSON.stringify(goals.course)), id)
    assert.ok(JSON.stringify(goals.course).length < 100_000, id)
  }
  assert.equal('course' in checked({}), false)
  const { course } = put(base)
  for (const broken of [
    { ...course, weeks: 0 },
    { ...course, week: 9 },
    { ...course, since: 'soon' },
    { ...course, kinds: [], steps: [] },
    { ...course, kinds: [course.kinds[0], course.kinds[0]] },
    { ...course, kinds: [{ ...course.kinds[0], lines: [{ from: 3, to: 1, lift: lift('Планка') }] }] },
    {
      ...course,
      kinds: [
        {
          ...course.kinds[0],
          lines: [{ from: 1, to: 1, lift: { ...lift('Бег'), stages: [{ sec: -5 }] } }],
        },
      ],
    },
  ])
    assert.throws(() => checked({ course: broken }))
})
