// The coach. It looks at the last full week and the four weeks before it and says one thing to do.
// Everything comes from the diary, no model is asked. The rules and their sources: docs/coach.md.
// Import this file with its extension: Windows takes "./Coach" for the component of the same name.
import { findExercise, groupOf, groups, inSeconds, isTimed, plannedInSeconds } from './catalog.js'
import { days, fmt, monday, num, shift } from './day.js'
import { withWeights } from './gear.js'
import { joinNames, plural, trainingDays } from './gym.js'
import { completedSets, oneRepMax, sameExercise, strengthNames, strengthProgress } from './lifting.js'
import { nutrients, reference, advice as foodFor, state, week as vitaminWeek } from './micro.js'
import { planOn as datedPlan } from './deadline.js'
import { enoughProtein, paces, weekly } from './norms.js'
import { usualMeals } from './nutrition.js'
import { exercises } from './parts.js'
import { basics, portion } from './products.js'
import { MAX_LIFTS, dayNames, onDay, owed, plannedDays, plannedOn, weekday } from './schedule.js'
import { assessment, foodDay, onPlan } from './weight.js'
import { toldOn, weekStory } from './weekStory.js'

// A muscle grows with more sets, from ten a week on the effect is clear.
export const SETS = 10
// Arms, shoulders and the trunk also work in the exercises for the large muscles.
export const SMALL = 5
export const FOOD_DAYS = 5
export const WEIGH_INS = 3
// Weigh-ins that make a trend, over at least two weeks.
export const TREND = 6
export const STEPS = 8000
export const SLEEP = 7
// From 13 to 18 years the recommendation is 8 to 10 hours.
export const YOUNG_SLEEP = 8
const sleepNeed = (young) => (young ? YOUNG_SLEEP : SLEEP)
const LARGE = ['back', 'legs', 'chest']
const HELP = 0.5

const mean = (list) => (list.length ? list.reduce((sum, n) => sum + n, 0) / list.length : null)
const median = (list) => {
  const sorted = [...list].sort((a, b) => a - b)
  return mean(sorted.slice(Math.floor((sorted.length - 1) / 2), Math.floor(sorted.length / 2) + 1))
}
const between = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 864e5)
const some = (n, ...forms) => `${num(n)}\u00a0${Number.isInteger(n) ? plural(n, ...forms) : forms[1]}`
export const sets = (n) => some(n, 'подход', 'подхода', 'подходов')
const quoted = (name) => `«${name}»`
// Tens of grams, as on the page of the goal.
const grams = (rate) => {
  const g = Math.round(rate * 100) * 10
  return (g > 0 ? '+' : g < 0 ? '−' : '') + num(Math.abs(g)) + '\u00a0г'
}

// The week to talk about: this one from Sunday evening, else the last full one.
export const coachWeek = (today, hour) => toldOn(today, hour) ?? shift(monday(today), -7)

// Push-ups with the hips high or in a handstand press with the shoulders, the catalogue takes them
// for usual push-ups.
const PRESS = { main: ['deltoids', 'triceps'], help: ['chest', 'abs'] }
const musclesOf = (name) =>
  /отжим|push.?up/i.test(name) && /пайк|pike|стойк|handstand|уголк/i.test(name)
    ? PRESS
    : findExercise(name)
// A squat holds the lower back, a calf raise moves the foot: neither is a set for the back or the legs.
const KEY = { back: ['upper-back'], biceps: ['biceps'], legs: ['quadriceps', 'hamstring'] }
const hits = (muscles, id) => muscles.some((m) => (KEY[id] ?? groups[id][1]).includes(m))
const worksOn = (name, group) => hits(musclesOf(name)?.main ?? [], group)

// Hard sets of every muscle group. A set for a helping muscle is half a set. A light set before the
// working ones is not counted: `best(row)` is the best of the last five weeks, in the same unit.
export function hardSets(rows, best = () => null) {
  const count = Object.fromEntries(Object.keys(groups).map((id) => [id, 0]))
  let all = 0,
    unknown = 0
  for (const row of rows) {
    const top = best(row)
    const hard = completedSets(row).filter((set) => {
      if (!top) return true
      if (!top.loaded) return set.reps >= top.value * 0.5
      return !set.kg || oneRepMax(set) >= top.value * 0.7
    }).length
    all += hard
    const muscles = musclesOf(row.name)
    if (!muscles) unknown += hard
    else
      for (const id of Object.keys(groups))
        if (hits(muscles.main, id)) count[id] += hard
        else if (hits(muscles.help, id)) count[id] += hard * HELP
  }
  return { count, all, unknown }
}
const plannedSets = (week) =>
  hardSets(
    (week ?? []).flatMap((day) =>
      exercises(day?.lifts ?? []).map(({ name, sets, reps }) => ({ name, sets, reps, kg: 0 })),
    ),
  ).count

// How the weight moves in kg a week: the middle of all slopes between two weigh-ins a week apart. One
// salty dinner changes few of them. Weigh-ins from before the goal belong to another plan.
function slopeOf(items, since, end, cycle) {
  const from = shift(end, cycle ? -55 : -27)
  const rows = items.filter(
    (e) => e.type === 'weight' && e.kg && e.date <= end && e.date >= from && e.date >= (since ?? ''),
  )
  const last = rows.filter((e) => e.date > shift(end, -7))
  const long = rows.length ? between(rows[0].date, rows.at(-1).date) : 0
  const have = rows.length
  if (have < TREND || last.length < 2 || long < (cycle ? 28 : 14)) return { have, rate: null }
  // With a cycle only the same days of two months can be compared.
  const apart = (a, b) => between(a.date, b.date)
  const rates = rows.flatMap((a) =>
    rows
      .filter((b) => (cycle ? Math.abs(apart(a, b) - 28) < 4 : apart(a, b) >= 7))
      .map((b) => (7 * (b.kg - a.kg)) / apart(a, b)),
  )
  const middle = [3, 2, 1, 0]
    .map((ago) =>
      rows.filter((e) => e.date <= shift(end, -7 * ago) && e.date > shift(end, -7 * ago - 7)),
    )
    .filter((week) => week.length > 1)
    .map((week) => median(week.map((e) => e.kg)))
  const steps = middle.slice(1).map((kg, i) => kg - middle[i])
  const jumps = !cycle && steps.length > 1 && Math.max(...steps) - Math.min(...steps) > 0.9
  return { have, rate: jumps || !rates.length ? null : median(rates), jumps }
}

function waistOf(items, end) {
  const rows = items.filter(
    (e) => e.type === 'weight' && e.waist && e.date <= end && e.date > shift(end, -42),
  )
  const last = rows.at(-1)
  const first = last && rows.find((e) => between(e.date, last.date) >= 14)
  return first && last.date > shift(end, -14)
    ? { change: Math.round((last.waist - first.waist) * 10) / 10, days: between(first.date, last.date) }
    : null
}

// The best result of an exercise in the last two weeks against the four weeks before.
function strengthOf(items, end) {
  const middle = shift(end, -13),
    from = shift(middle, -28)
  const list = strengthNames(items.filter((e) => e.date >= middle && e.date <= end)).flatMap((name) => {
    const { sessions } = strengthProgress(items, name)
    const best = (a, b) =>
      Math.max(0, ...sessions.filter((s) => s.date >= a && s.date < b).map((s) => s.value))
    const before = best(from, middle),
      now = best(middle, shift(end, 1))
    return before && now ? [{ name, change: now / before - 1 }] : []
  })
  const up = list.filter(({ change }) => change > 1e-6).length
  const weak = list.filter(({ change }) => change < -0.05).length
  // A new diary has nothing to compare with.
  const long = items.some((e) => e.type === 'workouts' && e.date <= shift(end, -27))
  return { list, up, held: list.length - weak, change: median(list.map((x) => x.change)), long }
}

// Everything the coach knows about one week.
export function readWeek(items, goals, start, today) {
  const end = shift(start, 6),
    next = shift(start, 7)
  const story = weekStory(items, goals, start, today)
  // The four weeks before, the latest first.
  const before = [1, 2, 3, 4].map((n) => weekStory(items, goals, shift(start, -7 * n), today))
  const known = items.filter((e) => e.date <= end).sort((a, b) => a.date.localeCompare(b.date))
  // The answer stays the same all week, so the goal is checked as of the day after it. Only an offer for
  // the norm has to be the one of today: the server counts it again.
  const a = assessment(known, goals, next)
  const live = assessment(items, goals, today)
  const { n } = a
  const young = n.reason === 'young'
  const aim = young ? 'keep' : (n.aim ?? goals.about?.aim ?? null)
  // On Sunday evening the day itself may still bring a training, a dinner and steps.
  const over = (date) => date < today
  const trained = trainingDays(items)

  const training = readTraining(items, goals, story, trained, start, over)
  // Seconds are compared with seconds, repetitions with repetitions.
  const best = (row) => {
    const { loaded, sessions } = strengthProgress(known, row.name, !inSeconds(row))
    const near = sessions.filter((s) => s.date >= shift(start, -28))
    return near.length ? { loaded, value: Math.max(...near.map((s) => s.value)) } : null
  }
  const load = hardSets(story?.training?.rows ?? [], best)
  const usual = before.filter((week) => week?.training).map((week) => hardSets(week.training.rows, best))

  const full = (story?.food?.days ?? []).filter(
    ({ date, meals }) =>
      over(date) && foodDay(meals, goals.foodDays?.[date], n.rest ?? Infinity) != null,
  )
  const goalProtein = young ? null : goals.protein || n.protein || null
  const food = {
    days: full.length,
    kcal: mean(full.map((day) => day.kcal)),
    norm: young ? null : goals.kcal || null,
    protein: mean(full.map((day) => day.protein)),
    goal: goalProtein,
    near: full.filter((day) => enoughProtein(day.protein, goalProtein)).length,
  }

  const since = goals.weight ? goals.weightSince : null
  const own = slopeOf(known, since, end, goals.about?.cycle === true)
  // The page of the goal shows the pace of the assessment, so both say the same.
  const settled = !since || between(since, next) >= 14
  const rate = young || a.unstable ? null : settled && a.rate != null ? a.rate : own.rate
  const kg = a.last?.kg ?? null
  const week = known.filter((e) => e.type === 'weight' && e.kg && e.date >= start).length
  const weight = {
    kg,
    rate,
    plan: kg && aim && aim !== 'keep' ? weekly(kg, aim, goals.pace || undefined) : 0,
    jumps: a.unstable || own.jumps || false,
    have: own.have,
    week,
    old: !since || between(since, next) >= 21,
    waist: waistOf(known, end),
  }

  const walked = (story?.steps?.week ?? []).filter(({ day, count }) => over(day) && count)
  const steps = {
    days: walked.length,
    count: mean(walked.map(({ count }) => count)),
    goal: goals.steps || STEPS,
  }
  const sleep = { nights: story?.sleep?.count ?? 0, hours: story?.sleep?.hours ?? null }
  const vitamins = young ? null : vitaminWeek(known, end)
  return {
    items,
    goals,
    start,
    end,
    today,
    story,
    aim,
    young,
    a,
    live,
    rapid: !young && (a.rapid || live.rapid),
    training,
    load,
    usual,
    strength: strengthOf(known, end),
    food,
    weight,
    steps,
    sleep,
    vitamins: vitamins?.days >= FOOD_DAYS ? vitamins : null,
  }
}

function readTraining(items, goals, story, trained, start, over) {
  const at = (n) => days(shift(start, -7 * n), 7).filter((date) => over(date) || trained.has(date))
  const past = at(0)
  const done = story?.training?.days.length ?? past.filter((date) => trained.has(date)).length
  const due = past.filter((date) => plannedOn(goals, date))
  const { left } = owed(goals, trained, past)
  const hasPlan = plannedDays(goals).length > 0
  const planned = hasPlan ? due.length || null : (goals.perWeek ?? null)
  // A weekday that keeps failing. Weeks without any training are a break, they say nothing about it.
  const weeks = [0, 1, 2, 3, 4]
    .map(at)
    .filter((week) => week.some((d) => trained.has(d)) && week.some((d) => plannedOn(goals, d)))
  const missed = weeks.map((week) => owed(goals, trained, week).left.map(weekday))
  const often = left
    .map((date) => ({
      day: weekday(date),
      times: missed.filter((list) => list.includes(weekday(date))).length,
      weeks: weeks.length,
    }))
    .sort((a, b) => b.times - a.times)[0]
  return {
    done,
    planned,
    made: hasPlan ? due.length - left.length : done,
    hasPlan,
    often: often?.times >= 3 ? often : null,
    // Somebody who never marks a training cannot be told that it was missed.
    marks: items.some(
      (e) => e.type === 'workouts' && e.date <= shift(start, 6) && e.date >= shift(start, -14),
    ),
  }
}

// STEPS. Every one names a button and what the button does, `follow` in Coach.jsx does it.

const listed = (week) => (week ?? []).flatMap((day, i) => (day ? [{ day, i }] : []))
const inWeek = (goals, change) => goals.week.map((day, i) => (day ? change(day, i) : day))
const onWeekday = (i) => onDay(shift('2026-12-21', i))

// The next training of the plan, today included while it is not done.
function trainStep({ items, goals, today }) {
  const trained = trainingDays(items)
  const date = days(today, 8).find((d) => plannedOn(goals, d) && !trained.has(d))
  if (!date)
    return plannedDays(goals).length
      ? null
      : {
          kind: 'plan',
          text: 'Поставь тренировки на свои дни недели, тогда они не теряются.',
          button: 'Составить план недели',
        }
  const day = plannedOn(goals, date)
  const now = date === today
  return {
    kind: 'train',
    date,
    day,
    name: exercises(day.lifts)[0]?.name ?? day.name,
    text: `Следующая ${now ? 'сегодня' : onDay(date, today)}: ${quoted(day.name)}.`,
    button: now ? 'Начать тренировку' : 'Открыть эту тренировку',
  }
}

// A training that keeps failing gets another weekday, as far from the others as possible.
function moveStep({ goals, training: { often } }) {
  const busy = plannedDays(goals)
  const others = busy.filter((d) => d !== often.day)
  const rest = (d) => Math.min(7, ...others.map((o) => Math.min((o - d + 7) % 7, (d - o + 7) % 7)))
  const free = [0, 1, 2, 3, 4, 5, 6].filter((d) => !busy.includes(d))
  if (!free.length) return null
  const to = free.reduce((best, d) => (rest(d) > rest(best) ? d : best))
  const week = [...goals.week]
  week[to] = week[often.day]
  week[often.day] = null
  return {
    kind: 'week',
    week,
    text: `Поставь ${quoted(week[to].name)} ${onWeekday(to)}, там свободно.`,
    button: 'Переставить ' + onWeekday(to),
  }
}

const FREE = {
  chest: [['Отжимания', 3, 10]],
  back: [
    ['Подтягивания', 3, 5],
    ['Австралийские подтягивания', 3, 8],
  ],
  legs: [
    ['Приседания без веса', 3, 15],
    ['Выпады без веса', 3, 12],
  ],
  glutes: [['Ягодичный мост без веса', 3, 15]],
  shoulders: [['Пайк-отжимания', 3, 8]],
  triceps: [['Обратные отжимания', 3, 10]],
  abs: [
    ['Планка', 3, 30],
    ['Скручивания', 3, 15],
  ],
}
const GYM = {
  chest: [['Жим лёжа', 3, 8]],
  back: [['Тяга верхнего блока', 3, 10]],
  legs: [['Жим ногами', 3, 10]],
  glutes: [['Румынская тяга', 3, 10]],
  shoulders: [['Махи в стороны', 3, 12]],
  biceps: [['Сгибания на бицепс', 3, 12]],
  triceps: [['Разгибания на блоке', 3, 12]],
  abs: [['Скручивания', 3, 15]],
}
const liftOf = ([name, sets, reps]) => ({
  name,
  sets,
  reps,
  ...(isTimed(name) && { sec: true }),
})
const volumeOf = (lift) =>
  `${lift.sets}\u00a0×\u00a0${lift.reps}${plannedInSeconds(lift) ? '\u00a0сек' : ''}`

// More work for a muscle: the exercise of the plan on one more day, one more set, or a new exercise.
export function moreFor({ goals, items, today }, group, gap) {
  // Football has no exercises to add to.
  const open = listed(goals.week).filter(
    ({ day }) => day.lifts.length && exercises(day.lifts).length < MAX_LIFTS,
  )
  if (!open.length) return null
  const has = ({ day }, name) => day.lifts.some((l) => sameExercise(l.name, name))
  const planned = listed(goals.week)
    .flatMap(({ day }) => exercises(day.lifts))
    .filter((lift) => worksOn(lift.name, group))
  const work = ({ day }) =>
    exercises(day.lifts)
      .filter((lift) => worksOn(lift.name, group))
      .reduce((sum, lift) => sum + lift.sets, 0)
  const size = ({ day }) => exercises(day.lifts).reduce((sum, lift) => sum + lift.sets, 0)
  // The day that gives this muscle the least, of those the shortest one.
  const place = (name) =>
    open.filter((row) => !has(row, name)).sort((a, b) => work(a) - work(b) || size(a) - size(b))[0]
  const put = (lift) => {
    const row = place(lift.name)
    if (!row) return null
    const last = row.day.lifts.findLastIndex((l) => !l.part)
    const at = last < 0 ? row.day.lifts.filter((l) => l.part === 'warm').length : last + 1
    const lifts = [...row.day.lifts.slice(0, at), lift, ...row.day.lifts.slice(at)]
    return {
      kind: 'week',
      name: lift.name,
      week: inWeek(goals, (day, i) => (i === row.i ? { ...day, lifts } : day)),
      text: `Добавь ${quoted(lift.name)}, ${volumeOf(lift)}, ${onWeekday(row.i)}.`,
      button: 'Поставить ' + onWeekday(row.i),
    }
  }
  const growing = planned.filter((lift) => lift.sets < 5 && !lift.volume)
  const more = growing.find(
    (lift) => open.filter((row) => has(row, lift.name)).length >= gap || !place(lift.name),
  )
  if (more) return addSet(goals, more)
  for (const lift of planned) {
    const step = put(lift)
    if (step) return step
  }
  // Something this person already knows comes before a new name.
  const free = !withWeights(goals, items, today)
  const mine = strengthNames(items)
    .filter((name) => worksOn(name, group) && (!free || findExercise(name)?.load === 'body'))
    .map((name) => {
      const { sessions, seconds } = strengthProgress(items, name)
      const { best } = sessions.at(-1) ?? {}
      if (!best || seconds !== isTimed(name)) return null
      const usual = best.reps * 0.8
      const reps = seconds
        ? Math.max(10, Math.min(60, Math.round(usual / 5) * 5))
        : Math.max(3, Math.min(20, Math.round(usual)))
      return [name, 3, reps]
    })
    .filter(Boolean)
  for (const row of [...mine, ...((free ? FREE : GYM)[group] ?? [])]) {
    const step = put(liftOf(row))
    if (step) return step
  }
  return null
}

const change = (goals, name, patch) =>
  inWeek(goals, (day) => ({
    ...day,
    // New numbers replace the words that the plan had for them.
    lifts: day.lifts.map((l) =>
      !l.part && sameExercise(l.name, name) ? { ...l, ...patch, volume: undefined } : l,
    ),
  }))
const addSet = (goals, lift) => {
  const next = { ...lift, sets: lift.sets + 1 }
  return {
    kind: 'week',
    name: lift.name,
    week: change(goals, lift.name, { sets: next.sets }),
    text: `Прибавь один подход: ${quoted(lift.name)}, ${volumeOf(next)} вместо ${volumeOf(lift)}.`,
    button: `Поставить ${volumeOf(next)}`,
  }
}

// "3 × 8–10", "12 повт", "40 сек". Other words, like "на каждую ногу", would be lost.
const PLAIN =
  /^(?:\d+\s*[×xх*]\s*)?(\d+)(?:\s*[-–—]\s*(\d+))?\s*(?:раза?|повт\p{L}*\.?|сек\p{L}*\.?)?$/iu

// The exercise whose plan was done completely twice in a row gets a higher number.
function raiseStep({ goals, items, start, end, load }) {
  const seen = []
  const ready = listed(goals.week)
    .flatMap(({ day }) => exercises(day.lifts))
    .flatMap((lift) => {
      if (seen.some((name) => sameExercise(name, lift.name))) return []
      seen.push(lift.name)
      const words = lift.volume ? PLAIN.exec(lift.volume.trim()) : []
      if (!words) return []
      const top = Math.max(lift.reps, Number(words[2] ?? words[1] ?? 0))
      const timed = plannedInSeconds(lift)
      const byDate = new Map()
      for (const row of items)
        if (
          row.type === 'workouts' &&
          row.date <= end &&
          sameExercise(row.name, lift.name) &&
          inSeconds(row) === timed
        )
          byDate.set(row.date, [...(byDate.get(row.date) ?? []), ...completedSets(row)])
      const last = [...byDate].sort(([a], [b]) => b.localeCompare(a)).slice(0, 2)
      if (last.length < 2 || last[0][0] < start || last[1][0] < shift(start, -14)) return []
      if (last.some(([, list]) => list.length < lift.sets)) return []
      const done = last.flatMap(([, list]) =>
        [...list].sort((a, b) => b.reps - a.reps).slice(0, lift.sets),
      )
      const least = Math.min(...done.map((set) => set.reps))
      if (least < top) return []
      const loaded = done.some((set) => set.kg > 0)
      const small = Math.min(...(musclesOf(lift.name)?.main ?? []).map((m) => load.count[groupOf(m)]))
      const most = timed ? 60 : loaded ? 12 : 20
      const base = { lift: { ...lift, reps: top }, margin: least - top, small }
      if (top < most) {
        const reps = Math.min(most, Math.max(least, top + (timed ? 5 : top > 10 ? 2 : 1)))
        return [{ ...base, reps }]
      }
      // Longer sets give little here. A heavier weight is offered on the screen of the set.
      return loaded || lift.sets >= 5 ? [] : [base]
    })
    .sort((a, b) => !a.reps - !b.reps || b.margin - a.margin || a.small - b.small)[0]
  if (!ready) return null
  const { lift, reps } = ready
  if (!reps) return addSet(goals, lift)
  const next = { ...lift, reps }
  return {
    kind: 'week',
    name: lift.name,
    week: change(goals, lift.name, { reps }),
    text: `${quoted(lift.name)}: ${volumeOf(lift)} сделано полностью два раза подряд, пора на ${volumeOf(next)}.`,
    button: `Поднять до ${volumeOf(next)}`,
  }
}

// A meal the person already eats. Who loses weight gets the most protein for the calories.
export function proteinMeal({ items, goals, aim, today }) {
  const dense = (meal) => (meal.protein * 4) / meal.kcal
  const lean = aim === 'lose'
  const known = usualMeals(items, today, null, 60)
    .map(({ meal }) => meal)
    .filter((meal) => meal.protein >= 20 && meal.kcal > 0 && (!lean || dense(meal) >= 0.3))
    .sort((a, b) => (lean ? dense(b) - dense(a) : b.protein - a.protein))
  if (known.length) return { meal: known[0], usual: true }
  const food = [...(goals.foods ?? []), ...basics].find((f) => f.protein >= 10 && f.fat < 10)
  const { grams, kcal, protein, fat, carbs } = portion(food, 30)
  return { meal: { name: food.name, grams, kcal, protein, fat, carbs }, usual: false }
}
function mealStep(facts, energy) {
  const { meal, usual } = proteinMeal(facts)
  const gives = [
    energy && num(Math.round(meal.kcal)) + '\u00a0ккал',
    num(Math.round(meal.protein)) + '\u00a0г белка',
  ].filter(Boolean)
  const same = meal.name.trim().toLowerCase()
  return {
    kind: 'meal',
    meal,
    done: facts.items.some(
      (e) =>
        e.type === 'meals' && e.date === facts.today && (e.name ?? '').trim().toLowerCase() === same,
    ),
    text: `${usual ? 'Повтори' : 'Добавь'} ${quoted(meal.name)}${meal.grams ? `, ${num(meal.grams)}\u00a0г` : ''}: это ${gives.join(' и ')}.`,
    button: 'Записать в дневник',
  }
}

const kcals = (n) => num(Math.round(n)) + '\u00a0ккал'
function normStep({ goals, live }) {
  const { proposal, end } = live
  return (
    proposal && {
      kind: 'norm',
      decision: { accept: true, end, kcal: proposal.kcal },
      text: `${proposal.kcal > goals.kcal ? 'Подними' : 'Опусти'} норму с ${num(goals.kcal)} до ${kcals(proposal.kcal)}, так выходит по твоему дневнику.`,
      button: `Поставить ${kcals(proposal.kcal)}`,
    }
  )
}
const paceStep = ({ goals, today }) =>
  goals.pace > paces.lose[0] && {
    kind: 'about',
    ...(goals.until > today
      ? {
          text: `Поставь дату позже ${fmt(goals.until)}, и темп станет спокойнее.`,
          button: 'Сменить дату',
        }
      : {
          text: `Выбери темп спокойнее, сейчас ${String(goals.pace).replace('.', ',')}% в неделю.`,
          button: 'Сменить темп',
        }),
  }
const plateStep = () => ({
  kind: 'plate',
  text: 'Собери следующую тарелку под остаток дня, калории посчитаются сами.',
  button: 'Подобрать еду под норму',
})

const everyDay = [0, 1, 2, 3, 4, 5, 6]
const habitStep = (goals, mark, name, text) =>
  (goals.habits ?? []).length < 20 &&
  !(goals.habits ?? []).some((h) => mark.test(h.name)) && {
    kind: 'habit',
    habit: { name, days: everyDay },
    text,
    button: 'Поставить в дела',
  }
const walkStep = ({ goals }) =>
  habitStep(
    goals,
    /прогул|ходьб|пройт/i,
    'Прогулка 15 минут',
    `Добавь прогулку 15 минут в день, это около ${num(1500)} шагов.`,
  )
const sleepStep = ({ goals }) =>
  habitStep(
    goals,
    /лечь|спать|сон(?!\p{L})/iu,
    'Лечь на 30 минут раньше',
    'Ложись на 30 минут раньше, начни сегодня.',
  )
const writeStep = ({ today }) => ({
  kind: 'tasks',
  tasks: days(today, 3).map((date) => ({ date, name: 'Записать всё: масло, напитки, соусы, кусочки' })),
  text: 'Три дня записывай всё: масло, напитки, соусы и кусочки между едой.',
  button: 'Напомнить три дня',
})

// What is counted for the next answer: the days of this week, on Sunday evening those of the next one.
function logged({ items, goals, start, today, a }) {
  const from = monday(today)
  if (from === start) return { weight: 0, food: 0, now: false }
  const on = (type) => (e) => e.type === type && e.date >= from && e.date <= today
  const dates = days(from, 7).filter((d) => d <= today)
  return {
    weight: items.filter(on('weight')).filter((e) => e.kg).length,
    food: dates.filter(
      (date) =>
        foodDay(
          items.filter((e) => e.type === 'meals' && e.date === date),
          goals.foodDays?.[date],
          a.n.rest ?? Infinity,
        ) != null,
    ).length,
    now: items.some((e) => on('weight')(e) && e.kg && e.date === today),
  }
}
function weighStep(facts) {
  const { weight, now } = logged(facts)
  const left = Math.max(0, WEIGH_INS - weight)
  return {
    kind: 'weigh',
    done: now,
    text: left
      ? `Взвесься утром до еды ещё ${some(left, 'раз', 'раза', 'раз')} ${monday(facts.today) === facts.start ? 'на новой неделе' : 'на этой неделе'}.`
      : `На этой неделе уже ${some(weight, 'взвешивание', 'взвешивания', 'взвешиваний')}, продолжай в том же ритме.`,
    button: 'Записать вес',
  }
}
function foodStep(facts) {
  const left = Math.max(1, FOOD_DAYS - logged(facts).food)
  return {
    kind: 'eat',
    text: `Записывай завтрак, обед и ужин ещё ${some(left, 'день', 'дня', 'дней')}.`,
    button: 'Записать еду',
  }
}

// THE DECISION. The first thing that is really wrong is the answer.

const DATIVE = {
  chest: 'груди',
  back: 'спине',
  shoulders: 'плечам',
  biceps: 'бицепсу',
  triceps: 'трицепсу',
  legs: 'ногам',
  glutes: 'ягодицам',
  abs: 'прессу',
}

// What every muscle group got in the week, what it needs for this aim and what the plan gives it.
function workOf({ load, strength, aim, goals }) {
  const grows = (id) => strength.list.some(({ name, change }) => change > 1e-6 && worksOn(name, id))
  const plan = plannedSets(goals.week)
  return (
    Object.keys(groups)
      .map((id) => {
        const large = LARGE.includes(id)
        const need = aim === 'gain' && large && !grows(id) ? SETS : SMALL
        return { id, need, large, count: load.count[id], plan: plan[id] }
      })
      // Without weights the biceps works in pull-ups, the glutes work in every squat.
      .filter(({ id, large }) => large || aim === 'gain' || id === 'glutes')
  )
}

// Fewer sets than the muscle needs, this week and in the weeks before. An exercise the site does not
// know may have worked this very muscle, so its sets count for every group here.
export function weakGroup(facts) {
  const { load, usual, training } = facts
  if (!load.all) return null
  const whole = training.planned == null || training.made >= training.planned
  if (!whole && !usual.length) return null
  return workOf(facts)
    .filter(({ count, need }) => count + load.unknown < need)
    .filter(
      ({ id, need }) => !usual.length || mean(usual.map((week) => week.count[id] + week.unknown)) < need,
    )
    .sort((a, b) => b.large - a.large || a.count / a.need - b.count / b.need)
}

// The two groups that got the least for their need, the lagging ones first. null while the diary knows
// too little to judge a week.
export function leastWorked(facts) {
  const weak = weakGroup(facts)?.map((row) => ({ ...row, weak: !facts.young }))
  if (!weak) return null
  const rest = workOf(facts)
    .filter(({ id }) => !weak.some((row) => row.id === id))
    .sort((a, b) => a.count / a.need - b.count / b.need)
  return [...weak, ...rest].slice(0, 2)
}

const large = (text) => text[0].toUpperCase() + text.slice(1)
const withText = (step, more) => step && { ...step, text: step.text + ' ' + more }

// Kilograms a week that are too many: 0.7 % of the body when losing, 0.5 % when gaining, unless the
// plan itself is close to it.
const quick = (aim, kg, plan) =>
  aim === 'lose' ? Math.max(kg * 0.007, -1.5 * plan) : Math.max(kg * 0.005, 2 * plan)

function problems(facts) {
  const { aim, young, training, load, weight, food, steps, sleep, strength, goals, a, live, rapid } =
    facts
  const { rate, plan, kg } = weight
  const low = food.days >= FOOD_DAYS && food.norm ? food.norm - food.kcal : 0
  const short = low > food.norm * 0.1,
    over = -low > food.norm * 0.1
  const fewProtein =
    food.days >= FOOD_DAYS &&
    food.goal > 0 &&
    (!enoughProtein(food.protein, food.goal) || food.near < food.days / 2)
  const raised = live.proposal?.kcal > goals.kcal,
    lowered = live.proposal?.kcal < goals.kcal
  const { made, planned, often, marks } = training
  const list = []
  // The first step that can be done now belongs to the sentence.
  const add = (topic, verdict, steps, group) => {
    const step = [steps].flat().find(Boolean)
    if (step) list.push({ topic, verdict, step, group })
  }

  // Safety goes first, whatever the goal is.
  if (rapid || (aim === 'lose' && rate != null && rate < -quick(aim, kg, plan))) {
    const speed = rate != null && rate < 0 ? `, ${grams(rate)} в неделю` : ''
    if (aim === 'lose')
      add('fast', `Вес уходит слишком быстро${speed}, вместе с ним теряются мышцы и силы.`, [
        short && mealStep(facts, true),
        raised && normStep(facts),
        paceStep(facts),
        mealStep(facts, true),
      ])
    else
      add(
        'fast',
        `Вес быстро падает${speed}, хотя цель другая: если причина непонятна, спроси врача.`,
        mealStep(facts, true),
      )
  }
  if (planned && marks && often)
    add(
      'training',
      `${dayNames[often.day]} не складывается: тренировка выпала в ${often.times} неделях из ${often.weeks}.`,
      [moveStep(facts), trainStep(facts)],
    )
  if (planned && marks && made <= planned / 2)
    add(
      'training',
      `Отмечено ${made} из ${some(planned, 'тренировки', 'тренировок', 'тренировок')}: ` +
        (aim === 'lose'
          ? 'пока вес снижается, именно они берегут мышцы.'
          : aim === 'gain'
            ? 'без них мышцам не от чего расти.'
            : 'сейчас важнее всего вернуть ритм.'),
      trainStep(facts),
    )

  if (aim === 'gain') {
    const flat = rate != null && rate < plan * 0.25
    if ((flat || rate == null) && short)
      add(
        'food',
        `${flat ? 'Вес не растёт: еды' : 'Для роста мышц еды мало:'} в среднем на ${kcals(low)} меньше нормы.`,
        mealStep(facts, true),
      )
    if (rate != null && raised && !short)
      add(
        'weight',
        flat
          ? 'Еда по норме, а вес не растёт: для роста мышц этой нормы мало.'
          : `Вес растёт медленнее плана, ${grams(rate)} в неделю: мышцам не хватает еды.`,
        normStep(facts),
      )
    if (flat && food.days < FOOD_DAYS)
      add('food', 'Вес не растёт, а хватает ли еды, по дневнику не видно.', foodStep(facts))
  }
  if (aim === 'lose') {
    const stands = rate != null && weight.old && rate > plan * 0.25 && !(weight.waist?.change <= -2)
    if (stands) {
      if (food.days < FOOD_DAYS)
        add('food', 'Вес стоит, а почему, по дневнику не видно: еда записана не вся.', foodStep(facts))
      else if (over) add('food', `Вес стоит: еды в среднем на ${kcals(-low)} больше нормы.`, plateStep())
      else if (a.checkFood)
        add(
          'food',
          'Вес стоит уже четыре недели, хотя еда по норме: похоже, часть еды не попадает в дневник.',
          writeStep(facts),
        )
      else
        add('weight', 'Вес стоит, хотя еда по норме.', [
          lowered && normStep(facts),
          walkStep(facts),
          writeStep(facts),
        ])
    }
    if (rate < 0 && strength.list.length > 1 && strength.change <= -0.05)
      add(
        'strength',
        fewProtein
          ? 'Вес снижается, но вместе с ним падает сила: начни с белка.'
          : 'Вес снижается, но вместе с ним падает сила: темп пора сбавить.',
        [fewProtein && mealStep(facts), raised && normStep(facts), paceStep(facts), mealStep(facts)],
      )
  }
  if (fewProtein) {
    const lead =
      aim === 'lose' && rate < plan * 0.25
        ? 'Тренд веса идёт вниз, а белка'
        : planned && made >= planned
          ? 'Тренировки по плану, а белка'
          : 'Белка'
    const few = !enoughProtein(food.protein, food.goal)
    add(
      'protein',
      few
        ? `${lead} мало: ${num(Math.round(food.protein))}\u00a0г в день вместо ${num(food.goal)}.`
        : `${lead} хватает только в ${food.near} из ${some(food.days, 'дня', 'дней', 'дней')}.`,
      mealStep(facts),
    )
  }
  if (aim === 'gain' || (aim === 'keep' && !young)) {
    for (const group of weakGroup(facts) ?? []) {
      const { id, count, need } = group
      const got = `${large(DATIVE[id])} за неделю ${count ? 'досталось ' + sets(count) : 'не досталось подходов'}`
      // The plan already has the sets, they were left out.
      if (group.plan >= need)
        add(
          'muscle',
          `${got}, а в плане ${num(group.plan)}.`,
          withText(trainStep(facts), 'Сделай её целиком.'),
          id,
        )
      else add('muscle', `${got}, для роста нужно от ${need}.`, moreFor(facts, id, need - count), id)
    }
  }
  if (aim === 'gain') {
    if (weight.old && rate > quick(aim, kg, plan))
      add('weight', `Вес растёт слишком быстро, ${grams(rate)} в неделю: мышцы за ним не успевают.`, [
        lowered && normStep(facts),
        plateStep(),
      ])
    if (training.done && !load.all)
      add(
        'muscle',
        'Тренировки отмечены, а подходов в них нет: какие мышцы растут, не видно.',
        withText(trainStep(facts), 'Отмечай в ней каждый подход.'),
      )
  }
  if (aim === 'lose' && training.done && !strength.list.length && !load.all)
    add('strength', 'Кардио есть, а силовых упражнений нет: без них вместе с весом уходят и мышцы.', [
      goals.week && allDays(facts),
      trainStep(facts),
    ])
  if (sleep.nights >= 4 && sleep.hours < sleepNeed(young) - 0.5)
    add(
      'sleep',
      `Сна мало: ${hoursOf(sleep.hours)} в среднем за ночь, а восстановление идёт во сне.`,
      sleepStep(facts),
    )
  if (aim === 'lose' && steps.days >= 4 && steps.count < Math.min(steps.goal, STEPS) * 0.75)
    add(
      'steps',
      `${rate < plan * 0.25 ? 'Тренд веса идёт вниз, а шагов' : 'Шагов'} мало: ${num(Math.round(steps.count / 100) * 100)} в день.`,
      walkStep(facts),
    )
  if (
    aim === 'gain' &&
    planned &&
    made >= planned &&
    strength.long &&
    strength.list.length > 2 &&
    !strength.up
  )
    add('strength', 'Тренировки по плану, а результаты уже месяц стоят на месте.', [
      raiseStep(facts),
      sleep.hours < SLEEP && sleepStep(facts),
    ])
  return list
}

const hoursOf = (hours) => {
  const all = Math.round(hours * 60)
  return [Math.floor(all / 60) && Math.floor(all / 60) + '\u00a0ч', all % 60 && (all % 60) + '\u00a0мин']
    .filter(Boolean)
    .join(' ')
}

// Squats without a weight on every day of a plan that has only cardio.
function allDays({ goals }) {
  const lift = liftOf(FREE.legs[0])
  const rows = listed(goals.week).filter(({ day }) => day.lifts.length && !exercises(day.lifts).length)
  if (!rows.length) return null
  const add = (day) => {
    const at = day.lifts.filter((l) => l.part === 'warm').length
    return { ...day, lifts: [...day.lifts.slice(0, at), lift, ...day.lifts.slice(at)] }
  }
  return {
    kind: 'week',
    name: lift.name,
    week: inWeek(goals, (day, i) => (rows.some((row) => row.i === i) ? add(day) : day)),
    text: `Добавь ${quoted(lift.name)}, ${volumeOf(lift)}, в каждую тренировку.`,
    button: 'Поставить в план',
  }
}

// Nothing is wrong: the week in one sentence and the next small thing.
function onTrack(facts) {
  const { aim, young, training, weight, food, strength, goals, vitamins, load } = facts
  const { made, planned } = training
  const { rate, plan } = weight
  const all = planned && made >= planned
  const trainings = all && 'тренировки по плану'
  const eaten = food.days >= FOOD_DAYS && food.goal > 0
  const moves =
    rate == null
      ? null
      : aim === 'gain'
        ? rate >= plan * 0.25 && `вес растёт спокойно, ${grams(rate)} в неделю`
        : aim === 'lose'
          ? rate <= plan * 0.25 && `вес снижается спокойно, ${grams(rate)} в неделю`
          : Math.abs(rate) < 0.15 && 'вес держится'
  const smaller =
    aim === 'lose' && !moves && weight.waist?.change <= -2 && rate != null
      ? `вес стоит, а талия меньше на ${num(-weight.waist.change)}\u00a0см`
      : null
  const strong = aim === 'lose' && strength.list.length > 1 && strength.change > -0.05 && 'сила на месте'
  const good =
    aim === 'lose'
      ? [moves || smaller, trainings, strong, eaten && 'белка хватает']
      : [trainings, eaten && 'белка хватает', moves]
  const told = good.filter(Boolean)
  // Her trend goes first, what stands behind it follows.
  const line = !told.length
    ? null
    : aim === 'lose' && moves && told.length > 1
      ? moves + ': ' + joinNames(told.slice(1))
      : joinNames(told)
  const start = line && large(line)
  if (planned && made < planned) {
    const step = trainStep(facts)
    if (step)
      return {
        topic: 'training',
        verdict: `${some(made, 'тренировка', 'тренировки', 'тренировок')} из ${planned} есть, догонять пропуск не нужно, просто иди дальше по плану.`,
        step,
      }
  }
  // What is not known has to be written down before anything else is asked for.
  if (!young && aim !== 'keep' && weight.have < TREND)
    return {
      topic: 'weight',
      verdict: start ? `${start}, а о весе судить рано.` : 'О весе судить рано, взвешиваний мало.',
      step: weighStep(facts),
    }
  if (!young && food.goal && food.days < FOOD_DAYS)
    return {
      topic: 'food',
      verdict: start
        ? `${start}, а о еде судить рано: полных дней ${food.days}.`
        : 'О еде судить рано, полных дней мало.',
      step: foodStep(facts),
    }
  if (!young && aim !== 'keep' && rate == null)
    return {
      topic: 'weight',
      verdict: weight.jumps
        ? `Вес сейчас скачет, по нему неделю не сужу${told.length ? ': ' + line : ''}.`
        : start
          ? `${start}, а о весе судить рано.`
          : 'О весе судить рано.',
      step: weighStep(facts),
    }
  const raise = load.all && raiseStep(facts)
  const step = raise || vitaminStep(facts, vitamins) || trainStep(facts) || weighStep(facts)
  return {
    topic: raise ? 'muscle' : step.kind === 'meal' ? 'food' : aim === 'lose' ? 'weight' : 'training',
    good: true,
    verdict: start ? start + '.' : 'Неделя ровная, менять ничего не нужно.',
    step,
  }
}

function vitaminStep({ goals, items, today }, week) {
  if (!week) return null
  const year = Number(today.slice(0, 4))
  const low = nutrients.filter(
    (n) =>
      n.key !== 'na' &&
      !week.gaps[n.key] &&
      state(n, week.sum, reference(n, goals.about, year)) === 'low',
  )
  const [food] = low.length ? foodFor(week.sum, goals.about, year, { many: 1 }) : []
  const helps = food?.gives.filter((name) => low.some((n) => n.name === name)) ?? []
  if (!helps.length) return null
  const { gives, ...meal } = food
  return {
    kind: 'meal',
    meal,
    done: items.some((e) => e.type === 'meals' && e.date === today && e.name === meal.name),
    text: `В еде за неделю мало: ${helps.join(', ').toLowerCase()}. Помогут ${quoted(meal.name)}, ${num(meal.grams)}\u00a0г.`,
    button: 'Записать в дневник',
  }
}

// Too little is written down to judge anything.
function tooEarly(facts) {
  const { aim, young, training, weight, food, goals, a, load } = facts
  if (!young && (!goals.about?.aim || (a.n.reason === 'empty' && weight.kg)))
    return {
      topic: 'early',
      verdict: goals.about?.aim
        ? 'Без роста и возраста норму не посчитать, а без нормы и неделю не оценить.'
        : 'Сначала нужна цель: набрать, снизить вес или держать его.',
      step: {
        kind: 'about',
        text: 'Это займёт минуту: рост, возраст, вес и цель.',
        button: goals.about?.aim ? 'Заполнить данные' : 'Выбрать цель',
      },
    }
  const lifts = training.marks && (load.all > 0 || training.planned > 0 || training.done > 0)
  const body = weight.rate != null || food.days >= FOOD_DAYS
  const enough = young || aim === 'keep' ? lifts : aim === 'lose' ? body : lifts && body
  if (enough) return null
  const step =
    young || aim === 'keep' || (body && !lifts)
      ? trainStep(facts)
      : weight.week < WEIGH_INS
        ? weighStep(facts)
        : foodStep(facts)
  return {
    topic: 'early',
    verdict: 'Для выводов пока мало записей.',
    step: step ?? weighStep(facts),
  }
}

// SIGNS. Three numbers under the sentence, the one it speaks about goes first.

const signs = {
  training: ({ training: { made, planned, done } }) => ({
    name: 'Тренировки',
    known: planned != null || done > 0,
    value: planned ? `${made} из ${planned}` : num(done),
    note: 'за неделю',
    part: planned ? made / planned : 1,
    low: planned ? made < planned : false,
  }),
  muscle: ({ load }, group) => {
    const least = Object.entries(load.count).sort(([, a], [, b]) => a - b)[0]
    const id = group ?? least[0]
    return {
      name: group ? groups[id][0] : 'Мышцы',
      known: load.all > 0,
      value: num(group ? load.count[id] : load.all),
      note:
        plural(Math.ceil(group ? load.count[id] : load.all), 'подход', 'подхода', 'подходов') +
        ' за неделю',
      part: group ? load.count[id] / SETS : 1,
      low: !!group,
      group,
      count: load.count,
    }
  },
  strength: ({ strength: { list, up, held }, aim }) => ({
    name: 'Сила',
    known: list.length > 1,
    value: `${aim === 'gain' ? up : held} из ${list.length}`,
    note: aim === 'gain' ? 'упражнений растут' : 'упражнений не слабее',
    part: list.length ? (aim === 'gain' ? up : held) / list.length : 0,
    low: aim === 'gain' ? !up : held < list.length / 2,
  }),
  protein: ({ food }) => ({
    name: 'Белок',
    known: food.days >= FOOD_DAYS && food.goal > 0,
    value: food.days ? num(Math.round(food.protein)) + '\u00a0г' : '',
    note: `в день, нужно ${num(food.goal ?? 0)}`,
    part: food.protein / food.goal,
    low: food.goal > 0 && !enoughProtein(food.protein, food.goal),
  }),
  food: ({ food }) => ({
    name: 'Еда',
    known: food.days >= FOOD_DAYS && food.norm > 0,
    value: food.days ? num(Math.round(food.kcal)) : '',
    note: `ккал в день, норма ${num(food.norm ?? 0)}`,
    part: food.kcal / food.norm,
    low: Math.abs(food.kcal - food.norm) > food.norm * 0.1,
  }),
  weight: ({ weight: { rate, plan, kg }, aim, goals, today }) => ({
    name: 'Вес',
    known: rate != null,
    value: rate == null ? '' : grams(rate) || '0\u00a0г',
    note:
      aim === 'keep' || !plan
        ? 'в неделю'
        : goals.until > today
          ? `в неделю, цель ${num(goals.weight)}\u00a0кг к ${fmt(goals.until)}`
          : `в неделю, план ${grams(plan)}`,
    kg,
    low: rate != null && aim !== 'keep' && (Math.abs(rate) > quick(aim, kg, plan) || rate / plan < 0.25),
  }),
  waist: ({ weight: { waist } }) => ({
    name: 'Талия',
    known: waist != null,
    value:
      waist &&
      (waist.change > 0 ? '+' : waist.change < 0 ? '−' : '') + num(Math.abs(waist.change)) + '\u00a0см',
    note: waist && `за ${some(waist.days, 'день', 'дня', 'дней')}`,
  }),
  steps: ({ steps: { days, count, goal } }) => ({
    name: 'Шаги',
    known: days >= 4,
    value: num(Math.round((count ?? 0) / 100) * 100),
    note: `в день, цель ${num(goal)}`,
    part: count / goal,
    low: count < goal * 0.75,
  }),
  sleep: ({ sleep: { nights, hours }, young }) => ({
    name: 'Сон',
    known: nights >= 4,
    value: hours ? num(hours) + '\u00a0ч' : '',
    note: `за ночь, нужно ${sleepNeed(young)}`,
    part: hours / sleepNeed(young),
    low: hours < sleepNeed(young) - 0.5,
  }),
}
const FIRST = { fast: 'weight' }
const ORDER = {
  gain: ['muscle', 'protein', 'weight', 'training', 'food', 'sleep', 'strength', 'steps'],
  lose: ['weight', 'protein', 'steps', 'strength', 'training', 'sleep', 'waist', 'food'],
  keep: ['training', 'protein', 'sleep', 'strength', 'muscle', 'weight', 'steps', 'food'],
  young: ['training', 'muscle', 'sleep', 'strength', 'steps'],
}
function threeSigns(facts, { topic, good }, group) {
  if (topic === 'early') {
    const { weight, food, training, young } = facts
    return [
      !young && ['weight', 'Вес', weight.week, WEIGH_INS, 'взвешиваний'],
      !young && ['food', 'Еда', food.days, FOOD_DAYS, 'полных дней'],
      [
        'training',
        'Тренировки',
        training.done,
        training.planned || facts.goals.perWeek || 3,
        'за неделю',
      ],
    ]
      .filter(Boolean)
      .map(([id, name, have, need, note]) => ({
        id,
        name,
        value: `${have} из ${need}`,
        note,
        part: Math.min(1, have / need),
        low: have < need,
        kg: weight.kg,
      }))
  }
  const first = good ? null : (FIRST[topic] ?? topic)
  const ids = [...new Set([first, ...(ORDER[facts.young ? 'young' : facts.aim] ?? ORDER.keep)])].filter(
    Boolean,
  )
  return ids
    .map((id) => ({ id, ...signs[id](facts, id === 'muscle' ? group : undefined) }))
    .filter(({ known }) => known)
    .slice(0, 3)
    .map(({ known, ...sign }) => sign)
}

// The answer for one week: { start, end, aim, topic, verdict, signs, step }.
export function coach(items, goals, start, today) {
  const facts = readWeek(items, goals, start, today)
  const { end, aim, young } = facts
  const early = tooEarly(facts)
  // A dangerous loss is named even when little else is known.
  const { group, ...answer } =
    problems(facts).find(({ topic }) => !early || topic === 'fast') ?? early ?? onTrack(facts)
  return {
    start,
    end,
    aim: young ? 'young' : aim,
    ...answer,
    signs: threeSigns(facts, answer, group),
  }
}

// THE WAY TO SUMMER

export const summerOf = (today) => {
  const year = Number(today.slice(0, 4))
  return today < `${year}-06-01` ? `${year}-06-01` : `${year + 1}-06-01`
}
const half = (kg) => Math.round(kg * 2) / 2

// The planned and the real line of the weight, the records on the way and an honest range for the first
// day of June, or for the date of the goal. `low` and `high` are null when the diary gives no reason to
// look that far.
export function wayToSummer(items, goals, today) {
  const a = assessment(items, goals, today)
  if (a.n.reason === 'young') return null
  const rows = items
    .filter((e) => e.type === 'weight' && e.kg && e.date <= today)
    .sort((x, y) => x.date.localeCompare(y.date))
  const last = rows.at(-1)
  if (!last) return null
  const dated = !!goals.weight && goals.until > today
  const summer = dated ? goals.until : summerOf(today)
  const aim = goals.weight ? (a.n.aim ?? goals.about?.aim) : null
  const since = goals.weight && goals.weightSince ? goals.weightSince : shift(today, -28)
  const first = rows.find((e) => e.date >= since) ?? last
  const from = [first.date, shift(today, -84)].sort().at(-1)
  const recent = rows.filter((e) => e.date > shift(last.date, -7)).map((e) => e.kg)
  const kg = median(recent)

  const planned = goals.weight && goals.pace > 0 && (goals.weight - first.kg) * weekly(1, aim, 1) > 0
  const planOn = (date) =>
    dated
      ? datedPlan(goals, date)
      : between(first.date, date) < 7
        ? first.kg
        : onPlan(first, goals, date)
  const dates = []
  for (let date = from; date < summer; date = shift(date, 7)) dates.push(date)
  const plan = planned ? [...dates, summer].map((date) => ({ date, kg: planOn(date) })) : []

  const real = [...new Set(rows.filter((e) => e.date >= from).map((e) => monday(e.date)))].map(
    (week) => {
      const list = rows.filter((e) => e.date >= from && monday(e.date) === week)
      return { date: list[Math.floor((list.length - 1) / 2)].date, kg: median(list.map((e) => e.kg)) }
    },
  )

  const beaten = new Map()
  for (const name of strengthNames(items))
    for (const { date, record } of strengthProgress(items, name).sessions)
      if (record && date >= from && date <= today) {
        const week = monday(date)
        const known = beaten.get(week)
        beaten.set(week, {
          date: known?.date > date ? known.date : date,
          names: [...(known?.names ?? []), name],
        })
      }
  const records = [...beaten.values()].sort((x, y) => x.date.localeCompare(y.date))

  const way = {
    from,
    today,
    summer,
    first,
    kg,
    last,
    plan,
    real,
    records,
    aim,
    goal: goals.weight || null,
    dated,
  }
  const unknown = (why) => ({ ...way, low: null, high: null, why })
  if (!goals.weight) return unknown('goal')
  if (between(last.date, today) > 14) return unknown('old')
  if (!planned || (goals.weight - kg) * weekly(1, aim, 1) <= 0) return unknown('there')
  // The diary knows the pace only after the goal has been there for two weeks.
  const own = between(goals.weightSince ?? today, today) >= 14 && !a.unstable
  const seen = own ? (a.rate ?? slopeOf(rows, goals.weightSince, today, goals.about?.cycle).rate) : null
  const pace = weekly(kg, aim, goals.pace)
  if (a.rapid || (aim === 'lose' && seen < -quick(aim, kg, pace))) return unknown('fast')
  if ((seen != null && seen / pace < 0.25) || ((a.limited || a.checkFood) && !a.eta))
    return unknown('flat')
  const speeds = a.limited ? [a.feasible] : [pace, seen ?? pace]
  const weeks = between(today, summer) / 7
  const ends = speeds
    .flatMap((speed) => [speed * 0.8, speed * 1.2])
    .map((speed) => kg * (1 + speed / kg) ** weeks)
    .map((end) => (aim === 'lose' ? Math.max(end, goals.weight) : Math.min(end, goals.weight)))
  return {
    ...way,
    low: half(Math.min(...ends)),
    high: half(Math.max(...ends)),
    why: seen == null ? 'plan' : 'diary',
  }
}
