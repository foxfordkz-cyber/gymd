// The two people of the sixty questions and their diaries, made up. The clock stands on Monday the 21st of
// December in the evening: breakfast and lunch are written down, the dinner is open.
import { diary, eat, entry, five, he as calisthenics, hers } from '../made-up/summer.mjs'

export const today = '2026-12-21'
export const hour = 18

const foods = [
  { name: 'Яйца', price: 650, grams: 500, piece: 50, protein: 12.6, fat: 9.5, carbs: 0.7 },
  { name: 'Творог 5%', price: 1000, grams: 400, protein: 17, fat: 5, carbs: 3 },
  { name: 'Куриное филе, сырое', price: 2700, grams: 1000, protein: 23, fat: 2, carbs: 0 },
]
const more = { foods, budget: 15000, water: 2000, sleep: 8, steps: 8000 }

export const people = {
  he: {
    goals: { ...calisthenics, ...more },
    items: diary(
      calisthenics,
      five(
        { train: [1, 3, 5], food: [7, 2620, 132], sleep: 7.6, steps: 9200 },
        { kg: 74, reps: -2 },
        { kg: 74.2, reps: -1 },
        { kg: 74.4, reps: -1 },
        { kg: 74.5 },
        { kg: 74.7 },
      ),
    ),
    day: [1310, 62],
  },
  she: {
    goals: {
      about: { sex: 'f', born: 2005, height: 160, aim: 'lose' },
      weight: 63,
      pace: 0.5,
      weightSince: '2026-11-16',
      week: [hers, null, hers, null, hers, hers, null],
      weekSince: '2026-11-16',
      perWeek: 4,
      ...{ kcal: 1840, protein: 115, fat: 60, carbs: 210 },
      ...more,
    },
    items: diary(
      { week: [hers, null, hers, null, hers, hers, null] },
      five(
        { train: [0, 2, 4, 5], food: [7, 1820, 116], sleep: 7.4, steps: 8600 },
        { kg: 71.4, reps: -1 },
        { kg: 71, reps: -1 },
        { kg: 70.7 },
        { kg: 70.3 },
        { kg: 70 },
      ),
    ),
    day: [760, 48],
  },
}
for (const person of Object.values(people)) {
  const [kcal, protein] = person.day
  person.items = [
    ...person.items.map((item) =>
      item.type === 'meals' && item.meal === 'Обед' ? { ...item, price: 900 } : item,
    ),
    // Two of three meals, so the numbers of the day are those of its breakfast and its lunch.
    ...eat(today, kcal / 0.65, protein / 0.65)
      .slice(0, 2)
      .map((meal) => ({ ...meal, ...(meal.meal === 'Обед' && { price: 900 }) })),
    entry('water', today, { ml: 1250 }),
    entry('steps', today, { count: 5400, source: 'manual' }),
    entry('sleep', today, { hours: 7 }),
  ]
}
