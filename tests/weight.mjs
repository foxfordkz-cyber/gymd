import test from 'node:test'
import assert from 'node:assert/strict'
import { assessment, decide, foodDay } from '../src/weight.js'
import { changeGoals } from '../src/goalChanges.js'
import { formula, norm, visibleGoals } from '../src/norms.js'
import { shift, iso } from '../src/day.js'
import { sandbox } from '../src/api.js'
import { errors, simulate } from './weightSimulation.js'

const today = '2026-12-23'
const goals = {
  about: { born: 1996, height: 180, sex: 'm', aim: 'lose' },
  weight: 70,
  pace: 0.5,
  kcal: 2500,
  perWeek: 3,
  weightSince: shift(today, -56),
}
function diary(rate = 0, intake = 2500, count = 56) {
  return Array.from({ length: count }, (_, i) => {
    const date = shift(today, i - count)
    return [
      { date, type: 'weight', kg: 80 + ((i - count) * rate) / 7 },
      ...['a', 'b', 'c'].map((meal) => ({ date, meal, type: 'meals', kcal: intake / 3 })),
    ]
  }).flat()
}
const gain = { ...goals, weight: 90, pace: 0.25, about: { ...goals.about, aim: 'gain' } }

test('twenty exercises or warm-up and cardio still make one training per day', () => {
  for (const lifts of [
    Array.from({ length: 20 }, (_, i) => ({ name: 'Движение ' + i, sets: 3, reps: 8 })),
    [
      { part: 'warm', minutes: 10 },
      { part: 'cardio', minutes: 30 },
    ],
  ]) {
    const week = [null, { lifts }, null, { lifts }, null, { lifts }, null]
    assert.deepEqual(formula({ ...gain, perWeek: 5, week }, 72, today), formula(gain, 72, today))
  }
})

test('bodyweight best sets count repetitions and seconds, never minutes or plans', () => {
  for (const name of ['Отжимания', 'Планка']) {
    const items = diary(0.08)
    for (const ago of [24, 4]) {
      const date = shift(today, -ago)
      items.push(
        { date, type: 'workouts', name: 'Разминка', minutes: 10 },
        { date, type: 'workouts', name: 'Кардио', minutes: 30 },
        {
          date,
          type: 'workouts',
          name,
          setsData: [
            { kg: 0, reps: name === 'Планка' ? 45 : 12, done: true },
            { kg: 0, reps: 100, done: false },
          ],
        },
      )
    }
    const a = assessment(items, gain, today)
    assert.equal(a.stalled, true)
    assert.equal(a.proposal, undefined)
    assert.equal(a.weeks.at(-1).trained, 1)
    items.at(-1).setsData[0].reps++
    assert.equal(assessment(items, gain, today).stalled, false)
    items.at(-1).setsData[0].kg = 5
    assert.equal(assessment(items, gain, today).stalled, false)
  }
})

test('water at any phase cancels across two cycles and does not trigger cuts by default', () => {
  for (const shiftDays of [0, 7, 14, 21]) {
    const items = diary(-0.4, 2500)
    for (let i = 0; i < 56; i++)
      items[4 * i].kg += 2 * Math.max(0, Math.sin(((i + shiftDays) * Math.PI) / 14))
    for (const cycle of [true, false]) {
      const a = assessment(items, { ...goals, about: { ...goals.about, cycle } }, today)
      assert.ok(Math.abs(a.rate + 0.4) < 0.01)
      assert.equal(a.proposal, undefined)
    }
  }
})

test('a rise and fall on top of a planned loss is not an early calorie signal', () => {
  for (const amplitude of [1, 1.5, 2])
    for (const phase of [0, 7, 14, 21]) {
      const items = diary(-0.4, 2500)
      for (let i = 0; i < 56; i++) {
        items[4 * i].kg += amplitude * Math.max(0, Math.sin(((i + phase) * Math.PI) / 14))
        if (i % 7 === 6) {
          const a = assessment(items.slice(0, 4 * (i + 1)), goals, shift(today, i - 55))
          assert.equal(a.proposal, undefined, [amplitude, phase, i].join('/'))
        }
      }
    }
})

test('a floor decision stays visible after a water bounce and never quotes a lower target', () => {
  const items = diary(0, 1800)
  const g = { ...goals, kcal: 1850 }
  const a = assessment(items, g, today)
  const saved = { ...g, ...decide(items, g, today, { end: a.end, kcal: a.n.rest, accept: true }) }
  items.push({ type: 'weight', date: today, kg: 81 })
  const shown = visibleGoals(saved, 81, today)
  assert.equal(shown.kcal, a.n.rest + 10)
  const b = assessment(items, shown, today)
  assert.equal(b.limited, true)
  assert.equal(b.checkFood, true)
  assert.equal(b.proposal, undefined)
  assert.equal(visibleGoals({ ...saved, review: null }, 81, today).kcal, null)
})

test('a repeatable loss at the floor replaces the requested pace, a plateau gives no date', () => {
  const kcal = formula(goals, 80, today).rest
  const a = assessment(diary(-0.24, kcal), { ...goals, kcal }, today)
  assert.equal(a.limited, true)
  assert.ok(Math.abs(a.feasible + 0.24) < 0.01)
  assert.equal(a.eta, shift(today, 293))
  assert.equal(a.checkFood, false)
  assert.equal(a.proposal, undefined)
  const b = assessment(diary(0, kcal), { ...goals, kcal }, today)
  assert.equal(b.feasible, 0)
  assert.equal(b.eta, undefined)
  assert.equal(b.checkFood, true)
})

test('food gaps have no calories in the mean, with an explicit override either way', () => {
  const one = [{ kcal: 600 }]
  assert.equal(foodDay(one, null, 1700), null)
  assert.equal(foodDay(one, true, 1700), 600)
  assert.equal(foodDay([], true, 1700), null)
  const full = Array(3).fill(one[0])
  assert.equal(foodDay(full, false, 1700), null)
  assert.equal(foodDay(full, null, 1700), 1800)
  assert.equal(foodDay(Array(3).fill({ meal: 'Обед', kcal: 600 }), null, 1700), null)
  const items = diary(0, 2500, 14)
  items.splice(-3, 2)
  const a = assessment(items, goals, today)
  assert.equal(a.intake, 2500)
  assert.equal(a.weeks.at(-1).foodDays, 6)
  assert.equal(
    assessment(items, { ...goals, foodDays: { [shift(today, -1)]: true } }, today).weeks.at(-1).foodDays,
    7,
  )
})

test('two observed weeks, water spike, a gap and a sparse scale', () => {
  const items = diary(-0.3, 2200, 14)
  items.at(-4).kg += 1.3
  const a = assessment(items, goals, today)
  assert.ok(Math.abs(a.trend + 0.3) < 0.001)
  assert.equal(a.rapid, false)
  assert.equal(a.proposal.kcal, 2350)
  const onPace = diary(-0.4, 2200, 14)
  onPace.at(-4).kg += 1.3
  assert.equal(assessment(onPace, goals, today).proposal, undefined)
  const sparse = items.filter((e) => e.type !== 'weight' || e.date >= shift(today, -2))
  assert.equal(assessment(sparse, goals, today).needWeight, 4)
  assert.equal(assessment(items.slice(12), goals, today).trust, undefined)
  const paused = simulate('pause', 8)
  assert.equal(paused.spend, paused.n.keep)
  assert.equal(paused.proposal, undefined)
  assert.equal(paused.needFood, 10)
  assert.equal(paused.needWeight, 6)
})

test('learning approaches synthetic expenditure, including after illness and a switch', () => {
  for (const kind of ['loss', 'gain', 'missing', 'illness', 'switch']) {
    const [two, four, eight] = errors(kind)
    assert.ok(eight < two && eight < 120 && four < 350, kind + ' ' + [two, four, eight])
  }
  assert.ok(simulate('loss', 2).trust < simulate('loss', 8).trust)
  assert.ok(simulate('switch', 8).rate > 0)
  assert.ok(simulate('switch', 4).rate < 0)
})

test('loss and gain proposals need an explicit decision, are bounded and can be refused', () => {
  for (const [g, kcal] of [
    [goals, 2350],
    [gain, 2650],
  ]) {
    const items = diary()
    const { proposal, end } = assessment(items, g, today)
    assert.equal(proposal.kcal, kcal)
    for (const accept of [true, false]) {
      const decision = { end, kcal, accept }
      const saved = { ...g, ...decide(items, g, today, decision) }
      assert.equal(saved.kcal, accept ? kcal : 2500)
      assert.equal(saved.review.accepted, accept)
      assert.equal(assessment(items, saved, shift(today, 6)).proposal, undefined)
      assert.throws(() => decide(items, saved, today, decision))
      assert.throws(() => decide(items, g, today, { ...decision, kcal: 1100 }))
    }
  }
  const low = assessment(diary(0, 1800), { ...goals, kcal: 1850 }, today)
  assert.equal(low.proposal.kcal, low.n.rest)
  const reset = changeGoals(goals, gain, gain, diary(), today)
  assert.equal(reset.weightSince, today)
  assert.equal(assessment(diary(), reset, today).proposal, undefined)
})

test('strength uses comparable completed best sets and counts a training day once', () => {
  for (const [rate, g, load] of [
    [-0.2, goals, 60],
    [0.1, gain, 80],
  ]) {
    const items = diary(rate)
    for (const [ago, kg] of [
      [21, 80],
      [5, load],
    ])
      for (const name of ['Жим лёжа', 'Приседания'])
        items.push({
          date: shift(today, -ago),
          type: 'workouts',
          name,
          setsData: [
            { done: true, kg, reps: 6 },
            { done: false, kg: 150, reps: 10 },
          ],
        })
    const a = assessment(items, g, today)
    assert.equal(a.weeks.at(-1).trained, 1)
    assert.equal(a.losingStrength, rate < 0)
    assert.equal(a.stalled, rate > 0)
    assert.equal(a.proposal, undefined)
  }
})

test('age, low weight, resting energy and rapid loss override any old target', () => {
  const minor = { ...goals, about: { ...goals.about, born: 2010 } }
  assert.equal(visibleGoals(minor, 80, today).kcal, null)
  assert.equal(visibleGoals(minor, 80, today).weight, null)
  assert.equal(assessment(diary(), minor, today).proposal, undefined)
  assert.equal(visibleGoals(goals, 53, today).kcal, null)
  const thin = norm({ kg: 53, age: 35, height: 180, sex: 'm', aim: 'lose', pace: 0.7 })
  assert.equal(thin.keep, thin.kcal)
  const a = assessment(diary(-1.5), goals, today)
  assert.equal(a.rapid, true)
  assert.equal(a.proposal, undefined)
  assert.equal(
    assessment(
      diary(-1.5).filter((r) => r.type === 'weight'),
      {},
      today,
    ).rapid,
    true,
  )
})

test('demo proposal comes from diary data and persists in memory', async () => {
  const { me, api } = sandbox()
  const date = iso()
  const { entries } = await api('history?from=' + shift(date, -62) + '&to=' + date)
  const { proposal, end } = assessment(entries, me.goals, date)
  assert.equal(proposal.kcal, 2050)
  await api('goals', { decision: { accept: true, end, kcal: proposal.kcal } })
  assert.equal(me.goals.kcal, 2050)
  assert.equal(assessment(entries, me.goals, date).proposal, undefined)
})
