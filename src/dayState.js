import { days, fmt, monday, month, num, shift, total } from './day.js'
import { groupNames, joinNames, plural, trained, trainingDays } from './gym.js'
import { remembered, sameExercise } from './lifting.js'
import { enoughProtein } from './norms.js'
import { makePart, namesOf, partOfEntry } from './parts.js'
import { owed, plannedOn } from './schedule.js'

export const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1)
export const dayTitle = (date) => capital(fmt(date, { weekday: 'long', day: 'numeric', month: 'long' }))
const lastDay = (start) => shift(month(start, 1), -1)

// A training can be made up later in the same week, so a month needs its first and last week whole.
export const monthRange = (start) => [monday(start), shift(monday(lastDay(start)), 6)]

// Whether the loaded periods hold every day from `from` to `to`.
export function covers(periods, from, to) {
  for (let day = from; day <= to;) {
    const period = periods.find(([first, last]) => first <= day && day <= last)
    if (!period) return false
    day = shift(period[1], 1)
  }
  return true
}

// The same day in another month, or its last day when that month is shorter.
export function sameDay(date, delta) {
  const start = month(date, delta)
  const wanted = shift(start, Number(date.slice(8)) - 1)
  return month(wanted) === start ? wanted : lastDay(start)
}

const byDate = remembered((items) => {
  const map = new Map()
  for (const item of items) {
    if (!map.has(item.date)) map.set(item.date, [])
    map.get(item.date).push(item)
  }
  return map
})

// A training that no plan asked for, in the shape of a planned day. It is called like on «День»: after
// its muscles, or after the first record when they are unknown. Null for a day without a training.
export function trainingOn(items, date) {
  const rows = []
  for (const row of byDate(items).get(date) ?? [])
    if (trained(row) && !rows.some((r) => sameExercise(r.name, row.name))) rows.push(row)
  if (!rows.length) return null
  const lifts = rows.map((row) => {
    const part = partOfEntry(row)
    return part
      ? makePart(part, row.name, { minutes: row.minutes })
      : { name: row.name, minutes: row.minutes }
  })
  const own = lifts.filter((l) => !l.part)
  const main = own.length ? own : lifts
  return { name: groupNames(main) || main[0].name, lifts }
}

// Every day of a month. `training` is
//   done    trained, with a plan for this day or without one
//   ahead   planned for today or later
//   missed  planned, over, and no training covers it
//   moved   planned, but done on another day of the same week, which is `movedTo`
// or null for a day without a training. `food` is null when no meal was written down.
export function monthDays(items, goals, start, today) {
  // Nobody can say when a plan without a date began. Older weeks are then not held against it.
  const plan = { ...goals, weekSince: goals.weekSince ?? monday(today) }
  const all = trainingDays(items)
  const moved = new Map()
  const [from, to] = monthRange(start)
  for (let week = from; week <= to; week = shift(week, 7)) {
    const past = days(week, 7).filter((d) => d <= today)
    for (const [day, on] of owed(plan, all, past).moved) moved.set(day, on)
  }
  return days(start, Number(lastDay(start).slice(8))).map((date) => {
    const entries = byDate(items).get(date) ?? []
    const of = (type) => entries.filter((e) => e.type === type)
    const planned = plannedOn(plan, date)
    const done = [],
      lifted = []
    for (const entry of of('workouts').filter(trained)) {
      const { name } = entry
      if (done.some((x) => sameExercise(x, name))) continue
      done.push(name)
      // A warm-up and cardio are done as well, but nobody counts them as exercises.
      const line = planned?.lifts.find((l) => sameExercise(l.name, name))
      if (!partOfEntry(entry, line)) lifted.push(name)
    }
    const names = planned ? namesOf(planned) : []
    const meals = of('meals')
    const sum = (key) => total(meals, key)
    return {
      date,
      training: all.has(date)
        ? 'done'
        : !planned
          ? null
          : date >= today
            ? 'ahead'
            : moved.has(date)
              ? 'moved'
              : 'missed',
      movedTo: moved.get(date) ?? null,
      plan: planned,
      done,
      lifted: lifted.length,
      left: names.filter((name) => !done.some((x) => sameExercise(x, name))),
      food: meals.length
        ? { kcal: sum('kcal'), protein: sum('protein'), fat: sum('fat'), carbs: sum('carbs') }
        : null,
      meals,
      kg: of('weight').find((e) => e.kg != null)?.kg ?? null,
      hours: of('sleep')[0]?.hours ?? null,
      ml: of('water')[0]?.ml ?? null,
      steps: of('steps')[0]?.count ?? null,
      // A thing or a set that is still to be done is a plan and not a record.
      recorded: entries.some((e) =>
        e.type === 'tasks' ? e.done : !['workouts', 'feeling'].includes(e.type) || trained(e),
      ),
    }
  })
}

// How much of a goal is reached, from 0 to 1. Null without a record or without a goal.
export const reached = (day, goals, key) =>
  day.food && goals[key] > 0 ? Math.min(1, day.food[key] / goals[key]) : null

export function trainingText({ training, plan, movedTo, lifted }) {
  if (training === 'done')
    return lifted
      ? `тренировка была, ${lifted} ${plural(lifted, 'упражнение', 'упражнения', 'упражнений')}`
      : 'тренировка была'
  if (training === 'ahead') return `по плану «${plan.name}»`
  if (training === 'missed') return `по плану было «${plan.name}», отметки нет`
  if (training === 'moved') return `тренировка «${plan.name}» из плана сделана ${fmt(movedTo)}`
  return ''
}

// One day for a screen reader.
export function sentence(day, goals, today) {
  const { food } = day
  const of = (key) =>
    num(Math.round(food[key])) + (goals[key] > 0 ? ' из ' + num(Math.round(goals[key])) : '')
  const parts = [
    trainingText(day),
    food && `калории ${of('kcal')}, белок ${of('protein')} г`,
    !food && day.training !== 'done' && day.recorded && 'есть другие записи',
    !day.recorded && !day.training && day.date <= today && 'записей нет',
  ]
  return [dayTitle(day.date), parts.filter(Boolean).join(', ')].filter(Boolean).join(': ')
}

// The month in one line. It counts only what was written down. An empty day is not a failure.
export function monthLine(list, goals, types) {
  const trainings = list.filter((day) => day.training === 'done').length
  const fed = list.filter((day) => day.food)
  const seesFood = types.includes('meals')
  const missing = []
  const parts = []
  if (types.includes('workouts')) {
    if (trainings)
      parts.push(trainings + ' ' + plural(trainings, 'тренировка', 'тренировки', 'тренировок'))
    else missing.push('тренировок')
  }
  if (seesFood && !fed.length) missing.push('записей о еде')
  if (fed.length && seesFood) {
    const enough = fed.filter((day) => enoughProtein(day.food.protein, goals.protein)).length
    const inDays = (n) => 'в ' + n + ' ' + plural(n, 'дне', 'днях', 'днях')
    parts.push(
      goals.protein > 0
        ? `белка хватило ${inDays(enough)} из ${fed.length} ${plural(fed.length, 'записанного', 'записанных', 'записанных')}`
        : 'еда записана ' + inDays(fed.length),
    )
  }
  if (missing.length) parts.push(joinNames(missing) + ' нет')
  return capital(parts.join(', '))
}
