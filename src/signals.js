// The signals of the coaching cards, worked out from a diary. What the diary does not know is absent: no
// value is guessed, and a card that needs an absent signal stays silent. The list with the rules and the
// chosen numbers: docs/cards.md.
import { findExercise, groupOf, groups, inSeconds } from './catalog.js'
import { hardSets, readWeek } from './coach.js'
import { days, shift, total } from './day.js'
import { setMark } from './feel.js'
import { outfit, withWeights } from './gear.js'
import { recovery, trainingDays } from './gym.js'
import { flagsOf, onlyNurses } from './health.js'
import { inRussian } from './kazakhFoods.js'
import { completedSets, sameExercise, strengthNames, strengthProgress } from './lifting.js'
import { count, foodById, nutrients, reference } from './micro.js'
import { minimumWeight, visibleGoals, formula } from './norms.js'
import { exercises, kindOf } from './parts.js'
import { fasts } from './ramadan.js'
import { owed, plannedDays } from './schedule.js'
import { foodDay, latestWeight } from './weight.js'
import { SKIP, hurts, painNow, tiredNow } from './wellbeing.js'

// Signals of the cards that no diary of today can give. tests/cards.mjs checks that this file never
// returns one of them. The words of a question may still bring some of them, see cardAnswer.js.
export const UNKNOWN = [
  // Sets, meals and trainings have no time, a night has only its hours.
  ...[
    'restSeconds',
    'eveningKcalShare',
    'breakfastProtein',
    'caffeineHour',
    'trainingHour',
    'bedtimeSpread',
  ],
  // Nobody is asked: how much time there is, what day of the cycle it is, whether a test is planned today,
  // where the food comes from.
  ...['minutesToday', 'cycleDay', 'today', 'eatingOutPerWeek'],
  // Who cooks and trains together.
  'peopleTogether',
]
// What the diary knows of `said`. Everything else are words of a question.
export const SAID = ['ramadan', 'foodFear']

const mean = (list) => (list.length ? list.reduce((sum, n) => sum + n, 0) / list.length : null)
const between = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 864e5)
const round = (n, digits = 0) => Math.round(n * 10 ** digits) / 10 ** digits
// Keeps only what is known.
const known = (all) =>
  Object.fromEntries(Object.entries(all).filter(([, value]) => value !== null && value !== undefined))

// A mean of fewer days says little about a week.
const FEW_DAYS = 4
const FEW_NIGHTS = 3
// After three weeks without an exercise the count of equal results begins anew.
const BREAK = 21
// An exercise counts as a part of the training for this long.
const RECENT = 45
// A card may be followed by the next one of its line for this long.
export const DONE_FOR = 56

// THE PERSON

// The weeks with a training say how long somebody trains, and a few results show who came with a base.
const LEVEL = { new: 12, middle: 52 }
const BASE = { pullup: 5, pushup: 20, dips: 8 }

function levelOf(items, weeks) {
  if (weeks >= LEVEL.middle) return 'strong'
  const strong = strengthNames(items).some((name) => {
    const least = BASE[findExercise(name)?.id]
    return least && strengthProgress(items, name).sessions.some(({ best }) => best.reps >= least)
  })
  return weeks >= LEVEL.new || strong ? 'middle' : 'new'
}

// Home, a bar or a gym: what the plan and the last four weeks hold.
export function placeOf(goals, items, today) {
  const month = shift(today, -28)
  const recent = items.filter((e) => e.type === 'workouts' && e.date > month)
  const names = [
    ...(goals.week ?? []).flatMap((day) => exercises(day?.lifts ?? []).map(({ name }) => name)),
    ...recent.map(({ name }) => name),
  ]
  const looks = names.map(outfit(goals, items, today)).filter(Boolean)
  const gym = looks.some(({ load }) => load === 'barbell' || load === 'machine')
  if (gym && withWeights(goals, items, today)) return ['gym']
  const bar = looks.some(({ id }) => ['pullup', 'dips', 'hang', 'aussie', 'legraise'].includes(id))
  return bar ? ['home', 'bar'] : ['home']
}

export function personOf(items, goals, today, weeks = trainedWeeks(items, today)) {
  const { aim, born, height } = goals.about ?? {}
  const kg = latestWeight(items, today)?.kg
  const age = born ? Number(today.slice(0, 4)) - born : null
  const least = height ? minimumWeight(height) : null
  const thin = least && ((kg && kg < least) || (aim === 'lose' && goals.weight && goals.weight < least))
  // `held`: the goal was to lose weight, and norms.js took it back because it is not safe.
  const { held } = goals
  const flags = [
    ...(age !== null && age < 18 ? ['under18'] : []),
    ...(thin || held === 'lowWeight' ? ['lowWeight'] : []),
    ...flagsOf(goals),
  ]
  return {
    goal: held ? 'lose' : aim === 'lose' || aim === 'gain' ? aim : 'health',
    level: levelOf(items, weeks),
    place: placeOf(goals, items, today),
    flags,
    // Without an age or a weight nobody can say that a card is safe for a teenager or a thin person.
    unsure: [...(age === null ? ['under18'] : []), ...(least && kg ? [] : ['lowWeight'])],
    ...(onlyNurses(goals) && { nursing: true }),
  }
}

// TRAINING

const trainedWeeks = (items, today) =>
  new Set([...trainingDays(items)].filter((d) => d <= today).map((d) => shift(d, -between0(d)))).size
// Days since the Monday of that week.
const between0 = (date) => (new Date(date + 'T12:00:00').getDay() + 6) % 7

const FAMILY = {
  push: 'pushup bench incline dbpress ohp closegrip pike uneven benchdip',
  pull: 'pullup pulldown cablerow dbrow row aussie',
  squat: 'squat goblet hack legpress lunge bulgarian stepup airsquat airlunge cossack',
  hinge: 'deadlift rdl swing thrust floorbridge slrdl hyper',
  core: 'legraise sideplank twist crunch plank vup hollow',
  dip: 'dips',
  handstand: 'handstand',
}
const families = new Map(
  Object.entries(FAMILY).flatMap(([family, ids]) => ids.split(' ').map((id) => [id, family])),
)
// The catalogue has no planche and no front lever, the diary may hold their names.
const BY_NAME = [
  ['planche', /планш(?!ет)|planche/i],
  ['lever', /передн\S* вис|горизонт\S* вис|front lever/i],
  ['run', /(^|[^а-яё])(бег|пробежк)|беговая|treadmill|жүгіру|(^|[^a-z])run/i],
  ['walk', /ходьб|прогулк(?!а фермера)|жүру|(^|[^a-z])walk/i],
]
export const familyOf = (name) =>
  BY_NAME.find(([, words]) => words.test(name))?.[0] ?? families.get(findExercise(name)?.id) ?? null

const ARMS = ['biceps', 'triceps']
export const muscleOf = (name) => {
  const group = groupOf(findExercise(name)?.main[0])
  return ARMS.includes(group) ? 'arms' : (group ?? null)
}

// Trainings since the last better result. A lighter week and a long break are no standstill.
export function sameFor(items, name, ease) {
  const { sessions } = strengthProgress(items, name)
  const rows = sessions.filter(({ date }) => !(ease && date >= ease.since && date <= ease.until))
  let record = 0,
    same = 0
  rows.forEach(({ date, value }, i) => {
    if (i && between(rows[i - 1].date, date) >= BREAK) record = 0
    same = value > record + 1e-6 ? 0 : same + 1
    record = Math.max(record, value)
  })
  return rows.length ? same : null
}

// «Не вышло» in one set is enough. Else the most frequent mark, and the harder one of two. Without marks
// the answer to «Как прошла тренировка?» speaks for the exercises of that day.
const HARDER = ['easy', 'right', 'hard']
export function feelOf(rows, feeling) {
  const sets = rows.flatMap((row) => row.setsData ?? [])
  const marks = sets.map(setMark).filter(Boolean)
  if (marks.includes('failed')) return 'failed'
  if (marks.length && marks.length * 2 >= sets.length)
    return HARDER.map((mark, i) => [marks.filter((m) => m === mark).length, i, mark]).sort(
      (a, b) => b[0] - a[0] || b[1] - a[1],
    )[0][2]
  return HARDER.includes(feeling?.after) ? feeling.after : null
}

function liftsOf(items, goals, today) {
  const done = items.filter((e) => e.type === 'workouts' && e.date <= today)
  const rested = recovery(items, today)
  const look = outfit(goals, items, today)
  // Worked out once, not for every record.
  const [month, five, season] = [28, 35, 90].map((n) => shift(today, -n))
  const recent = done.filter((e) => e.date > month)
  const trained = [...trainingDays(items)].filter((d) => d <= today).sort()
  const weeks = trained.length ? Math.min(4, Math.max(1, Math.ceil(between(trained[0], today) / 7))) : 0
  const best = (row) => {
    const { loaded, sessions } = strengthProgress(items, row.name, !inSeconds(row))
    const near = sessions.filter((s) => s.date > five)
    return near.length ? { loaded, value: Math.max(...near.map((s) => s.value)) } : null
  }
  const hard = hardSets(recent, best).count
  const heaviest = new Map()
  for (const row of done.filter((e) => e.date > season))
    for (const { kg } of completedSets(row)) {
      const load = findExercise(row.name)?.load
      if (load && load !== 'body') heaviest.set(load, Math.max(heaviest.get(load) ?? 0, kg))
    }
  return strengthNames(items)
    .filter((name) => !kindOf(name))
    .flatMap((name) => {
      const { sessions, seconds, loaded } = strengthProgress(items, name)
      const last = sessions.at(-1)
      if (!last || last.date > today || last.date <= shift(today, -RECENT)) return []
      const day = done.filter((e) => e.date === last.date)
      const rows = day.filter((e) => sameExercise(e.name, name) && completedSets(e).length)
      const item = look(name)
      const group = groupOf(item?.main[0])
      const ago = group && groups[group][1].map((m) => rested[m]?.ago ?? null).filter((n) => n !== null)
      const order = [
        ...new Set(day.filter((e) => !kindOf(e.name) && completedSets(e).length).map((e) => e.name)),
      ]
      const more = heaviest.get(findExercise(name)?.load) > last.best.kg
      return [
        {
          // What the person calls it. The cards know the names of the catalogue only.
          lift: rows[0]?.name ?? name,
          signals: known({
            name: item?.name,
            exercise: familyOf(name),
            muscle: muscleOf(name),
            sets: last.sets,
            lastReps: seconds ? null : last.best.reps,
            bestSeconds: seconds ? last.best.reps : null,
            setFeel: feelOf(
              rows,
              items.find((e) => e.type === 'feeling' && e.date === last.date),
            ),
            sameResultFor: sameFor(items, name, goals.ease),
            weeklySetsForMuscle: group && weeks ? round(hard[group] / weeks, 1) : null,
            daysSinceMuscle: ago?.length ? Math.min(...ago) : between(last.date, today),
            orderInTraining: order.findIndex((other) => sameExercise(other, name)) + 1 || null,
            // Only a weight that was lifted shows that there is one.
            heavier: loaded && more ? 'yes' : null,
          }),
        },
      ]
    })
}

function trainingOf(items, goals, today) {
  const trained = trainingDays(items)
  const past = [...trained].filter((d) => d <= today).sort()
  const weeks = past.length ? Math.min(4, Math.max(1, Math.ceil(between(past[0], today) / 7))) : 1
  const month = shift(today, -28)
  const near = past.filter((d) => d > month)
  const last = past.at(-1)
  const since = last && last < shift(today, -1) ? between(last, today) - 1 : 0
  const cardio = new Set(
    items
      .filter((e) => e.type === 'workouts' && e.date > month && e.date <= today)
      .filter((e) => kindOf(e.name) === 'cardio' || findExercise(e.name)?.cardio)
      .map((e) => e.date),
  )
  return {
    trainingWeeks: trainedWeeks(items, today),
    trainingsPerWeek: Math.round(near.length / weeks),
    missedTrainings:
      last && plannedDays(goals).length
        ? owed(goals, trained, days(shift(last, 1), since)).left.length
        : null,
    cardioPerWeek: Math.round(cardio.size / weeks),
  }
}

// FOOD, WEIGHT, SLEEP AND STEPS

export const SWEETS =
  /конфет|шоколад|печень[ея]|торт|пирожн|сахар(?!оза)|варень|мармелад|халв|чак-чак|жент|морожен|вафл|пончик|кекс|зефир|м[её]д(?![а-я])|сгущ[её]н|пастил|пряник|круассан|кола(?![а-я])/i
const DISHES = [
  ['plov', /плов/i],
  ['lagman', /лагман/i],
  ['samsa', /самс/i],
  ['cheburek', /чебурек/i],
  ['baursak', /баурсак/i],
]
export const inWords = ({ name }) => `${name ?? ''} ${inRussian(name ?? '') ?? ''}`
// Vegetables and fruit of the table of foods, potatoes, beans, juices and dried fruit are none.
const GREENS =
  /капуст|морков|свекл|огур|помидор|томат|перец болг|перец слад|перец крас|кабач|баклаж|тыкв|лук|редис|редьк|шпинат|салат|зелень|петрушк|укроп|чеснок|брокколи|цветн|фасоль струч|горошек зел|яблок|банан|груш|апельс|мандар|виногр|арбуз|дын|клубник|малин|вишн|черешн|абрикос|персик|слив|киви|лимон|гранат|смородин|черник|хурм|ананас|манго|ягод/i
const DRY = /суш[её]н|сок(?![а-я])|курага|изюм|варень|картоф/i

export function greens(eaten) {
  let grams = 0
  for (const [id, amount] of eaten) {
    const name = foodById(id)?.name ?? ''
    if (GREENS.test(name) && !DRY.test(name)) grams += amount
  }
  return grams
}

function foodOf(items, saved, goals, today, kg) {
  const n = formula(goals, kg, today)
  const meals = new Map()
  for (const e of items)
    if (e.type === 'meals' && e.date <= today) meals.set(e.date, [...(meals.get(e.date) ?? []), e])
  const at = (date) => {
    const rows = meals.get(date) ?? []
    const kcal = foodDay(rows, saved.foodDays?.[date], n.rest ?? Infinity)
    return kcal === null
      ? null
      : {
          kcal,
          protein: total(rows, 'protein'),
          meals: new Set(rows.map((r) => r.meal).filter(Boolean)).size,
        }
  }
  // Today is not over yet.
  const week = days(shift(today, -7), 7)
  const full = week.map(at).filter(Boolean)
  const against = (kcal) =>
    goals.kcal && kcal !== null ? Math.round((100 * kcal) / goals.kcal - 100) : null
  const enough = full.length >= FEW_DAYS
  const weekends = days(shift(today, -21), 21)
    .filter((d) => between0(d) > 4)
    .map(at)
    .filter(Boolean)
  // Only days where every dish is known: a salad that the table does not know would look like none.
  const seen = week
    .filter(at)
    .map((date) => count(meals.get(date)))
    .filter((day) => !day.unknown.length)
  // A food without this number in the table makes the sum too small: it can prove much, never little.
  const sum = (key, whole = true) =>
    seen.length < FEW_DAYS || (whole && seen.some(({ gaps }) => gaps[key]))
      ? null
      : mean(seen.map((day) => day.sum[key]))
  const iron = nutrients.find(({ key }) => key === 'fe')
  const ironNorm = reference(iron, saved.about, Number(today.slice(0, 4)))?.aim
  const lately = [today, shift(today, -1)].flatMap((d) => meals.get(d) ?? []).map(inWords)
  const sweet = week.filter((d) => (meals.get(d) ?? []).some((row) => SWEETS.test(inWords(row)))).length
  return {
    kcalLoggedDays: full.length,
    kcalAgainstNorm: enough ? against(mean(full.map((d) => d.kcal))) : null,
    dayKcalAgainstNorm: against(at(shift(today, -1))?.kcal ?? null),
    weekendKcalAgainstNorm:
      weekends.length >= FEW_DAYS ? against(mean(weekends.map((d) => d.kcal))) : null,
    proteinPerKg: enough && kg ? round(mean(full.map((d) => d.protein)) / kg, 2) : null,
    mealsPerDay: enough && full.every((d) => d.meals) ? round(mean(full.map((d) => d.meals)), 1) : null,
    fibre: round0(sum('fiber')),
    calcium: round0(sum('ca')),
    sodium: round0(sum('na', false)),
    ironShare: ironNorm && sum('fe') !== null ? Math.round((100 * sum('fe')) / ironNorm) : null,
    vegetables: seen.length < FEW_DAYS ? null : Math.round(mean(seen.map(({ eaten }) => greens(eaten)))),
    sweetDays: enough ? sweet : null,
    dish: DISHES.find(([, words]) => lately.some((text) => words.test(text)))?.[0],
  }
}
const round0 = (n) => (n === null ? null : Math.round(n))

function bodyOf(items, saved, goals, today, kg) {
  const facts = readWeek(items, saved, shift(today, -between0(today) - 7), today)
  const weighed = new Set(
    items.filter((e) => e.type === 'weight' && e.kg && e.date <= today).map((e) => e.date),
  )
  const inBlock = (n) => days(shift(today, -7 * n - 6), 7).filter((d) => weighed.has(d)).length
  let weeks = 0
  while (weeks < 52 && inBlock(weeks) >= 2) weeks++
  const loses = goals.about?.aim === 'lose'
  const since = goals.weightSince
  return {
    weightTrendPercentPerWeek:
      kg && facts.weight.rate != null ? round((100 * facts.weight.rate) / kg, 2) : null,
    weightWeeks: weeks,
    weighIns: inBlock(0),
    kgToGoalPercent: loses && kg && goals.weight ? round((100 * (kg - goals.weight)) / kg, 1) : null,
    dietWeeks: loses && since ? Math.floor(between(since, today) / 7) : null,
  }
}

function restOf(items, ease, today) {
  const at = (type, from, to, key) =>
    items
      .filter((e) => e.type === type && e.date > from && e.date <= to && e[key] > 0)
      .map((e) => e[key])
  const nights = at('sleep', shift(today, -7), today, 'hours')
  const walked = (from, to) => at('steps', shift(today, from - 1), shift(today, to), 'count')
  const steps = walked(-7, -1)
  const now = walked(-14, -1),
    before = walked(-42, -15)
  const water = at('water', shift(today, -8), shift(today, -1), 'ml')
  const mornings = new Map(
    items
      .filter((e) => e.type === 'feeling' && e.morning && e.morning !== SKIP)
      .map((e) => [e.date, e.morning]),
  )
  const morning = mornings.get(today)
  let morningDays = 0
  while (morning && mornings.get(shift(today, -morningDays)) === morning) morningDays++
  const { place: pain, level } = painNow(items, ease, today) ?? {}
  const hurt = items
    .filter((e) => e.type === 'feeling' && hurts(e) && e.date <= today)
    .map((e) => e.date)
    .sort()
    .at(-1)
  // Silence is no answer: two later answers without pain are needed.
  const well = items.filter(
    (e) =>
      e.type === 'feeling' &&
      e.date > hurt &&
      e.date <= today &&
      !hurts(e) &&
      (e.after || e.morning || e.painLevel === 0),
  )
  const free = hurt && well.length >= 2 ? between(hurt, today) : null
  return {
    sleepHours: nights.length >= FEW_NIGHTS ? round(mean(nights), 1) : null,
    lastNightHours: items.find((e) => e.type === 'sleep' && e.date === today)?.hours,
    stepsPerDay: steps.length >= FEW_NIGHTS ? Math.round(mean(steps)) : null,
    stepsChangePercent:
      now.length >= 7 && before.length >= 14 ? Math.round((100 * mean(now)) / mean(before) - 100) : null,
    water: water.length >= FEW_NIGHTS ? Math.round(mean(water)) : null,
    morning,
    morningDays: morning ? morningDays : null,
    pain,
    // Without an answer no card about a joint opens, src/WeekTask.jsx asks for it.
    painLevel: level,
    painFreeDays: !pain && free !== null && free <= RECENT ? free : null,
  }
}

// THE CARDS THAT WERE TAKEN

// `goals.cards.past` holds { id, date, how }. The skill of a taken card is the one the person chose.
function takenOf(cards, byId, today) {
  const recent = (cards?.past ?? []).filter(({ date }) => date > shift(today, -DONE_FOR))
  const done = recent.filter(({ how }) => how === 'worked').map(({ id }) => id)
  const skills = [...(cards?.on ?? []), ...recent.filter(({ how }) => how !== 'no').reverse()]
    .flatMap(({ id }) => byId?.get(id)?.when ?? [])
    .filter(({ signal, op }) => signal === 'wants' && op === '=')
  const test = (cards?.past ?? []).filter(
    ({ id, how }) => byId?.get(id)?.task.reps === 'max clean' && how === 'worked',
  )
  return {
    doneCard: done.length ? done : null,
    wants: skills[0]?.value,
    weeksSinceTest: test.length ? Math.floor(between(test.at(-1).date, today) / 7) : null,
  }
}

// EVERYTHING TOGETHER
// { person, common, lifts: [{ lift, signals }], situations: [{ lift, signals }] }. The signals of a lift
// hold the common ones too: a card is asked about one exercise at a time.
// The exercise that a wished skill is trained with. The wish says nothing about the bench press.
export const SKILLS = {
  ...{ pullup: 'Подтягивания', dip: 'Отжимания на брусьях', pushup: 'Отжимания' },
  ...{ handstand: 'Стойка на руках', pistol: 'Приседания без веса', lsit: 'Уголок' },
  ...{ lever: 'Передний вис', planche: 'Планш', muscleup: 'Подтягивания' },
}

// A run or a walk has no sets, so it is no lift. That there was one lately opens the two cards about it.
const movesOf = (items, today) => {
  const since = shift(today, -28)
  const names = new Set(
    items.filter((e) => e.type === 'workouts' && e.date > since && e.date <= today).map((e) => e.name),
  )
  const families = [...names].map(familyOf)
  return ['run', 'walk'].filter((family) => families.includes(family))
}

export function signalsOf(items, saved, today, { cards } = {}) {
  const kg = latestWeight(items, today)?.kg
  const goals = visibleGoals(saved, kg, today)
  const training = trainingOf(items, saved, today)
  const { wants, ...taken } = takenOf(
    saved.cards,
    cards && new Map(cards.map((card) => [card.id, card])),
    today,
  )
  const said = [
    ...(fasts(saved, today) ? ['ramadan'] : []),
    ...(flagsOf(saved).includes('eatingDisorder') ? ['foodFear'] : []),
  ]
  const common = known({
    ...training,
    ...foodOf(items, saved, goals, today, kg),
    ...bodyOf(items, saved, goals, today, kg),
    ...restOf(items, saved.ease, today),
    ...taken,
    month: Number(today.slice(5, 7)),
    ageKnown: saved.about?.born ? 'yes' : null,
    said: said.length ? said : null,
  })
  const lifts = liftsOf(items, saved, today).map((row) =>
    wants && sameExercise(row.lift, SKILLS[wants])
      ? { ...row, signals: { ...row.signals, wants } }
      : row,
  )
  return {
    person: personOf(items, saved, today, training.trainingWeeks),
    common,
    lifts,
    situations: [
      ...lifts.map(({ lift, signals }) => ({ lift, signals: { ...common, ...signals } })),
      ...movesOf(items, today).map((exercise) => ({ lift: null, signals: { ...common, exercise } })),
      { lift: null, signals: common },
    ],
    tired: !!tiredNow(items, saved.ease, today),
  }
}
