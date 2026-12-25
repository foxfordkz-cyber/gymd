// What a person puts off is neither done nor failed, for everybody who reads the plan.
import assert from 'node:assert/strict'
import test from 'node:test'
import { coach } from '../src/coach.js'
import { weekLog } from '../src/course.js'
import { shift } from '../src/day.js'
import { monthDays, sentence } from '../src/dayState.js'
import { changeGoals } from '../src/goalChanges.js'
import { openWork as sameWork } from '../src/gym.js'
import { targets } from '../src/lifting.js'
import { readLong } from '../src/offers.js'
import { petOf } from '../src/pet.js'
import { lineUp, openWork, setAside, withDay, withWaiting } from '../src/putOff.js'
import { training } from '../src/questions.js'
import { agenda, isPutOff, plannedOn } from '../src/schedule.js'
import { weekStory } from '../src/weekStory.js'
import { diaryOf, people } from './made-up/eightWeeks.mjs'
import { dayOf, he } from './made-up/petWeeks.mjs'
import { diary, down, last, she } from './made-up/summer.mjs'

const today = '2026-12-23' // Wednesday
const three = ['Приседания', 'Жим лёжа', 'Планка']
const set = (done = true, more) => ({ kg: 60, reps: 8, done, ...more })
const row = (name, ...setsData) => ({ id: name, type: 'workouts', date: today, name, setsData })
const part = (name) => ({ id: name, type: 'workouts', date: today, name, minutes: 5 })
const day = (entries = [], names = three) => ({ names, entries })
const next = (put, entries = [], names = three) => openWork(entries, lineUp(names, put), put)

test('later: behind the others, the next one comes, and at the end it comes again', () => {
  const put = setAside({}, 'Приседания', 'later', day())
  assert.deepEqual(next(put).todo, ['Жим лёжа', 'Планка', 'Приседания'])
  const two = [row('Жим лёжа', set()), row('Планка', set())]
  assert.equal(next(put, two).next, 'Приседания')
  assert.equal(next(put, [...two, row('Приседания', set())]).next, undefined)
  // Put off once more, it goes behind the one that waits already.
  const both = setAside(put, 'Жим лёжа', 'later', day())
  assert.deepEqual(next(both).todo, ['Планка', 'Приседания', 'Жим лёжа'])
  const again = setAside(both, 'Приседания', 'later', day())
  assert.deepEqual(next(again).todo, ['Планка', 'Жим лёжа', 'Приседания'])
})

test('ticked sets stay, an exercise in the middle waits with them and is opened again', () => {
  const begun = row('Приседания', set(), set(false), set(false))
  assert.equal(next({}, [begun]).open, begun)
  const put = setAside({}, 'Приседания', 'later', day([begun]))
  assert.deepEqual(next(put, [begun]).todo, ['Жим лёжа', 'Планка', 'Приседания'])
  assert.equal(next(put, [begun]).open, undefined)
  const rest = [begun, row('Жим лёжа', set()), row('Планка', set())]
  assert.equal(next(put, rest).open, begun)
  assert.equal(begun.setsData[0].done, true)
})

test('not today: the end of the training can be reached, and one tap takes it back', () => {
  const two = [row('Жим лёжа', set()), row('Планка', set())]
  const put = setAside({}, 'Приседания', 'off', day(two))
  const work = next(put, two)
  assert.deepEqual([work.next, work.todo, work.started], [undefined, [], true])
  assert.deepEqual(put.off, ['Приседания'])
  assert.equal(put.all, undefined)
  assert.equal(next(setAside(put, 'Приседания', null, day(two)), two).next, 'Приседания')
  // With another spelling of the plan and in the middle of its sets it is the same exercise.
  const begun = row('Приседания', set(), set(false))
  const half = setAside({}, 'приседания ', 'off', day([begun, ...two]))
  assert.equal(next(half, [begun, ...two]).next, undefined)
})

test('warm-up, cardio and cool-down are put off in the same way', () => {
  const names = ['Беговая дорожка', 'Жим лёжа', 'Растяжка ног']
  const put = setAside({}, 'Беговая дорожка', 'later', day([], names))
  assert.deepEqual(next(put, [], names).todo, ['Жим лёжа', 'Растяжка ног', 'Беговая дорожка'])
  const off = setAside(put, 'Растяжка ног', 'off', day([], names))
  const done = [row('Жим лёжа', set()), part('Беговая дорожка')]
  assert.equal(next(off, done, names).next, undefined)
})

test('the whole training: before its first set the day is free, after it only the rest is put off', () => {
  const all = setAside({}, null, 'off', day())
  assert.equal(all.all, true)
  assert.deepEqual(lineUp(three, all), [])
  assert.deepEqual(next(setAside(all, null, null, day())).todo, three)
  // An empty record of an exercise that was only opened is no start.
  assert.equal(setAside({}, null, 'off', day([row('Приседания', set(false))])).all, true)
  // The last of the exercises that was put off alone is the whole training too.
  const one = setAside({}, 'Планка', 'off', day([], ['Планка']))
  assert.equal(one.all, true)
  const begun = [row('Приседания', set(), set(false))]
  const rest = setAside({ later: ['Планка'] }, null, 'off', day(begun))
  assert.equal(rest.all, undefined)
  assert.deepEqual([...rest.off].sort(), [...three].sort())
  assert.equal(next(rest, begun).next, undefined)
})

test('without anything put off all stays as it was', () => {
  assert.equal(sameWork, openWork)
  const begun = row('Планка', set(), set(false))
  const work = openWork([begun], three)
  assert.deepEqual(work.left, ['Приседания', 'Жим лёжа'])
  assert.deepEqual([work.open, work.next], [begun, 'Планка'])
  assert.deepEqual(lineUp(three, {}), three)
  for (const goals of [{}, { putOff: {} }, { putOff: { [today]: {} } }])
    assert.equal(isPutOff(goals, today), false)
})

test('the lists of a day go after two weeks, a day without its training is kept for a year', () => {
  const old = {
    [shift(today, -13)]: { off: ['Планка'] },
    [shift(today, -20)]: { off: ['Планка'] },
    [shift(today, -200)]: { all: true },
    [shift(today, -400)]: { all: true },
  }
  const kept = withDay(old, today, { later: ['Планка'] }, today)
  assert.deepEqual(Object.keys(kept).sort(), [shift(today, -200), shift(today, -13), today])
})

test('a choice that waits on the phone stands over the one of the server, for its own day only', () => {
  const goals = {
    kcal: 2000,
    putOff: { [today]: { off: ['Планка'] }, '2026-12-24': { more: ['Планка'] } },
  }
  assert.equal(withWaiting(goals, [{ body: { type: 'meals', date: today } }]), goals)
  const waiting = [{ body: { type: 'putoff', date: today, later: ['Планка'] } }]
  assert.deepEqual(withWaiting(goals, waiting).putOff, {
    [today]: { later: ['Планка'] },
    '2026-12-24': { more: ['Планка'] },
  })
  assert.deepEqual(withWaiting({}, waiting).putOff, { [today]: { later: ['Планка'] } })
})

const lifts = three.map((name) => ({ name, sets: 3, reps: 8 }))
const plan = { name: 'Всё тело', lifts }
// Monday, Wednesday and Friday.
const goals = { week: [plan, null, plan, null, plan, null, null], weekSince: '2026-11-02', perWeek: 3 }
const off = (...dates) => ({
  ...goals,
  putOff: Object.fromEntries(dates.map((d) => [d, { all: true }])),
})

test('the plan: a training put off is not of today, not missed tomorrow, the week stays as it is', () => {
  const put = off(today)
  assert.equal(plannedOn(put, today), null)
  assert.deepEqual(plannedOn(put, shift(today, 7)), plan)
  const monday = [{ ...row('Приседания', set()), date: '2026-12-21' }]
  const now = agenda(put, monday, today, today)
  assert.deepEqual([now.day, now.missed, now.next.date], [null, null, '2026-12-25'])
  // On the free Thursday it does not come up by itself.
  assert.equal(agenda(goals, monday, '2026-12-24', '2026-12-24').missed.date, today)
  assert.equal(agenda(put, monday, '2026-12-24', '2026-12-24').missed, null)
  const { putOff, ...same } = put
  assert.deepEqual(same, goals)
})

test('a training that was cut short stays a training, its rest is not asked for', () => {
  const put = { ...goals, putOff: { [today]: { off: ['Жим лёжа', 'Планка'] } } }
  const items = ['2026-12-21', today].map((date) => ({ ...row('Приседания', set()), date }))
  assert.deepEqual(plannedOn(put, today), plan)
  assert.deepEqual(
    agenda(put, items, '2026-12-24', '2026-12-24'),
    agenda(goals, items, '2026-12-24', '2026-12-24'),
  )
  assert.equal(agenda(put, items, '2026-12-24', '2026-12-24').missed, null)
})

test('the calendar shows no missed training', () => {
  const at = (own) => monthDays([], own, '2026-12-01', '2026-12-24').find((d) => d.date === today)
  assert.equal(at(goals).training, 'missed')
  assert.equal(at(off(today)).training, null)
  assert.doesNotMatch(sentence(at(off(today)), goals, '2026-12-24') ?? '', /пропущ|не отмеч/i)
})

test('the coach: a training put off is none that was missed, nothing gets easier for it', () => {
  for (const [who, person] of Object.entries(people)) {
    const items = diaryOf(person)
    const due = [0, 1, 2, 3, 4, 5, 6]
      .map((n) => shift('2026-12-14', n))
      .filter((date) => plannedOn(person.goals, date))
    if (!due.length) continue
    // The last training of the week is not done, once without a word and once put off.
    const date = due.at(-1)
    const left = items.filter((e) => e.type !== 'workouts' || e.date !== date)
    const own = { ...person.goals, putOff: { [date]: { all: true } } }
    const rest = () => null
    const long = (all) => readLong(left, all, '2026-12-20', '2026-12-21', rest).training
    const [silent, said] = [long(person.goals), long(own)]
    const missed = (t) => t.missed.reduce((sum, n) => sum + n, 0)
    assert.equal(missed(silent) - missed(said), 1, who)
    assert.equal(said.made, silent.made, who)
    const words = JSON.stringify(coach(left, own, '2026-12-14', '2026-12-21'))
    assert.doesNotMatch(words, /пропущ/i, who)
  }
})

test('the card of the coach does not call a training of today what was put off today', () => {
  // She trained once in the week before, today is Monday and has a training.
  const items = diary(she, last(down, { train: [2] }))
  const monday = '2026-12-21'
  const say = (putOff) => coach(items, { ...she, putOff }, '2026-12-14', monday)
  assert.equal(say().step.text, 'Следующая сегодня: «Всё тело и кардио».')
  assert.equal(say().topic, 'training')
  const later = say({ [monday]: { all: true } })
  assert.equal(later.step.text, 'Следующая в среду: «Всё тело и кардио».')
  assert.equal(later.step.date, '2026-12-23')
  // The three others of that week were put off then: nobody says that only one of four was marked.
  const all = ['2026-12-14', '2026-12-18', '2026-12-19'].map((date) => [date, { all: true }])
  assert.notEqual(say(Object.fromEntries(all)).topic, 'training')
})

test('weights: sets that were not reached because of a put-off take nothing away', () => {
  const before = ['2026-12-14', '2026-12-16'].map((date) => ({
    ...row('Приседания', set(), set(), set()),
    id: date,
    date,
  }))
  const begun = row('Приседания', set(), set(false), set(false))
  const kg = (items) => targets(items, '2026-12-25', 'Приседания', 3).map((s) => s.suggestion?.kg)
  for (const [i, own] of kg([...before, begun]).entries()) assert.ok(own >= kg(before)[i], String(i))
  // Nothing was written down for an exercise that never began, so there is nothing to read.
  assert.deepEqual(kg(before), [60, 60, 60])
})

test('the week that is told counts what was done, a day put off is no failure in it', () => {
  const items = [{ ...row('Приседания', set()), date: '2026-12-21' }]
  const story = (own) => weekStory(items, own, '2026-12-21', today)
  assert.deepEqual(story(off(today)), story(goals))
})

test('the pet: a day put off is neither hungry for a training nor fed by one', () => {
  const at = Array.from({ length: 7 }, (_, n) => shift('2026-10-26', n)).findLast((d) =>
    plannedOn(he, d),
  )
  const days = Object.fromEntries(
    [6, 5, 4, 3, 2, 1, 0].map((ago) => [shift(at, -ago), dayOf(he, shift(at, -ago))]),
  )
  const power = (own, trained) =>
    petOf({
      ...{ kind: 'cat', name: 'Мося', born: shift(at, -6), date: at, hour: 22 },
      parents: [
        {
          id: 'he',
          name: 'he',
          me: true,
          goals: own,
          days: { ...days, [at]: { ...days[at], trained } },
        },
      ],
    }).mine.power
  const put = { ...he, putOff: { [at]: { all: true } } }
  assert.ok(power(he, false) < power(he, true))
  assert.ok(power(put, false) > power(he, false))
  // Trained after all, it counts like every training.
  assert.equal(power(put, true), power(he, true))
})

test('a plan by weeks waits for a training that was put off, it does not count as done', () => {
  const course = {
    since: '2026-12-14',
    week: 1,
    weeks: 4,
    kinds: [{ name: 'А', days: [0, 2, 4], lines: [{ from: 1, to: 4, lift: lifts[0] }] }],
  }
  const put = { ...goals, course, putOff: { '2026-12-16': { all: true }, '2026-12-18': { all: true } } }
  const once = [{ ...row('Приседания', set()), date: '2026-12-14' }]
  assert.equal(weekLog(put, once, today).at(-1).week, 1)
  const twice = [...once, { ...row('Приседания', set()), date: '2026-12-16' }]
  assert.equal(weekLog(put, twice, today).at(-1).week, 2)
})

test('the questions about today follow the choice', () => {
  const ask = (put, entries = []) =>
    training({ queue: lineUp(three, put), put, entries, schedule: null, offer: null })
  const put = setAside({}, 'Приседания', 'later', day())
  assert.deepEqual([ask({}).next, ask(put).next], ['Приседания', 'Жим лёжа'])
  const done = [row('Приседания', set())]
  assert.equal(ask(setAside({}, null, 'off', day(done)), done).kind, 'done')
  assert.notEqual(ask({ all: true }).kind, 'today')
})

test('a page that saves the goals neither changes nor forgets what was put off', () => {
  const putOff = { [today]: { later: ['Планка'] } }
  const old = { ...goals, putOff }
  const next = changeGoals(old, { ...goals, kcal: 2100 }, { kcal: 2100 }, [], today)
  assert.deepEqual(next.putOff, putOff)
  const forged = changeGoals(old, { ...old, putOff: {} }, { putOff: {} }, [], today)
  assert.deepEqual(forged.putOff, putOff)
  assert.equal('putOff' in changeGoals(goals, goals, {}, [], today), false)
})
