// What the steps of the coach are made of: names, amounts and a changed week. The rules that choose a
// step are in coach.js and offers.js.
import { findExercise, groups, isTimed, plannedInSeconds } from './catalog.js'
import { num, shift } from './day.js'
import { plural } from './gym.js'
import { sameExercise } from './lifting.js'
import { usualMeals } from './nutrition.js'
import { basics, portion } from './products.js'
import { onDay } from './schedule.js'

export const some = (n, ...forms) =>
  `${num(n)}\u00a0${Number.isInteger(n) ? plural(n, ...forms) : forms[1]}`
export const sets = (n) => some(n, 'подход', 'подхода', 'подходов')
export const quoted = (name) => `«${name}»`
export const kcals = (n) => num(Math.round(n)) + '\u00a0ккал'
export const hoursOf = (hours) => {
  const all = Math.round(hours * 60)
  return [Math.floor(all / 60) && Math.floor(all / 60) + '\u00a0ч', all % 60 && (all % 60) + '\u00a0мин']
    .filter(Boolean)
    .join(' ')
}

// Push-ups with the hips high or in a handstand press with the shoulders, the catalogue takes them
// for usual push-ups.
const PRESS = { main: ['deltoids', 'triceps'], help: ['chest', 'abs'] }
export const musclesOf = (name) =>
  /отжим|push.?up/i.test(name) && /пайк|pike|стойк|handstand|уголк/i.test(name)
    ? PRESS
    : findExercise(name)
// A squat holds the lower back, a calf raise moves the foot: neither is a set for the back or the legs.
const KEY = { back: ['upper-back'], biceps: ['biceps'], legs: ['quadriceps', 'hamstring'] }
export const hits = (muscles, id) => muscles.some((m) => (KEY[id] ?? groups[id][1]).includes(m))
export const worksOn = (name, group) => hits(musclesOf(name)?.main ?? [], group)

export const listed = (week) => (week ?? []).flatMap((day, i) => (day ? [{ day, i }] : []))
export const inWeek = (goals, change) => goals.week.map((day, i) => (day ? change(day, i) : day))
export const onWeekday = (i) => onDay(shift('2026-12-21', i))

export const FREE = {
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
export const GYM = {
  chest: [['Жим лёжа', 3, 8]],
  back: [['Тяга верхнего блока', 3, 10]],
  legs: [['Жим ногами', 3, 10]],
  glutes: [['Румынская тяга', 3, 10]],
  shoulders: [['Махи в стороны', 3, 12]],
  biceps: [['Сгибания на бицепс', 3, 12]],
  triceps: [['Разгибания на блоке', 3, 12]],
  abs: [['Скручивания', 3, 15]],
}
export const liftOf = ([name, sets, reps]) => ({
  name,
  sets,
  reps,
  ...(isTimed(name) && { sec: true }),
})
export const volumeOf = (lift) =>
  `${lift.sets}\u00a0×\u00a0${lift.reps}${plannedInSeconds(lift) ? '\u00a0сек' : ''}`

export const change = (goals, name, patch) =>
  inWeek(goals, (day) => ({
    ...day,
    // New numbers replace the words that the plan had for them.
    lifts: day.lifts.map((l) =>
      !l.part && sameExercise(l.name, name) ? { ...l, ...patch, volume: undefined } : l,
    ),
  }))
// What the page draws as before and after: the same exercise with other numbers.
export const sideOf = ({ name, sets, reps, kg, ...lift }) => ({
  ...{ name, sets, reps, value: volumeOf({ name, sets, reps, ...lift }) },
  ...(kg > 0 && { kg }),
})
export const turnOf = (lift, next) => ({ of: 'lift', from: lift && sideOf(lift), to: sideOf(next) })
export const addSet = (goals, lift) => {
  const next = { ...lift, sets: lift.sets + 1 }
  return {
    kind: 'week',
    raises: true,
    turn: turnOf(lift, next),
    name: lift.name,
    week: change(goals, lift.name, { sets: next.sets }),
    text: `Прибавь один подход: ${quoted(lift.name)}, ${volumeOf(next)} вместо ${volumeOf(lift)}.`,
    button: `Поставить ${volumeOf(next)}`,
  }
}

export const everyDay = [0, 1, 2, 3, 4, 5, 6]
export const habitStep = (goals, mark, name, text) =>
  (goals.habits ?? []).length < 20 &&
  !(goals.habits ?? []).some((h) => mark.test(h.name)) && {
    kind: 'habit',
    habit: { name, days: everyDay },
    text,
    button: 'Поставить в дела',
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
