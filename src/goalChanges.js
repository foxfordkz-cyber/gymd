import { formula, minimumWeight, paces, young } from './norms.js'
import { decide, latestWeight } from './weight.js'

// Only change one diary flag, even when two devices edit different dates.
export function changeGoals(old, next, patch, items, today) {
  const state = {
    ...next,
    weightSince: old.weightSince,
    review: old.review,
    foodDays: old.foodDays,
    pace: old.pace,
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
    if (patch.kcal != null || patch.weight != null || patch.pace != null || patch.about?.aim === 'lose')
      throw Error('Цели веса и калорий доступны с 18 лет.')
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
  const changed =
    old.weight != next.weight ||
    old.about?.aim !== next.about?.aim ||
    ('pace' in patch && old.pace !== patch.pace)
  const kg = latestWeight(items, today)?.kg
  const n = formula(next, kg, today)
  const thin = kg > 0 && kg < minimumWeight(next.about?.height)
  if (next.weight && (changed || patch.about || patch.weight != null)) {
    if (!next.about?.height || !next.about.born) throw Error('Для цели укажи рост и возраст.')
    if (next.weight < minimumWeight(next.about.height)) throw Error('Цель ниже ИМТ 18,5.')
  }
  if (changed || 'pace' in patch) {
    if (!next.weight) {
      if (patch.pace) throw Error('Укажи желаемый вес.')
      state.pace = null
      if (old.weight && state.about) state.about = { ...state.about, aim: 'keep' }
    } else {
      if (!kg) throw Error('Сначала запиши текущий вес.')
      const aim = next.weight === kg ? 'keep' : next.weight < kg ? 'lose' : 'gain'
      if (patch.about?.aim && patch.about.aim !== aim) throw Error('Проверь направление цели.')
      if (patch.pace != null && !paces[aim].includes(patch.pace)) throw Error('Выбери умеренный темп.')
      state.about = { ...next.about, aim }
      state.pace = patch.pace ?? paces[aim][1] ?? 0
    }
  }
  if (
    (patch.kcal != null || patch.about) &&
    ((next.kcal != null && next.kcal < n.least) ||
      (thin && (state.about.aim === 'lose' || (next.kcal != null && (!n.keep || next.kcal < n.keep)))))
  )
    throw Error('Норма слишком низкая для текущего веса.')
  if (changed || old.kcal != next.kcal) {
    state.weightSince = next.weight ? today : null
    state.review = null
  }
  return state
}
