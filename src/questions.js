// The helper: which question stands first and what the diary can answer. The rules are those of the
// other screens (nextMeal.js, coach.js, micro.js, schedule.js), nothing is counted a second time here.
import { coachWeek, leastWorked, moreFor, readWeek } from './coach.js'
import { shift, total } from './day.js'
import { openWork, recovery, trainedGroups } from './gym.js'
import { groups } from './catalog.js'
import { advice, nutrients, reference, sources, state, week } from './micro.js'
import { FULL } from './nextMeal.js'
import { young } from './norms.js'
import { plannedDays, plannedOn } from './schedule.js'

const ORDER = {
  gain: ['training', 'eat', 'muscles', 'week', 'summer', 'vitamins'],
  lose: ['eat', 'week', 'summer', 'training', 'vitamins', 'muscles'],
  keep: ['eat', 'training', 'week', 'vitamins', 'muscles', 'summer'],
}
export const questionsFor = (aim) => ORDER[aim] ?? ORDER.keep

// On a day without a training of the plan the question is about the next one.
export const restsToday = (goals, today) => plannedDays(goals).length > 0 && !plannedOn(goals, today)

// Can a plate be offered for the rest of the day? `idea` when it can.
export function eating(goals, meals) {
  if (young(goals.about)) return 'young'
  if (!(goals.kcal > 0)) return 'aim'
  return goals.kcal - total(meals, 'kcal') < FULL ? 'full' : 'idea'
}

// Does the way of the coach reach the goal by June? `low` and `high` end at the goal, rounded to half a
// kilogram, so an end that stands on it has arrived.
export function reaches(way) {
  if (way.low == null) return way.why
  const goal = Math.round(way.goal * 2) / 2
  const [best, worst] = way.aim === 'lose' ? [way.low, way.high] : [way.high, way.low]
  return worst === goal ? 'yes' : best === goal ? 'maybe' : 'part'
}

// The two groups with the fewest sets for their need in the week of the coach, each with one step for
// the plan. `week` is null when the diary cannot tell yet.
export function muscles(items, goals, today, hour) {
  const start = coachWeek(today, hour)
  const facts = readWeek(items, goals, start, today)
  const least = leastWorked(facts)
  return {
    start,
    count: facts.load.count,
    planned: !!goals.week?.some((day) => day?.lifts?.length),
    rows: least?.map((row) => {
      const short = row.count < row.need
      // The plan holds enough, it only has to be done. A skipped training is no reason for a longer one.
      const enough = short && row.plan >= row.need
      return {
        ...row,
        name: groups[row.id][0],
        short,
        enough,
        step: enough ? null : moreFor(facts, row.id, row.need - row.count),
      }
    }),
  }
}

// The two lowest vitamins or minerals of the last seven days, what is over the upper level and foods.
export function lacks(items, goals, today) {
  const { about } = goals
  const year = Number(today.slice(0, 4))
  const on = (from) => items.filter((e) => e.type === 'meals' && e.date >= from && e.date <= today)
  if (!on(shift(today, -6)).length) return { missing: 'meal' }
  const mean = week(items, today)
  if (!mean) return { missing: 'names' }
  const rows = nutrients.map((n) => {
    const norm = reference(n, about, year)
    return {
      n,
      norm,
      is: state(n, mean.sum, norm),
      gap: mean.gaps[n.key] > 0,
      part: norm?.aim ? mean.sum[n.key] / norm.aim : null,
    }
  })
  if (!rows.some(({ norm }) => norm)) return { missing: 'person' }
  // Where the table has no number for a food the true sum is higher, so these go last.
  const low = rows
    .filter(({ is }) => is === 'low' || is === 'near')
    .sort((a, b) => a.gap - b.gap || a.part - b.part)
    .slice(0, 2)
  const left = { kcal: goals.kcal ? goals.kcal - total(on(today), 'kcal') : null }
  const foods = low.length
    ? advice(mean.sum, about, year, { left, only: low.map(({ n }) => n.key) })
    : []
  return {
    days: mean.days,
    low,
    high: rows.filter(({ is }) => is === 'high'),
    full: rows.filter(({ part }) => part >= 0.995).map(({ n }) => n.key),
    all: rows.filter(({ part }) => part != null).length,
    foods,
    // Nothing fits into the rest of the day: only where to find them.
    where: foods.length ? [] : low.map(({ n, norm }) => ({ n, foods: sources(n, norm, 2) })),
  }
}

// Groups of these exercises that worked on this day or the day before.
export function tired(names, items, date) {
  const map = recovery(items, date)
  return trainedGroups(names.map((name) => ({ name })))
    .filter((id) => groups[id][1].some((muscle) => map[muscle]?.level === 2))
    .map((id) => groups[id][0])
}

// What is trained today. `offer` is what the page of the day proposes on a day without a plan.
export function training({ queue, put, entries, schedule, offer }) {
  const work = openWork(entries, queue, put)
  if (work.next) return { kind: 'today', ...work }
  if (entries.length) return { kind: 'done', ahead: schedule?.next ?? null }
  // A training that was missed can be made up today, the question about the next one is answered first.
  if (offer) return { kind: 'offer', ahead: schedule?.next ?? null }
  return schedule?.next ? { kind: 'rest', ahead: schedule.next } : { kind: 'plan' }
}
