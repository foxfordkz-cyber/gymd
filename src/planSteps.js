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
export const turnOf = (lift, next) => ({ of: 'lift', from: sideOf(lift), to: sideOf(next) })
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

// One portion that can be eaten on top of the day. A plate of 350 g is a whole lunch already. The sizes
// are our own choice, docs/coach.md.
const MOST = { kcal: 450, grams: 350 }
const LEAN = { kcal: 300, grams: 350, protein: 30 }
const tenth = (n) => Math.round(n * 10) / 10
// The dish in a smaller portion, or null when it has no weight and is too large as a whole.
function cut(meal, most) {
  const share = Math.min(
    1,
    most.kcal / meal.kcal,
    most.grams / (meal.grams || most.grams),
    (most.protein ?? Infinity) / meal.protein,
  )
  if (share > 0.95) return meal
  if (!meal.grams) return share < 0.7 ? null : meal
  const grams = Math.max(10, Math.floor((meal.grams * share) / 10) * 10)
  const part = grams / meal.grams
  return {
    ...meal,
    grams,
    kcal: Math.round(meal.kcal * part),
    ...Object.fromEntries(
      ['protein', 'fat', 'carbs'].map((key) => [key, tenth((meal[key] ?? 0) * part)]),
    ),
    ...(meal.price == null ? {} : { price: Math.round(meal.price * part) }),
    ...(meal.parts && { parts: meal.parts.map((p) => ({ ...p, grams: tenth(p.grams * part) })) }),
  }
}

// Are the calories short too? Otherwise only the protein is, and more of everything helps nobody. The
// scales may know it better than the diary: `slow` is a gain at less than half of the plan.
export const fewKcal = (food) =>
  !!food?.slow || (food?.norm > 0 && food.kcal != null && food.kcal < food.norm * 0.9)

// A dish the person already eats, in a portion that can be eaten. While the calories are short, the one
// that gives the most protein, otherwise the leanest one. `without` are the names that are taken already.
export function proteinMeal({ items, goals, today, food, without = [] }) {
  const dense = (meal) => (meal.protein * 4) / meal.kcal
  const lean = !fewKcal(food)
  const known = usualMeals(items, today, null, 60)
    .map(({ meal }) => meal)
    .filter((meal) => meal.protein > 0 && meal.kcal > 0 && !without.includes(meal.name))
    .filter((meal) => !lean || dense(meal) >= 0.3)
    .map((meal) => cut(meal, lean ? LEAN : MOST))
    .filter((meal) => meal?.protein >= (lean ? 18 : 15))
    .sort((a, b) => (lean ? dense(b) - dense(a) : b.protein - a.protein))
  if (known.length) return { meal: known[0], usual: true }
  const shelf = [...(goals.foods ?? []), ...basics].filter((f) => !without.includes(f.name))
  const product = shelf.find((f) => f.protein >= 10 && f.fat < 10)
  const { grams, kcal, protein, fat, carbs } = portion(product, 30)
  return { meal: { name: product.name, grams, kcal, protein, fat, carbs }, usual: false }
}

// The same portion every day. The words before the name are those of offers.js.
const PORTION = 'Ещё порция: '
const PORTIONS = 2
export function dailyPortion(facts, gap, more = '') {
  const habits = facts.goals.habits ?? []
  const mine = habits.filter((h) => h.name.startsWith(PORTION))
  if (habits.length >= 20 || mine.length >= PORTIONS) return null
  const without = usualMeals(facts.items, facts.today, null, 60)
    .map(({ meal }) => meal.name)
    .filter((name) => mine.some((h) => h.name.startsWith(PORTION + name)))
  const { meal } = proteinMeal({ ...facts, without })
  // Half of the dish, all of it or half as much again, but still one portion.
  const most = Math.min(1.5, MOST.kcal / meal.kcal, MOST.grams / (meal.grams || MOST.grams))
  const part = meal.grams ? Math.min(most, Math.max(0.5, Math.round((gap / meal.kcal) * 2) / 2)) : 1
  const size = meal.grams ? num(Math.floor((meal.grams * part + 0.01) / 10) * 10) + '\u00a0г' : ''
  const what = [quoted(meal.name), size].filter(Boolean).join(', ')
  return {
    kind: 'habit',
    habit: {
      name: (PORTION + [meal.name, size].filter(Boolean).join(', ')).slice(0, 120),
      days: everyDay,
    },
    meal,
    part,
    text: `Добавь каждый день ${what}${more}.`,
    button: 'Поставить в дела',
  }
}
