// Far less food than the body needs, week after week. The diary of the food shows it at once, the scales
// only after weeks, because the first kilograms are mostly water. So this is answered before them.
// The rules and their sources: docs/coach.md.
import { breakOf } from './breaks.js'
import { days, shift } from './day.js'
import { dailyPortion, kcals as whole } from './planSteps.js'
import { energyPerWeekKg } from './norms.js'
import { foodDay } from './weight.js'

// A day is enough for the sum when three meals are written down, however small they are.
const DAYS = 5
// Under this part of the norm, or of the lowest norm this body may have.
const FAR = 0.8
const LOWEST = 0.9
const BACK = 8
// The week from which on a doctor should know.
export const TELL = 3

// Weeks in a row up to `end` that hold far too little food: { weeks, kcal, norm }, or null. A week with too
// few written days, or with an illness, says nothing and does not end the row. The last one may be such a
// week, two of them say nothing any more.
export function farBelow(items, goals, least, end) {
  const { kcal: norm, review, about, foodDays } = goals
  if (!(least > 0)) return null
  const from = shift(end, 1 - 7 * BACK)
  const meals = new Map()
  for (const e of items)
    if (e.type === 'meals' && e.date >= from && e.date <= end)
      meals.set(e.date, [...(meals.get(e.date) ?? []), e])
  // A norm that has just gone up does not make the weeks before it worse.
  const normOn = (date) =>
    about?.aim !== 'lose' || !norm || date < (goals.weightSince ?? '')
      ? 0
      : review?.accepted && date < review.decided
        ? Math.min(norm, review.from)
        : norm
  let weeks = 0,
    kcal = null
  for (let n = 0; n < BACK; n++) {
    const last = shift(end, -7 * n),
      start = shift(last, -6)
    const eaten = days(start, 7)
      .map((date) => foodDay(meals.get(date) ?? [], foodDays?.[date], 0))
      .filter((sum) => sum != null)
    const known = eaten.length >= DAYS && breakOf(items, goals, start) !== 'ill'
    if (!known) {
      if (n && !weeks) return null
      continue
    }
    const mean = eaten.reduce((sum, one) => sum + one, 0) / eaten.length
    if (mean >= Math.max(normOn(last) * FAR, least * LOWEST)) break
    weeks++
    kcal ??= mean
  }
  return weeks ? { weeks, kcal, norm: norm || least } : null
}

// Nobody eats to the calorie.
const tens = (n) => Math.round(n / 10) * 10
const kcals = (n) => whole(tens(n))

// More food, another way every week, and from the third week on a word about a doctor. Then no numbers:
// they are nothing to beat. `make` holds the steps that the coach already has.
export function eatMore(facts, make) {
  const { little, a, aim, weight, goals } = facts
  if (!little) return null
  const { weeks, kcal, norm } = little
  const { rate, old } = weight
  // After weeks of so little food the weight has to fall. It does not, so the diary is not whole.
  const falls = (kcal - a.n.keep) / energyPerWeekKg
  if (weeks >= TELL && old && rate != null && rate > falls * 0.7)
    return weeks % TELL
      ? null
      : {
          topic: 'food',
          verdict:
            'По дневнику еды намного меньше нормы, а вес этого не показывает: похоже, записано не всё.',
          step: make.write(),
        }
  const lately = { ...facts, food: { ...facts.food, kcal, norm } }
  if (weeks >= TELL) {
    const steps = [
      () =>
        aim === 'lose' && {
          kind: 'about',
          keep: true,
          text: 'Поставь пока цель «Держать вес». К снижению можно вернуться, когда еда наладится.',
          button: 'Сменить цель',
        },
      make.pace,
      () => dailyPortion(lately, norm - kcal),
      () => make.meal(lately),
    ]
    return {
      topic: 'little',
      calm: true,
      verdict:
        'Еды уже несколько недель намного меньше нормы: покажи дневник врачу или диетологу, вместе легче понять причину.',
      step: first(steps, weeks - TELL),
    }
  }
  const then = (step) => {
    if (!step) return null
    const to = kcal + step.meal.kcal * step.part
    const text = step.text.replace(/\.$/, `: выйдет около ${kcals(to)}.`)
    return {
      ...step,
      text,
      turn: { of: 'kcal', from: tens(kcal), to: tens(to), goal: goals.kcal || norm },
    }
  }
  const portion = () => then(dailyPortion(lately, norm - kcal))
  return {
    topic: 'little',
    verdict: `Еды намного меньше нормы: в среднем ${kcals(kcal)} вместо ${kcals(norm)}. Так уходят силы и мышцы, а не только жир.`,
    step: first([portion, make.pace, () => make.meal(lately)], weeks - 1),
  }
}

// The first step that is possible, beginning with another one every week.
function first(steps, from) {
  const at = from % steps.length
  for (const make of [...steps.slice(at), ...steps.slice(0, at)]) {
    const step = make()
    if (step) return step
  }
}
