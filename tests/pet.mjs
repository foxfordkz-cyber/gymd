import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { SLEEP, STEPS, YOUNG_SLEEP } from '../src/coach.js'
import { shift } from '../src/day.js'
import { NEEDS, THINGS, USUAL, daysOf, fed, goodDays, lightness, petOf } from '../src/pet.js'
import { born, course, dayOf, he, pairs, parent, see, she } from './made-up/petWeeks.mjs'

const near = (a, b, text) => assert.ok(Math.abs(a - b) < 1e-9, `${text ?? ''} ${a} ${b}`)
const wednesday = '2026-10-28',
  thursday = '2026-10-29',
  friday = '2026-10-30',
  saturday = '2026-10-31'
// A parent with a diary by the book until yesterday and `today` as it is given.
const person = (goals, date, today, change = {}) => ({
  ...{ id: 'he', name: 'he', me: true, goals },
  days: {
    ...Object.fromEntries(
      [1, 2, 3, 4, 5].map((ago) => [shift(date, -ago), dayOf(goals, shift(date, -ago))]),
    ),
    ...(today && { [date]: today }),
    ...change,
  },
})
const alone = (one, date, hour, more) =>
  petOf({ parents: [one], date, hour, born: shift(date, -5), ...more })

test('both sides of the norm are full, too little is as empty as too much', () => {
  for (const share of [0.85, 0.9, 1, 1.1]) assert.equal(fed(share), 1, String(share))
  for (const share of [0, 0.3, 0.6, 1.5, 3]) near(fed(share), 0, String(share))
  assert.ok(fed(0.7) < fed(0.8) && fed(1.4) < fed(1.2))
  for (const [share, light] of [
    [0, 1],
    [1, 1],
    [1.1, 1],
    [1.5, 0.5],
    [2, 0],
    [4, 0],
  ])
    near(lightness(share), light, String(share))
})

test('the usual goals are those of the other screens', () => {
  assert.deepEqual([USUAL.steps, USUAL.sleep, USUAL.youngSleep], [STEPS, SLEEP, YOUNG_SLEEP])
  const source = (name) => readFileSync(new URL('../src/' + name, import.meta.url), 'utf8')
  assert.match(source('Steps.jsx'), new RegExp(`goals\\.steps \\|\\| ${USUAL.steps}\\b`))
  assert.match(source('Shape.jsx'), new RegExp(`goals\\.water \\|\\| ${USUAL.water}\\b`))
})

test('gaining and losing by the own norm are equally right', () => {
  for (const goals of [he, she]) {
    const pet = alone(person(goals, saturday, dayOf(goals, saturday)), saturday, 22)
    assert.deepEqual(pet.needs, { food: 1, light: 1, power: 1, energy: 1 })
    assert.equal(pet.mood, 'glad')
  }
})

test('a bad day shows the same evening and is forgotten after two good ones', () => {
  const heavy = dayOf(he, thursday, { fat: 2, kcal: 1.5 })
  const evening = alone(person(he, thursday, heavy), thursday, 21)
  near(evening.needs.light, 0.5)
  near(evening.needs.food, 0.5)
  assert.equal(evening.mood, 'heavy')
  assert.deepEqual(evening.wish, { need: 'food', kind: 'lighter', mine: true })
  const later = (days) => {
    const date = shift(thursday, days)
    return alone(person(he, date, dayOf(he, date), { [thursday]: heavy }), date, 21)
  }
  assert.equal(later(1).mood, 'heavy')
  assert.ok(later(2).needs.light > 0.8)
  assert.equal(later(2).mood, 'calm')
  assert.equal(later(3).mood, 'glad')
})

test('until nine in the evening a day only adds, whatever is written down', () => {
  let seed = 7
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let run = 0; run < 300; run++) {
    const goals = run % 2 ? he : she
    const yesterday = dayOf(goals, wednesday, {
      ...{ kcal: random() * 2, fat: random() * 2, protein: random(), steps: random() },
      ...{ sleep: 3 + random() * 6, water: random() * 2000, train: random() > 0.5 },
    })
    const days = { [wednesday]: yesterday }
    const look = (today) =>
      alone(person(goals, thursday, today, days), thursday, 9 + Math.floor(random() * 12)).needs
    let today
    let before = look(today)
    const all = dayOf(goals, thursday, { kcal: random() * 2, fat: random() * 2, steps: random() })
    for (const key of ['sleep', 'water', 'steps', 'trained', 'meals'].sort(() => random() - 0.5)) {
      today = { ...today, [key]: all[key] }
      if (key === 'meals') Object.assign(today, { kcal: all.kcal, protein: all.protein, fat: all.fat })
      const now = look(today)
      for (const need of NEEDS) assert.ok(now[need] >= before[need], `${run} ${key} ${need}`)
      before = now
    }
  }
})

test('half a day at noon harms nothing, the same day at nine in the evening does', () => {
  const half = {
    ...dayOf(he, thursday, { kcal: 0.4, protein: 0.4, fat: 0.4, steps: 0.3, train: false }),
  }
  const noon = alone(person(he, thursday, half), thursday, 12)
  assert.deepEqual(noon.needs, { food: 1, light: 1, power: 1, energy: 1 })
  assert.equal(noon.parents[0].written, true)
  const night = alone(person(he, thursday, half), thursday, 21)
  assert.ok(night.needs.food <= 0.5 && night.needs.power < 0.7 && night.needs.energy < 0.8)
  assert.deepEqual(night.wish, { need: 'food', kind: 'eat', mine: true })
})

test('what is not written down is waited for and never makes the pet ill', () => {
  const one = { ...person(he, wednesday), days: { [wednesday]: dayOf(he, wednesday) } }
  const on = (days) => petOf({ parents: [one], date: shift(wednesday, days), hour: 22, born: wednesday })
  assert.equal(on(0).needs.food, 1)
  assert.equal(on(2).needs.food, 1, 'two silent days change nothing')
  let before = 1
  for (let n = 3; n < 40; n++) {
    const pet = on(n)
    for (const need of NEEDS) {
      assert.ok(pet.needs[need] <= before && pet.needs[need] >= 0.33, `${n} ${need} ${pet.needs[need]}`)
      assert.equal(pet.parents[0].halves[need], null)
    }
    before = pet.needs.food
    assert.notEqual(pet.mood, 'ill')
    assert.deepEqual([pet.wish.kind, pet.wish.mine], ['write', true])
  }
  assert.equal(on(39).mood, 'bored')
  // Also a pet that nobody ever wrote for.
  const never = petOf({ parents: [{ ...one, days: {} }], date: shift(born, 30), hour: 22, born })
  assert.deepEqual([never.mood, never.good], ['bored', 0])
})

test('eating little is never rewarded', () => {
  const little = dayOf(she, thursday, { kcal: 0.4, protein: 0.4, fat: 0.2 })
  const days = { [shift(thursday, -1)]: little, [shift(thursday, -2)]: little }
  const pet = alone(person(she, thursday, little, days), thursday, 22)
  assert.equal(pet.needs.food, 0)
  assert.equal(pet.parents[0].halves.light, null, 'little fat in little food says nothing')
  assert.equal(pet.mood, 'ill')
  assert.deepEqual(pet.wish, { need: 'food', kind: 'eat', mine: true })
  // Even after a heavy day the evening does not ask to eat less when little was eaten.
  const heavy = dayOf(she, wednesday, { kcal: 1.5, fat: 2 })
  const after = person(she, thursday, { ...little, trained: true }, { [wednesday]: heavy })
  assert.equal(alone(after, thursday, 19).wish.kind, 'eat')
  // Fewer calories never give a fuller bowl than the norm does.
  for (let share = 0; share < 0.85; share += 0.05) assert.ok(fed(share) < 1)
})

test('a person without a norm fills the bowl with meals, no number is made up', () => {
  const goals = { about: { born: 2012 }, kcal: null, fat: null, protein: null }
  const day = { meals: 3, kcal: 1500, protein: 50, fat: 40, sleep: 8.5, water: 2000 }
  const pet = alone(person(goals, thursday, day), thursday, 22)
  assert.equal(pet.needs.food, 1)
  assert.equal(pet.parents[0].halves.light, null)
  assert.ok(pet.needs.light >= 0.6, 'a need that cannot be measured does not stop the growth')
  assert.notEqual(pet.wish.kind, 'lighter')
})

test('a missed training shows, a made up one, a day of rest and a pause do not', () => {
  const missed = dayOf(he, thursday, { train: false })
  assert.ok(alone(person(he, thursday, missed), thursday, 22).needs.power < 0.7)
  // Friday is a day of rest. Trained there, Thursday is made up.
  const rest = { [thursday]: missed }
  const still = alone(person(he, friday, dayOf(he, friday), rest), friday, 18)
  assert.deepEqual(still.wish, { need: 'power', kind: 'train', mine: true })
  const done = { ...dayOf(he, friday), trained: true }
  assert.equal(alone(person(he, friday, done, rest), friday, 22).needs.power, 1)
  const ease = { since: thursday, until: thursday, places: ['knee', 'shoulder', 'back', 'elbow'] }
  assert.equal(alone(person({ ...he, ease }, thursday, missed), thursday, 22).needs.power, 1)
})

test('nobody is sent for a walk on a leg that hurts', () => {
  const lazy = Object.fromEntries(
    [0, 1, 2, 3, 4, 5].map((ago) => [shift(friday, -ago), dayOf(he, friday, { steps: 0.1 })]),
  )
  assert.equal(alone(person(he, friday, lazy[friday], lazy), friday, 18).wish.kind, 'walk')
  const ease = { since: shift(friday, -9), until: friday, places: ['ankle'] }
  const pet = alone(person({ ...he, ease }, friday, lazy[friday], lazy), friday, 18)
  assert.notEqual(pet.wish.kind, 'walk')
  assert.equal(pet.needs.energy, 1)
})

test('care pleases for a day and heals nothing', () => {
  const heavy = dayOf(he, thursday, { fat: 1.4 })
  const look = (care, day = heavy) => alone(person(he, thursday, day), thursday, 22, { care })
  const plain = look({})
  const loved = look({ stroke: 50, play: 50, feed: 4 })
  assert.deepEqual([plain.mood, loved.mood], ['calm', 'glad'])
  assert.deepEqual(loved.needs, plain.needs)
  assert.deepEqual(loved.today.care, { stroke: 50, play: 50 })
  const bad = dayOf(he, thursday, { fat: 2, kcal: 1.5 })
  assert.equal(look({ stroke: 50, play: 50 }, bad).mood, look({}, bad).mood)
})

test('it grows with the good days and never gives anything back', () => {
  const at = (good) => alone(person(he, thursday), thursday, 12, { good })
  const row = ({ stage, next, things, wears }) => [stage, next, things.length, wears]
  assert.deepEqual(row(at(0)), [0, 7, 0, null])
  assert.deepEqual(row(at(3)), [0, 7, 1, 'scarf'])
  assert.deepEqual(row(at(7)), [1, 21, 2, 'takiya'])
  assert.deepEqual(row(at(21)), [2, 60, 3, 'blanket'])
  assert.deepEqual(row(at(60)), [3, null, 4, 'bell'])
  assert.deepEqual(
    at(500).things,
    THINGS.map(({ id }) => id),
  )
  assert.equal(alone(person(he, thursday), thursday, 12, { good: 9, wears: 'scarf' }).wears, 'scarf')
  assert.equal(alone(person(he, thursday), thursday, 12, { good: 9, wears: 'none' }).wears, null)
  assert.equal(alone(person(he, thursday), thursday, 12, { good: 3, wears: 'bell' }).wears, 'scarf')
})

test('the weight of a body changes nothing', () => {
  const entry = (type, more) => ({ type, date: thursday, ...more })
  const diary = [
    entry('meals', { kcal: 2600, protein: 130, fat: 60, carbs: 370 }),
    entry('sleep', { hours: 8 }),
    entry('steps', { count: 9000, source: 'device' }),
    entry('water', { ml: 2000 }),
    entry('workouts', { name: 'Приседания', setsData: [{ kg: 60, reps: 8, done: true }] }),
  ]
  const of = (items) => alone({ ...person(he), days: daysOf(items) }, thursday, 22)
  const heavy = [...diary, entry('weight', { kg: 180, waist: 140 })]
  assert.deepEqual(of(heavy), of(diary))
  assert.equal(of([entry('weight', { kg: 80 })]).parents[0].written, false)
  // Steps that a phone sent alone are no diary, a planned set that was not done is no training.
  assert.equal(of([entry('steps', { count: 9000, source: 'device' })]).parents[0].written, false)
  const planned = entry('workouts', { setsData: [{ kg: 60, reps: 8, done: false }] })
  assert.deepEqual(of([planned]).today.trained, [])
})

// TWO PARENTS

test('each of two gives half, and both see the same pet', () => {
  for (const key of ['little', 'fat', 'still', 'silent']) {
    const { parents } = pairs[key]
    for (const n of [0, 5, 20, 30]) {
      const date = shift(born, n)
      const his = see(parents, date, { me: 'he' })
      const hers = see(parents, date, { me: 'she' })
      for (const part of ['needs', 'body', 'mood', 'stage', 'good', 'things'])
        assert.deepEqual(his[part], hers[part], `${key} ${n} ${part}`)
    }
  }
  assert.equal(see(pairs.little.parents, shift(born, 10)).needs.food, 0.5)
})

test('the one whose half is low hears the wish, the other one learns only the need', () => {
  const { parents } = pairs.little
  const date = shift(born, 10)
  assert.deepEqual(see(parents, date, { me: 'she' }).wish, { need: 'food', kind: 'eat', mine: true })
  assert.deepEqual(see(parents, date, { me: 'he' }).wish, { need: 'food', kind: 'none', mine: false })
})

test('the answer for one parent changes only with the five steps of the other one', () => {
  const date = shift(born, 8)
  const answer = (more, sees) => {
    const parents = [
      parent('he', he),
      {
        ...parent('she', she, () => more),
        sees,
        bowls: [{ id: 'm', name: 'Плов', parts: [{ id: 1, grams: 333 }] }],
      },
    ]
    return JSON.stringify(see(parents, date, { me: 'he' }))
  }
  // 100 and 108 % of the calories, 9000 and 14000 steps, seven and nine hours: the same steps.
  const plain = answer({})
  assert.equal(answer({ kcal: 1.08, protein: 1.3, fat: 0.8, steps: 1.75, sleep: 9 }), plain)
  assert.equal(answer({ kcal: 0.87, protein: 0.95, fat: 1.05, steps: 1.1, sleep: 7 }), plain)
  assert.doesNotMatch(plain, /Плов|333|grams/)
  assert.match(answer({}, ['meals']), /Плов.*333/)
  // Half of the need is a tenth of it, never finer.
  for (let share = 0.5; share < 2; share += 0.037) {
    const { needs, body, today } = JSON.parse(answer({ kcal: share, fat: share, steps: share }))
    for (const n of [...Object.values(needs), body.round, today.road]) near(n * 10, Math.round(n * 10))
  }
})

test('who trained today is shown only with the access to trainings', () => {
  const date = shift(born, 8)
  const of = (sees) => {
    const hers = { ...parent('she', she, () => ({})), sees }
    hers.days[date] = { ...hers.days[date], trained: true }
    return see([parent('he', he), hers], date, { me: 'he' }).today.trained
  }
  assert.ok(!of(undefined).includes('she'))
  assert.ok(!of(['meals']).includes('she'))
  assert.ok(of(['workouts']).includes('she'))
})

test('a day counts when it is over for both, also in different time zones', () => {
  const his = parent('he', he),
    hers = parent('she', she)
  const date = shift(born, 5)
  const count = (one, two) =>
    goodDays({
      parents: [
        { ...his, ...one },
        { ...hers, ...two },
      ],
      date,
      hour: 12,
      born,
    }).length
  assert.equal(count({}, {}), 5)
  // It is already Saturday in Almaty and still Friday in New York.
  assert.equal(count({}, { date: shift(date, -1), hour: 20 }), 4)
  // His half looks at his own Saturday, hers at her own Friday.
  const parents = [
    { ...his, me: true, hour: 6 },
    { ...hers, date: shift(date, -1), hour: 20 },
  ]
  const { parents: shown } = petOf({ parents, date, hour: 6, born })
  assert.deepEqual(
    shown.map((p) => p.written),
    [true, true],
  )
})

test('eight weeks of made-up people make sense', () => {
  const day = (key, n) => course(key)[n - 1]
  const good = day('good', 56).pet
  assert.deepEqual([good.stage, good.good, good.mood, good.body.round], [2, 55, 'glad', 0])
  // One does not write: the pet is well and waits, it does not grow.
  const silent = day('silent', 56)
  assert.deepEqual([silent.pet.mood, silent.pet.good, silent.wishes[1].kind], ['glad', 0, 'write'])
  const little = day('little', 56)
  assert.deepEqual([little.pet.mood, little.pet.good, little.wishes[1].kind], ['hungry', 0, 'eat'])
  assert.equal(day('fat', 28).pet.mood, 'heavy')
  assert.ok(day('fat', 28).pet.body.round >= 0.4)
  assert.equal(day('fat', 30).pet.mood, 'glad', 'two good days')
  assert.ok(day('fat', 30).pet.body.round > 0.2, 'the belly needs longer')
  assert.equal(day('fat', 56).pet.body.round, 0)
  const still = day('still', 56)
  assert.deepEqual([still.pet.mood, still.pet.good, still.wishes[0].kind], ['bored', 0, 'walk'])
  // Coming and leaving take nothing away.
  for (const key of Object.keys(pairs)) {
    let before = 0
    for (const { date, pet } of course(key)) {
      assert.ok(pet.good >= before, `${key} ${date}`)
      before = pet.good
      if (pet.mood === 'ill') assert.notEqual(pet.wish.kind, 'none', `${key} ${date}`)
    }
  }
  assert.equal(day('tired', 28).pet.mood, 'ill')
  assert.equal(day('tired', 30).pet.mood, 'calm')
})
