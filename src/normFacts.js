import { num } from './day.js'
import { portion, shelf } from './products.js'

export const doctor = 'Если вес быстро падает без причины, обратись к врачу.'
export const strengthNote = (a) =>
  a.losingStrength
    ? 'Сила падает. Попробуй снижать вес медленнее.'
    : a.stalled
      ? 'Вес растёт, а лучшие подходы пока не улучшаются.'
      : null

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
    spend: [`Расход по ${a.trust ? 'дневнику и формуле' : 'формуле'} — около ${num(a.spend)} ккал.`],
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
      fat === a.n.fat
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
  else if (review)
    facts.change = [
      review.accepted
        ? `Было ${num(review.from)}, стало ${num(review.to)} ккал. ${review.reason}`
        : 'Норма осталась прежней.',
    ]
  if (strengthNote(a)) facts.strength = [strengthNote(a)]
  return facts
}

export const readyAnswer = (facts) =>
  Object.values(facts)
    .map((options) => options[0])
    .join('\n')
