import assert from 'node:assert/strict'
import test from 'node:test'
import { coach, wayToSummer } from '../src/coach.js'
import { days, shift } from '../src/day.js'
import * as deadline from '../src/deadline.js'
import { changeGoals } from '../src/goalChanges.js'
import { bodyOf, formula, minimumWeight, norm, paces, visibleGoals } from '../src/norms.js'
import { reaches } from '../src/questions.js'
import { standing } from '../src/standing.js'
import { assessment } from '../src/weight.js'
import { weekStory } from '../src/weekStory.js'

const { between, fastest, namedDates, paceFor, plan, planOn, soonest } = deadline
const today = '2026-12-24'
const may = '2027-05-01'
const near = (a, b, by) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b} ± ${by}`)

// She is made up: 160 cm, 70 kg, wants 63 kg by the first of May.
const her = { sex: 'f', age: 21, height: 160, kg: 70, trainings: 3 }
const week = [{ name: 'А', lifts: [] }, null, { name: 'Б', lifts: [] }, null, { name: 'В', lifts: [] }]
const about = { sex: 'f', born: 2005, height: 160 }
const weigh = (date, kg) => ({ id: date, type: 'weight', date, kg })
const set = (old, patch, items, on = today) => changeGoals(old, { ...old, ...patch }, patch, items, on)
const start = set(
  { week: [...week, null, null] },
  { about: { ...about, aim: 'lose' }, weight: 63, until: may, kcal: 1530, protein: 115 },
  [weigh(today, 70)],
)

// A diary with a weigh-in every day, and all food written down unless `kcal` is null. `off` moves the
// weight from the plan.
function diary(goals, from, to, off = () => 0, kcal = goals.kcal) {
  return days(from, between(from, to) + 1).flatMap((date, i) => [
    weigh(
      date,
      Math.round((planOn(goals, date) + off(i, date) + [0.2, -0.2, 0.1, -0.1][i % 4]) * 10) / 10,
    ),
    ...(kcal ? ['Завтрак', 'Обед', 'Ужин'] : []).map((meal, n) => ({
      ...{ id: date + n, type: 'meals', date, meal, name: 'Гречка' },
      ...{ kcal: Math.round(kcal / 3), protein: 38, fat: 15, carbs: 50 },
    })),
  ])
}

test('her example: 128 days, 0.38 kg or 0.6 % a week', () => {
  // By hand: (63/70)^(7/128) = 0.994255, so 0.5745 % a week; 7 kg / (128/7) weeks = 0.383 kg.
  assert.equal(between(today, may), 128)
  const way = plan(her, 63, today, may)
  assert.deepEqual(way, { aim: 'lose', days: 128, pace: 0.5745, ok: true })
  near(7 / (128 / 7), 0.383, 0.001)
  near((100 * 0.383) / 66.5, way.pace, 0.005)
  // At rest 700 + 1000 - 105 - 161 = 1434, times 1.375 is 1970; 0.402 kg a week are 442 kcal a day.
  const n = norm({ ...her, aim: 'lose', pace: way.pace })
  assert.equal(n.kcal, 1530)
  assert.equal(n.limited, false)
  assert.deepEqual(deadline.inWords(70, 'lose', way.pace), { grams: 400, mood: 'спокойно' })
  assert.equal(start.pace, 0.5745)
  near(planOn(start, today), 70, 0.005)
  near(planOn(start, '2027-02-26'), 66.41, 0.01)
  assert.equal(planOn(start, may), 63)
  assert.equal(planOn(start, '2027-06-01'), 63)
})

test('norm, way, story, helper and coach name the same day and weight', () => {
  const on = '2027-01-24'
  const items = diary(start, shift(today, -14), on)
  const at = standing(items, start, on)
  assert.deepEqual([at.until, at.goal, at.state], [may, 63, 'on'])
  near(at.place, at.part, 0.05)
  const way = wayToSummer(items, start, on)
  assert.deepEqual([way.summer, way.goal, way.dated], [may, 63, true])
  assert.deepEqual(way.plan.at(-1), { date: may, kg: 63 })
  assert.equal(way.low, 63)
  assert.ok(['yes', 'maybe'].includes(reaches(way)))
  const told = weekStory(items, start, '2027-01-18', on).weight
  assert.deepEqual([told.until, told.goal], [may, 63])
  const sign = coach(items, start, '2027-01-18', on).signs.find(({ id }) => id === 'weight')
  assert.equal(sign.note, 'в неделю, цель 63\u00a0кг к 1 мая')
  // The norm of the formula still leads to that day a month later.
  assert.equal(formula(start, 68.2, on).limited, false)
  assert.equal(assessment(items, start, on).limited, false)
})

test('a date that is too early gets the nearest day and the possible weight', () => {
  const cases = [
    // She by March: the pace. Without trainings by May: the lowest norm. He by June: the gain.
    [her, 63, '2027-03-01', false, '2027-04-12', 66],
    [{ ...her, trainings: 0 }, 63, may, true, '2027-07-22', 66],
    [
      { sex: 'm', age: 22, height: 180, kg: 72, trainings: 3 },
      80,
      '2027-06-01',
      false,
      '2027-06-27',
      78.5,
    ],
  ]
  for (const [body, goal, until, low, date, kg] of cases) {
    const way = plan(body, goal, today, until)
    assert.deepEqual([way.ok, way.low, way.date, way.weight], [false, low, date, kg])
    // Both ways out work, and nothing nearer does.
    assert.ok(plan(body, goal, today, date).ok)
    assert.ok(!plan(body, goal, today, shift(date, -1)).ok)
    assert.ok(plan(body, kg, today, until).ok)
    assert.ok(!plan(body, kg + (goal < body.kg ? -0.5 : 0.5), today, until).ok)
  }
})

test('a date never leads past the limits of the norm', () => {
  assert.deepEqual(paces, { lose: [0.25, 0.5, 0.7], gain: [0.1, 0.25, 0.4], keep: [0] })
  let seen = 0
  for (const sex of ['m', 'f'])
    for (const age of [18, 35, 70])
      for (const height of [150, 165, 190])
        for (const bmi of [17, 19, 23, 30, 42])
          for (const trainings of [0, 3, 6])
            for (const part of [0.75, 0.9, 1.1]) {
              const kg = Math.round((bmi * height * height) / 1000) / 10
              const goal = Math.round(kg * part * 10) / 10
              if (goal < minimumWeight(height)) continue
              const body = { sex, age, height, kg, trainings }
              const aim = deadline.wayOf(kg, goal)
              const date = soonest(body, goal, today)
              for (const until of [date, '2027-02-01', '2027-06-01', '2028-06-01'].filter(Boolean)) {
                const way = plan(body, goal, today, until)
                if (!way.ok) {
                  assert.ok(until < (way.date ?? '9999'))
                  if (way.weight) assert.ok(plan(body, way.weight, today, until).ok)
                  continue
                }
                seen++
                assert.ok(way.pace <= paces[aim].at(-1))
                for (const now of [kg, goal]) {
                  const n = norm({ ...body, kg: now, aim, pace: way.pace })
                  assert.ok(!n.limited && n.kcal >= n.least)
                }
              }
              // Below the healthy weight there is no way down at all.
              if (bmi === 17 && aim === 'lose') assert.equal(date, null)
            }
  assert.ok(seen > 300, seen + ' ways')
})

test('three dates are offered, not nearer than four weeks', () => {
  const names = (on) => namedDates(on).map(({ by }) => by)
  assert.deepEqual(names('2026-12-24'), ['К марту', 'К маю', 'К лету'])
  assert.deepEqual(names('2027-02-10'), ['К маю', 'К лету', 'К осени'])
  assert.deepEqual(names('2027-08-20'), ['К Новому году', 'К марту', 'К маю'])
  assert.equal(namedDates('2027-08-20')[0].date, '2028-01-01')
})

test('the date is set, changed, moved and deleted', () => {
  const items = [weigh(today, 70)]
  assert.equal(start.until, may)
  assert.equal(start.weightSince, today)
  assert.equal(start.about.aim, 'lose')
  for (const patch of [
    { until: '2027-03-01' },
    { until: today },
    { until: '2031-01-01' },
    { until: may, pace: 0.3 },
    { until: may, pace: 0.9 },
  ])
    assert.throws(() => set(start, patch, items), /дат|Дата/)
  assert.throws(() => set({ about }, { until: may }, items), /желаемый вес/)
  // A date that is moved on the way keeps the way behind it, and the norm.
  const on = '2027-02-20'
  const moved = set(start, { until: '2027-06-01', pace: paceFor(67, 63, 101) }, [weigh(on, 67.4)], on)
  assert.equal(moved.weightSince, today)
  assert.equal(moved.kcal, 1530)
  near(planOn(moved, on), 67, 0.01)
  // A goal from before the start was written down starts on the day it gets a date.
  const old = { ...start, until: null, pace: 0.5, weightSince: undefined }
  assert.equal(set(old, { until: may }, items).weightSince, today)
  // Without a date the goal goes on at the nearest usual pace.
  const free = set(start, { until: null }, items)
  assert.equal(free.until ?? null, null)
  assert.deepEqual([free.pace, free.weight, free.kcal], [0.5, 63, 1530])
  // To keep a weight until a day, and to gain until a day.
  const kept = set({ about, week }, { weight: 70, until: may }, items)
  assert.deepEqual([kept.about.aim, kept.pace, kept.until], ['keep', 0, may])
  const more = set({ about, week }, { weight: 74, until: '2027-06-01' }, items)
  assert.equal(more.about.aim, 'gain')
  near(planOn(more, today), 70, 0.01)
})

test('a page that does not know the date cannot delete it', () => {
  const items = [weigh(today, 70)]
  const old = (patch) => set(start, patch, items, '2026-12-25')
  for (const patch of [
    { water: 2000 },
    { kcal: 1600 },
    { foodDay: { date: today, complete: true } },
    // The whole form of the old page, with a pace of its own.
    { about: { ...about, aim: 'lose' }, weight: 63, pace: 0.5, kcal: 1580 },
  ]) {
    const next = old(patch)
    assert.deepEqual([next.until, next.pace, next.weight], [may, 0.5745, 63])
  }
  // Another weight gets the pace that the date needs.
  const other = old({ weight: 65, pace: 0.25 })
  assert.equal(other.until, may)
  near(planOn(other, '2026-12-25'), 70, 0.01)
  // A weight that is too far by May moves the date to the first day that works.
  const far = old({ weight: 58, pace: 0.7 })
  const body = bodyOf(start, 70, '2026-12-25')
  assert.equal(far.until, soonest(body, 58, '2026-12-25'))
  assert.ok(far.until > may && far.pace <= fastest(body, 58))
  assert.equal(old({ weight: null }).until, may)
})

test('under 18 and below the healthy weight there is no date', () => {
  const items = [weigh(today, 70)]
  const minor = { ...about, born: 2011, aim: 'keep' }
  assert.throws(() => set({ about: minor }, { until: may }, items), /с 18 лет/)
  assert.equal('until' in set(start, { about: minor }, items), false)
  assert.equal(visibleGoals({ ...start, about: minor }, 70, today).until, null)
  assert.throws(() => set({ about, week }, { weight: 46, until: may }, items), /ИМТ 18,5/)
  assert.equal(standing(items, visibleGoals({ ...start, about: minor }, 70, today), today), null)
})

test('one weigh-in never says where a person stands', () => {
  const alone = standing([weigh(today, 70)], start, today)
  assert.deepEqual([alone.state, alone.kg, alone.need], ['none', null, 2])
  const on = '2027-02-20'
  const items = diary(start, today, on)
  const calm = standing(items, start, on)
  // A dinner with much salt: two kilograms more on one morning.
  const salty = standing([...items.slice(0, -4), weigh(on, items.at(-4).kg + 2)], start, on)
  assert.equal(calm.state, 'on')
  assert.equal(salty.state, 'on')
  near(salty.kg, calm.kg, 0.25)
})

test('one bad week offers nothing, three weeks offer one new date and never a lower norm', () => {
  const on = '2027-02-20'
  const since = (n) => shift(on, -n)
  const from = shift(today, -14)
  const late = (n, kg) => diary(start, from, on, (_, date) => (date > since(n) ? kg : 0), null)
  for (const n of [7, 14]) {
    const at = standing(late(n, 1.2), start, on)
    assert.deepEqual([at.state, at.offer], ['near', null])
  }
  const slow = standing(late(28, 1.2), start, on)
  assert.equal(slow.state, 'behind')
  assert.ok(slow.place < slow.part)
  assert.ok(slow.offer.until > may)
  assert.deepEqual(Object.keys(slow.offer), ['until', 'pace'])
  const moved = set(start, slow.offer, late(28, 1.2), on)
  assert.equal(moved.kcal, start.kcal)
  assert.equal(standing(late(28, 1.2), moved, on).offer, null)
  const quick = standing(late(28, -1.2), start, on)
  assert.equal(quick.state, 'ahead')
  assert.ok(quick.offer.until < may && quick.offer.until > on)
  assert.ok(quick.offer.pace <= paces.lose.at(-1))
  // With all food written down the check of the norm asks its own question, so there is no second one.
  // Refused, it leaves room for the date.
  const eaten = diary(start, from, on, (_, date) => (date > since(28) ? 1.2 : 0))
  const { proposal, end } = assessment(eaten, start, on)
  assert.ok(proposal.kcal < start.kcal)
  assert.equal(standing(eaten, start, on).offer, null)
  const refused = set(start, { decision: { accept: false, end, kcal: proposal.kcal } }, eaten, on)
  assert.equal(refused.kcal, start.kcal)
  assert.deepEqual([refused.until, refused.pace], [may, 0.5745])
  assert.ok(standing(eaten, refused, on).offer.until > may)
  // A date almost three years away cannot move past the last day that is accepted.
  const last = shift(today, deadline.LAST)
  const slowly = set(start, { until: last, pace: paceFor(70, 63, deadline.LAST) }, [weigh(today, 70)])
  const far = standing(
    diary(slowly, today, on, () => 1.2, null),
    slowly,
    on,
  )
  assert.deepEqual([far.state, far.offer], ['behind', null])
})

test('a goal that is there, a day that has passed and a weight that is kept', () => {
  const on = '2027-05-03'
  const done = standing(diary(start, '2027-03-01', on), start, on)
  assert.equal(
    standing(
      diary(start, today, '2027-04-30', () => -1),
      start,
      '2027-04-30',
    ).state,
    'there',
  )
  assert.equal(done.kg <= 63.2, true)
  const over = standing(
    diary(start, '2027-03-01', on, () => 1.5),
    start,
    on,
  )
  assert.equal(over.state, 'over')
  assert.ok(over.offer.until > on)
  const kept = set({ about, week }, { weight: 70, until: may }, [weigh(today, 70)])
  const calm = days(today, 40).map((date, i) => weigh(date, 70 + [0.4, -0.3, 0][i % 3]))
  assert.equal(standing(calm, kept, shift(today, 39)).state, 'on')
  const away = calm.map((e, i) => (i > 15 ? { ...e, kg: e.kg + 1.8 } : e))
  assert.equal(standing(away, kept, shift(today, 39)).state, 'out')
  assert.equal(standing(away, kept, shift(today, 25)).state, 'on')
})
