// What a person says about the health, Ramadan and the strength of a pain: which cards it opens and closes, when
// it is asked, and how it ends.
import test from 'node:test'
import assert from 'node:assert/strict'
import { allCards, cardById, files } from '../src/cardFiles.js'
import { answerCards } from '../src/cardAnswer.js'
import { askPain, offers, stopped } from '../src/cardWeek.js'
import { answerNow } from '../src/coachNow.js'
import { days, shift } from '../src/day.js'
import { HEALTH, choicesFor, flagsOf, needsHealth, onlyNurses, weightForDoctor } from '../src/health.js'
import { visibleGoals } from '../src/norms.js'
import { BY_DAY, DOCTOR_CARDS, meant } from '../src/pickCard.js'
import { asksFasting, fasts, ramadanAt } from '../src/ramadan.js'
import { signalsOf } from '../src/signals.js'
import { PLACES, STRONG_PAIN, painNow } from '../src/wellbeing.js'
import { diaryOf, people } from './made-up/eightWeeks.mjs'
import { entry } from './made-up/summer.mjs'

const today = '2026-12-23'
const said = (...has) => ({ health: { has, date: today } })
const see = (person, { goals = {}, more = [], kept = null, on = today } = {}) => {
  const saved = { ...person.goals, ...goals }
  const items = [...diaryOf(person).filter((e) => !e.pain), ...more]
  const told = answerNow({ items, goals: saved, today: on, hour: 12 })
  return offers({ items, saved, today: on, files, told, kept })
}
const ids = ({ order, training, food, advice }) =>
  order.map((slot) => ({ training: training?.card, food: food?.card, doctor: advice })[slot]?.id ?? slot)
const first = (...all) => ids(see(...all))[0]
const woman = { about: { ...people.good.goals.about, sex: 'f' } }

// THE ANSWERS

test('the answers become the signals of the cards, a mother who nurses gets what a pregnancy closes', () => {
  assert.deepEqual(Object.keys(HEALTH), ['pregnancy', 'nursing', 'illness', 'eatingDisorder'])
  assert.deepEqual(choicesFor({ sex: 'm' }), ['illness', 'eatingDisorder'])
  assert.deepEqual(choicesFor({ sex: 'f' }).length, 4)
  // Without the sex everybody may say it.
  assert.deepEqual(choicesFor(undefined).length, 4)
  assert.deepEqual(flagsOf(said('nursing', 'illness')), ['pregnancy', 'illness'])
  assert.deepEqual(flagsOf(said('nursing', 'pregnancy')), ['pregnancy'])
  for (const goals of [{}, said(), { health: { skip: true, date: today } }]) {
    assert.deepEqual(flagsOf(goals), [])
    assert.equal(weightForDoctor(goals), false)
  }
  assert.deepEqual(
    [onlyNurses(said('nursing')), onlyNurses(said('nursing', 'pregnancy'))],
    [true, false],
  )
  assert.equal(weightForDoctor(said('illness')), false)
  for (const key of ['pregnancy', 'nursing', 'eatingDisorder'])
    assert.equal(weightForDoctor(said(key)), true)
})

test('each answer brings its own card first and closes what is not for this person', () => {
  const before = see(people.good, { goals: woman })
  assert.equal(before.training.card.id, 'training-add-rep')
  const now = (...has) => see(people.good, { goals: { ...woman, ...said(...has) } })
  assert.deepEqual(ids(now('pregnancy')), ['recovery-pregnancy-walk'])
  assert.deepEqual(ids(now('illness')), ['recovery-illness-start'])
  assert.deepEqual(ids(now('eatingDisorder')), ['food-food-fear'])
  // The walk for a pregnancy is written for a pregnancy. No training card is meant for her either.
  const nurses = now('nursing')
  assert.ok(!ids(nurses).includes('recovery-pregnancy-walk'))
  assert.equal(nurses.training, null)
  for (const card of files.training) assert.ok(card.notFor.includes('pregnancy'), card.id)
  // Without an answer nothing changes.
  const skipped = see(people.good, { goals: { ...woman, health: { skip: true, date: today } } })
  assert.deepEqual(ids(skipped), ids(before))
})

test('with the goal to lose weight a doctor comes first, in the diary and in what the server sends', () => {
  const saved = { ...people.losing.goals, ...said('nursing') }
  assert.equal(first(people.losing, { goals: said('nursing') }), 'food-no-diet-pregnancy')
  assert.equal(first(people.losing, { goals: said('pregnancy') }), 'food-no-diet-pregnancy')
  assert.ok(ids(see(people.losing, { goals: said('eatingDisorder') })).includes('food-no-loss-now'))
  // The server takes the goal back before the page sees it. The page still knows why.
  const sent = visibleGoals(saved, 65, today)
  assert.deepEqual([sent.about.aim, sent.weight, sent.held], ['keep', null, 'lose'])
  assert.equal(first(people.losing, { goals: sent }), 'food-no-diet-pregnancy')
  const thin = visibleGoals(
    { ...people.losing.goals, about: { ...people.losing.goals.about, height: 195 } },
    65,
    today,
  )
  assert.equal(thin.held, 'lowWeight')
  assert.equal(first(people.losing, { goals: thin }), 'food-no-loss-now')
  // Whoever keeps the weight loses no goal.
  assert.ok(!('held' in visibleGoals({ ...people.good.goals, ...said('pregnancy') }, 75, today)))
})

test('it is asked once, and only before a card that is not for everybody', () => {
  const add = cardById.get('training-add-rep'),
    salt = cardById.get('food-vegetables-300')
  assert.ok(needsHealth(add, { about: { sex: 'f' } }))
  assert.ok(!needsHealth(add, { about: { sex: 'm' } }))
  assert.ok(needsHealth(salt, { about: { sex: 'm' } }))
  for (const health of [{ skip: true, date: today }, said().health])
    assert.ok(!needsHealth(salt, { about: { sex: 'f' }, health }))
  const open = allCards.filter((card) => !needsHealth(card, { about: { sex: 'f' } }))
  assert.ok(open.length > 0)
  for (const { notFor } of open)
    assert.ok(!['pregnancy', 'illness', 'eatingDisorder'].some((x) => notFor.includes(x)))
})

test('a task that was taken or kept stops when an answer closes it', () => {
  const add = cardById.get('training-add-rep')
  const run = (...has) => {
    const saved = { ...people.good.goals, ...said(...has) }
    return stopped(add, signalsOf([], saved, today), saved, today)
  }
  assert.equal(run('pregnancy'), 'closed')
  assert.equal(run(), null)
  const kept = {
    week: '2026-12-21',
    off: [],
    shown: {},
    food: { id: 'food-vegetables-300', lift: null },
  }
  assert.equal(see(people.good, { kept }).food.card.id, 'food-vegetables-300')
  assert.equal(see(people.good, { kept, goals: said('illness') }).food.card.id, 'recovery-illness-start')
})

// RAMADAN

test('Ramadan is known two days ahead by the calendar of the phone and asked once', () => {
  const month = { since: '2027-02-08', until: '2027-03-08' }
  assert.equal(ramadanAt('2026-12-25'), null)
  assert.equal(ramadanAt('2027-02-05'), null)
  assert.deepEqual(ramadanAt('2027-02-06'), month)
  assert.deepEqual(ramadanAt('2027-02-08'), month)
  assert.equal(ramadanAt('2027-03-08').until, '2027-03-08')
  assert.equal(ramadanAt('2027-03-09'), null)
  assert.deepEqual(asksFasting({}, '2027-02-10').until, month.until)
  // «Yes» and «no» are both an answer for this month, not for the next year.
  assert.equal(asksFasting({ fasting: month }, '2027-02-10'), null)
  assert.equal(asksFasting({ fasting: { ...month, off: true } }, '2027-02-10'), null)
  assert.ok(asksFasting({ fasting: month }, '2028-02-01'))
  assert.equal(asksFasting({}, today), null)
})

test('the switch ends by itself on its last day', () => {
  const goals = { fasting: { since: '2027-02-08', until: '2027-03-08' } }
  assert.deepEqual(
    ['2027-02-07', '2027-02-08', '2027-03-08', '2027-03-09'].map((date) => fasts(goals, date)),
    [false, true, true, false],
  )
  assert.equal(fasts({ fasting: { ...goals.fasting, off: true } }, '2027-02-10'), false)
  assert.equal(fasts({}, today), false)
})

test('while somebody fasts no card speaks of a meal, water or coffee by day', () => {
  const fasting = { since: today, until: shift(today, 20) }
  assert.equal(first(people.good, { goals: { fasting } }), 'food-ramadan-training')
  for (const id of BY_DAY) assert.ok(cardById.has(id), id)
  const DAYTIME =
    /завтрак|обед(?!и)|полдник|кофе|днём|перед тренировкой|с утра|до \d+:00|после утреннего/i
  // «Breakfast stays» is no meal to eat by day, and a card for a doctor does not wait for the evening.
  const LOOKED_AT = ['food-food-fear']
  for (const goal of ['gain', 'lose', 'health'])
    for (const card of allCards) {
      const person = { goal, level: card.level.at(-1), place: card.place, flags: [], unsure: [] }
      if (!meant(card, person, { said: ['ramadan'] }) || LOOKED_AT.includes(card.id)) continue
      const text = [card.ru.title, card.ru.say, card.task.what].join(' ')
      assert.doesNotMatch(text, DAYTIME, card.id)
    }
  // The helper does not give them either.
  const { good } = people
  const ask = (more) =>
    answerCards('кофе перед тренировкой', {
      ...{ items: diaryOf(good), saved: { ...good.goals, ...more }, today, cards: allCards, told: null },
    }).cards
  assert.deepEqual(ask({ fasting }), [])
})

// THE PAIN

const hurts = (pain, painLevel, date = today) =>
  entry('feeling', date, { pain, ...(painLevel !== undefined && { painLevel }) })

test('without the strength no card about a joint comes, the question stands there', () => {
  const { order, pain, food } = see(people.good, { more: [hurts('knee')] })
  assert.equal(order[0], 'pain')
  assert.equal(pain.place, 'knee')
  assert.ok(!food?.card.when.some(({ signal }) => signal === 'pain'))
  // In the chest nobody asks how strong it is.
  assert.equal(askPain([hurts('chest')], {}, today), null)
  assert.equal(first(people.good, { more: [hurts('chest')] }), 'recovery-pain-chest')
})

test('every place has its card, seven of ten stops the training, zero is no pain', () => {
  for (const place of Object.keys(PLACES)) {
    const own = `recovery-pain-${place === 'foot' ? 'ankle' : place}`
    if (place === 'chest') continue
    if (cardById.has(own)) assert.equal(first(people.good, { more: [hurts(place, 4)] }), own)
    for (const level of [STRONG_PAIN, 10])
      assert.equal(first(people.good, { more: [hurts(place, level)] }), 'recovery-pain-strong', place)
  }
  assert.equal(painNow([hurts('knee', 0)], null, today), null)
  assert.equal(first(people.good, { more: [hurts('knee', 0)] }), 'training-add-rep')
  assert.equal(painNow([hurts('knee', 5)], null, today).level, 5)
})

test('a pain does not wait: no kept card, no running task and no rest of four weeks holds it back', () => {
  const strong = [hurts('knee', 8)]
  const week = '2026-12-21'
  const kept = (id, more) => ({ week, off: [], shown: {}, food: { id, lift: null }, ...more })
  const is = (all) => assert.equal(first(people.good, { more: strong, ...all }), 'recovery-pain-strong')
  is({ kept: kept('food-vegetables-300') })
  is({ kept: kept('recovery-pain-knee') })
  is({ kept: { week, off: [], shown: { 'recovery-pain-strong': shift(week, -7) } } })
  const run = { id: 'recovery-sleep-30-minutes', since: today }
  is({ goals: { cards: { on: [run], past: [] } } })
  const past = [{ id: 'recovery-pain-strong', date: shift(week, -3), how: 'no' }]
  is({ goals: { cards: { on: [run], past } } })
  // It stands beside the running task without being asked for. An ordinary card does not.
  const goals = { cards: { on: [run], past: [] } }
  assert.equal(see(people.good, { more: strong, goals }).first, true)
  assert.equal(see(people.good, { goals }).first, false)
  assert.equal(see(people.good, { goals }).food, null)
})

test('the cards for a doctor come only as words, never as a task of the week', () => {
  for (const date of days(today, 7))
    for (const has of [['pregnancy'], ['eatingDisorder'], ['illness']]) {
      const { food, training } = see(people.losing, { goals: said(...has), on: date })
      for (const offer of [food, training]) assert.ok(!DOCTOR_CARDS.includes(offer?.card.id))
    }
})
