// The weight and the food in the words of the coach: water is no fat, little food is no success, one
// screen says one thing, and a week in bed is nobody's fault. The people are made up.
import test from 'node:test'
import assert from 'node:assert/strict'
import { breakOf } from '../src/breaks.js'
import { run } from '../server/chatTools.js'
import { coach, readWeek } from '../src/coach.js'
import { days, shift } from '../src/day.js'
import { farBelow } from '../src/enough.js'
import { changeGoals } from '../src/goalChanges.js'
import words from '../src/kk.js'
import { calendar } from '../src/kkDates.js'
import { normFacts } from '../src/normFacts.js'
import { translator } from '../src/translate.js'
import { assessment } from '../src/weight.js'
import { diaryOf, eightWeeks, from, gains, loses, people } from './made-up/eightWeeks.mjs'
import { diary, eat, entry, he, start, steady, today } from './made-up/summer.mjs'

const plain = (text) => text?.replaceAll('\u00a0', ' ')
const heard = []
// What the coach says on the Monday after the week `n`, counted from the first one.
const told = (goals, items, n) => {
  const week = shift(from, 7 * n)
  const known = items.filter((e) => e.date < shift(week, 7))
  const answer = coach(known, goals, week, shift(week, 7))
  heard.push([
    answer.verdict,
    answer.note,
    answer.step.text,
    answer.step.button,
    answer.step.habit?.name,
  ])
  heard.push(Object.values(answer.step.answers ?? {}))
  return { ...answer, verdict: plain(answer.verdict), text: plain(answer.step.text) }
}
const weeksOf = (make) => Array.from({ length: 8 }, (_, n) => make(n))
const her = (make) =>
  weeksOf((n) => ({
    ...{ train: [0, 2, 4, 5], food: [1650, 118], sleep: 7.5, steps: 8600, kg: 66 - 0.33 * n },
    ...make(n),
  }))
const him = (make) =>
  weeksOf((n) => ({ train: [1, 3, 5], food: [2620, 132], sleep: 7.6, kg: 74 + 0.18 * n, ...make(n) }))

// Weigh-ins on six of seven mornings: a trend, the water of the first days, salt and noise. `cycle` is the
// height of a wave that comes back every 28 days.
function scales({ kg, trend, water = 0, cycle = 0, days: many, seed }) {
  let state = seed * 7919
  const random = () => (state = (state * 16807) % 2147483647) / 2147483647
  const noise = () => Math.sqrt(-2 * Math.log(random())) * Math.cos(6.283 * random())
  return days(from, many).flatMap((date, i) => {
    const wave = cycle * Math.exp(-((((i + 5 * seed) % 28) - 14) ** 2) / 18)
    const value = kg * (1 + trend / 100) ** (i / 7) - water * (1 - Math.exp(-i / 6)) + wave
    const seen = value + 0.4 * noise() + (random() < 0.07 ? 0.8 : 0)
    return i % 7 === 3 ? [] : [entry('weight', date, { kg: Math.round(seen * 10) / 10 })]
  })
}
const seeds = Array.from({ length: 40 }, (_, i) => i + 1)

// TOO LITTLE FOOD

test('food far below the norm: numbers and a portion, then a doctor and no numbers', () => {
  const items = eightWeeks(
    loses,
    her((n) => ({ food: [1150, 80], kg: 66 - 0.75 * n })),
  )
  const answers = weeksOf((n) => told(loses, items, n))
  assert.ok(answers.every(({ topic }) => topic === 'little'))
  const [first, second, ...later] = answers
  assert.equal(
    first.verdict,
    'Еды намного меньше нормы: в среднем 1 150 ккал вместо 1 660 ккал. Так уходят силы и мышцы, а не только жир.',
  )
  assert.equal(first.step.kind, 'habit')
  assert.match(first.step.habit.name, /^Ещё порция: /)
  // The scales or the strength beside it would look like praise.
  assert.deepEqual([first.signs, second.signs], [[], []])
  const { from: now, to } = first.step.turn
  assert.deepEqual([now % 10, to % 10], [0, 0])
  assert.ok(to - now >= 250 && to <= loses.kcal * 1.05, `${now} ${to}`)
  assert.equal(second.step.kind, 'about')
  for (const { verdict, signs, good, step } of later) {
    assert.equal(
      verdict,
      'Еды уже несколько недель намного меньше нормы: покажи дневник врачу или диетологу, вместе легче понять причину.',
    )
    // Nothing to beat and nothing to be proud of.
    assert.doesNotMatch(verdict, /\d/)
    assert.deepEqual([signs, good, step.turn], [[], undefined, undefined])
  }
  // Another step every week.
  later.slice(1).forEach(({ text }, i) => assert.notEqual(text, later[i].text))
  assert.ok(new Set(later.map(({ text }) => text)).size > 2)
})

test('one week of very little food after good weeks is named at once, whatever the scales say', () => {
  const items = eightWeeks(
    loses,
    her((n) => (n === 7 ? { food: [1150, 80] } : {})),
  )
  assert.notEqual(told(loses, items, 6).topic, 'little')
  const a = told(loses, items, 7)
  assert.deepEqual([a.topic, a.step.kind, a.good], ['little', 'habit', undefined])
  assert.match(a.verdict, /в среднем 1 150 ккал вместо 1 660 ккал/)
})

test('a little below the norm is no alarm, and neither is a norm that has just gone up', () => {
  const most = eightWeeks(
    loses,
    her(() => ({ food: [1420, 110] })),
  )
  for (let n = 0; n < 8; n++) assert.notEqual(told(loses, most, n).topic, 'little')
  const { least } = assessment(most, loses, today).n
  const end = shift(today, -1)
  assert.equal(farBelow(most, loses, least, end), null)
  // 1420 is under 80 % of the new norm, but was eaten under the old one.
  const review = { accepted: true, decided: today, from: loses.kcal, kcal: 1800 }
  assert.equal(farBelow(most, { ...loses, kcal: 1800, review }, least, end), null)
  assert.equal(farBelow(most, { ...loses, kcal: 1800 }, least, end).weeks, 8)
  // Without a norm the lowest one is the measure.
  assert.equal(farBelow(most, { ...loses, kcal: null }, least, end), null)
})

test('a week in bed is no week of little food, a week without records does not end the row', () => {
  const low = her(() => ({ food: [1150, 80], kg: 65 }))
  const items = eightWeeks(loses, low)
  const least = assessment(items, loses, today).n.least
  const rows = (list) => farBelow(list, loses, least, shift(today, -1))?.weeks
  assert.equal(rows(items), 8)
  const ill = [...items, entry('feeling', start, { missed: 'ill' })]
  assert.equal(rows(ill), 7)
  const before = shift(start, -7)
  assert.equal(rows(items.filter((e) => e.type !== 'meals' || e.date < before || e.date >= start)), 7)
  // Two weeks without the food say nothing about today.
  assert.equal(rows(items.filter((e) => e.type !== 'meals' || e.date < before)), undefined)
})

test('little food in the diary while the weight stands: something is not written down', () => {
  const items = eightWeeks(
    loses,
    her(() => ({ food: [1150, 80], kg: 65 })),
  )
  const said = weeksOf((n) => told(loses, items, n)).slice(3)
  const all = said.filter(({ verdict }) => /похоже, записано не всё/.test(verdict))
  assert.ok(all.length)
  for (const { step } of all) assert.equal(step.kind, 'tasks')
  assert.ok(said.every(({ verdict }) => !/врач/.test(verdict)))
})

// A woman of 160 cm on the way from 70 to 63 kg with a norm of 1500 kcal: thirteen weeks, three written
// meals and one weighing a day, three trainings a week.
const small = {
  ...{ about: { sex: 'f', height: 160, born: 1998, aim: 'lose' }, weight: 63, pace: 0.5 },
  ...{ weightSince: from, kcal: 1500, protein: 115, fat: 60, carbs: 125 },
  week: [0, 1, 2, 3, 4, 5, 6].map((i) =>
    i % 2 || i > 4 ? null : { name: 'Ноги', lifts: [{ name: 'Приседания', sets: 3, reps: 8 }] },
  ),
}
function thirteen(kcal, trend, seed = 11) {
  let state = seed
  const noise = () => (state = (state * 16807) % 2147483647) / 2147483647 - 0.5
  return days(from, 91).flatMap((date, i) => [
    entry('weight', date, { kg: Math.round((70 + (trend * i) / 7 + noise() * 0.6) * 10) / 10 }),
    ...eat(date, kcal, kcal * 0.075),
    ...([0, 2, 4].includes(i % 7)
      ? [
          entry('workouts', date, {
            name: 'Приседания',
            setsData: [1, 2, 3].map(() => ({ kg: 40, reps: 8, done: true })),
          }),
        ]
      : []),
  ])
}
const allWeeks = (items) => Array.from({ length: 13 }, (_, n) => told(small, items, n))

test('900 kcal a day: a doctor is named in every speed of the loss, and no week is praised', () => {
  // The food promises about 0.7 kg a week. A body that saves loses less, and that is no all-clear.
  for (const trend of [-0.75, -0.6, -0.45])
    for (const seed of [11, 12, 13]) {
      const said = allWeeks(thirteen(900, trend, seed))
      const named = said.map(({ verdict }) => /врач/.test(verdict))
      assert.deepEqual(named.slice(0, 2), [false, false])
      assert.ok(named[2] || named[3])
      // Never two weeks in a row without the word, also after the second month.
      for (let n = 3; n < 13; n++) assert.ok(named[n - 1] || named[n], `${trend} ${seed}: week ${n + 1}`)
      for (const { verdict, good, signs, step } of said) {
        assert.ok(!good && !/спокойно|тренд веса|судить рано/i.test(verdict), verdict)
        assert.ok(signs.every(({ id }) => id !== 'weight'))
        const [, grams] = plain(step.habit?.name ?? '').match(/, (\d+) г$/) ?? []
        assert.ok(!grams || +grams <= 350, step.habit?.name)
      }
    }
  const [sure, unsure] = [-0.75, -0.45].map((trend) => allWeeks(thirteen(900, trend))[4])
  assert.match(sure.verdict, /^Еды уже несколько недель намного меньше нормы: покажи дневник врачу/)
  assert.equal(
    unsure.verdict,
    'По дневнику еды уже несколько недель намного меньше нормы. Если записано всё, покажи дневник врачу или диетологу.',
  )
  assert.ok([sure, unsure].every(({ verdict }) => !/\d/.test(verdict)))
  // Almost no loss at all: the diary is not whole. No praise either, and it is said again after two months.
  const stands = allWeeks(thirteen(900, -0.1))
  assert.ok(stands.every(({ good, verdict }) => !good && !/спокойно/i.test(verdict)))
  assert.ok(stands.slice(8).some(({ verdict }) => /записано не всё/.test(verdict)))
})

test('who eats less than the norm and does not lose gets no lower norm and no «еда по норме»', () => {
  for (const kcal of [1210, 1300]) {
    const items = thirteen(kcal, -0.05)
    for (const { verdict, step } of allWeeks(items)) {
      assert.notEqual(step.kind, 'norm')
      // One portion can be eaten: 350 g at most.
      const [, grams] = plain(step.habit?.name ?? '').match(/, (\d+) г$/) ?? []
      assert.ok(!grams || +grams <= 350, step.habit?.name)
      assert.doesNotMatch(verdict, /еда по норме/i)
    }
    for (let n = 2; n <= 13; n++) {
      const day = shift(from, 7 * n)
      const a = assessment(
        items.filter((e) => e.date < day),
        small,
        day,
      )
      assert.equal(a.proposal, undefined, `${kcal}: week ${n}`)
    }
  }
  const later = told(small, thirteen(1300, 0), 6)
  assert.equal(later.verdict, 'Вес стоит, а еды по дневнику меньше нормы: похоже, записано не всё.')
  assert.equal(later.step.kind, 'tasks')
  // The norm is eaten and the weight stands: then a lower one is still offered.
  const eaten = thirteen(1500, 0).filter((e) => e.date < shift(from, 35))
  assert.ok(assessment(eaten, small, shift(from, 35)).proposal?.kcal < 1500)
})

test('one weight typed wrong makes no week of little food, an old norm under the minimum hides none', () => {
  for (const kg of [100, 170]) {
    const items = thirteen(1500, -0.35).filter((e) => e.date < shift(from, 35))
    items.findLast((e) => e.type === 'weight').kg = kg
    assert.equal(readWeek(items, small, shift(from, 28), shift(from, 35)).little, null)
  }
  const { weeks, kcal, norm } = readWeek(
    thirteen(1000, -0.6),
    { ...small, kcal: 1000 },
    from,
    shift(from, 7),
  ).little
  assert.deepEqual([weeks, Math.round(kcal), norm > 1300], [1, 1000, true])
})

test('three weeks without the food keep the row of little food, four end it', () => {
  const items = thirteen(900, -0.6)
  const without = (n) =>
    items.filter(
      (e) => e.type !== 'meals' || e.date < shift(from, 42) || e.date >= shift(from, 42 + 7 * n),
    )
  const rows = (list) => farBelow(list, small, 1390, shift(from, 90)).weeks
  assert.deepEqual([rows(items), rows(without(3)), rows(without(4))], [13, 10, 3])
})

// WATER

test('water is no fast loss, with and without a cycle, and a fast loss is still found', () => {
  const weeks = [2, 3, 4, 5, 6, 7, 8]
  const share = (goals, make) =>
    seeds.filter((seed) => {
      const items = scales({ kg: 70, days: 56, seed, ...make })
      return weeks.some((n) => assessment(items, goals, shift(from, 7 * n)).fast != null)
    }).length / seeds.length
  const cycle = { ...loses, about: { ...loses.about, cycle: true } }
  // As planned, with a kilogram of water in the first two weeks.
  assert.ok(share(loses, { trend: -0.5, water: 1 }) <= 0.2)
  assert.ok(share(cycle, { trend: -0.5, water: 1, cycle: 1.2 }) <= 0.2)
  assert.ok(share(gains, { trend: 0.25 }) <= 0.05)
  // 1.5 % of the body a week.
  assert.equal(share(loses, { trend: -1.5, water: 1 }), 1)
  assert.equal(share(loses, { trend: -1, water: 1 }), 1)
  assert.equal(share(cycle, { trend: -1.5, water: 1, cycle: 1.2 }), 1)
  // Nobody asked for this loss, so a slower one is named too.
  assert.ok(share(gains, { trend: -0.9 }) >= 0.95)
  assert.ok(share(gains, { trend: 0 }) <= 0.05)
})

test('the first weeks go faster than the plan: called water, not praised and not warned of', () => {
  const water = [0, 0.9, 1.3, 1.5, 1.5, 1.5, 1.5, 1.5]
  const items = eightWeeks(
    loses,
    her((n) => ({ kg: 66 - 0.33 * n - water[n] })),
  )
  const third = told(loses, items, 2)
  assert.equal(third.verdict, 'Вес уходит быстрее плана, пока это больше вода.')
  for (let n = 1; n < 8; n++) assert.notEqual(told(loses, items, n).topic, 'fast')
  // The norm does not go up because of that water.
  for (let n = 2; n < 4; n++)
    assert.equal(assessment(items, loses, shift(from, 7 * n)).proposal, undefined, n)
})

test('a weight that falls although it should grow is named with the way to a doctor', () => {
  const items = eightWeeks(
    gains,
    him((n) => ({ kg: 74 - 0.6 * n })),
  )
  const a = told(gains, items, 7)
  assert.equal(a.topic, 'fast')
  assert.match(a.verdict, /хотя цель другая: если причина непонятна, спроси врача\.$/)
})

// THE CYCLE

test('with a cycle the norm is checked after six weeks, also with a bad week between them', () => {
  const goals = { ...loses, about: { ...loses.about, cycle: true } }
  const wave = (date) =>
    0.6 * Math.sin(((Date.parse(date) - Date.parse(from)) / 864e5 / 28) * 2 * Math.PI)
  const items = eightWeeks(
    goals,
    her(() => ({ kg: 66 })),
  ).map((e) => (e.type === 'weight' ? { ...e, kg: Math.round((e.kg + wave(e.date)) * 10) / 10 } : e))
  const at = (list, n) => assessment(list, goals, shift(from, 7 * n))
  assert.equal(at(items, 5).rate, undefined)
  const six = at(items, 6)
  assert.equal(six.required, 6)
  assert.ok(Math.abs(six.rate) < 0.05, six.rate)
  assert.ok(six.proposal.kcal < goals.kcal && six.proposal.kcal >= six.n.least)
  // The third week has food on two days only.
  const holes = items.filter(
    (e) => e.type !== 'meals' || e.date < shift(from, 14) || e.date >= shift(from, 19),
  )
  assert.ok(Math.abs(at(holes, 6).rate) < 0.05)
  assert.equal(assessment(holes, loses, shift(from, 28)).rate, undefined)
})

// ONE SCREEN, ONE WORD

test('while the check offers another norm, the coach says the same', () => {
  // Her weight stands at the norm, and the protein is low as well.
  const stands = eightWeeks(
    loses,
    her(() => ({ kg: 65, food: [1650, 70] })),
  )
  const { proposal } = assessment(stands, loses, today)
  assert.ok(proposal.kcal < loses.kcal)
  const a = told(loses, stands, 7)
  assert.deepEqual([a.step.kind, a.step.decision.kcal], ['norm', proposal.kcal])
  // The answer was no.
  const decision = { accept: false, end: a.step.decision.end, kcal: proposal.kcal }
  const refused = changeGoals(loses, loses, { decision }, stands, today)
  assert.notEqual(told(refused, stands, 7).step.kind, 'norm')
  // Her weight goes down as planned: the protein, with nothing on top of the day.
  const falls = eightWeeks(
    loses,
    her(() => ({ food: [1650, 70] })),
  )
  const b = told(loses, falls, 7)
  assert.equal(b.topic, 'protein')
  assert.match(b.text, /^Съешь .+, вместо части гарнира или сладкого: это \d+ г белка\.$/)
})

test('a norm that is not eaten is not changed: first this one', () => {
  const few = eightWeeks(
    gains,
    him((n) => ({ food: [2300, 130], kg: 74 - 0.3 * n })),
  )
  const less = assessment(few, gains, today)
  assert.deepEqual([less.proposal, less.unmet], [undefined, 'less'])
  assert.equal(
    normFacts(gains, less).loss[0],
    'Еды выходит меньше нормы, поэтому саму норму пока не меняем.',
  )
  const many = eightWeeks(
    loses,
    her(() => ({ food: [1950, 118], kg: 65 })),
  )
  const more = assessment(many, loses, today)
  assert.deepEqual([more.proposal, more.unmet], [undefined, 'more'])
  // The scales stand, the waist does not: no less food.
  const waist = [
    ...eightWeeks(
      loses,
      her(() => ({ kg: 65 })),
    ),
    entry('weight', shift(today, -30), { waist: 78 }),
    entry('weight', shift(today, -2), { waist: 75.5 }),
  ]
  const smaller = assessment(waist, loses, today)
  assert.deepEqual([smaller.proposal, smaller.unmet], [undefined, 'waist'])
  assert.equal(assessment([...waist].reverse(), loses, today).unmet, 'waist')
  for (const a of [less, more, smaller]) heard.push(normFacts(loses, a).loss)
})

// THE DISH

test('protein without a second lunch: the leanest dish of this person in a portion', () => {
  const curd = days(shift(today, -20), 20).map((date) =>
    entry('meals', date, {
      ...{ meal: 'Перекус', name: 'Творог 5%', grams: 400 },
      ...{ kcal: 380, protein: 60, fat: 6, carbs: 20 },
    }),
  )
  const enough = steady.map((w) => ({ ...w, food: [7, 2620, 40] }))
  const items = [...diary(he, enough), ...curd.filter((_, i) => i % 5 === 0)]
  const a = coach(items, he, start, today)
  heard.push([a.verdict, a.step.text])
  assert.equal(a.topic, 'protein')
  const { meal, instead } = a.step
  assert.deepEqual([meal.name, instead], ['Творог 5%', true])
  assert.ok(meal.kcal <= 300 && meal.grams <= 350 && meal.protein >= 18, JSON.stringify(meal))
  // The calories are short too: more of what he eats, still no whole plate of 880 kcal.
  const b = coach(
    diary(
      he,
      steady.map((w) => ({ ...w, kg: 74, food: [7, 2200, 130] })),
    ),
    he,
    start,
    today,
  )
  assert.ok(b.step.meal.kcal <= 450 && b.step.meal.grams <= 350)
  assert.equal(b.step.instead, undefined)
})

// WEEKS THAT WENT WRONG

const missedWeek = (more = []) => [
  ...eightWeeks(
    gains,
    him((n) => ({ train: n === 7 ? [] : [1, 3, 5] })),
  ),
  ...more,
]

test('a missed week: one question, and every answer leads on without a reproach', () => {
  const items = missedWeek()
  const asked = told(gains, items, 7)
  assert.equal(asked.verdict, 'Тренировок за неделю 0 из 3. Что помешало?')
  assert.deepEqual([asked.step.kind, asked.step.date, asked.signs], ['ask', start, []])
  assert.deepEqual(Object.keys(asked.step.answers), ['ill', 'trip', 'busy'])
  for (const [missed, kind] of [
    ['ill', 'ease'],
    ['trip', 'train'],
    ['busy', 'train'],
  ]) {
    const a = told(gains, missedWeek([entry('feeling', start, { missed })]), 7)
    assert.deepEqual([a.topic, a.step.kind], ['break', kind], missed)
    assert.match(a.verdict, /догонять ничего не нужно/)
    assert.doesNotMatch(a.verdict, /Отмечено|\d/)
  }
})

test('what the diary knows is not asked, and four fair weeks decide about the days', () => {
  const mornings = [1, 2].map((i) => entry('feeling', shift(start, i), { morning: 'empty' }))
  const weak = told(gains, missedWeek(mornings), 7)
  assert.equal(weak.topic, 'break')
  assert.notEqual(weak.step.kind, 'ask')
  // Four days without a record from somebody who writes every day.
  const items = missedWeek().filter((e) => e.date < shift(start, 1) || e.date > shift(start, 5))
  assert.equal(breakOf(items, gains, start), 'silent')
  assert.equal(
    told(gains, items, 7).verdict,
    'После паузы догонять ничего не нужно, просто продолжай по плану.',
  )
  // Two weeks in bed: the plan keeps its days, and the weeks before them are counted.
  const bed = eightWeeks(
    gains,
    him((n) => ({ train: n > 5 ? [] : [1, 3, 5] })),
  )
  const said = [shift(start, -7), start].map((date) => entry('feeling', date, { missed: 'ill' }))
  const count = (list) => readWeek(list, gains, start, today).long.training
  assert.deepEqual([count(bed).made, count(bed).planned], [6, 12])
  const fair = count([...bed, ...said])
  assert.deepEqual([fair.made, fair.planned], [12, 12])
  const after = told(gains, [...bed, ...said], 7)
  assert.notEqual(after.step.kind, 'week')
  assert.equal(after.topic, 'break')
})

test('the helper hears that a week was missed and never why', async () => {
  const say = async (items) => {
    const diary = { goals: gains, today, hour: 12, items: async () => items }
    return (await run('coach', {}, diary)).text
  }
  for (const missed of ['ill', 'trip', 'busy']) {
    const seen = await say(missedWeek([entry('feeling', start, { missed })]))
    assert.match(seen, /вывод: неделя вышла с пропусками, догонять ничего не нужно/)
    assert.doesNotMatch(seen, new RegExp(`боле|поездк|дел |${missed}`, 'i'))
  }
  assert.doesNotMatch(await say(missedWeek()), /Ответ видишь только ты/)
})

// THE WORDS

test('all these texts are whole in Kazakh and speak to everybody', () => {
  for (const person of Object.values(people)) told(person.goals, diaryOf(person), 7)
  const texts = heard.flat().filter(Boolean)
  assert.ok(texts.length > 60)
  const say = translator({ ...calendar, ...words })
  const russian = globalThis.untranslated
  globalThis.untranslated = new Set()
  const kazakh = texts.map(say)
  assert.deepEqual([...globalThis.untranslated], [])
  globalThis.untranslated = russian
  for (const text of kazakh) assert.doesNotMatch(text, /норм[ыау] |врач|недел|вода|вес /, text)
  // «Ты сделал», «должна», «готов»: the site does not know who reads it.
  const gendered =
    /(?:^|[^а-яё])(?:[а-яё]{2,}(?:ал|ел|ил|ыл|ял|ала|ела|ила|ыла|яла)|должн[аы]?|готова?|рада?)(?![а-яё])/i
  for (const text of texts) {
    assert.doesNotMatch(text.replace(/«[^»]*»|ккал|Сил /g, ''), gendered, text)
    assert.doesNotMatch(text, /[!\p{Extended_Pictographic}]/u, text)
  }
})
