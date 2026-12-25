// «I ate a burger, may I have fries too»: the day after this food. The page, the instant answer and the tool of
// Claude count with these functions, so all of them say the same number. The answer is never «no»: what does not
// fit is offered as a smaller portion, and a day above the norm stands next to its week.
import { days, monday, shift, total } from './day.js'
import { sumOf, titleOf } from './foodSaid.js'
import { minimumWeight, young } from './norms.js'
import { pieceOf } from './plateFoods.js'
import { latestWeight } from './weight.js'

const whole = (n) => Math.round(n)
const near = (n, step) => Math.max(step, Math.floor(n / step) * step)

// What is written down today is not counted twice.
export const written = (meals, row) =>
  meals.some(
    (meal) =>
      (row.id != null && meal.parts?.some(({ id }) => id === row.id)) ||
      meal.name.toLowerCase().includes(titleOf(row).toLowerCase()),
  )

// What each day until Sunday can have. A week above the norm is never paid back with small days, and days
// without a record count as ordinary ones: they are no food that is left.
export function restOfWeek({ kcal }, items, today) {
  const since = days(monday(today), 7).filter((date) => date <= today)
  const meals = items.filter((e) => e.type === 'meals' && since.includes(e.date))
  const gaps = since.filter((date) => !meals.some((e) => e.date === date)).length
  const left = kcal * (7 - gaps) - total(meals, 'kcal')
  const perDay = Math.min(kcal, Math.max(kcal * 0.9, left / (8 - since.length)))
  return Math.ceil(perDay / 10) * 10
}

// Seven days that end today. A day without a record is a gap and no fast.
export function weekOf(items, today, goal) {
  const meals = items.filter((e) => e.type === 'meals')
  const list = days(shift(today, -6), 7).map((date) => {
    const own = meals.filter((e) => e.date === date)
    return { date, meals: own, kcal: own.length ? whole(total(own, 'kcal')) : null }
  })
  const before = list.slice(0, 6).filter(({ kcal }) => kcal != null)
  return {
    days: list,
    goal: goal || null,
    known: before.length,
    mean: before.length ? whole(total(before, 'kcal') / before.length) : null,
    // The mean of the week if the day of today ends with this number.
    with: (kcal) => (before.length ? whole((total(before, 'kcal') + kcal) / (before.length + 1)) : null),
  }
}

export function mayEat({ goals, items, today, eaten = [], wanted }) {
  const meals = items.filter((e) => e.type === 'meals' && e.date === today)
  const ate = eaten.map((row) => ({ ...row, written: written(meals, row) }))
  const fresh = ate.filter((row) => !row.written)
  const more = sumOf(wanted)
  const day = {
    kcal: whole(total(meals, 'kcal') + sumOf(fresh).kcal),
    protein: whole(total(meals, 'protein') + sumOf(fresh).protein),
  }
  const kg = latestWeight(items, today)?.kg
  const answer = {
    ...{ meals, wanted, fresh, eaten: ate },
    kcal: whole(more.kcal),
    protein: whole(more.protein),
    before: day.kcal,
    after: day.kcal + whole(more.kcal),
    fed: day.protein + whole(more.protein),
    goal: goals.kcal || null,
    need: goals.protein || null,
    week: weekOf(items, today, goals.kcal),
  }
  if (young(goals.about, Number(today.slice(0, 4)))) return { ...answer, state: 'young' }
  // Nobody who weighs too little is told that something does not fit.
  if (kg > 0 && kg < minimumWeight(goals.about?.height)) return { ...answer, state: 'thin' }
  if (!(goals.kcal > 0)) return { ...answer, state: 'none' }
  const left = goals.kcal - answer.after
  if (left >= 0) return { ...answer, state: 'fits', left }
  const over = -left
  if (goals.about?.aim === 'gain') return { ...answer, state: 'gain', over }
  if (over <= Math.max(100, goals.kcal * 0.06)) return { ...answer, state: 'near', over }
  return { ...answer, state: 'over', over, less: lessOf(wanted, goals.kcal - day.kcal) }
}

// The part of the wanted food that fits, in pieces or in tens of grams. Nothing under a third: that is no
// portion any more.
function lessOf(wanted, room) {
  const all = sumOf(wanted).kcal
  const part = room / all
  if (!(part >= 0.33) || part >= 1) return null
  const rows = wanted.map((row) => {
    const step = (!row.food && pieceOf(row.id)?.[0]) || 10
    return { ...row, grams: Math.min(row.grams, near(row.grams * part, step)) }
  })
  return sumOf(rows).kcal <= room + 25 ? rows : null
}

const kcal = (n) => String(whole(n)).replace(/\B(?=(?:\d{3})+$)/g, '\u00a0') + '\u00a0ккал'
const grams = (rows) => rows.map(({ grams }) => whole(grams) + '\u00a0г').join(' и ')

// The answer first, in a few words. Russian, the page turns it into Kazakh.
export function verdictOf(is) {
  if (is.state === 'young') return 'Ешь, если хочется.'
  if (is.state === 'thin') return 'Да, ешь спокойно.'
  if (is.state === 'none') return `Это ${kcal(is.kcal)}.`
  if (is.state === 'fits')
    return is.left < 20 ? 'Да, влезает ровно.' : `Да, влезает. Останется ${kcal(is.left)}.`
  if (is.state === 'gain') return 'Да. Норма дня набрана.'
  if (is.state === 'near') return `Да, можно. Выше нормы на ${kcal(is.over)}, это мелочь.`
  if (is.less) return `Можно ${grams(is.less)}, и день в норме.`
  return `Можно. День выйдет на ${kcal(is.over)} выше нормы.`
}

// One or two sentences below the picture.
export function reasonOf(is) {
  if (is.state === 'young') return 'До 18 лет Gymd не считает норму калорий.'
  if (is.state === 'thin') return 'Сейчас важнее есть достаточно, чем считать.'
  if (is.state === 'none') return 'Нормы пока нет, поэтому сравнить не с чем.'
  const mean = is.week.with(is.after)
  const calm =
    is.week.known < 3
      ? 'Один день ничего не решает.'
      : mean <= is.goal * 1.03
        ? `За неделю всё равно в норме: в среднем ${kcal(mean)}.`
        : `В среднем за неделю ${kcal(mean)}, один день ничего не решает.`
  if (is.state === 'over') return is.less ? `Вся порция на ${kcal(is.over)} выше нормы. ${calm}` : calm
  if (is.need && is.fed < is.need * 0.9) return `Белка будет ${is.fed} из ${whole(is.need)}\u00a0г.`
  return is.state === 'near' ? calm : is.need ? 'Белка на сегодня хватает.' : ''
}

// Two foods next to each other, for «what is better».
export function compared(rows) {
  return rows.map((row) => {
    const sum = sumOf([row])
    return { ...row, name: titleOf(row), ...sum, dense: sum.kcal ? (sum.protein * 100) / sum.kcal : 0 }
  })
}
