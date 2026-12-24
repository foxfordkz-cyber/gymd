// The plan by weeks and the coach change the same trainings: a lighter week or a pause lies over the week
// that the plan has come to, whichever of them was there first.
import assert from 'node:assert/strict'
import test from 'node:test'
import { onCourse, refit, weekLog, weekOn } from '../src/course.js'
import { endOn, goalDay, lastAgain, putCourse, stateOf, suggestDays, toWeek } from '../src/coursePlan.js'
import { readCourse } from '../src/courseText.js'
import { REASONS } from '../src/courseTalk.js'
import { untilIn } from '../src/courseWords.js'
import { days, shift } from '../src/day.js'
import { restAnswer } from '../src/offers.js'
import { exercises } from '../src/parts.js'
import { wanted } from '../src/reminders.js'
import { plannedOn, weekPatch } from '../src/schedule.js'
import { endEase, takeBack } from '../src/undo.js'
import { goals as checked } from '../server/shared.js'
import { gains, people, told } from './made-up/eightWeeks.mjs'
import { weeksShown } from './plans/weeksShown.mjs'

const today = '2026-12-21' // Monday
const read = readCourse(weeksShown.find((p) => p.id === 'ru-three-days').text, today)
const lift = (name, sets = 4, reps = 10) => ({ name, sets, reps })
const base = {
  week: [
    { name: 'Верх', lifts: [lift('Жим лёжа')] },
    null,
    { name: 'Ноги', lifts: [lift('Приседания')] },
    null,
    { name: 'Всё тело', lifts: [lift('Тяга верхнего блока')] },
    null,
    null,
  ],
  weekSince: '2026-12-01',
  perWeek: 3,
}
// What the server keeps of the goals after a change, as in a real save.
const saved = (goals, patch) => JSON.parse(JSON.stringify(checked({ ...goals, ...patch })))
const withCourse = (goals) =>
  saved(goals, putCourse(goals, read, { weeks: read.weeks, days: suggestDays(read, goals) }, today))
const at = (goals, items, date) => onCourse(goals, weekLog(goals, items, date), date)
const trained = (...dates) =>
  dates.map((date, i) => ({ id: 't' + i, type: 'workouts', date, name: 'Приседания', kg: 40 }))
const felt = (date, answers) => ({ id: 'f' + date, type: 'feeling', date, ...answers })
const everyTime = (weeks) =>
  trained(
    ...Array.from({ length: weeks }, (_, n) => [0, 2, 4].map((d) => shift(today, n * 7 + d))).flat(),
  )
const names = (day) => day?.lifts.map((l) => l.name) ?? null
const numbers = (goals, items, date) =>
  weekLog(goals, items, date).map(({ week, why }) => (why ? `${week} ${why}` : String(week)))

const light = { since: '2026-12-22', until: '2026-12-28', light: true }
const knee = { since: '2026-12-22', until: '2026-12-28', places: ['knee'] }

test('the plan first and the lighter week second, or the other way round, give the same trainings', () => {
  for (const ease of [light, knee, { ...light, places: ['knee'] }]) {
    const planFirst = saved(withCourse(saved({}, base)), { ease })
    const easeFirst = withCourse(saved(base, { ease }))
    assert.deepEqual(planFirst, easeFirst)
    const items = everyTime(4)
    for (const date of days(today, 28)) {
      const [a, b] = [planFirst, easeFirst].map((goals) => plannedOn(at(goals, items, date), date))
      assert.deepEqual(a, b, date)
    }
    assert.deepEqual(numbers(planFirst, items, '2027-01-18'), numbers(easeFirst, items, '2027-01-18'))
  }
})

test('a lighter week halves the sets and leaves the treadmill and the stretches of the week', () => {
  const plain = withCourse(base)
  const goals = saved(plain, { ease: light })
  const wednesday = '2026-12-23'
  const [before, after] = [plain, goals].map((g) => plannedOn(at(g, [], wednesday), wednesday))
  assert.deepEqual(
    after.lifts.filter((l) => l.part),
    before.lifts.filter((l) => l.part),
  )
  assert.ok(after.lifts.some((l) => l.stages) && after.lifts.some((l) => l.moves))
  assert.deepEqual(
    [before, after].map((day) => exercises(day.lifts)[0].sets),
    [4, 2],
  )
  // Before the pause and after it nothing is changed.
  for (const date of [today, '2026-12-30'])
    assert.deepEqual(plannedOn(at(goals, [], date), date), plannedOn(at(plain, [], date), date))
})

test('a sore knee takes the treadmill of the plan out, the exercises for the arms and the stretches stay', () => {
  const plain = withCourse(base)
  const items = [felt(today, { pain: 'knee' })]
  const goals = at(plain, items, today)
  const answer = restAnswer({ items, goals, today })
  assert.equal(answer.step.kind, 'ease')
  assert.ok(answer.step.turn.names.includes('Беговая дорожка'), answer.step.turn.names.join())
  const paused = at(saved(plain, { ease: answer.step.ease }), items, today)
  const monday = plannedOn(paused, today)
  assert.ok(names(plannedOn(goals, today)).includes('Беговая дорожка'))
  assert.equal(
    monday.lifts.some((l) => l.part === 'cardio'),
    false,
  )
  assert.ok(names(monday).includes('Жим лёжа') && names(monday).includes('Растяжка'))
  // Taken back with one tap, the treadmill is there again and the plan has its weeks.
  const back = saved(paused, { ease: endEase(answer.step.ease, today) })
  assert.deepEqual(plannedOn(at(back, items, today), today), plannedOn(goals, today))
  assert.deepEqual(back.course, plain.course)
})

test('only the treadmill in the plan and a sore knee: a pause is offered, not a run', () => {
  const goals = at(withCourse({}), [], today)
  const { step } = restAnswer({ items: [felt(today, { pain: 'knee' })], goals, today })
  assert.equal(step.kind, 'ease')
  assert.equal(step.turn.to, 0)
  assert.equal(plannedOn({ ...goals, ease: step.ease }, today), null)
  assert.equal(wanted('training', { ...goals, ease: step.ease }, { workouts: [] }, today), false)
  assert.equal(wanted('training', goals, { workouts: [] }, today), true)
})

test('a pause of a week holds the plan once, on whatever day it begins', () => {
  const plain = withCourse(base)
  const items = everyTime(5)
  const end = shift(today, 34)
  assert.deepEqual(numbers(plain, items, end), ['1', '2', '3', '4', '4'])
  for (let day = 1; day <= 14; day++) {
    const since = shift(today, day)
    const goals = { ...plain, ease: { since, until: shift(since, 6), light: true } }
    const log = numbers(goals, items, end)
    assert.equal(log.filter((row) => row.endsWith('light')).length, 1, since + ' ' + log)
    assert.equal(log.at(-1), '4', since)
    // Nothing grows on a day of the pause.
    for (const date of days(since, 7))
      assert.ok(
        weekOn(at(goals, items, date).course, date) <=
          weekOn(at(goals, items, shift(since, -1)).course, shift(since, -1)),
        date,
      )
  }
  // The first week cannot come before itself: a pause over the whole of it holds the second one.
  const first = { ...plain, ease: { since: today, until: shift(today, 6), light: true } }
  assert.deepEqual(numbers(first, items, shift(today, 14)), ['1', '1 light', '2'])
  assert.ok(REASONS.light && REASONS.pain && REASONS.missed)
})

test('a log that goes on without the older records is the same as the whole one', () => {
  const plain = withCourse(base)
  const items = everyTime(6)
  for (let day = 1; day <= 14; day++) {
    const since = shift(today, day)
    const goals = { ...plain, ease: { since, until: shift(since, 6), light: true } }
    const whole = weekLog(goals, items, shift(today, 34))
    for (const [n, row] of whole.entries()) {
      const recent = items.filter((e) => e.date >= row.from)
      const next = weekLog(goals, recent, shift(today, 34), row)
      assert.deepEqual([...whole.slice(0, n), ...next], whole, `${since} ${row.from}`)
    }
  }
})

test('a pause is no missed week, and one taken back at once changes nothing', () => {
  const plain = withCourse(base)
  const none = trained('2026-12-21')
  assert.deepEqual(numbers(plain, none, '2026-12-28'), ['1', '1 missed'])
  assert.deepEqual(numbers({ ...plain, ease: knee }, none, '2026-12-28'), ['1', '1 pain'])
  const taken = { ...plain, ease: endEase({ ...light, since: today }, today) }
  assert.deepEqual(numbers(taken, everyTime(2), '2026-12-28'), ['1', '2'])
})

test('while the pause is on the page says that the next week stays, and moves the end', () => {
  const plain = withCourse(base)
  const now = '2026-12-23'
  const free = stateOf(at(plain, everyTime(1), now), everyTime(1), now)
  const goals = at({ ...plain, ease: light }, everyTime(1), now)
  const held = stateOf(goals, everyTime(1), now)
  assert.equal(free.stays, null)
  assert.equal(held.stays, 'light')
  assert.equal(held.end, shift(free.end, 7))
  // The person may still go on by a tap, the pause stays in the plan.
  const next = toWeek(goals.course, 2, now)
  assert.equal(weekOn(next, now), 2)
  assert.equal(exercises(plannedOn({ ...goals, course: next }, now).lifts)[0].sets, 2)
})

test('the coach moves a training and it is taken back: every kind has its days again', () => {
  const plain = withCourse(base)
  const { week } = plain
  const moved = [week[0], null, null, week[2], week[4], null, null]
  const save = (goals, next, since) => ({
    ...goals,
    ...weekPatch(goals, next, today),
    ...(since && { weekSince: since }),
    course: refit(goals.course, goals.week, next),
  })
  const after = saved(save(plain, moved), {})
  const kindDays = (goals) => goals.course.kinds.map((kind) => kind.days)
  assert.deepEqual(kindDays(plain), [[2], [0], [4]])
  assert.deepEqual(kindDays(after), [[3], [0], [4]])
  let back
  takeBack({ kind: 'week', week, since: plain.weekSince }, after, today, {
    saveWeek: (next, since) => (back = saved(save(after, next, since), {})),
  })
  assert.deepEqual(back, plain)
})

test('the coach leaves the numbers and the days of the plan by weeks to the plan', () => {
  const course = (kinds) => ({ since: gains.weekSince, week: 1, weeks: 52, kinds })
  const bench = told(people.same).step
  assert.equal(bench.name, 'Жим лёжа')
  const own = {
    name: 'А',
    days: [1, 5],
    lines: [{ from: 1, to: 52, lift: gains.week[1].lifts.find((l) => l.name === 'Жим лёжа') }],
  }
  const owned = told({ ...people.same, goals: { ...gains, course: course([own]) } }).step
  assert.notEqual(owned.name, 'Жим лёжа')
  // Fewer days would leave a kind of day without any.
  const missed = { ...people.same, weeks: people.same.weeks.map((w) => ({ ...w, train: [1] })) }
  assert.equal(told(missed).step.turn.of, 'days')
  const kinds = [1, 3, 5].map((d) => ({
    name: String(d),
    days: [d],
    lines: [
      { from: 1, to: 52, lift: { name: 'Кардио', sets: 1, reps: 1, part: 'cardio', minutes: 20 } },
    ],
  }))
  const kept = told({ ...missed, goals: { ...gains, course: course(kinds) } }).step
  assert.notEqual(kept.turn?.of, 'days')
})

test('the plan and the goal end on the same day', () => {
  // The words of a pasted plan and the names on the buttons mean one date.
  for (const [words, date] of [
    ['до нового года', '2027-01-01'],
    ['до марта', '2027-03-01'],
    ['до мая', '2027-05-01'],
    ['до лета', '2027-06-01'],
    ['до осени', '2027-09-01'],
    ['мамырға дейін', '2027-05-01'],
  ])
    assert.equal(untilIn('План ' + words, today), date, words)
  // The last week comes again until the day of the goal, the first four stay what they were.
  const plain = withCourse(base)
  const may = '2027-05-01'
  const course = checked({ course: endOn(plain.course, may, today) }).course
  assert.deepEqual([course.weeks, course.until], [19, may])
  const items = everyTime(19)
  const goals = { ...plain, course }
  for (const n of [0, 1, 2, 3]) {
    const day = shift(today, 7 * n + 2)
    assert.deepEqual(plannedOn(at(goals, items, day), day), plannedOn(at(plain, items, day), day))
  }
  const last = '2027-04-30'
  const state = stateOf(at(goals, items, last), items, last)
  assert.deepEqual([state.week, state.weeks, state.over, state.end], [19, 19, false, may])
  assert.deepEqual(plannedOn(at(goals, items, last), last), plannedOn(at(plain, items, last), last))
  assert.equal(stateOf(at(goals, items, '2027-05-02'), items, '2027-05-02').over, true)
  // A goal that is nearer than the end of the plan ends it earlier.
  assert.deepEqual(endOn(plain.course, '2027-01-03', today), { ...plain.course, until: '2027-01-03' })
  // The goal was moved while the plan was in its third week.
  const later = '2027-01-06'
  const moved = endOn(at(goals, items, later).course, '2027-06-01', later)
  assert.equal(stateOf(at({ ...plain, course: moved }, items, later), items, later).end, '2027-06-01')
  assert.equal(moved.weeks, 24)
  assert.equal('until' in lastAgain(course, today), false)
  // A day that is over, too near or more than a year away is no end for a plan, and no goal is none.
  assert.equal(goalDay({ until: may }, today), may)
  for (const until of [undefined, '2026-12-20', '2026-12-24', '2028-05-01'])
    assert.equal(goalDay({ until }, today), null, until)
})
