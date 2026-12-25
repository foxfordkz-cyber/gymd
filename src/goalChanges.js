import { shift } from './day.js'
import { LAST, between, fastest, paceFor, plan, planOn, soonest, wayOf } from './deadline.js'
import { bodyOf, formula, lowestNorm, minimumWeight, paces, young } from './norms.js'
import { decide, latestWeight } from './weight.js'

// The pace that a chosen date needs. The date is asked the same question as on the page, where it may
// still be the day before: another time zone. The page may count the pace from the weight of several days,
// so it is taken when it leads from about today's weight to the goal.
function datedPace(next, kg, aim, today, patch) {
  const days = between(today, patch.until)
  if (!(days > 0 && days <= LAST)) throw Error('Выбери дату после сегодняшней.')
  if (aim === 'keep') return 0
  const pace = patch.pace ?? paceFor(kg, next.weight, days)
  // One weigh-in may be past the goal already, while the weight of these days is not. Then no day is too early.
  const stands =
    wayOf(kg, next.weight) !== aim ||
    [today, shift(today, -1)].some(
      (day) => plan(bodyOf(next, kg, day), next.weight, day, patch.until).ok,
    )
  if (typeof pace !== 'number' || !(pace > 0 && pace <= paces[aim].at(-1)) || !stands)
    throw Error('К этой дате темп слишком быстрый.')
  const start = planOn({ ...next, until: patch.until, pace, about: { aim } }, today)
  if (Math.abs(start / kg - 1) > 0.03) throw Error('Дата и темп не сходятся. Открой цель ещё раз.')
  return pace
}

// A page that was opened before the date existed sends a goal without it. The date stays, and when the
// new weight cannot be reached by then, it moves to the first day that can.
function keptDate(old, next, kg, aim, today) {
  const { until } = old
  if (aim === 'keep') return { until, pace: 0 }
  if (old.weight === next.weight && old.about?.aim === aim) return { until, pace: old.pace }
  const body = bodyOf(next, kg, today)
  const pace = paceFor(kg, next.weight, between(today, until))
  if (pace <= fastest(body, next.weight)) return { until, pace }
  const first = soonest(body, next.weight, today)
  return first
    ? { until: first, pace: paceFor(kg, next.weight, between(today, first)) }
    : { until, pace: Math.min(pace, paces[aim].at(-1)) }
}

// Only change one diary flag, even when two devices edit different dates.
export function changeGoals(old, next, patch, items, today) {
  const state = {
    ...next,
    weightSince: old.weightSince,
    review: old.review,
    foodDays: old.foodDays,
    pace: old.pace,
    // It has a route of its own, src/putOff.js.
    ...(old.putOff && { putOff: old.putOff }),
  }
  if (patch.foodDay) {
    const { date, complete } = patch.foodDay
    if (typeof complete !== 'boolean' && complete !== null) throw Error('Проверь отметку дня.')
    state.foodDays = { ...old.foodDays }
    if (complete == null) delete state.foodDays[date]
    else state.foodDays[date] = complete
    if (Object.keys(state.foodDays).length > 3660) throw Error('Слишком много отметок.')
  }
  if (patch.decision) return { ...old, ...decide(items, old, today, patch.decision) }
  const year = Number(today.slice(0, 4))
  if (young(old.about, year) && !next.about?.born) throw Error('Укажи возраст.')
  if (young(next.about, year)) {
    if (
      [patch.kcal, patch.weight, patch.pace, patch.until].some((v) => v != null) ||
      patch.about?.aim === 'lose'
    )
      throw Error('Цели веса и калорий доступны с 18 лет.')
    delete state.until
    return {
      ...state,
      about: { ...next.about, aim: 'keep' },
      weight: null,
      pace: null,
      weightSince: null,
      review: null,
      kcal: null,
      protein: null,
      fat: null,
      carbs: null,
    }
  }
  const dated = patch.until != null
  const kept = !('until' in patch) && old.until > today
  const changed =
    old.weight != next.weight ||
    old.about?.aim !== next.about?.aim ||
    // With a date the pace only follows it. Another date alone does not start the goal anew.
    ('pace' in patch && old.pace !== patch.pace && !dated && !kept)
  const kg = latestWeight(items, today)?.kg
  const n = formula(next, kg, today)
  const thin = kg > 0 && kg < minimumWeight(next.about?.height)
  if (next.weight && (changed || dated || patch.about || patch.weight != null)) {
    if (!next.about?.height || !next.about.born) throw Error('Для цели укажи рост и возраст.')
    if (next.weight < minimumWeight(next.about.height)) throw Error('Цель ниже ИМТ 18,5.')
  }
  if (changed || 'pace' in patch || 'until' in patch) {
    if (!next.weight) {
      if (patch.pace || dated) throw Error('Укажи желаемый вес.')
      state.pace = null
      if (old.weight && state.about) state.about = { ...state.about, aim: 'keep' }
    } else {
      if (!kg) throw Error('Сначала запиши текущий вес.')
      const aim = (dated && !changed && next.about.aim) || wayOf(kg, next.weight)
      if (patch.about?.aim && patch.about.aim !== aim) throw Error('Проверь направление цели.')
      state.about = { ...next.about, aim }
      if (dated) state.pace = datedPace(next, kg, aim, today, patch)
      else if (kept) Object.assign(state, keptDate(old, next, kg, aim, today))
      else {
        if (patch.pace != null && !paces[aim].includes(patch.pace)) throw Error('Выбери умеренный темп.')
        delete state.until
        // Without its date the goal goes on at the nearest usual pace.
        const near = (best, pace) =>
          Math.abs(pace - old.pace) < Math.abs(best - old.pace) ? pace : best
        const usual = old.until && !changed ? paces[aim].reduce(near) : paces[aim][1]
        state.pace = patch.pace ?? usual ?? 0
      }
    }
  }
  if (
    (patch.kcal != null || patch.about) &&
    ((next.kcal != null && next.kcal < n.least) ||
      (thin && (state.about.aim === 'lose' || (next.kcal != null && (!n.keep || next.kcal < n.keep)))))
  )
    throw Error('Норма слишком низкая для текущего веса.')
  // Also without a weigh-in or a profile, and whoever sends it.
  if (patch.kcal != null && next.kcal < lowestNorm(n))
    throw Error(`Норма слишком низкая. Наименьшая здесь ${lowestNorm(n)} ккал.`)
  if (changed || old.kcal != next.kcal) {
    state.weightSince = next.weight ? today : null
    state.review = null
  }
  // A goal from before the start was written down gets one with its date.
  if (dated && next.weight) state.weightSince ??= today
  return state
}
