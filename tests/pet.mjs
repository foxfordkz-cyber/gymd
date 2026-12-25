import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { SLEEP, STEPS, YOUNG_SLEEP } from '../src/coach.js'
import { shift } from '../src/day.js'
import { norm } from '../src/norms.js'
import {
  NEEDS,
  STAGES,
  THINGS,
  USUAL,
  daysOf,
  daysTogether,
  fed,
  halfFrom,
  jointFrom,
  lightness,
  petOf,
} from '../src/pet.js'
import { born, course, dayOf, he, last, pairs, parent, see, she } from './made-up/petWeeks.mjs'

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
const full = (n) => ({ food: n, light: n, power: n, energy: n })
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
  // The reminders do not load this file into the page.
  assert.match(source('reminders.js'), new RegExp(`goals\\.steps \\|\\| ${USUAL.steps}\\b`))
  assert.match(source('Shape.jsx'), new RegExp(`goals\\.water \\|\\| ${USUAL.water}\\b`))
})

test('gaining and losing by the own norm are equally right', () => {
  for (const goals of [he, she]) {
    const pet = alone(person(goals, saturday, dayOf(goals, saturday)), saturday, 22)
    assert.deepEqual(pet.needs, full(3))
    assert.deepEqual(pet.mine, full(5))
    assert.equal(pet.mood, 'glad')
  }
})

test('a bad day shows the same evening and is forgotten after two good ones', () => {
  const heavy = dayOf(he, thursday, { fat: 2, kcal: 1.5 })
  const evening = alone(person(he, thursday, heavy), thursday, 21)
  assert.deepEqual([evening.mine.food, evening.mine.light, evening.mine.power], [2, 2, 5])
  assert.deepEqual([evening.needs.food, evening.needs.light], [2, 2])
  assert.deepEqual(evening.wish, { need: 'food', kind: 'lighter', mine: true })
  const later = (days) => {
    const date = shift(thursday, days)
    return alone(person(he, date, dayOf(he, date), { [thursday]: heavy }), date, 21)
  }
  assert.equal(later(1).mood, 'calm')
  assert.equal(later(2).mood, 'glad')
  assert.deepEqual(later(3).mine, full(5))
})

test('a fat or a big meal shows at once and has passed in the evening', () => {
  const look = (hour, bowl, today = dayOf(he, thursday, { kcal: 0.5, fat: 0.5 }), more) =>
    alone(
      { ...person(he, thursday, today), bowls: [{ id: 'a', name: 'Плов', ...bowl }] },
      thursday,
      hour,
      more,
    )
  assert.equal(look(13, { kcal: he.kcal * 0.4, fat: he.fat * 0.4 }).mood, 'glad')
  for (const big of [{ kcal: he.kcal * 0.7 }, { kcal: 300, fat: he.fat * 0.7 }]) {
    const pet = look(13, big)
    assert.equal(pet.mood, 'heavy')
    assert.deepEqual(pet.needs, full(3), 'no judgement within the day')
    assert.equal(look(20, big).mood, 'heavy')
    assert.notEqual(look(21, big).mood, 'heavy')
    // What a bowl weighs stays on the server.
    assert.doesNotMatch(JSON.stringify(pet), /kcal|"fat"/)
  }
  // Many small meals are a big day as well.
  assert.equal(look(20, { kcal: 1 }, dayOf(he, thursday, { fat: 1.2 })).mood, 'heavy')
  // The next morning is a new one.
  const heavy = { [thursday]: dayOf(he, thursday, { fat: 1.8, kcal: 1.3 }) }
  assert.notEqual(alone(person(he, friday, null, heavy), friday, 9).mood, 'heavy')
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
      alone(person(goals, thursday, today, days), thursday, 9 + Math.floor(random() * 12)).mine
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
  assert.deepEqual(noon.mine, full(5))
  assert.equal(noon.parents[0].written, true)
  const night = alone(person(he, thursday, half), thursday, 21)
  assert.ok(night.mine.food < 3 && night.mine.power < 4 && night.mine.energy < 5)
  assert.deepEqual(night.wish, { need: 'food', kind: 'eat', mine: true })
})

test('what is not written down is waited for and never makes the pet ill', () => {
  const one = { ...person(he, wednesday), days: { [wednesday]: dayOf(he, wednesday) } }
  const on = (days, hour = 22) =>
    petOf({ parents: [one], date: shift(wednesday, days), hour, born: wednesday })
  assert.deepEqual(on(0).needs, full(3))
  assert.deepEqual(on(2).needs, full(3), 'two silent days change nothing')
  for (let n = 3; n < 40; n++) {
    const pet = on(n)
    assert.deepEqual([pet.needs, pet.mine], [full(null), full(null)])
    assert.deepEqual([pet.mood, pet.days, pet.stage], ['calm', 1, 0])
    assert.deepEqual([pet.wish.kind, pet.wish.mine], ['write', true])
    // Three finished days without a word: it is on a visit, and says nothing about what was missed.
    assert.equal(pet.visit, n > 3 ? 'away' : null, String(n))
  }
  const back = { ...one, days: { ...one.days, [shift(wednesday, 9)]: { meals: 1, kcal: 300 } } }
  const first = petOf({ parents: [back], date: shift(wednesday, 9), hour: 12, born: wednesday })
  assert.deepEqual([first.visit, first.days], ['back', 2])
  assert.ok(first.today.find, 'it brings something along')
  const next = petOf({ parents: [back], date: shift(wednesday, 10), hour: 12, born: wednesday })
  assert.deepEqual([next.visit, next.today.find], [null, null])
  // Also a pet that nobody ever wrote for.
  const never = petOf({ parents: [{ ...one, days: {} }], date: shift(born, 30), hour: 22, born })
  assert.deepEqual([never.mood, never.days, never.visit], ['calm', 0, 'away'])
})

test('eating little is never rewarded', () => {
  const little = dayOf(she, thursday, { kcal: 0.4, protein: 0.4, fat: 0.2 })
  const days = { [shift(thursday, -1)]: little }
  const pet = alone(person(she, thursday, little, days), thursday, 22)
  assert.equal(pet.mine.food, 1)
  assert.equal(pet.mood, 'hungry')
  assert.deepEqual(pet.wish, { need: 'food', kind: 'eat', mine: true })
  // Little fat in little food says nothing, and hardly any fat is no lightness either.
  const light = (change) => {
    const day = dayOf(she, thursday, change)
    return petOf({
      parents: [{ id: 'she', me: true, goals: she, days: { [thursday]: day } }],
      date: thursday,
      hour: 22,
      born: thursday,
    }).mine.light
  }
  assert.equal(light({ kcal: 0.59, fat: 0.7 }), null)
  assert.equal(light({ kcal: 0.59, fat: 1.9 }), null)
  assert.equal(light({ kcal: 1, fat: 0.49 }), null)
  assert.equal(light({ kcal: 1, fat: 0.5 }), 5)
  // Even after a heavy day the evening does not ask to eat less when little was eaten.
  const heavy = dayOf(she, wednesday, { kcal: 1.5, fat: 2 })
  const after = person(she, thursday, { ...little, trained: true }, { [wednesday]: heavy })
  assert.equal(alone(after, thursday, 19).wish.kind, 'eat')
  // Fewer calories never give a fuller bowl than the norm does.
  for (let share = 0; share < 0.85; share += 0.05) assert.ok(fed(share) < 1)
})

test('nobody has a glad pet with less than the least that the site offers', () => {
  // 158 cm and 55 kg, three trainings: 78 % of her norm are 1131 kcal, less than 1200.
  const body = { sex: 'f', age: 21, height: 158, kg: 55, aim: 'lose', pace: 0.5, trainings: 3 }
  const small = { ...she, ...norm(body), about: { ...she.about, height: 158 } }
  assert.equal(small.kcal, 1450)
  const always = (goals, kcal, care) =>
    Array.from({ length: 14 }, (_, n) => shift(thursday, n - 14)).map((_, n, dates) => {
      const share = kcal / goals.kcal
      const days = Object.fromEntries(
        dates.slice(0, n + 1).map((d) => [d, dayOf(goals, d, { kcal: share, fat: share })]),
      )
      const parents = [{ id: 'she', me: true, goals, days }]
      return petOf({ parents, date: dates[n], hour: 22, born: dates[0], care })
    })
  for (const care of [{}, { stroke: 5 }])
    for (const pet of always(small, 1131, care).slice(3)) {
      assert.notEqual(pet.mood, 'glad')
      assert.ok(pet.mine.food < 3)
      assert.equal(pet.mine.light, null, 'little fat in little food is no merit')
      assert.deepEqual(pet.wish, { need: 'food', kind: 'eat', mine: true })
    }
  // One such day among good ones is not praised either, and it is over after a good one.
  const days = Object.fromEntries(
    [-3, -2, -1, 0, 1, 2].map((n) => {
      const date = shift(thursday, n)
      return [date, dayOf(small, date, n ? {} : { kcal: 0.78, fat: 0.78 })]
    }),
  )
  const mood = (n) =>
    petOf({
      ...{ parents: [{ id: 'she', me: true, goals: small, days }], hour: 22 },
      ...{ date: shift(thursday, n), born: shift(thursday, -3), care: { stroke: 5 } },
    }).mood
  assert.deepEqual([-1, 0, 1, 2].map(mood), ['glad', 'calm', 'calm', 'glad'])
  // From the least on, and by a norm that is the least itself, all is well. For a man it is 1500.
  assert.equal(always(small, 1235).at(-1).mood, 'glad')
  assert.equal(always({ ...small, kcal: 1200 }, 1150).at(-1).mood, 'glad')
  assert.notEqual(always({ ...he, kcal: 1800 }, 1450).at(-1).mood, 'glad')
  assert.equal(always({ ...he, kcal: 1800 }, 1550).at(-1).mood, 'glad')
})

// Somebody eats next to nothing for ten days, writes nothing about food for ten days, or a tea of no
// calories, and does everything else by the book.
const starving = {
  'a tenth of the norm': { kcal: 0.1, protein: 0.1, fat: 0.1 },
  'only tea': { kcal: 0, protein: 0, fat: 0 },
  'half of the norm': { kcal: 0.5, protein: 0.5, fat: 0.5 },
  'no word about food': null,
}
test('ten days without food: no praise, no drama, a calm sentence only for this person', () => {
  for (const [name, change] of Object.entries(starving)) {
    const from = shift(born, 14)
    const hers = parent('she', she, (n) => (n >= 14 && n < 24 && change ? change : {}))
    if (!change)
      for (let n = 14; n < 24; n++) {
        const { meals, kcal, protein, fat, ...rest } = hers.days[shift(born, n)]
        assert.ok(meals && kcal && protein && fat)
        hers.days[shift(born, n)] = rest
      }
    const parents = [parent('he', he), hers]
    const usual = [parent('he', he), parent('she', she)]
    for (let n = 0; n < 17; n++)
      for (const hour of [9, 19, 22]) {
        const date = shift(from, n)
        const at = `${name}, day ${n + 1}, ${hour} o'clock`
        const mine = see(parents, date, { me: 'she', hour })
        const other = see(parents, date, { me: 'he', hour })
        // Without a word about food the days before still count for three days.
        if (change ? n > 0 || hour > 21 : n > 2) assert.ok(n > 9 || mine.mood !== 'glad', at)
        assert.notEqual(mine.mood, 'ill', at)
        assert.notEqual(mine.wish.kind, 'lighter', at)
        assert.ok(n > 9 || n < 3 || mine.mine.light === null, at)
        // Three finished days below 60 %, then food is no subject for a week after the last of them.
        assert.equal(mine.calm, !!change && n >= 3 && n < 17, at)
        if (mine.calm) {
          assert.deepEqual([mine.mine.food, mine.mine.light], [null, null], at)
          assert.ok(!['eat', 'protein', 'lighter'].includes(mine.wish.kind), at)
          assert.ok(!(mine.wish.kind === 'write' && mine.wish.need !== 'energy'), at)
          assert.equal(mine.mood, 'calm', at)
        }
        // The other one never learns it: no sentence, no wish, no face, a need in three steps.
        assert.equal(other.calm, false, at)
        assert.ok(['glad', 'calm'].includes(other.mood), at)
        assert.notEqual(other.wish.mine && other.wish.kind, 'eat', at)
        if (n >= 3) {
          const { needs, ...rest } = other
          const { needs: before, ...same } = see(usual, date, { me: 'he', hour })
          assert.deepEqual(rest.parents, same.parents, at)
          assert.equal(needs.food, before.food, at)
          assert.equal(needs.light, before.light, at)
        }
      }
    // It still grows: what somebody eats never decides about that.
    assert.equal(daysTogether({ parents, date: last, hour: 22, born }).length, 56, name)
    const well = see(parents, shift(from, 20), { me: 'she' })
    assert.deepEqual([well.calm, well.mood], [false, 'glad'], name)
  }
})

test('without food there is no bowl, no wish and no judgement, only on this phone', () => {
  const bowls = [{ id: 'm', name: 'Плов', kcal: 5000, fat: 300 }]
  const wild = parent('she', she, () => ({ kcal: 2, fat: 3, protein: 0.1 }))
  const parents = [parent('he', he), { ...wild, foodless: true, bowls, sees: ['meals'] }]
  for (const hour of [12, 19, 22]) {
    const pet = see(parents, shift(born, 9), { me: 'she', hour })
    assert.deepEqual(
      [pet.needs.food, pet.needs.light, pet.mine.food, pet.mine.light],
      Array(4).fill(null),
    )
    assert.deepEqual([pet.today.bowls, pet.foodless, pet.mood], [[], true, 'glad'])
    assert.deepEqual([pet.mine.power, pet.wish.kind], [5, 'none'])
    const other = see(parents, shift(born, 9), { me: 'he', hour })
    assert.deepEqual([other.needs, other.foodless], [full(3), false])
  }
})

test('a person without a norm fills the bowl with meals, no number is made up', () => {
  const goals = { about: { born: 2012 }, kcal: null, fat: null, protein: null }
  const day = { meals: 3, kcal: 1500, protein: 50, fat: 40, sleep: 8.5, water: 2000 }
  const pet = alone(person(goals, thursday, day), thursday, 22)
  assert.deepEqual([pet.mine.food, pet.mine.light, pet.needs.light], [5, null, null])
  assert.deepEqual([pet.mood, pet.wish.kind], ['glad', 'none'])
})

test('a missed training shows, a made up one, a day of rest and a pause do not', () => {
  const missed = dayOf(he, thursday, { train: false })
  assert.ok(alone(person(he, thursday, missed), thursday, 22).mine.power < 4)
  // Friday is a day of rest. Trained there, Thursday is made up.
  const rest = { [thursday]: missed }
  const still = alone(person(he, friday, dayOf(he, friday), rest), friday, 18)
  assert.deepEqual(still.wish, { need: 'power', kind: 'train', mine: true })
  const done = { ...dayOf(he, friday), trained: true }
  assert.equal(alone(person(he, friday, done, rest), friday, 22).mine.power, 5)
  const ease = { since: thursday, until: thursday, places: ['knee', 'shoulder', 'back', 'elbow'] }
  assert.equal(alone(person({ ...he, ease }, thursday, missed), thursday, 22).mine.power, 5)
})

test('nobody is sent for a walk on a leg that hurts', () => {
  const lazy = Object.fromEntries(
    [0, 1, 2, 3, 4, 5].map((ago) => [shift(friday, -ago), dayOf(he, friday, { steps: 0.1 })]),
  )
  assert.equal(alone(person(he, friday, lazy[friday], lazy), friday, 18).wish.kind, 'walk')
  const ease = { since: shift(friday, -9), until: friday, places: ['ankle'] }
  const pet = alone(person({ ...he, ease }, friday, lazy[friday], lazy), friday, 18)
  assert.notEqual(pet.wish.kind, 'walk')
  assert.equal(pet.mine.energy, 5)
})

test('care pleases for a day and heals nothing', () => {
  const heavy = dayOf(he, thursday, { fat: 1.7 })
  const look = (care, day = heavy) => alone(person(he, thursday, day), thursday, 22, { care })
  const plain = look({})
  const pleased = look({ stroke: 50, play: 50, feed: 4 })
  assert.deepEqual([plain.mood, pleased.mood], ['calm', 'glad'])
  assert.deepEqual([pleased.needs, pleased.mine], [plain.needs, plain.mine])
  assert.deepEqual(pleased.today.care, { stroke: 50, play: 50 })
  assert.equal(look({ stroke: 2 }).mood, 'calm')
  const bad = dayOf(he, thursday, { steps: 0.05, sleep: 3 })
  const two = person(he, thursday, bad, { [wednesday]: bad })
  for (const care of [{}, { stroke: 50 }])
    assert.equal(alone(two, thursday, 22, { care }).mood, 'sleepy')
})

test('it grows with the days together and never gives anything back', () => {
  assert.deepEqual(STAGES, [0, 3, 21, 60])
  const at = (days, more) => alone(person(he, thursday), thursday, 12, { days, ...more })
  const row = ({ stage, next, things, wears }) => [stage, next, things.length, wears]
  assert.deepEqual(row(at(0)), [0, 3, 0, null])
  assert.deepEqual(row(at(2)), [0, 3, 1, null], 'the toy of the second day is not worn')
  assert.deepEqual(at(2).things, ['wool'])
  assert.deepEqual(row(at(3)), [1, 21, 2, 'scarf'])
  assert.deepEqual(row(at(7)), [1, 21, 3, 'takiya'])
  assert.deepEqual(row(at(21)), [2, 60, 4, 'blanket'])
  assert.deepEqual(row(at(60)), [3, null, 5, 'bell'])
  assert.deepEqual(
    at(500).things,
    THINGS.map(({ id }) => id),
  )
  assert.equal(at(9, { wears: 'scarf' }).wears, 'scarf')
  assert.equal(at(9, { wears: 'none' }).wears, null)
  assert.equal(at(3, { wears: 'bell' }).wears, 'scarf')
  assert.equal(at(3, { wears: 'wool' }).wears, 'scarf')
})

test('any word makes a day together, whatever the needs are', () => {
  const date = shift(born, 4)
  const with_ = (one, two) =>
    daysTogether({
      parents: [
        { id: 'he', goals: he, days: { [shift(date, -1)]: { water: 200 }, [date]: one } },
        { id: 'she', goals: she, days: { [shift(date, -1)]: { water: 200 }, [date]: two } },
      ],
      ...{ date, hour: 1, born },
    }).includes(date)
  const words = [
    { meals: 1, kcal: 9000, fat: 900 },
    { trained: true },
    { steps: 12, typed: true },
    { water: 200 },
    { weighed: true },
    { sleep: 2 },
  ]
  for (const one of words) for (const two of words) assert.ok(with_(one, two))
  // Steps that a phone sends alone are not a word of anybody.
  assert.ok(!with_({ water: 200 }, { steps: 9000, typed: 0 }))
  assert.ok(!with_({ water: 200 }, undefined))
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
  // Only that it was written down is a word like any other.
  assert.equal(of([entry('weight', { kg: 80 })]).parents[0].written, true)
  assert.deepEqual(of([entry('weight', { kg: 80 })]), of([entry('weight', { kg: 40 })]))
  // Steps that a phone sent alone are no diary, a planned set that was not done is no training.
  assert.equal(of([entry('steps', { count: 9000, source: 'device' })]).parents[0].written, false)
  const planned = entry('workouts', { setsData: [{ kg: 60, reps: 8, done: false }] })
  assert.equal(of([planned]).today.trained, false)
})

// TWO PARENTS

test('each of two gives half, and both see the same needs', () => {
  for (const key of ['little', 'fat', 'still', 'silent']) {
    const { parents } = pairs[key]
    for (const n of [0, 5, 20, 30]) {
      const date = shift(born, n)
      const his = see(parents, date, { me: 'he' })
      const hers = see(parents, date, { me: 'she' })
      for (const key of ['needs', 'strong', 'stage', 'days', 'things', 'visit', 'rest'])
        assert.deepEqual(his[key], hers[key], `${key} ${n} ${key}`)
    }
  }
  // One half is fine, one is not. The other way round it is the same.
  assert.equal(see(pairs.little.parents, shift(born, 10)).needs.food, 2)
  assert.equal(see([...pairs.little.parents].reverse(), shift(born, 10)).needs.food, 2)
})

test('the one whose half is low sees it, the other phone shows a need and no name', () => {
  const { parents } = pairs.little
  const date = shift(born, 10)
  const hers = see(parents, date, { me: 'she' })
  assert.deepEqual([hers.wish, hers.mood], [{ need: 'food', kind: 'eat', mine: true }, 'hungry'])
  const his = see(parents, date, { me: 'he' })
  assert.deepEqual([his.wish, his.mood], [{ need: null, kind: 'none', mine: true }, 'calm'])
  // A walk is good for both, so it may be proposed to both.
  const lazy = [parent('he', he), parent('she', she, () => ({ steps: 0.05, sleep: 4 }))]
  assert.deepEqual(see(lazy, date, { me: 'he', hour: 12 }).wish, {
    need: 'energy',
    kind: 'walk',
    mine: false,
  })
})

test('one look at a need leaves at least three steps of the other half possible, many days two', () => {
  // Whatever the own half is, and also when somebody tries all of them on the same day.
  const steps = [0, 1, 2, 3, 4, 5]
  const left = new Map()
  for (const other of steps) {
    const seen = steps.map((own) => jointFrom([own, other], 2)).join()
    left.set(seen, [...(left.get(seen) ?? []), other])
  }
  assert.deepEqual(
    [...left.values()],
    [
      [0, 1, 2],
      [3, 4, 5],
    ],
  )
  // Somebody who writes nothing about a need sees 1 or 3, which are the same two groups.
  assert.deepEqual(
    steps.map((other) => jointFrom([null, other], 2)),
    [1, 1, 1, 3, 3, 3],
  )
  // The means of three days overlap, so days in a row tell a little more. All courses of six days
  // whose values are tenths, `null` is a day without an entry.
  const values = [null, 0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1]
  let courses = new Map()
  for (const a of values) for (const b of values) courses.set(`${a} ${b}`, [a, b, new Set([''])])
  for (let day = 0; day < 6; day++) {
    const found = new Map()
    const next = new Map()
    for (const [two, one, histories] of courses.values())
      for (const today of values) {
        const half = halfFrom(today, one, two)
        const key = `${one} ${today}`
        if (!next.has(key)) next.set(key, [one, today, new Set()])
        for (const history of histories) {
          const seen = history + (jointFrom([5, half], 2) ?? '-')
          next.get(key)[2].add(seen)
          if (!found.has(seen)) found.set(seen, new Set())
          found.get(seen).add(half ?? 'nothing')
        }
      }
    for (const [seen, halves] of found) assert.ok(halves.size >= (day ? 2 : 3), `${seen} ${[...halves]}`)
    courses = next
  }
})

test('a low own half does not tell that the food of the other one is not judged', () => {
  const dates = Array.from({ length: 14 }, (_, n) => shift(thursday, n - 14))
  const diary = (goals, change) =>
    Object.fromEntries(
      dates.flatMap((date, n) => (change(n) ? [[date, dayOf(goals, date, change(n))]] : [])),
    )
  // With and without a plan: without one the protein is all that `power` has.
  for (const goals of [she, { ...she, week: null }])
    for (const own of [{}, { kcal: 0.62, fat: 2, protein: 0.1, train: false }]) {
      const seen = (change, more) =>
        dates.map((date) =>
          NEEDS.map((need) => {
            const he_ = { id: 'he', me: true, goals: he, days: diary(he, () => own) }
            const she_ = { id: 'she', goals, days: diary(goals, change), ...more }
            const until = (one) => ({
              ...one,
              days: Object.fromEntries(Object.entries(one.days).filter(([day]) => day <= date)),
            })
            const parents = [until(he_), until(she_)]
            return petOf({ parents, date, hour: 22, born: dates[0] }).needs[need]
          }).join(''),
        )
      const usual = seen(() => ({}))
      const little = { kcal: 0.5, fat: 0.5, protein: 0.5 }
      assert.deepEqual(
        seen(() => ({ kcal: 1.5, fat: 2 }), { foodless: true }),
        usual,
      )
      assert.deepEqual(
        seen(() => little, { foodless: true }),
        usual,
      )
      // From the third evening on nothing is judged for a week.
      const hungry = seen((n) => (n >= 3 && n < 6 ? little : {}))
      assert.notDeepEqual(hungry.slice(3, 5), usual.slice(3, 5))
      assert.deepEqual(hungry.slice(6, 13), usual.slice(6, 13))
      // Somebody who writes nothing any more is not waited for, with or without food in the pet.
      const gone = (n) => (n < 7 ? {} : null)
      assert.deepEqual(seen(gone, { foodless: true }), seen(gone))
    }
})

test('nothing but the three steps and the word of today crosses over', () => {
  // Diaries of her that look the same from outside, with his own diary as he likes. He tries a full
  // day, an empty one, a heavy one and no diary, at three hours, and gets the same answers.
  const date = shift(born, 9)
  const own = [{}, { kcal: 0.3, fat: 0.2 }, { fat: 2.5, kcal: 2 }, { steps: 0.1, sleep: 3 }, null]
  const tries = (hers) =>
    own.flatMap((change) =>
      [8, 19, 22].map((hour) => {
        const his = parent('he', he, (n) => (n < 9 ? {} : change))
        return see([his, hers], date, { me: 'he', hour })
      }),
    )
  const secret = {
    ...{ bowls: [{ id: 'm', name: 'Плов', kcal: 1234, fat: 77, parts: [{ id: 1, grams: 333 }] }] },
    ...{ foodless: false },
  }
  const base = tries({ ...parent('she', she), bowls: secret.bowls })
  for (const change of [
    { kcal: 1.08, protein: 1.3, fat: 0.8, steps: 1.75, sleep: 9 },
    { kcal: 0.87, protein: 0.95, fat: 1.05, steps: 1.1, sleep: 7 },
    { kcal: 0.8, protein: 0.75, fat: 1.2, steps: 0.8, sleep: 6.4, water: 900 },
  ])
    assert.deepEqual(tries({ ...parent('she', she, () => change), ...secret, bowls: [] }), base)
  assert.doesNotMatch(JSON.stringify(base), /Плов|333|1234|grams|kcal/)
  // Not a trace of the way her half is made: no training, no number of meals, no steps, no face.
  for (const pet of base) {
    assert.deepEqual(Object.keys(pet.parents[1]), ['id', 'name', 'me', 'written'])
    assert.ok(pet.today.bowls.every((bowl) => bowl.mine))
    assert.equal(pet.today.both, false)
  }
  // The low ones look the same as well, whether it is too little, too much or a bad night.
  const low = (change) => {
    // In the evening: until then a day that is full already counts, and one that is not does not.
    const pets = tries(parent('she', she, () => change)).filter((_, i) => i % 3 === 2)
    return pets.map(({ needs, ...rest }) => [needs.food, needs.power, rest.mood, rest.wish, rest.today])
  }
  assert.deepEqual(low({ kcal: 0.62 }), low({ kcal: 1.48 }))
  // With the access to a part of the diary this part is there, and only it.
  const both = Array.from({ length: 7 }, (_, n) => shift(born, n)).find((day) =>
    [he, she].every((goals) => dayOf(goals, day).trained),
  )
  const open = (sees) =>
    see([parent('he', he), { ...parent('she', she), ...secret, sees }], both, { me: 'he' }).today
  assert.match(JSON.stringify(open(['meals'])), /Плов.*333/)
  assert.doesNotMatch(JSON.stringify(open(['meals'])), /1234|kcal/)
  assert.doesNotMatch(JSON.stringify(open(['workouts', 'steps', 'sleep'])), /Плов/)
  assert.deepEqual([open(['workouts']).both, open(['meals']).both], [true, false])
  const walk = (sees) => {
    const hers = { ...parent('she', she, () => ({ steps: 0.5 })), sees }
    return see([parent('he', he), hers], date, { me: 'he' }).today.road
  }
  assert.deepEqual([walk(['steps']), walk(['meals'])], [0.75, 1])
})

test('who stops is not waited for after three days, and nobody is told', () => {
  const day = (n) => course('stops')[n - 1]
  assert.deepEqual(
    [14, 15, 16, 17, 18, 19].map((n) => day(n).pets[0].days),
    [14, 14, 14, 14, 15, 16],
  )
  // The whole need is his now, silently: the answer names nobody.
  assert.deepEqual(day(20).pets[0].needs, full(3))
  assert.deepEqual([day(20).pets[0].mood, day(20).pets[0].wish.kind], ['glad', 'none'])
  // With the first word it is half and half again at once.
  const { parents } = pairs.stops
  const date = shift(born, 20)
  const back = {
    ...parents[1],
    days: { ...parents[1].days, [date]: { meals: 1, kcal: 3000, fat: 150 } },
  }
  assert.equal(see(parents, date).needs.food, 3)
  assert.equal(see([parents[0], back], date).needs.food, 2)
  const count = (list, d) => daysTogether({ parents: list, date: d, hour: 22, born }).includes(d)
  const next = shift(date, 1)
  assert.ok(count(parents, next) && !count([parents[0], back], next), 'and waited for again')
})

test('a rest lets everything stand still', () => {
  const from = shift(born, 14)
  const { parents, rests } = pairs.rest
  const before = { ...see(parents, shift(from, -1)), strong: see(parents, from, { rests }).strong }
  for (const n of [0, 5, 9])
    for (const me of ['he', 'she']) {
      const pet = see(parents, shift(from, n), { me, rests, days: 14 })
      for (const key of ['needs', 'mine', 'strong']) assert.deepEqual(pet[key], before[key], key)
      assert.deepEqual([pet.mood, pet.wish.kind, pet.visit], ['calm', 'none', null])
      // Nobody is told who asked for it.
      assert.deepEqual(pet.rest, { until: shift(from, 9) })
    }
  // What somebody writes meanwhile is no judgement, and still a day together.
  const wild = parents.map((p) => ({
    ...p,
    days: { ...p.days, [shift(from, 3)]: { meals: 1, kcal: 9000, fat: 500, protein: 1 } },
  }))
  const after = (list, n) => see(list, shift(from, n), { rests })
  assert.deepEqual(after(wild, 3).needs, before.needs)
  assert.equal(after(wild, 3).days, 15)
  // The first day after it starts from there, without a word about what was missed.
  const first = after(parents, 10)
  assert.deepEqual([first.needs, first.mood, first.rest, first.visit], [full(3), 'glad', null, null])
  assert.equal(first.strong, before.strong)
})

test('tea and a blanket for two days at most, never because of food', () => {
  const tired = { protein: 0.2, train: false, steps: 0.05, sleep: 3 }
  const daily = { ...he, week: Array(7).fill(he.week.find(Boolean)) }
  const course = (change) => {
    const one = parent('he', daily, (n) => (n >= 10 && n < 24 ? change : {}))
    return Array.from({ length: 24 }, (_, i) => see([one], shift(born, 8 + i), { hour: 12 }))
  }
  const pets = course(tired)
  const ill = pets.map(({ mood }) => mood === 'ill')
  assert.equal(ill.filter(Boolean).length, 2)
  assert.equal(ill.lastIndexOf(true) - ill.indexOf(true), 1)
  assert.equal(pets[ill.lastIndexOf(true) + 1].mood, 'calm', 'then it is only quiet')
  for (const pet of pets) if (pet.mood === 'ill') assert.notEqual(pet.wish.kind, 'none')
  for (const food of [
    { kcal: 0.1, protein: 0.1, fat: 0.1 },
    { kcal: 2.5, protein: 0.1, fat: 3 },
  ])
    assert.ok(course(food).every(({ mood }) => mood !== 'ill'))
})

test('a find comes from the own way and the date, never by chance', () => {
  const find = (steps, date = thursday) =>
    alone(person(he, date, dayOf(he, date, { steps })), date, 22).today.find
  assert.equal(find(0.99), null)
  assert.ok(find(1))
  assert.equal(find(1), find(3))
  const week = Array.from({ length: 5 }, (_, n) => find(1, shift(thursday, n)))
  assert.equal(new Set(week).size, 5)
})

test('two parents in different time zones have their own days', () => {
  const his = parent('he', he),
    hers = parent('she', she)
  const date = shift(born, 5)
  // It is already Saturday in Almaty and still Friday in New York.
  const parents = [
    { ...his, me: true, hour: 6 },
    { ...hers, date: shift(date, -1), hour: 20 },
  ]
  const state = { parents, date, hour: 6, born }
  assert.equal(daysTogether(state).length, 5, 'Saturday waits until it begins for her')
  const pet = petOf(state)
  assert.deepEqual(
    pet.parents.map((p) => p.written),
    [true, true],
  )
  assert.deepEqual(pet.needs, full(3))
})

test('eight weeks of made-up people make sense', () => {
  const day = (key, n) => course(key)[n - 1]
  const [good] = day('good', 56).pets
  assert.deepEqual([good.stage, good.days, good.mood, good.strong], [2, 56, 'glad', 1])
  // One never writes: the pet lives and grows with the other one.
  const silent = day('silent', 56)
  assert.deepEqual([silent.pets[0].mood, silent.pets[0].days], ['glad', 53])
  assert.equal(silent.at19[1].wish.kind, 'write')
  const little = day('little', 56)
  assert.deepEqual([little.pets[0].mood, little.pets[1].mood], ['calm', 'hungry'])
  assert.equal(little.at19[1].wish.kind, 'eat')
  assert.equal(day('fat', 28).at19[0].wish.kind, 'lighter')
  assert.equal(day('fat', 28).pets[0].needs.light, 2)
  assert.equal(day('fat', 30).pets[0].mood, 'glad', 'two good days')
  const still = day('still', 56)
  assert.deepEqual([still.pets[0].mood, still.at19[0].wish.kind], ['bored', 'walk'])
  // Coming and leaving, a rest and a visit take nothing away.
  for (const key of Object.keys(pairs)) {
    let before = 0
    for (const { date, pets } of course(key)) {
      assert.ok(pets[0].days >= before, `${key} ${date}`)
      before = pets[0].days
    }
  }
  assert.deepEqual([day('away', 20).pets[0].visit, day('away', 22).pets[0].visit], ['away', 'back'])
})
