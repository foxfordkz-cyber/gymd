import { num } from './day.js'
import { portion, shelf } from './products.js'

export const doctor = 'Если вес быстро падает без причины, обратись к врачу.'
export const strengthNote = (a) =>
  a.losingStrength
    ? 'Результат в подходах снижается. Попробуй более медленный темп снижения веса.'
    : a.stalled
      ? 'Вес растёт, а результат в подходах пока тот же или ниже. Проверь, хватает ли отдыха между тренировками.'
      : null

// Why the check keeps the norm although the weight is off the plan.
const same = {
  less: 'Еды выходит меньше нормы, поэтому саму норму пока не меняем.',
  more: 'Еды выходит больше нормы, поэтому саму норму пока не меняем.',
  waist: 'Талия уменьшается, поэтому норму пока не меняем.',
}
export const lossNote = (a) => {
  if (a.unmet) return same[a.unmet]
  if (a.checkFood)
    return 'Вес почти не меняется. Проверь, есть ли в дневнике масло, напитки, соусы и кусочки между приёмами пищи.'
  if (a.limited) return 'Ниже этого минимума норму не снижаем. Если комфортно, добавь шаги на прогулке.'
}

// Every option is a complete sentence. Only a choice of wording, order and product
// can come from the model. No model text is interpolated into an answer.
export function normFacts(goals, a) {
  if (a.rapid) return { health: [doctor] }
  if (a.n.reason === 'young') return { setup: ['До 18 лет дневник работает без нормы.'] }
  if (a.n.reason || !goals.kcal) return { setup: ['Для расчёта заполни данные о себе.'] }
  const { kcal, protein, fat, carbs, review, foods = [] } = goals
  const facts = {
    energy: [
      `Сейчас цель — ${num(kcal)} ккал в день.`,
      `В день у тебя запланировано ${num(kcal)} ккал.`,
    ],
    spend: [`Расход по ${a.trust ? 'дневнику' : 'формуле'} — около ${num(a.spend)} ккал.`],
    balance: [
      kcal === a.spend
        ? 'Цель совпадает с расходом.'
        : `Цель на ${num(Math.abs(kcal - a.spend))} ккал ${kcal < a.spend ? 'ниже' : 'выше'} расхода.`,
    ],
  }
  if (a.trust) facts.intake = [`Среднее за полный день — ${num(Math.round(a.intake))} ккал.`]
  if (protein) {
    facts.protein = [
      `Белок для мышц — ${num(protein)} г в день.`,
      `Для восстановления мышц в плане ${num(protein)} г белка.`,
    ]
    facts.basis = [
      protein === a.n.protein
        ? 'Расчёт берёт 1,8 г на кг с поправкой на рост.'
        : 'Ориентир при тренировках — 1,4–2 г на кг.',
    ]
    const options = shelf(foods)
      .filter((f) => f.index != null)
      .slice(0, 5)
    facts.product = options.length
      ? options.map((food) => {
          const p = portion(food, Math.min(protein, 25))
          return `${food.name} · ${p.pieces ? p.pieces + ' шт.' : num(p.grams) + ' г'} дают ${num(p.protein)} г белка.`
        })
      : ['Добавь свой продукт для примера порции.']
  }
  if (fat)
    facts.fat = [
      fat === a.n.fat && !a.n.moreFat
        ? `Жиры — ${num(fat)} г из расчёта 0,9 г на кг с поправкой на рост.`
        : `На жиры заложено ${num(fat)} г в день.`,
    ]
  if (carbs)
    facts.carbs = [
      Math.abs(4 * protein + 9 * fat + 4 * carbs - kcal) <= 10
        ? `Остаток калорий — ${num(carbs)} г углеводов.`
        : `На углеводы в плане ${num(carbs)} г.`,
      `Углеводы для тренировок — ${num(carbs)} г.`,
    ]
  if (a.proposal) facts.change = [a.proposal.reason + ` Предлагаю ${num(a.proposal.kcal)} ккал.`]
  else if (review && !a.limited && !a.checkFood && !a.unstable)
    facts.change = [
      review.accepted
        ? `После сверки норма — ${num(kcal)} ккал. ${review.reason}`
        : 'Норма без изменений.',
    ]
  if (strengthNote(a)) facts.strength = [strengthNote(a)]
  if (lossNote(a)) facts.loss = [lossNote(a)]
  return facts
}

export const readyAnswer = (facts) =>
  Object.values(facts)
    .map((options) => options[0])
    .join('\n')
