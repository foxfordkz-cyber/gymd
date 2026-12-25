// Why nothing moves and what to change. The coach asks here twice: first whether the body needs rest,
// then, with six weeks of diary, for the first reason in a fixed order: trainings, food, weight, sleep,
// load. One reason brings one step, `turn` holds what the page draws as before and after.
// The rules and their sources: docs/coach.md.
import { catalog, findExercise, groupOf, inSeconds, plannedInSeconds } from './catalog.js'
import { days, fmt, monday, num, shift } from './day.js'
import { EASY_DAYS, loads, spares } from './easier.js'
import { effort, LEAST_REPS, lighterKg, outOf, passed, stepKg } from './feel.js'
import { asForm, easierForm, harderForm, topReps, withoutBar } from './forms.js'
import { trainingDays } from './gym.js'
import { EMPTY_BAR } from './ladder.js'
import { completedSets, sameExercise, strengthNames, strengthProgress } from './lifting.js'
import { enoughProtein } from './norms.js'
import { addExercise, exercises } from './parts.js'
import {
  addSet,
  change,
  everyDay,
  hoursOf,
  kcals,
  listed,
  proteinMeal,
  quoted,
  some,
  turnOf,
  volumeOf,
} from './planSteps.js'
import { dayList, owed, plannedDays, plannedOn, weekday } from './schedule.js'
import { foodDay } from './weight.js'
import { DOCTOR, PLACES, allEasy, easeOn, mustRest, painNow, soreNow, tiredNow } from './wellbeing.js'

// Weeks of trainings that a judgement about progress needs, and the two halves that are compared.
const LONG = 6
const HALF = 28
// A result that is less than one per cent better stands.
const BETTER = 0.01
// Fewer trainings than this part of the plan are the reason.
const MADE = 0.7
const MEALS = 10
const NIGHTS = 12
const MOST_SETS = 5
const ROOM = 8

const mean = (list) => (list.length ? list.reduce((sum, n) => sum + n, 0) / list.length : null)
const between = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 864e5)
const times = (n) => some(n, 'раз', 'раза', 'раз')
const exerciseCount = (n) => some(n, 'упражнение', 'упражнения', 'упражнений')

// REST. It comes before every number: who is worn out or in pain gets no heavier plan.

function easeStep({ goals, items, today }, { light, place }) {
  const since = trainingDays(items).has(today) ? shift(today, 1) : today
  const until = shift(since, EASY_DAYS - 1)
  const old = easeOn(goals.ease, today)
  const places = [...new Set([...(old?.places ?? []), ...(place ? [place] : [])])]
  const ease = {
    since,
    until,
    ...((light || old?.light) && { light: true }),
    ...(places.length && { places }),
  }
  const lifts = (now) =>
    days(since, EASY_DAYS).flatMap((date) =>
      exercises(plannedOn({ ...goals, ease: now }, date)?.lifts ?? []),
    )
  const [before, after] = [lifts(null), lifts(ease)]
  return { ease, until, before, after }
}

const doctor = ({ days, long }) =>
  long >= DOCTOR
    ? 'Боль держится больше двух недель, с ней пора к врачу.'
    : days > 1
      ? 'Если за две недели не пройдёт или станет хуже, покажи врачу.'
      : null

// NHS: these signs do not wait for two weeks. The diary cannot see them, so every answer about pain
// names them.
const URGENT = 'Резкая или очень сильная боль, отёк, онемение, травма: сразу к врачу.'

function painAnswer(facts, pain) {
  const { place, days } = pain
  const { name, on } = PLACES[place]
  const { ease, until, before, after } = easeStep(facts, { place })
  const gone = before.length - after.length
  const hurts = `${name} болит${days > 1 ? `, уже ${times(days)} за 4\u00a0недели` : ''}`
  const note = doctor(pain)
  const answer = (verdict, step) => ({
    ...{ topic: 'pain', place, date: pain.date, verdict },
    ...(note && { note }),
    urgent: URGENT,
    step,
  })
  if (!before.length)
    return answer(days > 1 ? `${hurts}.` : `${hurts}: дай этому месту неделю отдыха.`, {
      kind: 'rest',
      text: `Неделю обходись без упражнений ${on}, остальное можно.`,
    })
  if (!gone)
    return answer(`${hurts}, но в плане недели нет упражнений ${on}.`, {
      kind: 'rest',
      text: 'Тренируйся по плану и следи, не станет ли хуже.',
    })
  return answer(`${hurts}, а в плане недели ${exerciseCount(gone)} ${on}.`, {
    kind: 'ease',
    ease,
    text: `До ${fmt(until)} без упражнений ${on}, остальное по плану. Спокойные движения без веса оставь.`,
    button: 'Убрать их на неделю',
    turn: {
      of: 'pause',
      place,
      from: before.length,
      to: after.length,
      names: [...new Set(before.map((l) => l.name))].filter((lift) => loads(lift, place)),
    },
  })
}

function tiredAnswer(facts, tired) {
  const { ease, until, before, after } = easeStep(facts, { light: true })
  const sum = (lifts) => lifts.reduce((all, lift) => all + lift.sets, 0)
  // Too little sleep is named with it, the offer for it comes when the lighter week is over.
  const nights = facts.items.filter(
    (e) => e.type === 'sleep' && e.hours && e.date <= facts.today && e.date > shift(facts.today, -7),
  )
  const hours = nights.length >= 4 ? mean(nights.map((e) => e.hours)) : null
  const verdict = `Уже ${some(tired.times, 'ответ', 'ответа', 'ответов')} подряд «тяжело» или «сил нет»${
    hours && hours < 6.5 ? `, а сна ${hoursOf(hours)} за ночь` : ''
  }.`
  return {
    topic: 'tired',
    date: tired.date,
    verdict,
    step: before.length
      ? {
          kind: 'ease',
          ease,
          text: `До ${fmt(until)} вдвое меньше подходов, упражнения и веса те же.`,
          button: 'Сделать неделю легче',
          turn: { of: 'sets', from: sum(before), to: sum(after) },
        }
      : { kind: 'rest', text: 'Неделю делай вдвое меньше подходов, упражнения и веса те же.' },
  }
}

// What the body asks for today, or null. The same answer on the page of the day and from the coach.
export function restAnswer({ items, goals, today }) {
  const pain = painNow(items, goals.ease, today)
  if (pain) return painAnswer({ items, goals, today }, pain)
  // A lighter week that is on is the answer already.
  if (easeOn(goals.ease, today)?.light) return null
  const tired = tiredNow(items, goals.ease, today)
  return tired && tiredAnswer({ items, goals, today }, tired)
}
// Is this week, or a part of it, one of the lighter ones? Its few sets are no mistake.
export const easedIn = ({ ease }, from, to) => !!ease && ease.since <= to && ease.until >= from

// EIGHT WEEKS. `items` end with the week that is judged and are sorted by date.

export function readLong(items, goals, end, today, rest) {
  const first = items.find((e) => e.type === 'workouts')?.date
  if (!first || monday(first) > shift(end, 1 - 7 * LONG)) return null
  const trained = trainingDays(items)
  const over = (date) => date < today || trained.has(date)
  const training = { planned: 0, made: 0, missed: Array(7).fill(0) }
  for (let n = 0; n < 4; n++) {
    const week = days(shift(end, -6 - 7 * n), 7).filter(over)
    const due = week.filter((date) => plannedOn(goals, date))
    if (due.length) {
      const { left } = owed(goals, trained, week)
      training.planned += due.length
      training.made += due.length - left.length
      for (const date of left) training.missed[weekday(date)]++
    } else if (goals.perWeek && !easedIn(goals, week[0] ?? end, week.at(-1) ?? end)) {
      training.planned += goals.perWeek
      training.made += Math.min(goals.perWeek, week.filter((date) => trained.has(date)).length)
    }
  }
  const from = shift(end, 1 - HALF)
  const recent = items.filter((e) => e.date >= from && e.date <= end)
  const meals = new Map()
  for (const e of recent)
    if (e.type === 'meals' && e.date < today) meals.set(e.date, [...(meals.get(e.date) ?? []), e])
  const full = [...meals].filter(
    ([date, rows]) => foodDay(rows, goals.foodDays?.[date], rest ?? Infinity) != null,
  )
  const eaten = (key) =>
    mean(full.map(([, rows]) => rows.reduce((sum, row) => sum + (row[key] ?? 0), 0)))
  const nights = recent.filter((e) => e.type === 'sleep' && e.hours)
  const list = strengthNames(recent).flatMap((name) => {
    const { sessions } = strengthProgress(items, name)
    const best = (a, b) =>
      Math.max(0, ...sessions.filter((s) => s.date >= a && s.date < b).map((s) => s.value))
    const before = best(shift(from, -HALF), from)
    const now = best(from, shift(end, 1))
    return before && now ? [{ name, change: now / before - 1 }] : []
  })
  const up = list.filter((row) => row.change > BETTER).length
  const sorted = list.map((row) => row.change).sort((a, b) => a - b)
  return {
    training,
    food: { days: full.length, kcal: eaten('kcal'), protein: eaten('protein') },
    sleep: { nights: nights.length, hours: mean(nights.map((e) => e.hours)) },
    strength: {
      list,
      up,
      // One exercise that crept up among many that stand is no progress.
      stands: list.length > 1 && up < list.length / 4,
      falls: list.length > 1 && sorted[Math.floor(sorted.length / 2)] <= -0.05,
    },
  }
}

// STEPS

// Another portion of a meal that the person eats anyway, every day, as big as the gap.
const PORTION = 'Ещё порция: '
export function portionStep(facts, of) {
  const { goals, aim, food, long } = facts
  const habits = goals.habits ?? []
  if (habits.length >= 20 || habits.some((h) => h.name.startsWith(PORTION))) return null
  const { meal } = proteinMeal(facts)
  const goal = of === 'kcal' ? food.norm : food.goal
  const now = long?.food.days >= MEALS ? long.food[of] : null
  if (now == null || now >= goal) return null
  const wanted = Math.min(2, Math.max(0.5, Math.round(((goal - now) / meal[of]) * 2) / 2))
  const part = meal.grams ? wanted : Math.max(1, Math.round(wanted))
  // Who loses weight does not eat above the norm for the protein.
  if (aim === 'lose' && long.food.kcal + meal.kcal * part > food.norm * 1.05) return null
  const size = meal.grams
    ? num(Math.max(10, Math.round((meal.grams * part) / 10) * 10)) + '\u00a0г'
    : part > 1
      ? '2 порции'
      : ''
  const what = [quoted(meal.name), size].filter(Boolean).join(', ')
  // Tens of kcal: the meal is weighed by eye.
  const then = of === 'kcal' ? Math.round((now + meal.kcal * part) / 10) * 10 : now + meal.protein * part
  const show = of === 'kcal' ? kcals : (n) => num(Math.round(n)) + '\u00a0г белка'
  return {
    kind: 'habit',
    habit: {
      name: (PORTION + [meal.name, size].filter(Boolean).join(', ')).slice(0, 120),
      days: everyDay,
    },
    meal,
    text: `Добавь каждый день ${what}: выйдет около ${show(then)}.`,
    button: 'Поставить в дела',
    turn: { of, from: Math.round(now), to: Math.round(then), goal },
  }
}

// Fewer days that really happen. The exercises of the days that go move to those that stay, so the
// muscles keep their sets. Two days are the least.
function fewerStep({ goals, long: { training } }) {
  const rows = listed(goals.week)
  const keep = Math.min(rows.length - 1, Math.max(2, Math.round(training.made / 4)))
  if (keep < 2) return null
  const gone = [...rows]
    .sort((a, b) => training.missed[b.i] - training.missed[a.i] || b.i - a.i)
    .slice(0, rows.length - keep)
    .map((row) => row.i)
  const week = goals.week.map((day, i) => (gone.includes(i) ? null : day))
  const size = (i) => exercises(week[i].lifts).length
  for (const i of gone)
    for (const lift of exercises(goals.week[i].lifts)) {
      const [open] = plannedDays({ week })
        .filter((d) => week[d].lifts.length && size(d) < ROOM)
        .filter((d) => !week[d].lifts.some((l) => sameExercise(l.name, lift.name)))
        .sort((a, b) => size(a) - size(b))
      if (open !== undefined) week[open] = { ...week[open], lifts: addExercise(week[open].lifts, lift) }
    }
  return {
    kind: 'week',
    week,
    text: `Оставь ${dayList(plannedDays({ week }))}, упражнения остальных дней переедут туда.`,
    button: `Поставить ${some(keep, 'день', 'дня', 'дней')}`,
    turn: { of: 'days', from: plannedDays(goals), to: plannedDays({ week }) },
  }
}

// THE SAME LOAD. Exercises of the plan that have not got better for four weeks, the large muscles first.

const LARGE = ['back', 'legs', 'chest']
function standing({ goals, known, end }) {
  const from = shift(end, 1 - HALF)
  const seen = []
  return listed(goals.week)
    .flatMap(({ day }) => exercises(day.lifts))
    .flatMap((lift) => {
      if (seen.some((name) => sameExercise(name, lift.name)) || plannedInSeconds(lift)) return []
      seen.push(lift.name)
      const { loaded, sessions } = strengthProgress(known, lift.name, true)
      const now = sessions.filter((s) => s.date >= from && s.date <= end)
      const before = sessions.filter((s) => s.date < from && s.date >= shift(from, -HALF))
      const best = Math.max(0, ...now.map((s) => s.value))
      if (now.length < 3 || !before.length) return []
      if (best > Math.max(...before.map((s) => s.value)) * (1 + BETTER)) return []
      const reached = sessions.find(
        (s) => s.date >= shift(from, -HALF) && s.value * (1 + BETTER) >= best,
      )
      // The plan was done to the end in the last two trainings.
      const whole = now.slice(-2).every(({ date }) => {
        const done = known
          .filter((e) => e.type === 'workouts' && e.date === date && sameExercise(e.name, lift.name))
          .filter((e) => !inSeconds(e))
          .flatMap(completedSets)
        return done.filter((set) => set.reps >= lift.reps).length >= lift.sets
      })
      const item = findExercise(lift.name)
      return [
        {
          lift,
          item,
          loaded,
          best,
          whole,
          top: now.at(-1).best,
          weeks: Math.round((between(reached.date, end) + 1) / 7),
          large: !!item && LARGE.includes(groupOf(item.main[0])),
        },
      ]
    })
    .sort((a, b) => b.large - a.large)
}

const kilos = (kg) => String(kg).replace('.', ',') + '\u00a0кг'
const inPlan = (goals, name) =>
  listed(goals.week).some(({ day }) => day.lifts.some((l) => sameExercise(l.name, name)))

// A turn of one exercise: other numbers or another name in the same places of the plan.
function liftStep(goals, { lift, top, loaded }, next, text, button) {
  return {
    kind: 'week',
    raises: true,
    name: next.name ?? lift.name,
    week: change(goals, lift.name, next),
    text,
    button,
    turn: turnOf({ ...lift, kg: loaded && top.kg }, { ...lift, ...next }),
  }
}

// The next weight that can really be put on, and never more than the best set so far allows.
function heavier(goals, row) {
  const { lift, loaded, best, top } = row
  if (!loaded || !(top.kg > 0)) return null
  const step = stepKg(lift.name)
  const sets = Math.min(MOST_SETS, lift.sets + 1)
  for (let reps = lift.reps - 2; reps >= LEAST_REPS; reps--) {
    const steps = Math.floor((best / (1 + Math.min(reps, 12) / 30) - top.kg) / step + 1e-9)
    if (steps < 1) continue
    const next = { sets, reps, kg: top.kg + steps * step }
    return liftStep(
      goals,
      row,
      next,
      `${quoted(lift.name)}: вес больше, повторений меньше, подходов больше.`,
      `Поставить ${volumeOf({ ...lift, ...next })}, ${kilos(next.kg)}`,
    )
  }
  return null
}

// May this name come into the plan? Not twice, and not on a place that hurt lately.
const free = ({ goals, items, today }) => {
  const sore = soreNow(items, today)
  return (name) => !inPlan(goals, name) && spares(name, sore)
}

// The sets of the last trainings of an exercise: [[date, sets]], the newest first.
function lastDays(items, lift, end, count = 2) {
  const days = new Map()
  for (const e of items)
    if (e.type === 'workouts' && e.date <= end && sameExercise(e.name, lift.name) && !inSeconds(e)) {
      const sets = (e.setsData ?? []).filter(passed)
      if (sets.length) days.set(e.date, [...(days.get(e.date) ?? []), ...sets])
    }
  return [...days].sort(([a], [b]) => b.localeCompare(a)).slice(0, count)
}

// The same movement one step harder, for those who train without weights. When the next form is in the plan
// already, the same one with a slow way down.
function harder(facts, row) {
  const { lift, loaded } = row
  const name = !loaded && harderForm(lift.name, free(facts))
  if (!name) return null
  const { kg, ...next } = asForm(lift, name, true)
  return liftStep(
    facts.goals,
    row,
    next,
    `Вместо ${quoted(lift.name)} вариант сложнее: ${quoted(name)}, повторений меньше, подходов больше.`,
    `Поставить ${volumeOf({ ...lift, ...next })}`,
  )
}

// An exercise without a weight that was done to its top in the last two trainings, every set of the plan
// without a word about hard ones. More repetitions give little there, the next form is due.
export function outgrown(facts) {
  const { goals, known, end } = facts
  const seen = []
  for (const lift of listed(goals.week).flatMap(({ day }) => exercises(day.lifts))) {
    if (seen.some((name) => sameExercise(name, lift.name)) || plannedInSeconds(lift)) continue
    seen.push(lift.name)
    const top = Math.max(lift.reps, topReps(lift.name))
    const last = lastDays(known, lift, end)
    if (last.length < 2 || last[1][0] < shift(end, -20)) continue
    const whole = last.every(
      ([, sets]) => sets.filter((set) => set.done && !set.kg && set.reps >= top).length >= lift.sets,
    )
    const { hard = 0, failed = 0 } = effort(known, lift.name, end, 2) ?? {}
    if (!whole || failed || hard >= 0.5) continue
    const step = harder(facts, { lift, loaded: false })
    if (step)
      return {
        ...step,
        text: `${quoted(lift.name)}: ${volumeOf({ ...lift, reps: top })} сделано полностью два раза подряд, пора на вариант сложнее.`,
      }
  }
  return null
}

// Another exercise for the same muscle with the same sets. The one that shares the most muscles with the
// old one comes first, so that a press is not replaced by a fly. The map draws the deltoids and the
// buttocks as one shape, their parts work in different movements.
const PART = {
  ohp: 'front',
  dbpress: 'front',
  lateral: 'side',
  rearfly: 'rear',
  facepull: 'rear',
  abduction: 'side',
}
function swap({ goals, items, today }, row) {
  const { lift, item, loaded } = row
  if (!item) return null
  const sore = soreNow(items, today)
  const others = catalog.filter(
    (other) =>
      other.id !== item.id &&
      other.main[0] === item.main[0] &&
      PART[other.id] === PART[item.id] &&
      spares(other.name, sore) &&
      !other.timed &&
      !other.cardio &&
      !other.light &&
      (other.load !== 'body') === loaded &&
      !inPlan(goals, other.name),
  )
  const worked = [...item.main, ...(item.help ?? [])]
  const near = (other) =>
    [...other.main, ...(other.help ?? [])].filter((m) => worked.includes(m)).length +
    (other.load === item.load ? 0.5 : 0)
  const [next] = others.sort((a, b) => near(b) - near(a))
  return (
    next &&
    liftStep(
      goals,
      row,
      { name: next.name, note: undefined, kg: undefined },
      `Вместо ${quoted(lift.name)} поставь ${quoted(next.name)}: мышцы те же, движение новое.`,
      'Заменить упражнение',
    )
  )
}

function loadReason(facts) {
  const { goals, items, today, young, known, end } = facts
  for (const row of standing(facts)) {
    const { lift, top, loaded, weeks } = row
    const { easy = 0, hard = 0, failed = 0 } = effort(known, lift.name, end) ?? {}
    // What is hard already gets nothing heavier. Another movement may still help.
    const whole = row.whole && !failed && hard < 0.5
    // Under eighteen the weight is not raised for a plan, the movement may change.
    const step =
      (whole && !young && (heavier(goals, row) || harder(facts, row))) ||
      swap(facts, row) ||
      (whole && !loaded && lift.sets < MOST_SETS && { ...addSet(goals, lift), raises: true })
    if (!step) continue
    const done = loaded
      ? `${kilos(top.kg)}\u00a0×\u00a0${top.reps}`
      : some(top.reps, 'повторение', 'повторения', 'повторений')
    return {
      topic: 'strength',
      verdict: `${quoted(lift.name)}: ${done} уже ${some(weeks, 'неделю', 'недели', 'недель')}${
        allEasy(items, today) || easy > 0.5 ? ', и тренировки даются легко' : ', пора менять нагрузку'
      }.`,
      step,
    }
  }
  return null
}

// TOO MUCH. An exercise that did not work out in its last two trainings gets an easier step in the plan:
// less weight, without a weight an easier movement or fewer repetitions. As many sets as before.
function easier(facts, lift, { did, aim, kg }) {
  // Never below what came out. A plan that is as easy as that already only has to be tried, otherwise the
  // same two trainings would make it smaller with every tap.
  const reps = Math.max(1, Math.min(lift.reps, did || Math.floor((aim * 2) / 3)))
  const less = quoted(lift.name)
  const lighter = kg > 0 && lighterKg(lift.name, kg)
  // An empty bar is the least a barbell can weigh. Who trains with a lighter one has written it down.
  const bar = lighter < Math.min(EMPTY_BAR, kg) && withoutBar(lift.name, free(facts))
  if (bar)
    return [
      asForm(lift, bar),
      `Легче пустого грифа не бывает: вместо ${less} поставь ${quoted(bar)}, подходов столько же.`,
    ]
  if (lighter)
    return lift.kg < kg
      ? null
      : [
          { reps: Math.max(reps, Math.min(LEAST_REPS, lift.reps)), kg: lighter },
          `${less}: вес на шаг меньше, подходов столько же.`,
        ]
  if (lift.reps <= did) return null
  // Bench dips turn the shoulder further back than bar dips. Where it hurt lately fewer repetitions do.
  const name = !kg && easierForm(lift.name, free(facts), did)
  if (name)
    return [asForm(lift, name), `Вместо ${less} вариант легче: ${quoted(name)}, подходов столько же.`]
  return reps < lift.reps
    ? [
        { reps },
        `${less}: ${plannedInSeconds(lift) ? 'время короче' : 'повторений меньше'}, подходов столько же.`,
      ]
    : null
}
// Without a weight an exercise can shrink to one repetition, and one of one counts as done. Half of the
// plan and less in the last two trainings is too much as well, whatever the marks say.
function halfDone(items, lift, end) {
  if (plannedInSeconds(lift)) return null
  const last = lastDays(items, lift, end)
  const best = ([, sets]) => Math.max(0, ...sets.map((set) => set.reps ?? 0))
  return last.length > 1 &&
    last.every((day) => day[1].every((set) => !set.kg) && best(day) <= lift.reps / 2)
    ? { date: last[0][0], did: best(last[0]), aim: lift.reps, kg: 0 }
    : null
}
// Was the training before the last one the first with a heavier weight? That one is allowed to be short.
function newWeight(items, lift, end) {
  const [, first, before] = lastDays(items, lift, end, 3).map(([, sets]) =>
    Math.max(0, ...sets.map((set) => set.kg ?? 0)),
  )
  return before > 0 && first > before
}
// The set screen puts another form into the plan with one tap: the week with it, or null when the plan has
// no such exercise.
export function putForm(goals, name, { name: form, harder: more }) {
  const lift = listed(goals.week)
    .flatMap(({ day }) => exercises(day.lifts))
    .find((l) => sameExercise(l.name, name))
  if (!lift || inPlan(goals, form)) return null
  const next = asForm(lift, form, more)
  return { week: change(goals, lift.name, next), volume: volumeOf({ ...lift, ...next }) }
}
export function tooMuch({ goals, items, known, today, end }) {
  if (mustRest(items, goals.ease, today)) return null
  const seen = []
  for (const lift of listed(goals.week).flatMap(({ day }) => exercises(day.lifts))) {
    if (seen.some((name) => sameExercise(name, lift.name))) continue
    seen.push(lift.name)
    const { failedInRow, last: low } = effort(known, lift.name, end) ?? {}
    const tries = failedInRow > (newWeight(known, lift, end) ? 2 : 1)
    const last = halfDone(known, lift, end) ?? (tries ? low : null)
    if (!last || last.date < shift(end, -13)) continue
    const found = easier({ goals, items, today }, lift, last)
    if (!found) continue
    const [next, text] = found
    const came = outOf({ reps: last.did, aim: last.aim }) + (plannedInSeconds(lift) ? '\u00a0сек' : '')
    return {
      topic: 'strength',
      verdict: `${quoted(lift.name)}: две тренировки подряд вышло не всё, в последний раз ${came}.`,
      step: {
        kind: 'week',
        name: next.name ?? lift.name,
        week: change(goals, lift.name, next),
        text,
        button: `Поставить ${volumeOf({ ...lift, ...next })}${next.kg ? ', ' + kilos(next.kg) : ''}`,
        turn: turnOf({ ...lift, kg: last.kg }, { ...lift, kg: undefined, ...next }),
      },
    }
  }
  return null
}

const grams = (rate) => {
  const g = Math.round(rate * 100) * 10
  return (g > 0 ? '+' : g < 0 ? '−' : '') + num(Math.abs(g)) + '\u00a0г'
}

// The first reason for no progress, or null when something moves or the diary is too young. `make` holds
// the steps that the coach already had. A weight that stands while losing has its own rules in coach.js,
// here only the trainings come before them.
export function whyStill(facts, make) {
  const { aim, long, weight, live, goals, food, need } = facts
  if (!long || easeOn(goals.ease, facts.today)) return null
  const { rate, plan, old, waist } = weight
  const flat = aim === 'gain' && rate != null && rate < plan * 0.25
  const stays = aim === 'lose' && rate != null && old && rate > plan * 0.25 && !(waist?.change <= -2)
  const falls = aim === 'lose' && rate < 0 && long.strength.falls
  const still = aim !== 'lose' && long.strength.stands
  if (!(flat || stays || falls || still)) return null
  const what = flat ? 'Вес не растёт' : stays ? 'Вес стоит' : falls ? 'Сила падает' : 'Результаты стоят'
  const answer = (topic, verdict, steps) => {
    const step = steps.find(Boolean)
    return step && { topic, verdict, step }
  }

  const { made, planned, missed } = long.training
  const all = missed.reduce((sum, n) => sum + n, 0)
  if (planned >= 4 && made < planned * MADE) {
    const { often } = facts.training
    const found = answer(
      'training',
      `${what}: за 4\u00a0недели ${made} из ${some(planned, 'тренировки', 'тренировок', 'тренировок')}.`,
      [often && missed[often.day] >= all * 0.7 && make.move(), fewerStep(facts), make.train()],
    )
    if (found) return found
  }
  if (stays) return null

  const known = long.food.days >= MEALS
  const low = known && food.norm ? food.norm - long.food.kcal : 0
  if (low > food.norm * 0.1)
    return answer('food', `${what}: еды в среднем на ${kcals(low)} меньше нормы.`, [
      portionStep(facts, 'kcal'),
      make.meal(true),
    ])
  if (known && food.goal > 0 && !enoughProtein(long.food.protein, food.goal))
    return answer(
      'protein',
      `${what}: белка ${num(Math.round(long.food.protein))}\u00a0г в день вместо ${num(food.goal)}.`,
      [portionStep(facts, 'protein'), make.meal()],
    )
  if (falls) return null
  if (flat && !known)
    return answer('food', 'Вес не растёт, а хватает ли еды, по дневнику не видно.', [make.food()])

  if (flat && live.proposal?.kcal > goals.kcal)
    return answer(
      'weight',
      `Еда по норме, а вес почти не растёт: ${grams(rate) || '0\u00a0г'} в неделю вместо ${grams(plan)}.`,
      [make.norm()],
    )

  const { nights, hours } = long.sleep
  if (nights >= NIGHTS && hours < need - 0.5) {
    const found = answer('sleep', `${what}, а сна в среднем ${hoursOf(hours)} за ночь.`, [
      make.sleep(hours),
    ])
    if (found) return found
  }
  return still && !mustRest(facts.items, goals.ease, facts.today) ? loadReason(facts) : null
}
// Is there an answer to the question whether it moves, and is it yes?
export const improving = ({ long, aim, weight: { rate, plan } }) =>
  !!long &&
  long.strength.list.length > 1 &&
  (aim === 'lose' ? !long.strength.falls : !long.strength.stands) &&
  (aim !== 'gain' || rate == null || rate >= plan * 0.25)
