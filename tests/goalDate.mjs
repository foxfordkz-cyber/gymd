import assert from 'node:assert/strict'
import test from 'node:test'
import { coach, coachWeek, wayToSummer } from '../src/coach.js'
import { days, shift } from '../src/day.js'
import * as deadline from '../src/deadline.js'
import { changeGoals } from '../src/goalChanges.js'
import { bodyOf, formula, minimumWeight, norm, paces, visibleGoals } from '../src/norms.js'
import { reaches } from '../src/questions.js'
import { standing } from '../src/standing.js'
import { assessment } from '../src/weight.js'
import { weekStory } from '../src/weekStory.js'

const { between, dayName, fastest, namedDates, paceFor, plan, planOn, soonest } = deadline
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

// The weight by a rule of its own, with a weigh-in every day and all food written down unless `kcal` is
// null.
const path = (kg, to, kcal = null) =>
  diary(start, today, to, (i, date) => kg(i) - planOn(start, date), kcal)
const refuse = (items, goals, on) => {
  const { proposal, end } = assessment(items, goals, on)
  return proposal
    ? set(goals, { decision: { accept: false, end, kcal: proposal.kcal } }, items, on)
    : goals
}

test('who loses faster than the limit is never asked to hurry', () => {
  // 1.1 % a week with all food written down: the coach asks to slow down. At 0.9 % it is not sure yet, the
  // limit of this plan is 0.86 %.
  const on = '2027-01-28'
  for (const share of [0.011, 0.009]) {
    const fast = path((i) => 70 * (1 - share) ** (i / 7), on, 1530)
    const goals = refuse(fast, start, on)
    const answer = coach(fast, goals, '2027-01-18', on)
    if (share > 0.01) assert.equal(answer.topic, 'fast')
    assert.doesNotMatch(answer.verdict, /спокойно/)
    const at = standing(fast, goals, on)
    assert.deepEqual([at.state, at.offer], ['ahead', null])
  }
  // The same without food: only the scales speak.
  const alone = path((i) => 70 * (1 - 0.009) ** (i / 7), on)
  assert.deepEqual(standing(alone, start, on).offer, null)
  // Water leaves in the first week, then the plan is kept.
  for (let n = 14; n <= 35; n++) {
    const day = shift(today, n)
    const water = path((i) => 70 - 1.5 * Math.min(1, i / 7) - (0.45 * Math.max(0, i - 7)) / 7, day)
    const { offer } = standing(water, start, day)
    if (offer?.until < may)
      assert.notEqual(reaches(wayToSummer(water, start, day)), 'fast', `${day}: ${offer.until}`)
  }
})

test('an earlier day waits until the coach has stopped asking to slow down', () => {
  // The coach keeps its answer for a week, while the last days are calm already.
  const slowly = set(start, { until: '2027-08-01' }, [weigh(today, 70)])
  const items = (on) => path((i) => 70 - 2.5 * Math.min(1, i / 28) - (0.2 * Math.max(0, i - 28)) / 7, on)
  for (let n = 28; n < 50; n++) {
    const on = shift(today, n)
    if (coach(items(on), slowly, coachWeek(on, 20), on).topic === 'fast')
      assert.equal(standing(items(on), slowly, on).offer, null, on)
  }
  const later = standing(items('2027-02-25'), slowly, '2027-02-25')
  assert.equal(later.state, 'ahead')
  assert.ok(later.offer.until < slowly.until)
})

test('a new date is never faster than the plan, and the form takes it', () => {
  const ahead = path((i) => 70 - 1.4 * Math.min(1, i / 14) - (0.4 * i) / 7, '2027-02-20')
  const { state, offer } = standing(ahead, start, '2027-02-20')
  assert.equal(state, 'ahead')
  assert.ok(offer.until < may && offer.pace <= start.pace, `${offer.pace} of ${start.pace}`)
  // Without trainings the lowest norm allows less than the usual limit. She stands still for weeks.
  const idle = { week: Array(7).fill(null) }
  const body = { ...her, trainings: 0 }
  const until = soonest(body, 63, today)
  const goals = set(idle, { about: { ...about, aim: 'lose' }, weight: 63, until, kcal: 1434 }, [
    weigh(today, 70),
  ])
  let seen = 0
  for (let n = 14; n < 140; n += 3) {
    const on = shift(today, n)
    for (const stop of [0.3, 0.6]) {
      const items = path((i) => 70 - (stop * i) / 14, on)
      const at = standing(items, goals, on)
      if (!at.offer) continue
      seen++
      const kg = items.at(-1).kg
      assert.ok(plan(bodyOf(goals, kg, on), 63, on, at.offer.until).ok, `${on}: ${at.offer.until}`)
      assert.ok(at.offer.pace <= goals.pace)
      assert.equal(set(goals, at.offer, items, on).until, at.offer.until)
    }
  }
  assert.ok(seen > 10)
})

test('without food in the diary the scales tell the pace of the new date', () => {
  // 0.25 kg a week from 70 to 63 kg take 28 weeks, until 8 July.
  let goals = start
  const moves = []
  for (let n = 14; n < 120; n++) {
    const on = shift(today, n)
    const items = path((i) => 70 - (0.25 * i) / 7, on)
    const { offer } = standing(items, goals, on)
    if (!offer) continue
    moves.push(offer.until)
    goals = set(goals, offer, items, on)
  }
  assert.equal(moves.length, 1, moves.join(', '))
  near(between('2027-07-08', moves[0]), 0, 31)
})

test('the server takes only a date and a pace that the form could have sent', () => {
  const items = [weigh(today, 70)]
  for (const patch of [
    { until: '2026-12-25', weight: 68.5, pace: 0.7 },
    { until: '2026-12-25', weight: 69.5, pace: 0.7 },
    { until: may, pace: [0.5745] },
    { until: may, pace: '0.5745' },
  ])
    assert.throws(() => set(start, patch, items), /дат/, JSON.stringify(patch))
  // By May she would need less than the lowest norm of a person without trainings.
  const idle = { week: Array(7).fill(null), about: { ...about, aim: 'lose' }, kcal: 1434 }
  assert.throws(() => set(idle, { weight: 63, until: may, pace: 0.5745 }, items), /дат/)
  // One light morning below the goal: the page counts from the weight of several days, and may go on.
  const near = [63.6, 63.5, 63.6, 63.4, 62].map((kg, i) => weigh(shift('2027-05-03', i - 4), kg))
  const { state, offer } = standing(near, start, '2027-05-03')
  assert.equal(state, 'over')
  assert.equal(set(start, offer, near, '2027-05-03').until, offer.until)
  // The page may still have the day before.
  const first = soonest(her, 63, today)
  const pace = plan(her, 63, today, first).pace
  assert.equal(set(start, { until: first, pace }, items, '2026-12-25').until, first)
})

test('who weighs too little is not offered a goal that is still too low', () => {
  const he = { sex: 'm', age: 22, height: 180, kg: 57, trainings: 3 }
  const she = { sex: 'f', age: 21, height: 165, kg: 47, trainings: 3 }
  assert.equal(plan(he, 66, today, '2027-03-01').weight, null)
  assert.equal(plan(she, 54, today, '2027-03-01').weight, null)
  const { weight } = plan({ ...he, kg: 58 }, 65, today, may)
  assert.ok(weight >= minimumWeight(180), String(weight))
})

test('a day more than eleven months away is named with its year', () => {
  assert.equal(dayName(may, today), '1 мая')
  assert.equal(dayName('2028-05-01', today), '1 мая 2028')
  // The day also ends sentences, so it must not bring a full stop of its own.
  for (const date of ['2028-01-01', '2028-05-20', '2028-09-30', '2029-12-31'])
    assert.match(dayName(date, today), /^\d+ [а-я]+ \d{4}$/)
  const far = set(start, { until: '2028-05-01', weight: 56 }, [weigh(today, 70)])
  const items = diary(far, today, '2027-01-28', undefined, null)
  const { signs } = coach(items, far, '2027-01-18', '2027-01-28')
  assert.match(JSON.stringify(signs), /56\u00a0кг к 1 мая 2028/)
})

test('the helper says the truth about a kept weight and about the lowest norm', () => {
  // The page says that the weight has moved away, so the helper cannot say that it is at the goal.
  const kept = set({ about, week }, { weight: 70, until: may }, [weigh(today, 70)])
  const on = shift(today, 39)
  const away = days(today, 40).map((date, i) => weigh(date, i > 15 ? 71.8 : 70))
  assert.equal(standing(away, kept, on).state, 'out')
  assert.equal(reaches(wayToSummer(away, kept, on)), 'out')
  const calm = days(today, 40).map((date) => weigh(date, 70))
  assert.equal(reaches(wayToSummer(calm, kept, on)), 'there')
  // Three trainings become none and the norm falls to the lowest. The weight goes on moving.
  const idle = { week: Array(7).fill(null) }
  const day = '2027-01-21'
  const items = path((i) => 70 - (0.3 * i) / 7, day)
  const less = set(start, { ...idle, kcal: formula({ ...start, ...idle }, 69, day).least }, items, day)
  assert.equal(assessment(items, less, day).limited, true)
  assert.notEqual(reaches(wayToSummer(items, less, day)), 'flat')
  // Without a date there is nothing to compare the scales with, and nobody says that the weight stands.
  const free = { ...less, until: null }
  assert.equal(reaches(wayToSummer(items, free, day)), 'least')
})

test('the day itself is the day of the goal, the next one is behind', () => {
  const at = (on, off = 1.5) => {
    const items = diary(start, '2027-03-01', on, () => off)
    return standing(items, start, on)
  }
  assert.equal(at('2027-04-30').state === 'over', false)
  assert.equal(at(may).state, 'today')
  assert.ok(at(may).offer.until > may)
  assert.equal(at('2027-05-02').state, 'over')
  assert.equal(at(may, -1).state, 'there')
  assert.equal(standing([weigh('2027-04-01', 66)], start, may).state, 'today')
  const kept = set({ about, week }, { weight: 70, until: may }, [weigh(today, 70)])
  assert.equal(standing([weigh(may, 70)], kept, may).state, 'today')
})
