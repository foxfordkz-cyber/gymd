// Two made-up people for the coach: he builds muscle without weights, she loses weight.
import { days, shift } from '../../src/day.js'

// The week of 14 to 20 December and the four weeks before it, looked at on Monday the 21st.
export const start = '2026-12-14'
export const today = '2026-12-21'
export const first = shift(start, -28)

export const lift = (name, sets, reps, more) => ({ name, sets, reps, ...more })
export const part = (kind, name, minutes) => ({ name, sets: 1, reps: 1, part: kind, minutes })
export const push = {
  name: 'Толкай',
  lifts: [
    lift('Отжимания', 4, 12),
    lift('Отжимания на брусьях', 3, 8),
    lift('Обратные отжимания', 3, 12),
    lift('Пайк-отжимания', 3, 8),
    lift('Планка', 3, 40, { sec: true }),
    lift('Скручивания', 3, 20),
  ],
}
export const pull = {
  name: 'Тяни',
  lifts: [
    lift('Подтягивания', 4, 6),
    lift('Австралийские подтягивания', 4, 10),
    lift('Подтягивания обратным хватом', 3, 6),
    lift('Подъём ног в висе', 3, 10),
    lift('Боковая планка', 3, 30, { sec: true }),
  ],
}
export const legs = {
  name: 'Ноги',
  lifts: [
    lift('Приседания без веса', 4, 20),
    lift('Выпады без веса', 3, 12),
    lift('Ягодичный мост без веса', 3, 15),
    lift('Подъёмы на носки без веса', 4, 20),
    lift('Отжимания узкие', 3, 10),
    lift('Подтягивания широкие', 3, 5),
    lift('Русские скручивания', 3, 20),
  ],
}
// He builds muscle without weights on Tuesday, Thursday and Saturday, 18 exercises.
export const he = {
  about: { sex: 'm', born: 2005, height: 180, aim: 'gain' },
  weight: 82,
  pace: 0.25,
  weightSince: first,
  week: [null, push, null, pull, null, legs, null],
  weekSince: first,
  perWeek: 3,
  kcal: 2630,
  protein: 135,
  fat: 65,
  carbs: 375,
}
// She loses weight with one training on Monday, Wednesday, Friday and Saturday.
export const hers = {
  name: 'Всё тело и кардио',
  lifts: [
    part('warm', 'Разминка', 10),
    lift('Приседания с гантелью', 3, 12),
    lift('Отжимания с колен', 3, 10),
    lift('Тяга гантели одной рукой', 3, 12),
    lift('Ягодичный мост', 3, 15),
    part('cardio', 'Кардио', 25),
  ],
}
export const she = {
  about: { sex: 'f', born: 2005, height: 165, aim: 'lose' },
  weight: 58,
  pace: 0.5,
  weightSince: first,
  week: [hers, null, hers, null, hers, hers, null],
  weekSince: first,
  perWeek: 4,
  kcal: 1660,
  protein: 120,
  fat: 60,
  carbs: 160,
  steps: 8000,
}

let id = 0
export const entry = (type, date, fields) => ({ id: 'made-up-' + ++id, type, date, ...fields })
export const SWING = [0.3, -0.2, 0.1, -0.3, 0.2, 0, -0.1]
export const share = [
  ['Завтрак', 'Овсянка с яйцами', 0.25],
  ['Обед', 'Гречка с курицей', 0.4],
  ['Ужин', 'Рыба с картофелем', 0.35],
]
export const eat = (date, kcal, protein) =>
  share.map(([meal, name, part]) =>
    entry('meals', date, {
      meal,
      name,
      grams: 350,
      kcal: Math.round(kcal * part),
      protein: Math.round(protein * part * 10) / 10,
      fat: 15,
      carbs: 50,
    }),
  )
export const work = (date, { lifts }, reps, skip = []) =>
  lifts
    .filter((l) => !skip.includes(l.name))
    .map((l) =>
      l.part
        ? entry('workouts', date, { name: l.name, minutes: l.minutes })
        : entry('workouts', date, {
            name: l.name,
            setsData: Array.from({ length: l.sets }, () => ({ kg: 0, reps: reps(l), done: true })),
          }),
    )

// Five weeks of one person. Every week is a line: `train` holds the weekdays that were trained, `reps`
// what was added to the plan in each set, `food` [days, kcal, protein], `kg` the middle of the week,
// `weigh` the number of weigh-ins, `sleep` and `steps` one number for every day.
export function diary(goals, weeks) {
  const items = []
  weeks.forEach((w, n) => {
    const dates = days(shift(first, n * 7), 7)
    for (const i of w.train ?? [])
      items.push(...work(dates[i], w.day ?? goals.week[i], (l) => l.reps + (w.reps ?? 0), w.skip))
    const [many = 0, kcal, protein] = w.food ?? []
    for (const date of dates.slice(0, many)) items.push(...eat(date, kcal, protein))
    // The weight moves a little every day, not in stairs from week to week.
    const [a, b] = weeks[n + 1] ? [w, weeks[n + 1]] : [weeks[n - 1], w]
    for (const [i, date] of dates.slice(0, w.weigh ?? (w.kg ? 7 : 0)).entries())
      items.push(
        entry('weight', date, {
          kg: Math.round((w.kg + ((b.kg - a.kg) * (i - 3)) / 7 + SWING[i]) * 10) / 10,
        }),
      )
    if (w.waist) items.push(entry('weight', dates[6], { waist: w.waist }))
    for (const date of dates) {
      if (w.sleep) items.push(entry('sleep', date, { hours: w.sleep }))
      if (w.steps) items.push(entry('steps', date, { count: w.steps }))
    }
  })
  return items
}
export const five = (base, ...changes) => changes.map((change) => ({ ...base, ...change }))
export const his = { train: [1, 3, 5], food: [7, 2620, 132], sleep: 7.6 }
// +180 g a week, as planned.
export const steady = five(
  his,
  { kg: 74, reps: -2 },
  { kg: 74.2, reps: -1 },
  { kg: 74.4, reps: -1 },
  { kg: 74.5 },
  { kg: 74.7 },
)
export const last = (weeks, change) => [...weeks.slice(0, -1), { ...weeks.at(-1), ...change }]
export const all = (weeks, change) => weeks.map((week) => ({ ...week, ...change }))

export const her = { train: [0, 2, 4, 5], food: [7, 1650, 118], sleep: 7.5, steps: 8600 }
// -330 g a week, as planned.
export const down = five(
  her,
  { kg: 66, reps: -1 },
  { kg: 65.7, reps: -1 },
  { kg: 65.3 },
  { kg: 65 },
  { kg: 64.7 },
)
