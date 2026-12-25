// The coaching cards: their texts, the choice for the situations of the authors, the rule that goes before
// every card, and the signals of a diary.
import test from 'node:test'
import assert from 'node:assert/strict'
import { files, allCards, cardById } from '../src/cardFiles.js'
import { CARE, aboutWeight, forDoctor, pair, pick, pickOne } from '../src/pickCard.js'
import { UNKNOWN, feelOf, personOf, sameFor, signalsOf } from '../src/signals.js'
import { catalog } from '../src/catalog.js'
import kkWords from '../src/kk.js'
import { goals as savedGoals } from '../server/shared.js'
import { days, shift } from '../src/day.js'
import * as check from './cards/check.mjs'
import { CHECKED, FOOD, GRADED, TRAINING } from './cards/sets.mjs'
import { diaryOf, people } from './made-up/eightWeeks.mjs'

const today = '2026-12-21'
const ids = (cards) => cards.map(({ id }) => id)
const FIELDS = ['what', 'measure', 'success', 'next', 'else']

// THE TEXTS

test('every card has all its words in both languages', () => {
  assert.equal(files.training.length, 90)
  assert.equal(files.food.length, 94)
  assert.equal(cardById.size, allCards.length)
  for (const card of allCards) {
    for (const lang of ['ru', 'kk'])
      for (const key of ['title', 'say', 'why'])
        assert.ok(card[lang][key]?.trim(), `${card.id} ${lang}.${key}`)
    for (const key of FIELDS) {
      assert.ok(card.task[key]?.trim(), `${card.id} ${key}`)
      assert.ok(card.kkTask?.[key]?.trim(), `${card.id} kk ${key}`)
    }
    assert.ok(card.sources.length && card.sources.every((s) => /^https:\/\//.test(s.url)), card.id)
    assert.ok(['strong', 'fair', 'practice'].includes(card.proof), card.id)
  }
})

const words = (text) => text.toLowerCase().match(/[а-яёәғқңөұүһі]+/g) ?? []
test('the Kazakh tasks are Kazakh, hold the same numbers and no gender', () => {
  const lines = Object.entries(kkWords).filter(([, own]) => own)
  // Words that both languages write alike, or that only look alike.
  const same = 'секунды минуты граммы блок протеин таза он те'.split(' ')
  const kazakh = new Set([...same, ...lines.flatMap(([, own]) => words(own))])
  const russian = new Set(lines.flatMap(([key]) => words(key)))
  for (const { kk, ru, task } of allCards) {
    Object.values(kk)
      .flatMap(words)
      .forEach((w) => kazakh.add(w))
    ;[...Object.values(ru), ...FIELDS.map((key) => task[key])]
      .flatMap(words)
      .forEach((w) => russian.add(w))
  }
  // «пять подходов» and «5 тәсіл» are the same number, so are «г/кг» and «1 кг салмаққа».
  const spelled = [
    'training-failed-twice.what',
    'training-pullup-singles.what',
    'food-protein-in-deficit.measure',
    'food-protein-shop.measure',
    'food-protein-no-meat.measure',
    'food-protein-four-meals.what',
  ]
  const numbers = (text) =>
    (text.replace(/\[[^\]]*\]/g, '').match(/\d+(?:[.,:]\d+)?/g) ?? []).sort().join(' ')
  const links = (text) => (text.match(/\[[^\]]*\]/g) ?? []).join()
  for (const { id, task, kkTask } of allCards)
    for (const key of FIELDS) {
      const alien = words(kkTask[key]).filter((w) => russian.has(w) && !kazakh.has(w))
      assert.deepEqual(alien, [], `${id}.${key}`)
      assert.equal(links(kkTask[key]), links(task[key]), `${id}.${key}`)
      assert.doesNotMatch(kkTask[key], /!|\p{Extended_Pictographic}/u, `${id}.${key}`)
      if (!spelled.includes(`${id}.${key}`))
        assert.equal(numbers(kkTask[key]), numbers(task[key]), `${id}.${key}`)
    }
})

test('a link inside a card leads to a card, and names of exercises are known', () => {
  const names = new Set(catalog.map(({ name }) => name))
  for (const card of allCards) {
    for (const key of FIELDS)
      for (const [, id] of card.task[key].matchAll(/\[([^\]]+)\]/g))
        assert.ok(cardById.has(id), `${card.id}: ${id}`)
    for (const { signal, value } of card.when) {
      if (signal === 'name')
        for (const name of [value].flat()) assert.ok(names.has(name), `${card.id}: ${name}`)
      if (signal === 'doneCard') assert.ok(cardById.has(value), `${card.id}: ${value}`)
    }
    if (card.task.exercise) assert.ok(names.has(card.task.exercise), card.id)
  }
})

test('the check script of the authors finds no mistake in the cards of the app', async () => {
  const lists = await check.wordLists()
  const names = new Set(catalog.map(({ name }) => name))
  const seen = new Map()
  const mistakes = [
    ...check.checkCards(files.training, 'training.json', lists, names, seen),
    ...check.checkCards(files.food, 'food-recovery.json', lists, names, seen),
  ]
  assert.deepEqual(mistakes, [])
  assert.equal(seen.size, 184)
})

// THE CHOICE

const first = (cards, situation) => pick(cards, situation)[0]?.id ?? null
// The rule of the owner goes before the expected card: 16 years old and wants to lose weight. The author of
// the cards allowed the fish there, the owner allows nothing about food.
const CLOSED_BY_RULE = ['k01']

test('training: 47 of 47 situations get the card of a trainer', () => {
  const wrong = TRAINING.flat().filter((s) => first(files.training, s) !== s.card)
  assert.deepEqual(ids(wrong), [])
  assert.equal(TRAINING.flat().length, 47)
})

test('food and recovery: 66 of 67, the last one is closed by the rule about doctors', () => {
  const own = new Set(ids(files.food))
  const wrong = FOOD.flat().filter(
    (s) => first(s.card && !own.has(s.card) ? files.training : files.food, s) !== s.card,
  )
  assert.deepEqual(ids(wrong), CLOSED_BY_RULE)
  assert.equal(FOOD.flat().length, 67)
  const [k01] = wrong
  assert.ok(forDoctor(k01.person))
  assert.equal(first(files.food, k01), null)
})

test('the situations of the third person: the graded card is one of the two, or it belongs to a doctor', () => {
  const doctor = []
  for (const s of CHECKED) {
    // She fasts and nobody asked her: without `said: ramadan` no card can know it. It was graded wrong.
    if (s.id === 'n19') continue
    const two = pair(files, s)
    if (two.doctor && aboutWeight(cardById.get(GRADED[s.id]))) {
      doctor.push(s.id)
      assert.ok(!two.food || !aboutWeight(two.food), s.id)
    } else assert.ok([two.training?.id, two.food?.id].includes(GRADED[s.id]), s.id)
  }
  assert.equal(CHECKED.length, 42)
  assert.deepEqual(doctor, ['n08', 'n16', 'n26', 'p03', 'p12'])
})

test('one card at a time: in all 42 situations the app shows the same card as the check script', () => {
  const both = [...files.training, ...files.food]
  const app = Object.fromEntries(CHECKED.map((s) => [s.id, pickOne(files, s)?.id ?? null]))
  const script = Object.fromEntries(CHECKED.map((s) => [s.id, check.pick(both, s)[0]?.id ?? null]))
  assert.equal(Object.keys(app).length, 42)
  assert.deepEqual(app, script)
  // The same for the 114 situations of the authors.
  const more = [...TRAINING, ...FOOD].flat()
  const differs = more.filter((s) => pickOne(files, s)?.id !== check.pick(both, s)[0]?.id)
  // In these two the script finds two cards of one weight and takes the first of the file. The app takes the one
  // that also knows how often the person trains, in f09 that is the card of the trainer.
  assert.deepEqual(ids(differs), ['f09', 's18'])
  assert.equal(more.length, 114)
  for (const s of differs) {
    const [first, second] = check.pick(both, s)
    assert.equal(first.score, second.score)
    assert.equal(pickOne(files, s).id, second.id)
  }
  // The person who graded them had other words for one: she fasts, but nobody had asked her.
  const other = CHECKED.filter(({ id }) => GRADED[id] && GRADED[id] !== app[id])
  assert.deepEqual(ids(other), [])
})

test('two files, two tasks: a training task never pushes out sleep or food', () => {
  let both = 0
  for (const s of FOOD.flat()) {
    const { training, food } = pair(files, s)
    assert.equal(food?.id ?? null, first(files.food, s))
    if (training && food) both++
    // No training beside an illness, a pain or a visit to a doctor.
    if (food && (food.task.kind === 'rest' || food.area === 'pain')) assert.equal(training, null, s.id)
  }
  assert.equal(both, 11)
})

// THE RULE ABOVE ALL CARDS

// What a card about food or weight cannot do without.
const SPEAKS =
  /ккал|норм[аыуе](?![а-я])|похуд|взвес|дефицит|белк|(?<![а-я])ед[аыуе](?![а-я])|съе(?:шь|да)/i
test('the goal to lose together with a pregnancy, a young age or a low weight: nothing about food', () => {
  const everything = { month: 12, kcalLoggedDays: 6, kcalAgainstNorm: -30, dayKcalAgainstNorm: 40 }
  const signals = {
    ...{ ...everything, weekendKcalAgainstNorm: 30, proteinPerKg: 0.8, fibre: 9, vegetables: 50 },
    ...{ calcium: 200, sodium: 5000, ironShare: 30, sweetDays: 7, mealsPerDay: 2, water: 500 },
    ...{ weightTrendPercentPerWeek: 0, weightWeeks: 5, weighIns: 1, kgToGoalPercent: 8, dietWeeks: 2 },
    ...{ stepsPerDay: 3000, stepsChangePercent: 0, sleepHours: 5, lastNightHours: 4, morning: 'empty' },
    ...{ morningDays: 4, trainingsPerWeek: 3, trainingWeeks: 10, missedTrainings: 2, said: 'hungry' },
    ...{
      eveningKcalShare: 50,
      breakfastProtein: 5,
      eatingOutPerWeek: 5,
      dish: 'plov',
      daysSinceMuscle: 2,
    },
  }
  const situations = [signals, { ...signals, trainingWeeks: 0, trainingsPerWeek: 0, kcalLoggedDays: 0 }]
  // An appointment and a blood test, no word about eating less.
  const ALLOWED = ['recovery-heavy-periods']
  for (const flag of CARE)
    for (const level of ['new', 'middle', 'strong'])
      for (const s of situations) {
        const person = { goal: 'lose', level, place: ['home', 'bar', 'gym'], flags: [flag] }
        assert.ok(forDoctor(person))
        for (const said of ['hungry', 'feast', 'noMeat', 'askSupplements', 'heavyPeriods', 'ramadan'])
          for (const card of pick(files.food, { person, signals: { ...s, said } }))
            if (!ALLOWED.includes(card.id)) {
              const text = [...Object.values(card.ru), ...FIELDS.map((key) => card.task[key])].join(' ')
              assert.doesNotMatch(text, SPEAKS, `${flag}: ${card.id}`)
              assert.ok(!aboutWeight(card), card.id)
            }
        // Without the goal to lose the rule is silent.
        assert.ok(!forDoctor({ ...person, goal: 'health' }))
      }
})

// THE SIGNALS

const entry = (type, date, more) => ({ id: type + date + JSON.stringify(more), type, date, ...more })
const set = (reps, feel, kg = 0) => ({ kg, reps, done: true, ...(feel && { feel }) })
const lift = (date, name, ...setsData) => entry('workouts', date, { name, setsData })
const about = { sex: 'm', born: 2005, height: 180, aim: 'gain' }

test('an empty diary gives no numbers, only what is known', () => {
  const { person, common, lifts } = signalsOf([], {}, today)
  assert.deepEqual(lifts, [])
  assert.deepEqual(common, {
    ...{ trainingWeeks: 0, trainingsPerWeek: 0, cardioPerWeek: 0, kcalLoggedDays: 0 },
    ...{ weightWeeks: 0, weighIns: 0, month: 12 },
  })
  assert.deepEqual(person, {
    ...{ goal: 'health', level: 'new', place: ['home'], flags: [], unsure: ['under18', 'lowWeight'] },
  })
})

test('signals no diary can give are never in the answer', () => {
  for (const p of Object.values(people)) {
    const { common, situations } = signalsOf(diaryOf(p), p.goals, today, { cards: allCards })
    for (const key of UNKNOWN) {
      assert.ok(!(key in common), key)
      assert.ok(
        situations.every(({ signals }) => !(key in signals)),
        key,
      )
    }
    for (const { signals } of situations)
      for (const [key, value] of Object.entries(signals))
        assert.ok(value != null && value === value, key)
  }
})

test('one exercise: the marks, the equal results and the days', () => {
  const items = [
    lift('2026-12-05', 'Отжимания', set(10), set(9)),
    lift('2026-12-09', 'Отжимания', set(12), set(10)),
    lift('2026-12-13', 'Отжимания', set(12), set(11)),
    lift('2026-12-18', 'Отжимания', set(12, 'hard'), set(12, 'hard'), set(10, 'right')),
  ]
  const { lifts } = signalsOf(items, { about }, today)
  assert.equal(lifts.length, 1)
  assert.deepEqual(lifts[0].signals, {
    ...{ name: 'Отжимания', exercise: 'push', muscle: 'chest', sets: 3, lastReps: 12, setFeel: 'hard' },
    ...{ sameResultFor: 2, weeklySetsForMuscle: 3, daysSinceMuscle: 3, orderInTraining: 1 },
  })
})

test('marks: one set that did not work out is enough, few marks say nothing, the day speaks last', () => {
  const failed = { kg: 0, reps: 6, done: true, feel: 'failed', aim: 10 }
  assert.equal(feelOf([{ setsData: [set(10, 'easy'), set(10, 'easy'), failed] }]), 'failed')
  assert.equal(feelOf([{ setsData: [set(10, 'easy'), set(10, 'right')] }]), 'right')
  assert.equal(feelOf([{ setsData: [set(10, 'easy'), set(10), set(10)] }]), null)
  assert.equal(feelOf([{ setsData: [set(10)] }], { after: 'hard' }), 'hard')
  assert.equal(feelOf([{ setsData: [set(10)] }], { after: 'skip' }), null)
})

test('a long break and a lighter week are no standstill', () => {
  const rows = (...dates) => dates.map((date) => lift(date, 'Отжимания', set(12)))
  assert.equal(sameFor(rows('2026-12-01', '2026-12-05', '2026-12-09'), 'Отжимания'), 2)
  assert.equal(sameFor(rows('2026-11-01', '2026-11-05', '2026-12-09'), 'Отжимания'), 0)
  const ease = { since: '2026-12-04', until: '2026-12-10', light: true }
  assert.equal(sameFor(rows('2026-12-01', '2026-12-05', '2026-12-09'), 'Отжимания', ease), 0)
})

test('food counts only on complete days, and a dish nobody knows proves nothing', () => {
  const day = (date, name) =>
    ['Завтрак', 'Обед', 'Ужин'].map((meal) =>
      entry('meals', date, { meal, name, grams: 300, kcal: 900, protein: 30, fat: 20, carbs: 100 }),
    )
  const week = days(shift(today, -7), 7)
  const goals = { about, kcal: 2700, protein: 130 }
  const kg = entry('weight', shift(today, -1), { kg: 75 })
  const known = signalsOf([kg, ...week.flatMap((d) => day(d, 'Гречка с курицей'))], goals, today).common
  assert.equal(known.kcalLoggedDays, 7)
  assert.equal(known.kcalAgainstNorm, 0)
  assert.equal(known.proteinPerKg, 1.2)
  assert.equal(known.vegetables, 0)
  const strange = signalsOf([kg, ...week.flatMap((d) => day(d, 'Ыыы'))], goals, today).common
  assert.equal(strange.kcalLoggedDays, 7)
  for (const key of ['vegetables', 'fibre', 'calcium', 'ironShare']) assert.ok(!(key in strange), key)
  const few = signalsOf(
    [kg, ...week.slice(0, 3).flatMap((d) => day(d, 'Гречка с курицей'))],
    goals,
    today,
  ).common
  assert.equal(few.kcalLoggedDays, 3)
  assert.ok(!('kcalAgainstNorm' in few) && !('proteinPerKg' in few))
})

test('the person: age, weight, place and level come from the diary', () => {
  const kg = (n) => [entry('weight', '2026-12-20', { kg: n })]
  assert.deepEqual(personOf(kg(75), { about }, today).flags, [])
  assert.deepEqual(personOf(kg(55), { about }, today).flags, ['lowWeight'])
  assert.deepEqual(personOf(kg(75), { about: { ...about, born: 2010 } }, today).flags, ['under18'])
  // A goal below the healthy weight counts too.
  const thin = { about: { ...about, aim: 'lose' }, weight: 55 }
  assert.deepEqual(personOf(kg(75), thin, today).flags, ['lowWeight'])
  const bar = lift('2026-12-18', 'Подтягивания', set(6))
  assert.deepEqual(personOf([...kg(75), bar], { about }, today).place, ['home', 'bar'])
  assert.equal(personOf([...kg(75), bar], { about }, today).level, 'middle')
  assert.deepEqual(
    personOf([lift('2026-12-18', 'Жим лёжа', set(8, null, 60))], { about }, today).place,
    ['gym'],
  )
})

test('the server keeps the tasks and refuses anything else', () => {
  const cards = {
    on: [{ id: 'training-add-rep', since: today, name: 'Отжимания', ticks: [today, today] }],
    past: [{ id: 'food-fibre-steps', date: today, how: 'worked' }],
  }
  const saved = savedGoals({ cards }).cards
  assert.deepEqual(saved, { ...cards, on: [{ ...cards.on[0], ticks: [today] }] })
  assert.ok(!('cards' in savedGoals({})))
  const bad = (more) => assert.throws(() => savedGoals({ cards: { ...cards, ...more } }))
  bad({ on: [1, 2, 3].map(() => cards.on[0]) })
  bad({ on: [{ ...cards.on[0], id: '<b>' }] })
  bad({ on: [{ ...cards.on[0], since: 'today' }] })
  bad({ past: [{ ...cards.past[0], how: 'great' }] })
})
