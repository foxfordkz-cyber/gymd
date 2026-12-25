// A made-up person for one coaching card: the smallest diary and the answers with which all conditions of the
// card are true. Nothing here writes a signal by hand. What a diary cannot say stays open, and then the card
// does not come: that is what tests/reach.mjs looks for. `busy`: the coach has something else to say, two
// trainings in a row the curls did not work out. Otherwise he would speak of what this card is about.
import { catalog } from '../../src/catalog.js'
import { allCards } from '../../src/cardFiles.js'
import { days, shift } from '../../src/day.js'
import { holds } from '../../src/pickCard.js'
import { SKILLS } from '../../src/signals.js'

let id = 0
const entry = (type, date, fields) => ({ id: 'reach-' + ++id, type, date, ...fields })

const FAMILY = { push: 'Отжимания', pull: 'Подтягивания', squat: 'Приседания без веса' }
const MORE = { dip: 'Отжимания на брусьях', handstand: 'Стойка на руках', planche: 'Планш' }
const MUSCLE = {
  home: {
    ...{ chest: 'Отжимания', back: 'Супермен', shoulders: 'Пайк-отжимания', arms: 'Обратные отжимания' },
    ...{ legs: 'Приседания без веса', glutes: 'Ягодичный мост без веса', abs: 'Скручивания' },
  },
  gym: {
    ...{ chest: 'Жим лёжа', back: 'Тяга штанги в наклоне', shoulders: 'Жим стоя' },
    ...{ arms: 'Сгибания на бицепс', legs: 'Приседания', glutes: 'Ягодичный мост', abs: 'Скручивания' },
  },
}
// Nothing about it stands on a card, and it works no large muscle.
const FILLERS = ['Подъёмы на носки без веса', 'Боковая планка']
// A front lever hangs on a bar, so there are pull-ups too.
const BAR = 'Подтягивания'
const TIMED = ['Планка', 'Боковая планка', 'Стойка на руках', 'Уголок', 'Передний вис', 'Планш']

export function diaryFor(card, { today = '2026-12-21', busy = false } = {}) {
  const about = (signal) => card.when.filter((w) => w.signal === signal)
  const asks = (...signals) => signals.some((signal) => about(signal).length > 0)
  const fits = (signal, value) => about(signal).every((w) => holds(w, { [signal]: value }))
  // The first of the usual values that the card takes. `free` when the card does not ask.
  const take = (signal, values, free = values[0]) =>
    asks(signal) ? values.find((value) => fits(signal, value)) : free
  const items = [],
    goals = { foodDays: {} }
  const ago = (n) => shift(today, -n)

  // The person
  const flag = take('flag', ['pregnancy', 'illness', 'under18', 'lowWeight'], null)
  const said = take('said', ['ramadan', 'foodFear'], null)
  const aim = ['health', 'gain', 'lose'].find((goal) => card.goals.includes(goal))
  const kg = flag === 'lowWeight' ? 50 : 75
  goals.about = {
    sex: flag === 'pregnancy' ? 'f' : 'm',
    ...{ born: flag === 'under18' ? 2010 : 2000, height: 180, aim: aim === 'health' ? 'keep' : aim },
  }
  if (flag === 'pregnancy' || flag === 'illness') goals.health = { has: [flag], date: today }
  if (said === 'foodFear') goals.health = { has: ['eatingDisorder'], date: today }
  if (said === 'ramadan') goals.fasting = { since: ago(3), until: shift(today, 20) }

  // The trainings
  const least =
    card.level[0] === 'strong'
      ? 60
      : card.notFor.includes('beginner') || !card.level.includes('new')
        ? 12
        : 0
  const weeks = take(
    'trainingWeeks',
    [60, 14, 12, 8, 4, 1, 0].filter((n) => (least ? n >= least : n < 12)),
    least || 8,
  )
  const perWeek = weeks && take('trainingsPerWeek', [3, 2, 4, 5, 6, 1, 0])
  const gone = [2, 3, 7, 14, 28].find(
    (n) => fits('daysSinceMuscle', n) && fits('missedTrainings', n - 1),
  )
  const gym = !card.place.includes('home')
  const wants = take('wants', Object.keys(SKILLS), null)
  const heavier = take('heavier', ['yes'], null)
  const place = gym ? 'gym' : 'home'
  const main =
    take(
      'name',
      catalog.map(({ name }) => name),
      null,
    ) ??
    SKILLS[wants] ??
    { ...FAMILY, ...MORE }[take('exercise', Object.keys({ ...FAMILY, ...MORE }), null)] ??
    MUSCLE[place][take('muscle', Object.keys(MUSCLE.home), null)] ??
    (heavier ? 'Сгибания на бицепс' : gym ? 'Жим лёжа' : 'Отжимания')
  const timed = TIMED.includes(main)
  const loaded = catalog.find(({ name }) => name === main)?.load !== 'body' && !timed
  const result = timed
    ? take('bestSeconds', [40, 20, 60, 10])
    : take('lastReps', [8, 10, 12, 15, 20, 6, 3, 1])
  const same = take('sameResultFor', [1, 2, 3, 4, 8, 12, 0])
  const feel = take('setFeel', ['right', 'easy', 'hard', 'failed'])
  // A muscle that was trained a week ago although there were trainings since.
  const seldom = gone > 5 && asks('trainingsPerWeek')
  const often = seldom ? 1 : perWeek
  // The week that is not over yet has no training of it.
  const sets = [3, 2, 1, 4, 5, 7, 15].find((n) =>
    fits('weeklySetsForMuscle', n * often * (seldom ? 0.75 : 1)),
  )
  const rows = (n, reps, kg = 0) =>
    Array.from({ length: n }, () => ({
      ...(feel === 'failed'
        ? { kg, reps, aim: reps + 2, done: true, feel }
        : { kg, reps, done: true, feel }),
    }))
  const lift = (date, name, setsData) =>
    items.push(entry('workouts', date, { name, setsData, ...(TIMED.includes(name) && { sec: true }) }))
  const trainings = []
  for (let week = 0; week < weeks; week++)
    for (let n = 0; n < perWeek; n++)
      trainings.push(ago((seldom ? 2 : gone) + 7 * week + (perWeek < 4 ? 2 * n : n)))
  const own = seldom
    ? days(ago(gone + 7 * (weeks - 1)), 7 * weeks).filter((_, i) => i % 7 === 0)
    : trainings
  const dates = [...own].sort()
  for (const date of trainings) {
    if (!dates.includes(date) || asks('orderInTraining'))
      FILLERS.forEach((name) => lift(date, name, rows(1, 12)))
    const left = dates.length - 1 - dates.indexOf(date)
    const reps = left > same ? result - 1 : result
    if (dates.includes(date) && reps > 0) lift(date, main, rows(sets, reps, loaded ? 10 : 0))
    if (wants === 'lever') lift(date, BAR, rows(3, 6))
    // One dumbbell more than this exercise takes.
    if (heavier) lift(date, 'Жим гантелей лёжа', rows(3, 8, 20))
  }
  if (seldom)
    for (const date of dates.filter((d) => !trainings.includes(d)))
      lift(date, main, rows(sets, result, 10))
  if (weeks)
    for (const name of [
      ...(take('exercise', ['run', 'walk'], null) === 'run' ? ['Бег'] : []),
      ...(take('exercise', ['walk', 'run'], null) === 'walk' ? ['Ходьба'] : []),
      ...(take('cardioPerWeek', [3], 0) ? ['Бег', 'Бег', 'Бег'] : []),
    ].entries())
      for (let week = 0; week < Math.min(weeks, 4); week++)
        items.push(entry('workouts', ago(2 + 7 * week + 2 * name[0]), { name: name[1], minutes: 25 }))
  const curls = { name: 'Сгибания на бицепс', sets: 1, reps: 10 }
  if (busy)
    for (const date of [...new Set(trainings)].sort().slice(-2))
      lift(date, curls.name, [{ kg: 12, reps: 6, aim: 10, done: true, feel: 'failed' }])
  if (asks('missedTrainings') || busy) {
    const day = {
      name: 'Тренировка',
      lifts: [{ name: main, sets: 3, reps: 8 }, ...(busy ? [curls] : [])],
    }
    goals.week = Array(7).fill(day)
    goals.weekSince = ago(90)
  }

  // Tasks of before
  const past = [
    ...about('doneCard').map(({ value }) => ({ id: value, date: ago(1), how: 'worked' })),
    // The answer of the helper brought the first card of this skill.
    ...allCards
      .filter(
        ({ id, when }) => id !== card.id && when.some((w) => w.signal === 'wants' && w.value === wants),
      )
      .slice(0, wants ? 1 : 0)
      .map(({ id }) => ({ id, date: ago(1), how: 'worked' })),
    ...(asks('weeksSinceTest')
      ? [allCards.find(({ task }) => task.reps === 'max clean')].map(({ id }) => ({
          ...{ id, date: ago(35), how: 'worked' },
        }))
      : []),
  ]
  goals.cards = { on: [], past }

  // The food
  goals.kcal = 2400
  const FOOD = ['kcalAgainstNorm', 'dayKcalAgainstNorm', 'weekendKcalAgainstNorm', 'proteinPerKg']
  const NUTRIENTS = ['fibre', 'vegetables', 'calcium', 'sodium', 'ironShare', 'mealsPerDay', 'sweetDays']
  const full = take('kcalLoggedDays', [7, 4, 3, 0], asks(...FOOD, ...NUTRIENTS) ? 7 : 0)
  const against = take('kcalAgainstNorm', [0, -9, -12, -20])
  const yesterday = take('dayKcalAgainstNorm', [30], against)
  const weekend = take('weekendKcalAgainstNorm', [20], against)
  const protein = take('proteinPerKg', [2, 1.7, 1.3]) * kg
  const meals = take('mealsPerDay', [3, 2]) === 2 ? ['Обед', 'Ужин'] : ['Завтрак', 'Обед', 'Ужин']
  const eat = (date, percent) => {
    goals.foodDays[date] = true
    const kcal = goals.kcal * (1 + percent / 100)
    for (const meal of meals)
      items.push(
        entry('meals', date, {
          ...{ meal, name: asks('fibre', 'ironShare') ? 'Рис' : 'Гречка с курицей', grams: 250 },
          kcal: kcal / meals.length,
          ...{ protein: protein / meals.length, fat: 15, carbs: 60 },
        }),
      )
    if (asks('sodium'))
      items.push(entry('meals', date, { name: 'Огурцы солёные', grams: 500, kcal: 50, protein: 4 }))
    if (asks('sweetDays'))
      items.push(entry('meals', date, { name: 'Шоколад', grams: 20, kcal: 110, protein: 1 }))
  }
  const weekdays = (date) => ![0, 6].includes(new Date(date + 'T12:00:00').getDay())
  const eaten = days(ago(full), full)
  for (const date of asks('weekendKcalAgainstNorm') ? days(ago(21), 21) : eaten)
    if (eaten.includes(date) || !weekdays(date))
      eat(
        date,
        weekdays(date)
          ? date === ago(1)
            ? yesterday
            : against
          : date === ago(1) && !asks('weekendKcalAgainstNorm')
            ? yesterday
            : weekend,
      )
  if (asks('dish'))
    items.push(
      entry('meals', today, {
        ...{ meal: 'Обед', name: take('dish', ['plov', 'samsa']) === 'plov' ? 'Плов' : 'Самса' },
        ...{ grams: 300, kcal: 600, protein: 20, fat: 25, carbs: 70 },
      }),
    )

  // The weight
  const weighed = take('weightWeeks', [4, 3, 2, 0], asks('weightTrendPercentPerWeek') ? 4 : 0)
  const trend = take('weightTrendPercentPerWeek', [0, -0.3, -0.7, -1.5, 0.8])
  if (!weighed) items.push(entry('weight', ago(1), { kg }))
  // The first day of the weigh-ins stands alone: a trend needs two whole weeks behind it.
  for (const n of weighed ? [7 * weighed + 1, ...Array(7 * weighed).keys()] : [])
    items.push(entry('weight', ago(n), { kg: Math.round(10 * kg * (1 - (trend * n) / 700)) / 10 }))
  const goalLeft = take('kgToGoalPercent', [5, 8, 0], 5)
  if (aim === 'lose') {
    goals.weight = Math.round(10 * kg * (1 - goalLeft / 100)) / 10
    goals.weightSince = ago(7 * take('dietWeeks', [2, 11], 5))
  } else if (aim === 'gain') goals.weight = 82

  // Sleep, steps and water
  if (asks('sleepHours'))
    for (const date of days(ago(6), 7))
      items.push(entry('sleep', date, { hours: take('sleepHours', [6]) }))
  if (asks('lastNightHours')) items.push(entry('sleep', today, { hours: 4 }))
  if (asks('stepsPerDay', 'stepsChangePercent')) {
    const steps = take('stepsPerDay', [9000, 4000, 6000])
    const before = steps / (1 + take('stepsChangePercent', [0, -30]) / 100)
    for (const n of days(ago(42), 42).keys())
      items.push(entry('steps', ago(n + 1), { count: Math.round(n < 14 ? steps : before) }))
  }
  if (asks('water')) for (const date of days(ago(7), 7)) items.push(entry('water', date, { ml: 900 }))

  // How the person feels
  const morning = take('morning', ['empty'], null)
  if (morning) for (const date of days(ago(3), 4)) items.push(entry('feeling', date, { morning }))
  if (asks('pain', 'painLevel') || about('flag').length > 1) {
    const place = ['chest', 'back', 'knee', 'shoulder', 'elbow', 'wrist', 'neck', 'shin', 'ankle', 'hip']
    const painLevel = take('painLevel', [4, 8], undefined)
    items.push(
      entry('feeling', today, {
        pain: take('pain', place, 'knee'),
        ...(painLevel !== undefined && { painLevel }),
      }),
    )
  }
  if (asks('painFreeDays')) {
    items.push(entry('feeling', ago(10), { pain: 'knee' }))
    for (const n of [5, 3]) items.push(entry('feeling', ago(n), { after: 'right' }))
  }
  return { items: items.sort((a, b) => (a.date < b.date ? -1 : 1)), goals, today }
}
