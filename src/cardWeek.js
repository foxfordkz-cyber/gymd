// The task of the week: which cards may be offered today, what is taken and what was already there. One
// training task and one of food, sleep or steps. The coach always goes first. Rules: docs/cards.md.
import { groupOf, findExercise } from './catalog.js'
import { monday, shift } from './day.js'
import { stepKg } from './feel.js'
import { sameExercise } from './lifting.js'
import { exercises } from './parts.js'
import { BY_DAY, DOCTOR_CARDS, WEIGHT, aboutLift, aboutWeight, adviceFor, closedBy } from './pickCard.js'
import { forDoctor, needsRest, pickAll } from './pickCard.js'
import { change, inWeek } from './planSteps.js'
import { asksFasting, fasts } from './ramadan.js'
import { signalsOf } from './signals.js'
import { easeOn, mustRest, painNow } from './wellbeing.js'

export const SLOTS = ['training', 'food']
// A card does not come back for four weeks unless the person asks.
export const REST_OF_CARD = 28
const PAST = 40
// «Ask your doctor how much you may do»: one repetition more beside it would say the opposite.
const ASK_FIRST = ['recovery-illness-start']
// What a person has said just now (a pain, an illness, Ramadan) does not wait for the next week.
const PRESSING = 9
const pressing = ({ when }) => when.some(({ signal }) => WEIGHT[signal] >= PRESSING)
// A card for a pain that is there now. Nothing holds it back: no other card of the week, no task that runs, and
// no four weeks of rest.
export const forPain = ({ when }) => when.some(({ signal }) => ['pain', 'painLevel'].includes(signal))

// Training cards that ask for no more than before. They may stay while the body rests, for teenagers and
// for a low weight.
export const CALM = [
  ...[
    'training-too-many-sets',
    'training-failed-once',
    'training-leave-one-two',
    'training-stall-six-weeks',
  ],
  ...['training-lighter-week', 'training-rest-ninety', 'training-order-first', 'training-minimum'],
  ...['training-back-after-week', 'training-back-after-two-weeks', 'training-back-after-month'],
  ...['training-test-young', 'training-film-set', 'training-warm-up-general', 'training-warm-up-ramp'],
  ...[
    'training-warm-up-five',
    'training-warm-up-wrists',
    'training-form-push-up',
    'training-form-pull-up',
  ],
  ...['training-form-squat', 'training-form-romanian', 'training-form-deadlift', 'training-form-bench'],
  ...['training-form-overhead', 'training-form-row', 'training-form-split-squat'],
  ...['training-form-hip-thrust', 'training-form-dip'],
]
// Cards of the other file that ask for more work or for less food.
export const MORE_WORK = [
  ...['recovery-run-start', 'recovery-incline-walk', 'recovery-intervals-or-steady', 'food-keep-muscle'],
  ...[
    'recovery-steps-plus-3000',
    'recovery-steps-brisk',
    'food-stall-steps-fell',
    'recovery-train-together',
  ],
]
export const LESS_FOOD = [
  ...['food-stall-2-weeks', 'food-stall-4-weeks', 'food-stall-exact-week', 'food-weekend-above'],
  ...['food-goal-10-percent', 'food-gain-too-fast', 'food-sweets-daily', 'food-plov-lagman'],
  ...[
    'food-samsa-lunch',
    'food-eating-out',
    'food-one-dinner',
    'food-evening-snack',
    'food-evening-hunger',
  ],
  ...['food-hungry-at-norm', 'food-winter-holidays', 'recovery-cycle-weight', 'food-day-above-norm'],
  'food-goal-reached',
]
export const raises = ({ id }) =>
  id.startsWith('training-') ? !CALM.includes(id) : MORE_WORK.includes(id) || LESS_FOOD.includes(id)

// Pain, tiredness, a weight that falls too fast, a pause, a lighter week, a teenager or a low weight.
export const mustStayCalm = ({ items, saved, today, person, told }) =>
  !!easeOn(saved.ease, today) ||
  mustRest(items, saved.ease, today) ||
  ['pain', 'tired', 'fast'].includes(told?.topic) ||
  person.flags.some((flag) => flag === 'under18' || flag === 'lowWeight')

// WHAT THE COACH SPEAKS ABOUT

const ABOUT = {
  sleepHours: 'sleep',
  lastNightHours: 'sleep',
  stepsPerDay: 'steps',
  stepsChangePercent: 'steps',
  proteinPerKg: 'protein',
  mealsPerDay: 'protein',
  kcalAgainstNorm: 'energy',
  dayKcalAgainstNorm: 'energy',
  weekendKcalAgainstNorm: 'energy',
  kcalLoggedDays: 'energy',
  weightTrendPercentPerWeek: 'energy',
  weightWeeks: 'energy',
  weighIns: 'energy',
  kgToGoalPercent: 'energy',
  dietWeeks: 'energy',
  missedTrainings: 'rhythm',
}
const COACH = { sleep: 'sleep', steps: 'steps', protein: 'protein', training: 'rhythm' }
const ENERGY = ['food', 'weight', 'fast', 'waist']
// `kcalLoggedDays` often only says that the numbers are complete: then the card is about its nutrient.
const OF_NUTRIENT = /^food-(fibre|vegetables|iron|calcium|salt)/
export const topicsOf = (card) =>
  OF_NUTRIENT.test(card.id)
    ? ['nutrient']
    : [...new Set(card.when.map(({ signal }) => ABOUT[signal]).filter(Boolean))]

// Never two voices about one thing: is the coach already speaking about what this card says?
export function coachSpeaks(told, card, lift) {
  if (!told) return false
  const { topic, step, good } = told
  const topics = new Set(good ? [] : [ENERGY.includes(topic) ? 'energy' : COACH[topic]])
  const of = step?.turn?.of
  if (step?.kind === 'meal') topics.add(good ? 'nutrient' : 'energy').add('protein')
  if (step?.kind === 'norm' || of === 'kcal') topics.add('energy')
  if (of === 'sleep') topics.add('sleep')
  if (step?.kind === 'habit' && of !== 'sleep') topics.add('steps')
  if (topicsOf(card).some((x) => topics.has(x))) return true
  return coachOnLift(told, card, lift)
}
// Only a changed plan is about an exercise, «Следующая завтра» names one by the way.
const coachLift = (told) =>
  told?.step?.kind === 'week' || told?.step?.raises ? (told.step.name ?? null) : null
export const coachOnSame = (told, lift) => {
  const name = coachLift(told)
  return !!name && !!lift && sameExercise(name, lift)
}
export function coachOnLift(told, card, lift) {
  if (!told) return false
  const name = coachLift(told)
  const own = [lift, card.task.exercise].filter(Boolean)
  if (name && own.some((x) => sameExercise(x, name))) return true
  const group = told.group ?? (name && groupOf(findExercise(name)?.main[0]))
  if (!group) return false
  // A card for a muscle has no exercise of its own.
  const muscles = card.when.filter(({ signal }) => signal === 'muscle').flatMap(({ value }) => value)
  return (
    own.some((x) => groupOf(findExercise(x)?.main[0]) === group) ||
    muscles.includes(['biceps', 'triceps'].includes(group) ? 'arms' : group)
  )
}

// THE NUMBERS OF A TASK

const near = (n, timed) => Math.max(1, timed ? Math.round(n / 5) * 5 || 5 : Math.floor(n + 1e-9))
// "last+1", "60% of best", "as last time", 8. What is no sum of numbers stays in the words of the card.
function countOf(text, last, best, timed) {
  if (typeof text === 'number') return text
  const words = String(text ?? '')
  if (/^\d+$/.test(words)) return Number(words)
  if (/^as (last time|before|planned)$/.test(words)) return last
  const step = /^(last|best)([+-]\d+)$/.exec(words)
  if (step) return Math.max(1, (step[1] === 'last' ? last : best) + Number(step[2]))
  const part = /^(\d+)(?:-(\d+))?% of best(?: seconds)?$/.exec(words)
  return part ? near((best * (Number(part[1]) + Number(part[2] ?? part[1]))) / 200, timed) : null
}
const SAME_SETS = ['training-add-rep', 'training-add-weight', 'training-failed-once']
// { sets, reps, kg, timed } for this person, or null.
export function amountOf(card, signals = {}, last = null) {
  const timed = signals.bestSeconds !== undefined
  const best = signals.bestSeconds ?? signals.lastReps
  if (!(best > 0) || !aboutLift(card)) return null
  // Another exercise has other numbers.
  if (card.task.exercise && !sameExercise(card.task.exercise, last?.name)) return null
  // One repetition more is asked for in as many sets as before.
  const sets = SAME_SETS.includes(card.id)
    ? signals.sets
    : countOf(card.task.sets, signals.sets, signals.sets)
  const reps = countOf(card.task.reps, best, best, timed)
  if (!sets || !reps) return null
  const more = card.id === 'training-add-weight' ? stepKg(last?.name) : 0
  const kg = last?.kg > 0 ? last.kg + more : 0
  return { sets, reps, timed, ...(kg && { kg }) }
}
const plannedLift = (goals, name) =>
  (goals.week ?? [])
    .flatMap((day) => exercises(day?.lifts ?? []))
    .find((l) => name && sameExercise(l.name, name))

// The changed week when the exercise stands in the plan and the numbers are new ones. A lighter week and
// one easy test do not change a plan.
const KEEPS_PLAN = ['training-stall-six-weeks', 'training-lighter-week', 'training-all-easy']
const isFirst = (day, name) => sameExercise(exercises(day.lifts)[0]?.name, name)
const first = (day, name) => {
  const at = day.lifts.findIndex((l) => !l.part && sameExercise(l.name, name))
  const to = day.lifts.findIndex((l) => l.part !== 'warm')
  if (at < 0 || at === to) return day
  const rest = day.lifts.filter((_, i) => i !== at)
  return { ...day, lifts: [...rest.slice(0, to), day.lifts[at], ...rest.slice(to)] }
}
export function planWith(card, name, amount, goals) {
  const lift = plannedLift(goals, name)
  if (lift && card.id === 'training-order-first')
    return goals.week.some((day) => day && first(day, name) !== day && !isFirst(day, name))
      ? { week: inWeek(goals, (day) => first(day, name)) }
      : null
  if (!lift || !amount || card.task.kind !== 'training' || KEEPS_PLAN.includes(card.id)) return null
  const { sets, reps } = amount
  if ((lift.sets === sets && lift.reps === reps && !lift.volume) || !!lift.sec !== !!amount.timed)
    return null
  return {
    from: { sets: lift.sets, reps: lift.reps },
    to: { sets, reps },
    week: change(goals, lift.name, { sets, reps }),
  }
}

// OFFERS

const lately = (list, id, today) =>
  (list ?? []).some((row) => row.id === id && row.date > shift(today, -REST_OF_CARD))
// `kept` is what this phone remembers: { week, off: [slot], extra, training: {id, lift}, food,
// shown: { id: date } }. `extra`: how many cards more than one the person has asked for.
export const thisWeek = (kept, today) =>
  kept?.week === monday(today) ? kept : { week: monday(today), off: [], shown: kept?.shown ?? {} }

// Pain without its strength: no card about it can be chosen, so the strength is asked for. In the chest it
// does not matter how strong it is.
export function askPain(items, saved, today) {
  const pain = painNow(items, saved.ease, today)
  return pain && pain.level === undefined && pain.place !== 'chest' ? pain : null
}

// { training, food, doctor, advice, pain, fasting, order, first, signals }. An offer is { card, lift, signals, amount,
// plan, more }. `advice` is the card for whom a doctor decides about the weight. `order` names what may stand on
// the page, the most important first: a person sees the first one, the next only on request. `first`: a question or a
// card for a pain stands there also beside a task that runs.
export function offers({ items, saved, today, files, told, kept }) {
  const all = [...files.training, ...files.food]
  const signals = signalsOf(items, saved, today, { cards: all })
  // An empty diary has its first steps and nothing that a card could be chosen by.
  if (!items.length && !saved.week?.some(Boolean))
    return {
      ...{ training: null, food: null, doctor: false, advice: null, pain: null, fasting: null },
      ...{ order: [], first: false, signals },
    }
  const { person } = signals
  const doctor = forDoctor(person)
  const now = thisWeek(kept, today)
  const on = saved.cards?.on ?? []
  const calm = mustStayCalm({ items, saved, today, person, told })
  const fresh = (card) => {
    const { id } = card
    if (on.some((run) => run.id === id)) return false
    if (forPain(card)) return !saved.cards?.past?.some((row) => row.id === id && row.date >= now.week)
    const rests = now.shown[id] < now.week && now.shown[id] > shift(today, -REST_OF_CARD)
    return !rests && !lately(saved.cards?.past, id, today)
  }
  const quiet = (card, lift) => (calm && raises(card)) || coachSpeaks(told, card, lift)
  const find = (slot, but = () => false) => {
    if (now.off.includes(slot)) return null
    const taken = on.some(({ id }) => files[slot].some((card) => card.id === id))
    const list = pickAll(files[slot], signals, fresh).filter(
      (x) => !quiet(x.card, x.lift) && !but(x.card) && (!taken || forPain(x.card)),
    )
    if (!list.length) return null
    // The card stays the same all week, also when a training changed what the diary says. What was said since
    // then goes first, and a card for a pain goes when the pain is another one.
    const card = files[slot].find(({ id }) => id === now[slot]?.id)
    const lift = now[slot]?.lift ?? null
    const kept =
      card &&
      fresh(card) &&
      !pressing(list[0].card) &&
      !pressing(card) &&
      !quiet(card, lift) &&
      !but(card) &&
      // An answer about the health or the first day of Ramadan closes also what was kept.
      !stopped(card, signals, saved, today) &&
      !(doctor && aboutWeight(card))
    const found = kept
      ? {
          card,
          lift,
          signals: (signals.situations.find((s) => s.lift === lift) ?? signals.situations.at(-1))
            .signals,
        }
      : list[0]
    const amount = amountOf(found.card, found.signals, lastOf(items, found.lift))
    return {
      ...found,
      amount,
      plan: planWith(found.card, found.lift, amount, saved),
      more: list.some((x) => x.card.id !== found.card.id),
    }
  }
  // All cards in the order in which they win over each other. A card that was kept from the days before may not
  // be among them any more, then it stands behind.
  const worth = pickAll(all, signals, undefined, true).map(({ card }) => card.id)
  const place = ({ card: { id } }) => (worth.includes(id) ? worth.indexOf(id) : worth.length)
  let food = find('food')
  // When the body needs rest or a doctor, no training stands beside it.
  const first = food && (needsRest(food.card) || ASK_FIRST.includes(food.card.id))
  let training = first ? null : find('training')
  // Two tasks about trainings would speak over each other: the one that wins stays. In Ramadan that is
  // «Ораза: тренировка после ифтара», not one more repetition.
  if (training && food?.card.task.kind === 'training') {
    if (place(food) < place(training)) training = null
    else food = find('food', (c) => c.task.kind === 'training')
  }
  const found = {
    ...{ training, food, doctor, signals },
    advice: doctor ? adviceFor(files.food, person) : null,
    pain: askPain(items, saved, today),
    fasting: asksFasting(saved, today),
  }
  const order = orderOf(found, place).filter((slot) => slot !== 'doctor' || !now.off.includes(slot))
  return { ...found, order, first: comesFirst(order[0], found) }
}
const comesFirst = (slot, { food }) =>
  slot === 'pain' || slot === 'fasting' || (slot === 'food' && forPain(food.card))
// The questions first: without them the cards behind them would be wrong. Then the cards.
function orderOf({ training, food, doctor, advice, pain, fasting }, place) {
  const cards = [
    ...(doctor ? [['doctor', advice ? place({ card: advice }) : 0]] : []),
    ...(training ? [['training', place(training)]] : []),
    ...(food ? [['food', place(food)]] : []),
  ]
  const slots = cards.sort((a, b) => a[1] - b[1]).map(([slot]) => slot)
  // Pain does not wait for the question about Ramadan.
  const first = food && needsRest(food.card) ? ['food'] : []
  return [
    ...(pain ? ['pain'] : []),
    ...first,
    ...(fasting ? ['fasting'] : []),
    ...slots.filter((slot) => !first.includes(slot)),
  ]
}
// Why a task that was taken has to wait: `closed` by what the person said about the health, `fast` in Ramadan.
export function stopped(card, { person }, saved, today) {
  const said = closedBy({ flags: person.flags }, {})
  if (card.notFor.some((x) => said.includes(x)) && !DOCTOR_CARDS.includes(card.id)) return 'closed'
  return fasts(saved, today) && BY_DAY.includes(card.id) ? 'fast' : null
}
export const lastOf = (items, name) => {
  if (!name) return null
  const rows = items.filter((e) => e.type === 'workouts' && sameExercise(e.name, name) && e.setsData)
  const last = rows.reduce((a, b) => (a && a.date > b.date ? a : b), null)
  const kg = Math.max(0, ...(last?.setsData ?? []).filter((set) => set.done).map((set) => set.kg ?? 0))
  return { name, kg }
}

// WHAT IS SAVED: goals.cards = { on: [{ id, since, name, from, ticks }], past: [{ id, date, how }] }.

const parts = ({ cards }) => ({ on: cards?.on ?? [], past: cards?.past ?? [] })
export const MOST_TASKS = 2
export const take = (saved, run) => {
  const { on, past } = parts(saved)
  return { cards: { on: [...on.filter(({ id }) => id !== run.id), run].slice(-MOST_TASKS), past } }
}
// `how`: worked, not, or no when the person did not want it.
export const finish = (saved, id, how, today) => {
  const { on, past } = parts(saved)
  return {
    cards: {
      on: on.filter((run) => run.id !== id),
      past: [...past.filter((row) => row.id !== id), { id, date: today, how }].slice(-PAST),
    },
  }
}
export const again = (saved, id, today) => {
  const { on, past } = parts(saved)
  return {
    cards: {
      on: on.map(({ ticks, ...run }) =>
        run.id === id ? { ...run, since: today } : { ...run, ...(ticks && { ticks }) },
      ),
      past,
    },
  }
}
export const tick = (saved, id, date) => {
  const { on, past } = parts(saved)
  const turn = (ticks = []) =>
    ticks.includes(date) ? ticks.filter((d) => d !== date) : [...ticks, date].sort()
  return {
    cards: { on: on.map((run) => (run.id === id ? { ...run, ticks: turn(run.ticks) } : run)), past },
  }
}
