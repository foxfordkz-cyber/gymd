// The task of the week and the answers from the cards: who gets what, what stays closed, how the diary
// follows a task and what the helper says without Claude.
import test from 'node:test'
import assert from 'node:assert/strict'
import { goals as savedGoals } from '../server/shared.js'
import { answerCards, ASKED, FACTS, SUBJECT_CARDS, openText } from '../src/cardAnswer.js'
import { allCards, cardById, files } from '../src/cardFiles.js'
import { MOST_WEEKS, follow, outcome, ruleOf, weeksOf } from '../src/cardFollow.js'
import { cardTopics } from '../src/cardTopics.js'
import * as week from '../src/cardWeek.js'
import { days, shift } from '../src/day.js'
import kk from '../src/kk.js'
import { pickAll } from '../src/pickCard.js'
import { signalsOf } from '../src/signals.js'
import { translator } from '../src/translate.js'
import { diaryOf, people, told } from './made-up/eightWeeks.mjs'
import { entry } from './made-up/summer.mjs'

const today = '2026-12-21'
const say = translator(kk)
const offersOf = (person, { goals = {}, kept = null, more = [], on = today } = {}) => {
  const saved = { ...person.goals, ...goals }
  const items = [...diaryOf(person), ...more]
  return week.offers({
    items,
    saved,
    today: on,
    files,
    told: told({ ...person, goals: saved }, on),
    kept,
  })
}
const idOf = (offer) => offer && [offer.card.id, offer.lift]

// WHO GETS WHAT

test('every card the code names exists, every card can be followed', () => {
  for (const id of [...week.CALM, ...week.MORE_WORK, ...week.LESS_FOOD, ...SUBJECT_CARDS])
    assert.ok(cardById.has(id), id)
  for (const card of allCards) {
    const { by, need } = ruleOf(card)
    assert.ok(by && need >= 1 && need <= 7, card.id)
    assert.ok(weeksOf(card) >= 1 && weeksOf(card) <= MOST_WEEKS, card.id)
  }
})

test('the seven people of the coach get these tasks', () => {
  const got = Object.fromEntries(
    Object.entries(people).map(([id, person]) => {
      const { training, food } = offersOf(person)
      return [id, [idOf(training), idOf(food)]]
    }),
  )
  const first = ['training-order-first', 'Приседания']
  assert.deepEqual(got, {
    hungry: [first, ['food-fibre-steps', null]],
    same: [first, ['food-fibre-steps', null]],
    sleepless: [first, ['food-fibre-steps', null]],
    losing: [
      ['training-form-squat', 'Приседания с гантелью'],
      ['food-vegetables-300', null],
    ],
    fast: [
      ['training-form-squat', 'Приседания с гантелью'],
      ['food-fibre-steps', null],
    ],
    // Pain goes first: no training beside it.
    shoulder: [null, ['food-fibre-steps', null]],
    good: [
      ['training-add-rep', 'Тяга штанги в наклоне'],
      ['food-vegetables-300', null],
    ],
  })
})

test('the coach and the task never speak about one thing', () => {
  for (const [id, person] of Object.entries(people)) {
    const { training, food } = offersOf(person)
    for (const offer of [training, food].filter(Boolean))
      assert.equal(week.coachSpeaks(told(person), offer.card, offer.lift), false, id)
  }
  // The coach raises the bench press: every card about it, or about its muscle, stays silent.
  const coach = told(people.same)
  assert.equal(coach.step.name, 'Жим лёжа')
  assert.ok(week.coachSpeaks(coach, cardById.get('training-add-set'), 'Жим лёжа'))
  assert.ok(week.coachSpeaks(coach, cardById.get('training-chest-gym'), null))
  assert.ok(!week.coachSpeaks(coach, cardById.get('training-legs-gym'), null))
})

test('a pause, a lighter week, a young age or a low weight: nothing that raises the load or cuts food', () => {
  const rest = { since: today, until: shift(today, 6) }
  const about = people.good.goals.about
  const calm = [
    { ease: { ...rest, places: ['shoulder'] } },
    { ease: { ...rest, light: true } },
    { about: { ...about, born: 2010 } },
    // 210 cm and 75 kg are below the healthy weight.
    { about: { ...about, height: 210 } },
  ]
  let seen = 0
  for (const person of Object.values(people))
    for (const goals of calm) {
      const off = []
      // Not only the first card: every one that could come after «Другая».
      for (let past = [], n = 0; n < 12; n++) {
        const { training, food } = offersOf(person, { goals: { ...goals, cards: { on: [], past } } })
        const got = [training, food].filter(Boolean)
        for (const { card } of got) assert.equal(week.raises(card), false, card.id)
        if (!got.length) break
        off.push(...got)
        past = [...past, ...got.map(({ card }) => ({ id: card.id, date: today, how: 'no' }))]
      }
      seen += off.length
    }
  assert.ok(seen > 0)
})

test('to lose weight below 18 or below the healthy weight: a word about the doctor, no food', () => {
  const { about } = people.losing.goals
  for (const change of [{ born: 2010 }, { height: 195 }]) {
    const { food, doctor } = offersOf(people.losing, { goals: { about: { ...about, ...change } } })
    assert.equal(doctor, true)
    assert.ok(!food || !food.card.id.startsWith('food-'))
  }
})

test('an empty diary has its first steps and no task, the first record or a plan opens it', () => {
  const none = (saved, items) => {
    const { training, food, doctor } = week.offers({
      items,
      saved,
      today,
      files,
      told: null,
      kept: null,
    })
    return !training && !food && !doctor
  }
  assert.ok(none({}, []))
  assert.ok(none({ about: { ...people.losing.goals.about, born: 2010 }, week: Array(7).fill(null) }, []))
  assert.ok(!none({}, [entry('meals', today, { name: 'Гречка', grams: 200, kcal: 220 })]))
  assert.ok(!none({ week: people.good.goals.week }, []))
})

// ONE WEEK AFTER THE OTHER

test('the card stays all week, another one comes with a tap, and an old one rests four weeks', () => {
  const person = people.good
  const first = offersOf(person)
  const kept = {
    week: '2026-12-21',
    off: [],
    shown: { [first.training.card.id]: '2026-12-21' },
    training: { id: first.training.card.id, lift: first.training.lift },
  }
  assert.deepEqual(idOf(offersOf(person, { kept, on: '2026-12-26' }).training), idOf(first.training))
  // The next week it does not come again, although nobody touched it.
  assert.notEqual(offersOf(person, { kept, on: '2026-12-28' }).training?.card.id, first.training.card.id)
  // «Другая»
  const no = week.finish(person.goals, first.training.card.id, 'no', today)
  const second = offersOf(person, { goals: no })
  assert.ok(second.training && second.training.card.id !== first.training.card.id)
  const { cards } = no
  const back = (n) => [{ id: first.training.card.id, date: shift(today, -n), how: 'no' }]
  const again = (n) => idOf(offersOf(person, { goals: { cards: { ...cards, past: back(n) } } }).training)
  assert.notDeepEqual(again(week.REST_OF_CARD - 1), idOf(first.training))
  assert.deepEqual(again(week.REST_OF_CARD), idOf(first.training))
  // «Убрать»
  assert.equal(offersOf(person, { kept: { ...kept, off: ['training'] } }).training, null)
  // A taken task leaves its place free of offers.
  const on = week.take(person.goals, { id: first.food.card.id, since: today })
  assert.equal(offersOf(person, { goals: on }).food, null)
})

test('a skill taken from an answer brings its next step, and only for its own exercise', () => {
  const past = (how) => ({
    cards: { on: [], past: [{ id: 'training-pullup-hang', date: shift(today, -1), how }] },
  })
  const pullups = (reps) =>
    [16, 13, 9, 6, 2].map((n) =>
      entry('workouts', shift(today, -n), {
        name: 'Подтягивания',
        setsData: [reps, reps].map((reps) => ({ kg: 0, reps, done: true })),
      }),
    )
  for (const person of [people.good, people.losing])
    for (const more of [[], pullups(2)]) {
      const list = pickAll(
        files.training,
        signalsOf([...diaryOf(person), ...more], { ...person.goals, ...past('worked') }, today, {
          cards: allCards,
        }),
      )
      const skills = list.filter(({ card }) => card.when.some(({ signal }) => signal === 'wants'))
      assert.deepEqual(
        skills.map(idOf),
        more.length ? [['training-pullup-singles', 'Подтягивания']] : [],
      )
    }
  // Who said no does not want it any more.
  const no = signalsOf(
    [...diaryOf(people.good), ...pullups(2)],
    { ...people.good.goals, ...past('no') },
    today,
    { cards: allCards },
  )
  assert.ok(no.lifts.every(({ signals }) => !signals.wants))
})

test('the numbers are those of the person, and the plan changes only for this exercise', () => {
  const { training } = offersOf(people.good)
  const { amount, plan, signals } = training
  assert.equal(amount.reps, signals.lastReps + 1)
  assert.equal(amount.sets, signals.sets)
  const lifts = (list) => list.flatMap((day) => day?.lifts ?? [])
  const old = lifts(people.good.goals.week),
    now = lifts(plan.week)
  assert.equal(old.length, now.length)
  old.forEach((lift, i) => {
    if (lift.name === training.lift)
      assert.deepEqual([now[i].sets, now[i].reps], [amount.sets, amount.reps])
    else assert.deepEqual(now[i], lift)
  })
  // «Поставь это первым» moves the exercise and changes no number.
  const first = offersOf(people.same).training
  const day = first.plan.week.find((d) => d?.lifts.some(({ name }) => name === 'Приседания'))
  assert.equal(day.lifts.filter(({ part }) => part !== 'warm')[0].name, 'Приседания')
  assert.deepEqual(
    lifts(first.plan.week)
      .map(({ name }) => name)
      .sort(),
    lifts(people.same.goals.week)
      .map(({ name }) => name)
      .sort(),
  )
})

test('what a tap saves passes the check of the server', () => {
  const run = { id: 'recovery-steps-plus-3000', since: today, from: 4300 }
  const taken = week.take({}, run)
  assert.deepEqual(savedGoals(taken).cards, taken.cards)
  const ticked = week.tick(taken, run.id, today)
  assert.deepEqual(savedGoals(ticked).cards.on[0].ticks, [today])
  assert.deepEqual(week.tick(ticked, run.id, today).cards.on[0].ticks, [])
  const anew = week.again(ticked, run.id, shift(today, 7))
  assert.deepEqual(anew.cards.on, [{ ...run, since: shift(today, 7) }])
  assert.deepEqual(week.finish(anew, run.id, 'worked', today).cards, {
    on: [],
    past: [{ id: run.id, date: today, how: 'worked' }],
  })
  const three = ['a-b', 'c-d', 'e-f'].reduce((all, id) => week.take(all, { id, since: today }), {})
  assert.deepEqual(
    three.cards.on.map(({ id }) => id),
    ['c-d', 'e-f'],
  )
})

// THE DIARY FOLLOWS

const row = (date, reps, kg = 50) =>
  entry('workouts', date, {
    name: 'Тяга штанги в наклоне',
    setsData: Array.from({ length: 3 }, () => ({ kg, reps, done: true })),
  })
const progress = (id, run, items, saved = {}, on = today) => {
  const card = cardById.get(id)
  const all = { ...people.good.goals, ...saved }
  const is = follow(card, { id, ...run }, items, all, on)
  return { ...is, outcome: outcome(card, is) }
}

test('a lift: the week fills with trainings, the end compares the best sets', () => {
  const name = 'Тяга штанги в наклоне',
    id = 'training-add-rep'
  const { need, by } = ruleOf(cardById.get(id))
  assert.equal(by, 'lift')
  const weeks = weeksOf(cardById.get(id))
  const since = shift(today, -7 * weeks)
  const dates = Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: need }, (_, i) => shift(since, w * 7 + i * 2)),
  ).flat()
  const before = row(shift(since, -3), 8)
  const good = progress(id, { name, since }, [before, ...dates.map((d) => row(d, 9))])
  assert.deepEqual(
    [good.over, good.total, good.asked, good.outcome],
    [true, dates.length, dates.length, 'worked'],
  )
  assert.deepEqual([good.before.reps, good.after.reps], [8, 9])
  assert.equal(progress(id, { name, since }, [before, ...dates.map((d) => row(d, 8))]).outcome, 'not')
  assert.equal(progress(id, { name, since }, [before]).outcome, 'few')
  // While it runs only the days of this week are shown.
  const now = progress(id, { name, since: today }, [before, row(today, 9)])
  assert.deepEqual([now.over, now.week, now.made, now.cells.length], [false, 1, 1, 7])
})

test('a task about a muscle counts its trainings only', () => {
  const id = 'training-legs-gym'
  const legs = entry('workouts', today, {
    name: 'Жим ногами',
    setsData: [{ kg: 100, reps: 10, done: true }],
  })
  assert.equal(progress(id, { since: today }, [row(today, 8)]).made, 0)
  assert.equal(progress(id, { since: today }, [legs]).made, 1)
})

test('food, sleep and steps: a day without a record is no miss, today can still become good', () => {
  const since = shift(today, -3)
  const states = (id, items, run) =>
    progress(id, { since, ...run }, items).cells.map(({ state }) => state)
  const nights = [entry('sleep', since, { hours: 7.5 }), entry('sleep', shift(since, 1), { hours: 5 })]
  assert.deepEqual(states('recovery-sleep-30-minutes', nights), [
    ...['done', 'miss', 'none', 'ahead', 'ahead', 'ahead', 'ahead'],
  ])
  const steps = [5000, 6000, 5200].map((count, i) => entry('steps', shift(since, i), { count }))
  const walk = [...steps, entry('steps', today, { count: 900 })]
  // One thousand more than before the task, not more than some ideal.
  assert.deepEqual(states('recovery-steps-plus-3000', walk, { from: 4500 }).slice(0, 4), [
    ...['miss', 'done', 'miss', 'ahead'],
  ])
  const taps = progress('recovery-stretch-lasting', { since, ticks: [since, today] }, [])
  assert.deepEqual([taps.rule.by, taps.made], ['tap', 2])
})

test('a pause of the coach stops the task and moves its end', () => {
  const id = 'training-add-rep'
  const run = { name: 'Тяга штанги в наклоне', since: today }
  const free = progress(id, run, [])
  const ease = { since: shift(today, 1), until: shift(today, 5), light: true }
  const held = progress(id, run, [], { ease }, shift(today, 2))
  assert.equal(held.paused, true)
  assert.equal(held.end, shift(free.end, 5))
})

test('what the diary cannot see is asked at the end, the rest it says itself', () => {
  const end = (id, items = [], run = {}) =>
    progress(id, { since: shift(today, -7 * weeksOf(cardById.get(id))), ...run }, items).outcome
  const all = days(shift(today, -28), 28)
  assert.equal(end('recovery-stretch-lasting', [], { ticks: all }), 'ask')
  assert.equal(end('recovery-stretch-lasting'), 'few')
  const slept = (hours) => all.map((date) => entry('sleep', date, { hours }))
  assert.equal(end('recovery-sleep-30-minutes', slept(7.5)), 'worked')
  assert.equal(end('recovery-sleep-30-minutes', slept(6)), 'few')
})

// THE HELPER

const ask = (question, person, goals = {}) => {
  const saved = { ...person.goals, ...goals }
  const items = diaryOf(person)
  return answerCards(question, {
    items,
    saved,
    today,
    cards: allCards,
    told: told({ ...person, goals: saved }),
  })
}
const named = (answer) => answer.cards.map(({ card, lift }) => card.id + (lift ? ` · ${lift}` : ''))
const steady = { ...people.losing, weeks: people.losing.weeks.map((w) => ({ ...w, kg: 64 })) }

test('the typical questions get a task in both languages', () => {
  const learn = ['training-pullup-hang', 'training-pullup-lowering']
  for (const question of [
    'как научиться подтягиваться',
    'Не могу подтянуться ни разу',
    'тартылуды қалай үйренем',
  ])
    assert.deepEqual(named(ask(question, people.good)), learn, question)
  for (const question of ['есть только 15 минут', '15 минут қана бар', 'у меня пятнадцать минут всего'])
    assert.equal(named(ask(question, people.good))[0], 'training-minimum', question)
  for (const question of ['жим не растёт', 'жим лежа застрял', 'жим өспей тұр'])
    assert.deepEqual(
      named(ask(question, people.hungry)),
      ['training-stall-six-weeks · Жим лёжа'],
      question,
    )
  for (const question of ['вес не растёт', 'почему вес не растет?', 'салмақ өспей жатыр'])
    assert.deepEqual(named(ask(question, people.hungry)), ['food-gain-low-appetite'], question)
})

test('two people together get a card about the two of them', () => {
  assert.deepEqual(named(ask('как нам тренироваться вдвоём', people.good)), ['recovery-train-together'])
  assert.deepEqual(named(ask('готовим ужин вместе с женой, как делить', people.good)), [
    'food-one-dinner',
  ])
})

test('what only the person knows is said with the card, the numbers of the diary stand beside it', () => {
  const [hang, lower] = ask('как научиться подтягиваться', people.good).cards
  assert.deepEqual(hang.open.map(openText), ['Подходит, если секунд в удержании меньше 30.'])
  assert.deepEqual(lower.open.map(openText), ['Подходит, если секунд в удержании не меньше 30.'])
  // That somebody who asks how to learn it cannot do one yet is no number of the diary.
  assert.deepEqual([hang.facts, lower.facts], [[], []])
  const [stands] = ask('жим не растёт', people.hungry).cards
  assert.ok(stands.facts.some(({ signal, value }) => signal === 'sameResultFor' && value >= 12))
  assert.equal(stands.open.length, 0)
})

test('a lift of which the coach speaks, and a norm that he changes, are left to the coach', () => {
  const lift = ask('жим не растёт', people.same)
  assert.deepEqual([lift.cards, lift.coach], [[], true])
  const kg = ask('вес не уходит', steady)
  assert.equal(told(steady).step.kind, 'norm')
  assert.deepEqual([kg.cards, kg.coach], [[], true])
})

test('who cannot do one push-up yet starts from the knees', () => {
  for (const question of ['как научиться отжиматься', 'не могу отжиматься'])
    assert.equal(named(ask(question, people.good))[0], 'training-push-up-from-knees', question)
})

test('a movement that is too hard for a beginner says so, an easier card is no surprise', () => {
  const early = ask('хочу пистолет', people.good)
  assert.deepEqual([early.cards, early.early], [[], true])
  for (const question of [
    'как научиться приседать на одной ноге',
    'бір аяқпен отырып-тұруды қалай үйренем',
    'как научиться выходу силой',
  ])
    assert.equal(ask(question, people.good).early, true, question)
})

test('no card for pain, illness, a child, an eating disorder, and none for «what for»', () => {
  for (const question of [
    ...['болит колено, чем заменить присед', 'температура, можно на тренировку?'],
    ...['я беременна, как похудеть', 'вызываю рвоту после еды', 'зачем нужен белок', 'привет', ''],
    // An aching joint, an allergy, a number, an order to the diary, and words that only sound alike.
    ...['после брусьев ноет плечо', 'сердце колотится после интервалов', 'задыхаюсь после бега'],
    ...['как добрать белок без мяса, на молочку аллергия', 'сколько железа надо девушке в день'],
    ...['перенеси ноги с субботы на воскресенье', 'сделай мне план на 3 дня с турником', 'кардио қос'],
    ...['снаружи холодно, что надеть', 'поссорилась с парнем, грустно', 'бір стақан су іштім'],
  ])
    assert.equal(cardTopics(question), null, question)
})

test('for a doctor there is no food in the answer, under a pause no harder training', () => {
  const { about } = people.losing.goals
  const thin = ask('вес не уходит', steady, { about: { ...about, height: 195 } })
  assert.deepEqual([thin.cards, thin.doctor], [[], true])
  // The diary does not know about it, but it was said in the talk.
  for (const question of ['вес не уходит', 'вес не растёт', 'белка мало']) {
    const saved = people.hungry.goals
    const answer = answerCards(question, {
      ...{ items: diaryOf(people.hungry), saved, today, cards: allCards, told: null, noGoal: true },
    })
    assert.deepEqual([answer.cards, answer.doctor], [[], true], question)
  }
  const ease = { since: today, until: shift(today, 6), light: true }
  for (const question of ['жим не растёт', 'как научиться подтягиваться', 'есть только 15 минут'])
    for (const { card } of ask(question, people.hungry, { ease }).cards)
      assert.equal(week.raises(card), false, card.id)
})

test('with pain the answer is rest, not silence', () => {
  for (const question of ['есть только 15 минут', 'как научиться подтягиваться']) {
    const { cards, rest } = ask(question, people.shoulder)
    assert.deepEqual([cards, rest], [[], true], question)
  }
  assert.equal(ask('есть только 15 минут', people.good).rest, false)
})

test('never more than three cards, and nothing Russian is left in Kazakh', () => {
  for (const question of ['мало времени на тренировку', 'как лучше спать', 'белка мало', 'присед стоит'])
    for (const person of Object.values(people)) assert.ok(ask(question, person).cards.length <= 3)
  for (const text of Object.values(FACTS)) assert.notEqual(say(text), text)
  for (const signal of Object.keys(ASKED))
    for (const op of ['<', '<=', '>', '>=']) {
      const line = openText({ signal, op, value: 30 })
      assert.doesNotMatch(say(line), /Подходит|меньше|больше|раньше/, line)
      assert.match(say(line), /30/)
    }
})
