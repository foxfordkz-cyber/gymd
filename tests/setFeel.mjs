// How hard a set was: what a mark may be, what the next training makes of it and who else reads it.
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  effort,
  guessAfter,
  lighterKg,
  passed,
  setMark,
  stepMark,
  tapMark,
  typeOut,
  withMarks,
} from '../src/feel.js'
import { fromPlan, strengthProgress, targets } from '../src/lifting.js'
import { daySummary, openWork, trainingDays } from '../src/gym.js'
import { tooMuch } from '../src/offers.js'
import { catalog } from '../src/catalog.js'
import { coach } from '../src/coach.js'
import { allEasy, mustRest, tiredNow } from '../src/wellbeing.js'
import { entryData } from '../server/shared.js'
import { diaryOf, gains, people } from './made-up/eightWeeks.mjs'

const today = '2026-12-23'
const set = (kg, reps, feel) => ({ kg, reps, done: true, ...(feel && { feel }) })
// "8 of 12", and `none` for a set that was begun and gave nothing.
const failed = (kg, reps, aim) => ({ kg, reps, done: true, feel: 'failed', aim })
const none = (kg, aim) => ({ kg, reps: null, done: false, feel: 'failed', aim })
const on = (date, name, ...setsData) => ({ id: date + name, date, type: 'workouts', name, setsData })
const bench = (date, ...sets) => on(date, 'Жим лёжа', ...sets)
const next = (items, count = 3, careful = false) =>
  targets(items, today, items[0].name, count, undefined, careful)
const numbers = (rows) => rows.map(({ suggestion }) => suggestion && [suggestion.kg, suggestion.reps])

test('all sets easy: one step more after one training, and the reason is said', () => {
  const easy = [set(60, 8, 'easy'), set(60, 8, 'easy'), set(60, 7, 'easy')]
  const rows = next([bench('2026-12-20', ...easy)])
  assert.deepEqual(numbers(rows), [
    [60, 9],
    [60, 9],
    [60, 8],
  ])
  assert.equal(rows[0].by, 'more')
  assert.match(rows[0].reason, /легко/)
  // A time grows by its own step.
  const plank = on('2026-12-20', 'Планка', set(0, 40, 'easy'))
  assert.deepEqual(numbers(next([plank], 1)), [[0, 45]])
  // One set without a mark, or one that was not easy, is not "all easy".
  for (const last of [set(60, 7), set(60, 7, 'right')])
    assert.deepEqual(numbers(next([bench('2026-12-20', easy[0], easy[1], last)])), [
      [60, 8],
      [60, 8],
      [60, 7],
    ])
})

test('right: as without marks, one more only after two equal trainings', () => {
  const sets = (feel) => [set(60, 8, feel), set(60, 8, feel)]
  const one = [bench('2026-12-20', ...sets('right'))]
  const two = [...one, bench('2026-12-16', ...sets('right'))]
  const plain = [bench('2026-12-20', ...sets()), bench('2026-12-16', ...sets())]
  assert.deepEqual(numbers(next(one, 2)), [
    [60, 8],
    [60, 8],
  ])
  assert.deepEqual(numbers(next(two, 2)), numbers(next(plain, 2)))
  assert.deepEqual(numbers(next(two, 2)), [
    [60, 9],
    [60, 9],
  ])
  assert.equal(next(two, 2)[0].by, undefined)
})

test('hard: the same again, also after two equal trainings', () => {
  const sets = [set(60, 8, 'right'), set(60, 8, 'hard')]
  const rows = next([bench('2026-12-20', ...sets), bench('2026-12-16', ...sets)], 2)
  assert.deepEqual(numbers(rows), [
    [60, 8],
    [60, 8],
  ])
  assert.equal(rows[0].by, 'same')
  assert.match(rows[0].reason, /тяжело/)
})

test('one hard set, above all the last one, does not hold back: from half of the sets on it does', () => {
  const two = (...feels) =>
    ['2026-12-20', '2026-12-16'].map((date) => bench(date, ...feels.map((feel) => set(60, 8, feel))))
  const more = Array(4).fill([60, 9])
  const same = Array(4).fill([60, 8])
  const right = 'right'
  assert.deepEqual(numbers(next(two(...Array(4)), 4)), more)
  assert.deepEqual(numbers(next(two(right, right, right, 'hard'), 4)), more)
  assert.deepEqual(numbers(next(two(undefined, undefined, undefined, 'hard'), 4)), more)
  assert.deepEqual(numbers(next(two(right, right, 'hard', 'hard'), 4)), same)
  // Sets without a mark count as sets, a row that was never begun does not.
  assert.deepEqual(numbers(next(two(undefined, undefined, 'hard', 'hard'), 4)), same)
  const open = { kg: null, reps: null, done: false }
  const [last, before] = two('hard')
  last.setsData.push(open, open)
  assert.equal(next([last, before], 1)[0].by, 'same')
})

test('an honest «Тяжело» on the last set: everybody grows as without marks', () => {
  // The last completed set of every exercise of three sets or more.
  const honest = (item) => {
    const done = item.setsData?.filter((s) => s.done).length
    if (item.type !== 'workouts' || !(done > 2)) return item
    const last = item.setsData.findLastIndex((s) => s.done)
    return { ...item, setsData: item.setsData.map((s, i) => (i === last ? { ...s, feel: 'hard' } : s)) }
  }
  let marked = 0
  let raises = 0
  for (const [who, person] of Object.entries(people)) {
    const plain = diaryOf(person)
    const items = plain.map(honest)
    marked += items.flatMap((e) => e.setsData ?? []).filter((s) => s.feel).length
    const names = new Set(plain.filter((e) => e.type === 'workouts').map((e) => e.name))
    for (const name of names)
      for (const date of ['2026-11-20', '2026-12-05', '2026-12-21'])
        assert.deepEqual(targets(items, date, name, 4), targets(plain, date, name, 4), who + ' ' + name)
    for (const [start, day] of [
      ['2026-11-30', '2026-12-07'],
      ['2026-12-07', '2026-12-14'],
      ['2026-12-14', '2026-12-21'],
    ]) {
      const answer = coach(plain, person.goals, start, day)
      assert.deepEqual(coach(items, person.goals, start, day), answer, who + ' ' + start)
      if (answer?.step?.raises) raises++
    }
  }
  assert.ok(marked > 50 && raises > 0, JSON.stringify({ marked, raises }))
})

test('did not work out once: as many sets, fewer repetitions, never more', () => {
  const before = bench('2026-12-16', set(60, 12), set(60, 12), set(60, 12))
  const last = bench('2026-12-20', set(60, 12, 'right'), failed(60, 10, 12), failed(60, 8, 12))
  const rows = next([last, before])
  assert.deepEqual(numbers(rows), [
    [60, 12],
    [60, 10],
    [60, 8],
  ])
  assert.equal(rows[0].by, 'less')
  // The first set went well, so a longer rest is named too.
  assert.match(rows[0].reason, /Отдыхай/)
  const first = next([bench('2026-12-20', failed(60, 8, 12), failed(60, 8, 12))], 2)
  assert.doesNotMatch(first[0].reason, /Отдыхай/)
})

test('a set that gave nothing does not come back with the old number', () => {
  const before = bench('2026-12-16', set(60, 12), set(60, 12), set(60, 12), set(60, 12))
  const last = bench('2026-12-20', set(60, 12, 'hard'), failed(60, 8, 12), none(60, 12), {
    ...{ kg: null, reps: null, done: false },
  })
  const rows = next([last, before], 4)
  assert.deepEqual(numbers(rows), [
    [60, 12],
    [60, 8],
    [60, 8],
    // Not reached last time: not more than what was possible then.
    [60, 8],
  ])
  assert.equal(rows.length, 4)
  // Nothing at all worked out: two thirds of what was planned.
  assert.deepEqual(numbers(next([bench('2026-12-20', none(60, 12))], 1)), [[60, 8]])
  assert.deepEqual(numbers(next([on('2026-12-20', 'Планка', none(0, 40))], 1)), [[0, 25]])
  assert.deepEqual(numbers(next([bench('2026-12-20', none(60, 1))], 1)), [[60, 1]])
})

test('did not work out twice in a row: an easier step', () => {
  const twice = (name, kg) => [
    on('2026-12-20', name, set(kg, 12), failed(kg, 8, 12)),
    on('2026-12-16', name, set(kg, 12), failed(kg, 9, 12)),
  ]
  const rows = next(twice('Жим лёжа', 60), 2)
  assert.deepEqual(numbers(rows), [
    [55, 12],
    [55, 8],
  ])
  assert.equal(rows[0].by, 'easier')
  // Without a weight two repetitions are kept in reserve.
  assert.deepEqual(numbers(next(twice('Отжимания', 0), 2)), [
    [0, 10],
    [0, 6],
  ])
  // A good training in between begins the count again.
  const [last, first] = twice('Жим лёжа', 60)
  const good = bench('2026-12-18', set(60, 12, 'right'), set(60, 12, 'right'))
  assert.equal(next([last, good, { ...first, date: '2026-12-14' }], 2)[0].by, 'less')
  // A saved plan without a single set is no training and does not.
  const blank = bench('2026-12-18', { kg: null, reps: null, done: false })
  assert.equal(next([last, blank, first], 2)[0].by, 'easier')
})

test('a lighter weight does not take the repetitions away too', () => {
  // Nothing comes out at all, five trainings long: the weight falls, not both.
  let items = []
  const asked = []
  let aims = [[80, 12]]
  for (const date of ['2026-12-04', '2026-12-08', '2026-12-12', '2026-12-16', '2026-12-20']) {
    const [[kg, aim]] = aims
    items = [bench(date, none(kg, aim)), ...items]
    aims = numbers(next(items, 1))
    asked.push(aims[0])
  }
  assert.deepEqual(asked, [
    [80, 8],
    [75, 5],
    [70, 5],
    [65, 5],
    [60, 5],
  ])
  // Who plans three heavy ones is not asked for five.
  const heavy = ['2026-12-20', '2026-12-16'].map((date) => bench(date, failed(100, 1, 3)))
  assert.deepEqual(numbers(next(heavy, 1)), [[95, 3]])
  // The offer for the plan does the same.
  const twice = ['2026-12-18', '2026-12-21'].map((date) => bench(date, none(80, 5)))
  const [offer] = accept('Жим лёжа', { sets: 3, reps: 5, kg: 80 }, twice)
  assert.deepEqual([offer.kg, offer.reps], [75, 5])
})

test('the easier weight is a real one and at least a step below', () => {
  assert.equal(lighterKg('Жим лёжа', 60), 55)
  assert.equal(lighterKg('Жим лёжа', 62.5), 57.5)
  assert.equal(lighterKg('Махи в стороны', 10), 8)
  assert.equal(lighterKg('Жим ногами', 100), 95)
  assert.equal(lighterKg('Жим лёжа', 2.5), 0)
  for (let kg = 1; kg < 200; kg += 1.25) assert.ok(lighterKg('Своё упражнение', kg) < kg)
})

test('while the body asks for rest nothing becomes more, less stays less', () => {
  const easy = bench('2026-12-20', set(60, 8, 'easy'))
  const [row] = next([easy], 1, true)
  assert.deepEqual([row.suggestion, row.by], [{ kg: 60, reps: 8 }, 'rest'])
  const equal = [bench('2026-12-20', set(60, 8)), bench('2026-12-16', set(60, 8))]
  assert.deepEqual(numbers(next(equal, 1, true)), [[60, 8]])
  assert.deepEqual(numbers(next([bench('2026-12-20', failed(60, 8, 12))], 1, true)), [[60, 8]])
  // Neither does the weight of the plan.
  const plan = { name: 'Жим лёжа', sets: 1, reps: 6, kg: 62.5 }
  const guide = next([easy], 1, true)
  assert.equal(fromPlan(guide, [easy], today, 'Жим лёжа', plan, true), guide)
  assert.deepEqual(numbers(fromPlan(guide, [easy], today, 'Жим лёжа', plan)), [[62.5, 6]])
})

test('a new weight of the plan that did not go is not asked for again', () => {
  const plan = { name: 'Жим лёжа', sets: 1, reps: 6, kg: 62.5 }
  const tried = [bench('2026-12-20', none(62.5, 6)), bench('2026-12-16', set(60, 8))]
  const guide = next(tried, 1)
  assert.deepEqual(numbers(fromPlan(guide, tried, today, 'Жим лёжа', plan)), [[62.5, 4]])
})

test('the heavier weight of the plan waits after a set that did not work out', () => {
  const plan = { name: 'Жим лёжа', sets: 3, reps: 12, kg: 80 }
  const asked = (...items) => fromPlan(next(items), items, today, 'Жим лёжа', plan)
  const last = bench('2026-12-21', set(60, 12), failed(60, 8, 12), failed(60, 6, 12))
  const once = asked(last)
  assert.deepEqual(numbers(once), [
    [60, 12],
    [60, 8],
    [60, 6],
  ])
  assert.match(once[0].reason, /повторов меньше/)
  const twice = asked(last, bench('2026-12-18', set(60, 12), failed(60, 8, 12), failed(60, 8, 12)))
  assert.ok(twice.every(({ suggestion }) => suggestion.kg === 55))
  // Otherwise the plan goes first, and then no sentence about the last training stands above its numbers.
  for (const feel of ['easy', 'right', 'hard']) {
    const rows = asked(bench('2026-12-21', set(60, 12, feel), set(60, 12, feel), set(60, 12, feel)))
    assert.deepEqual(numbers(rows), Array(3).fill([80, 12]))
    assert.ok(rows.every(({ by }) => !by))
  }
})

test('a set that gave nothing is over but not done', () => {
  assert.deepEqual([set(60, 8), none(60, 12), { done: false }].map(passed), [true, true, false])
  const row = on(today, 'Жим лёжа', set(60, 12), none(60, 12))
  assert.equal(openWork([row], ['Жим лёжа']).open, undefined)
  assert.equal(daySummary([row], today).sets, 1)
  const nothing = on(today, 'Жим лёжа', none(60, 12))
  assert.equal(trainingDays([nothing]).size, 0)
  assert.deepEqual(strengthProgress([nothing], 'Жим лёжа').sessions, [])
})

test('the server keeps a mark that makes sense and refuses the others', () => {
  const saved = (row) => entryData({ type: 'workouts', name: 'Жим лёжа', setsData: [row] }).setsData[0]
  const plain = { kg: 60, reps: 8, done: true }
  // An old record is stored letter by letter as before.
  assert.equal(JSON.stringify(saved(plain)), JSON.stringify(plain))
  assert.equal(JSON.stringify(saved({ ...plain, feel: null })), JSON.stringify(plain))
  for (const feel of ['easy', 'right', 'hard']) assert.deepEqual(saved({ ...plain, feel }).feel, feel)
  assert.deepEqual(saved(failed(60, 8, 12)), failed(60, 8, 12))
  assert.deepEqual(saved(none(60, 12)), none(60, 12))
  for (const row of [
    { ...plain, feel: 'awful' },
    { ...plain, feel: 7 },
    { ...plain, feel: ['easy'] },
    { ...plain, done: false, feel: 'hard' },
    { ...plain, feel: 'hard', aim: 12 },
    { ...plain, aim: 12 },
    { ...plain, feel: 'failed' },
    failed(60, 12, 12),
    failed(60, 8, 12.5),
    failed(60, 8, 20000),
    { ...none(60, 12), reps: 8 },
    none(60, 0),
  ])
    assert.throws(() => saved(row), /отметку подхода/, JSON.stringify(row))
})

test('a page from before the marks keeps them, the new one takes them back', () => {
  const previous = [set(60, 12, 'hard'), failed(60, 8, 12), none(60, 12)]
  const old = previous.map(({ kg, reps, done }) => ({ kg, reps, done }))
  assert.deepEqual(withMarks(old, previous), previous)
  // Another number stays marked as long as the mark can be true.
  const typed = old.map((row, i) => (i < 2 ? { ...row, reps: row.reps + 1 } : row))
  assert.deepEqual(
    withMarks(typed, previous).map(({ feel, aim }) => [feel, aim]),
    [
      ['hard', undefined],
      ['failed', 12],
      ['failed', 12],
    ],
  )
  const all = withMarks([old[0], { ...old[1], reps: 12 }, { ...old[0], reps: 12 }], previous)
  assert.deepEqual(
    all.map((row) => row.feel),
    ['hard', undefined, undefined],
  )
  assert.equal(withMarks([{ ...old[0], done: false }], previous)[0].feel, undefined)
  // The new page names every set, `null` is "no mark".
  const taken = old.map((row) => ({ ...row, feel: null }))
  assert.deepEqual(withMarks(taken, previous), taken)
  // A set that was added has nothing to keep.
  assert.deepEqual(withMarks([...old, old[0]], previous)[3], old[0])
  assert.deepEqual(withMarks(old, undefined), old)
})

test('setMark reads only what can be true', () => {
  assert.equal(setMark(set(60, 8, 'easy')), 'easy')
  assert.equal(setMark(set(60, 8)), null)
  assert.equal(setMark({ ...set(60, 8, 'hard'), done: false }), null)
  assert.equal(setMark(failed(60, 8, 12)), 'failed')
  assert.equal(setMark({ ...failed(60, 8, 12), aim: undefined }), null)
  assert.equal(setMark(set(60, 8, 'toString')), null)
  assert.equal(setMark(set(60, 8, ['easy'])), null)
})

test('a tap marks a set, another one changes it, the same one takes it back', () => {
  const done = set(60, 12)
  const clear = { ...done, feel: null, aim: null }
  const hard = tapMark(done, 'hard', 12)
  assert.equal(setMark(hard), 'hard')
  assert.equal(setMark(tapMark(hard, 'easy', 12)), 'easy')
  assert.deepEqual(tapMark(hard, 'hard', 12), clear)

  // «Не вышло» begins one below the plan and goes down to 8 of 12.
  let row = tapMark(done, 'failed', 12)
  assert.deepEqual([row.reps, row.aim, row.done], [11, 12, true])
  for (let i = 0; i < 3; i++) row = stepMark(row, -1)
  assert.deepEqual([row.reps, row.aim, setMark(row)], [8, 12, 'failed'])
  // Taken back or changed, the set has its number again.
  assert.deepEqual(tapMark(row, 'failed', 12), clear)
  assert.deepEqual(tapMark(row, 'hard', 12), { ...clear, feel: 'hard' })
  // Down to nothing the set is not done, one step up it is again. Never up to the plan.
  for (let i = 0; i < 20; i++) row = stepMark(row, -1)
  assert.deepEqual([row.reps, row.done, setMark(row)], [null, false, 'failed'])
  assert.deepEqual([stepMark(row, 1).reps, stepMark(row, 1).done], [1, true])
  for (let i = 0; i < 20; i++) row = stepMark(row, 1)
  assert.equal(row.reps, 11)
  // A number of its own is what came out: it stays, also above the plan and without any plan.
  const typed = (reps, plan, timed) => {
    const { reps: did, aim } = tapMark(set(60, reps), 'failed', plan, timed)
    return [did, aim]
  }
  assert.deepEqual(typed(8, 12), [8, 12])
  assert.deepEqual(typed(11, 10), [11, 12])
  assert.deepEqual(typed(14, 12), [14, 15])
  assert.deepEqual(typed(8, 0), [8, 9])
  assert.deepEqual(typed(47, 40, true), [47, 50])
  assert.deepEqual(typed(10000, 12), [9999, 10000])
  assert.equal(setMark(tapMark(set(60, 1), 'failed', 1)), 'failed')
})

test('a number typed into a set that did not work out is what came out', () => {
  // The fields hold text, an empty one shows a grey 0.
  const zero = { ...none(60, 12), kg: '60', reps: '', kept: 12 }
  const five = typeOut(zero, { reps: '5' })
  assert.deepEqual([five.reps, five.done, five.aim, five.feel], ['5', true, 12, 'failed'])
  assert.equal(setMark({ ...five, reps: 5 }), 'failed')
  // Typed is typed: another mark does not bring the old number back.
  assert.equal(tapMark({ ...five, reps: 5 }, 'hard', 12).reps, 5)
  // Deleted, or a typed 0, is nothing done again. The mark can be true all the time.
  for (const reps of ['', '0', ' '])
    assert.deepEqual([typeOut(five, { reps }).reps, typeOut(five, { reps }).done], ['', false])
  // As much as was planned did work out, then a tap marks it like any other set.
  const all = { ...typeOut(five, { reps: '12' }), reps: 12 }
  assert.equal(setMark(all), null)
  assert.deepEqual([tapMark(all, 'failed', 12).reps, tapMark(all, 'failed', 12).aim], [11, 12])
  // Another weight changes the weight, and sets without this mark stay as they were.
  assert.deepEqual(typeOut(zero, { kg: '55' }), { ...zero, kg: '55' })
  const plain = { kg: '60', reps: '8', done: true, feel: 'hard' }
  assert.deepEqual(typeOut(plain, { reps: '' }), { ...plain, reps: '' })
})

test('a mark of a set that was opened again changes without inventing a number', () => {
  const stored = failed(60, 8, 12)
  assert.deepEqual(tapMark(stored, 'failed', 12), { ...set(60, 8), feel: null, aim: null })
  assert.deepEqual(tapMark(stored, 'hard', 12), { ...set(60, 8), feel: 'hard', aim: null })
  assert.deepEqual(tapMark(none(60, 12), 'failed', 12).done, false)
  assert.deepEqual(tapMark(none(60, 12), 'hard', 12), { ...set(60, 12), feel: 'hard', aim: null })
})

test('a time goes in its own steps', () => {
  let row = tapMark(set(0, 40), 'failed', 40, true)
  assert.equal(row.reps, 35)
  assert.equal(stepMark(row, 1, true).reps, 35)
  for (let i = 0; i < 7; i++) row = stepMark(row, -1, true)
  assert.deepEqual([row.reps, row.done], [null, false])
  assert.equal(stepMark(row, 1, true).reps, 5)
  // Stopped early by the clock: the time that was held stays.
  assert.equal(tapMark(set(0, 23), 'failed', 40, true).reps, 23)
})

test('the marks answer how the training went', () => {
  const rows = (...feels) => [on(today, 'Жим лёжа', ...feels.map((feel) => set(60, 8, feel)))]
  assert.equal(guessAfter(rows()), null)
  assert.equal(guessAfter(rows(undefined, undefined)), null)
  assert.equal(guessAfter(rows('easy', 'easy', 'right')), 'easy')
  assert.equal(guessAfter(rows('easy', 'right', 'hard')), 'right')
  // Half of the sets are enough for "hard", "easy" needs more than half.
  assert.equal(guessAfter(rows('easy', 'hard')), 'hard')
  assert.equal(guessAfter(rows('easy', 'right')), 'right')
  assert.equal(guessAfter(rows('right', 'right', 'right', 'hard')), 'right')
  // Shares of all sets, not of the marked ones.
  assert.equal(guessAfter(rows('easy', 'easy', undefined, undefined)), 'right')
  assert.equal(guessAfter(rows('hard', 'right', undefined, undefined)), 'right')
  assert.equal(guessAfter(rows('right', 'hard', 'hard')), 'hard')
  assert.equal(guessAfter([on(today, 'Жим лёжа', set(60, 8, 'hard'), none(60, 8))]), 'hard')
  // Fewer than half of the sets do not speak for the others, in one exercise or in several.
  assert.equal(guessAfter(rows('hard', undefined)), 'hard')
  assert.equal(guessAfter(rows('hard', undefined, undefined)), null)
  assert.equal(guessAfter([...rows('hard', 'hard'), ...rows(...Array(3))]), null)
})

test('one marked set does not make a whole training hard or easy', () => {
  const empty = ['2026-12-21', '2026-12-22'].map((date) => ({
    ...{ id: 'f' + date, type: 'feeling', date },
    morning: 'empty',
  }))
  const day = (date, ...feels) => [
    bench(date, ...feels.map((feel) => set(60, 8, feel))),
    on(date, 'Приседания', ...Array(4).fill(set(80, 8))),
  ]
  assert.equal(tiredNow([...empty, ...day('2026-12-21', 'hard')], null, today), null)
  // An exercise without a single mark counts too.
  assert.equal(tiredNow([...empty, ...day('2026-12-21', 'hard', 'hard')], null, today), null)
  assert.equal(
    tiredNow([...empty, ...day('2026-12-21', ...Array(4).fill('hard'))], null, today)?.times,
    3,
  )
  const three = (n) =>
    ['2026-12-17', '2026-12-19', '2026-12-21'].flatMap((date) => day(date, ...Array(n).fill('easy')))
  assert.equal(allEasy(three(1), today), false)
  // Beside four sets without a mark: half of all sets is not enough for "easy", more than half is.
  assert.equal(allEasy(three(4), today), false)
  assert.equal(allEasy(three(5), today), true)
})

test('the coach takes the answer from the marks when nobody tapped one', () => {
  const day = (date, feel) => bench(date, set(60, 8, feel), set(60, 8, feel))
  const feeling = (date, answers) => ({ id: 'f' + date, type: 'feeling', date, ...answers })
  const easy = ['2026-12-17', '2026-12-19', '2026-12-21'].map((date) => day(date, 'easy'))
  assert.equal(allEasy(easy, today), true)
  // What the person says goes before the marks, also "no answer".
  assert.equal(allEasy([...easy, feeling('2026-12-21', { after: 'hard' })], today), false)
  assert.equal(allEasy([...easy, feeling('2026-12-21', { after: 'skip' })], today), false)
  const tired = [
    feeling('2026-12-20', { morning: 'empty' }),
    day('2026-12-21', 'hard'),
    feeling('2026-12-22', { morning: 'empty' }),
  ]
  assert.equal(tiredNow(tired, null, today)?.times, 3)
  assert.equal(mustRest(tired, null, today), true)
  // Hard sets alone are normal training.
  const hard = ['2026-12-17', '2026-12-19', '2026-12-21'].map((date) => day(date, 'hard'))
  assert.equal(tiredNow(hard, null, today), null)
})

test('effort: the share of easy, hard and failed sets over the last trainings', () => {
  const items = [
    bench('2026-12-01', set(60, 8, 'hard')),
    bench('2026-12-10', set(60, 8, 'easy'), set(60, 8, 'easy')),
    bench('2026-12-14', set(60, 8, 'right'), set(60, 8)),
    on('2026-12-14', 'Приседания', set(80, 8, 'hard')),
    bench('2026-12-18', set(60, 12, 'hard'), failed(60, 8, 12), none(60, 12)),
    bench('2026-12-30', set(60, 8, 'easy')),
  ]
  const {
    trainings,
    sets,
    marked,
    easy,
    right,
    hard,
    failed: stopped,
  } = effort(items, 'жим лежа', today)
  assert.deepEqual([trainings, sets, marked], [3, 7, 6])
  // Of all sets: the one without a mark counts too.
  assert.deepEqual([easy, right, hard, stopped], [2 / 7, 1 / 7, 1 / 7, 2 / 7])
  assert.equal(effort(items, 'Жим лёжа', today).failedInRow, 1)
  assert.deepEqual(effort(items, 'Жим лёжа', today).last, {
    date: '2026-12-18',
    did: 0,
    aim: 12,
    kg: 60,
  })
  assert.equal(effort(items, 'Жим лёжа', today, 4).trainings, 4)
  // Without marks nothing is said, and never a division by zero.
  const plain = effort([bench('2026-12-18', set(60, 8))], 'Жим лёжа', today)
  assert.deepEqual([plain.trainings, plain.marked, plain.easy, plain.hard], [1, 0, 0, 0])
  assert.equal(effort([], 'Жим лёжа', today), null)
})

// The plan of the made-up person: bench press 4 × 8.
const facts = (items, goals = gains) => ({ items, known: items, goals, today, end: '2026-12-22' })
const stuck = (...dates) => dates.map((date) => bench(date, set(60, 8), failed(60, 5, 8)))

test('the plan gets easier after two trainings, never after one, never during a pause', () => {
  assert.equal(tooMuch(facts(stuck('2026-12-21'))), null)
  const items = stuck('2026-12-18', '2026-12-21')
  const { verdict, step } = tooMuch(facts(items))
  assert.match(verdict, /«Жим лёжа»: две тренировки подряд вышло не всё, в последний раз 5 из 8/)
  const [before] = gains.week.filter(Boolean).flatMap((day) => day.lifts)
  const lifts = step.week
    .filter(Boolean)
    .flatMap((day) => day.lifts.filter((l) => l.name === before.name))
  assert.ok(lifts.length > 0)
  for (const lift of lifts) assert.deepEqual([lift.sets, lift.reps, lift.kg], [before.sets, 5, 55])
  assert.equal(step.raises, undefined)
  // The person decides: the plan of the diary is still the old one.
  assert.equal(gains.week.filter(Boolean)[0].lifts[0].reps, 8)
  const pain = { id: 'p', type: 'feeling', date: '2026-12-22', pain: 'knee' }
  assert.equal(tooMuch(facts([...items, pain])), null)
})

test('without a weight the easier step is an easier movement', () => {
  const week = [
    { name: 'Верх', lifts: [{ name: 'Подтягивания', sets: 3, reps: 8 }] },
    ...Array(6).fill(null),
  ]
  const pull = (date) => on(date, 'Подтягивания', set(0, 6), failed(0, 4, 8))
  const { step } = tooMuch(facts([pull('2026-12-18'), pull('2026-12-21')], { ...gains, week }))
  assert.equal(step.week[0].lifts[0].name, 'Австралийские подтягивания')
  assert.deepEqual(
    [step.turn.from.name, step.turn.to.name],
    ['Подтягивания', 'Австралийские подтягивания'],
  )
})

// The plan of one exercise after its offers were accepted as long as there are any, ten times at the most.
function accept(name, plan, items) {
  let goals = { ...gains, week: [{ name: 'День', lifts: [{ name, ...plan }] }, ...Array(6).fill(null)] }
  const offers = []
  for (let i = 0; i < 10; i++) {
    const step = tooMuch(facts(items, goals))?.step
    if (!step) break
    goals = { ...goals, week: step.week }
    offers.push(step.week[0].lifts[0])
  }
  return offers
}

test('an accepted offer does not come again before the next training, for every exercise', () => {
  let some = 0
  for (const { name, timed } of catalog)
    for (const kg of [0, 2, 2.5, 60])
      for (const did of [0, 1, 8, 11]) {
        const sec = timed && { sec: true }
        const last = did ? failed(kg, did, 12) : none(kg, 12)
        const items = ['2026-12-18', '2026-12-21'].map((date) => ({
          ...on(date, name, set(kg, 12), last),
          ...sec,
        }))
        for (const weight of kg ? [{}, { kg }] : [{}]) {
          const plan = { sets: 3, reps: 12, ...weight, ...sec }
          const offers = accept(name, plan, items)
          const what = [name, kg, did, JSON.stringify(offers)].join(' ')
          assert.ok(offers.length < 2, what)
          for (const lift of offers) {
            some++
            assert.equal(lift.sets, 3, what)
            assert.ok(lift.reps >= did, what)
            // Another movement, a weight that can be put on, or fewer repetitions.
            const lighter = lift.kg > 0 && lift.kg < kg
            assert.ok(lift.name !== name || lighter || lift.reps < 12, what)
            assert.ok(lift.kg === undefined || lift.kg > 0, what)
          }
        }
      }
  assert.ok(some > 500, String(some))
})

test('a plan that is really too heavy becomes easier with every two trainings until it works', () => {
  // The person does what is possible today and taps «Не вышло» whenever that is less than asked for: by the
  // grey numbers, or by the plan with `stubborn`.
  const train = (name, plan, able, stubborn) => {
    let lift = { name, sets: 3, ...plan }
    let items = []
    let asked = []
    for (let i = 0; i < 40; i++) {
      const date = new Date(Date.parse('2026-01-05') + i * 3 * 864e5).toISOString().slice(0, 10)
      const guide = fromPlan(targets(items, date, name, 3), items, date, name, lift)
      const own = { kg: lift.kg ?? 0, reps: lift.reps }
      asked = guide.map(({ suggestion }) => (stubborn ? own : (suggestion ?? own)))
      const sets = asked.map(({ kg, reps }) => {
        const did = Math.min(reps, able(kg))
        return did === reps ? set(kg, reps) : did ? failed(kg, did, reps) : none(kg, reps)
      })
      items = [...items, on(date, name, ...sets)]
      const goals = { ...gains, week: [{ name: 'День', lifts: [lift] }, ...Array(6).fill(null)] }
      const step = tooMuch({ items, known: items, goals, today: date, end: date })?.step
      if (step) lift = step.week[0].lifts[0]
      if (lift.name !== name) break
    }
    return { lift, asked }
  }
  for (const stubborn of [false, true]) {
    const bar = train('Жим лёжа', { reps: 12, kg: 80 }, (kg) => (kg > 60 ? 0 : 12), stubborn)
    assert.ok(bar.lift.kg <= 60, JSON.stringify(bar))
    assert.ok(bar.asked.every(({ kg }) => kg <= 60))
    const knees = train('Отжимания с колен', { reps: 20 }, () => 5, stubborn)
    // One more is the usual next try.
    assert.ok(
      knees.asked.every(({ reps }) => reps <= 6 && reps >= 3),
      JSON.stringify(knees),
    )
    // Not a single one: another movement, although one repetition is the least a plan can hold.
    const pull = train('Подтягивания', { reps: 1 }, () => 0, stubborn)
    assert.equal(pull.lift.name, 'Австралийские подтягивания')
  }
  assert.equal(train('Отжимания с колен', { reps: 20 }, () => 5, true).lift.reps, 5)
})

test('the coach says it for the week and gives nothing heavier to a hard exercise', () => {
  const mark = (feel) => (e) =>
    e.type === 'workouts' && e.name === 'Жим лёжа'
      ? {
          ...e,
          setsData: e.setsData.map((s) =>
            feel === 'failed' ? { ...s, feel, aim: s.reps + 4 } : { ...s, feel },
          ),
        }
      : e
  const start = '2026-12-14'
  const of = (feel) =>
    coach(diaryOf(people.same).map(mark(feel)), people.same.goals, start, '2026-12-21')
  assert.match(of('right').step.text, /«Жим лёжа»: вес больше/)
  assert.equal(of('right').step.raises, true)
  assert.ok(!(of('hard').step.raises && of('hard').step.name === 'Жим лёжа'), of('hard').step.text)
  const less = of('failed')
  assert.match(less.verdict, /«Жим лёжа»: две тренировки подряд вышло не всё/)
  assert.ok(!less.step.raises)
})
