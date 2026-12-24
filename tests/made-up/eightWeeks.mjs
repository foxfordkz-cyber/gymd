// Made-up people with eight weeks of diary. `node tests/made-up/eightWeeks.mjs` prints what the coach
// tells each of them, docs/coach.md holds the same table.
import { pathToFileURL } from 'node:url'
import { coach } from '../../src/coach.js'
import { days, shift } from '../../src/day.js'
import { plannedOn } from '../../src/schedule.js'
import { SWING, eat, entry, lift, part, start, today } from './summer.mjs'

export const WEEKS = 8
export const from = shift(start, -7 * (WEEKS - 1))

// Weights that he lifts in the first week. What is not here is done with the own weight.
const KG = {
  'Жим лёжа': 60,
  'Тяга штанги в наклоне': 50,
  Приседания: 70,
  'Жим гантелей на наклонной': 20,
  'Тяга верхнего блока': 50,
  'Жим ногами': 120,
  'Махи в стороны': 8,
  'Сгибания на бицепс': 12,
  'Разгибания на блоке': 25,
  'Приседания с гантелью': 14,
  'Тяга гантели одной рукой': 12,
}
// Who eats the same three dishes is rightly told which food has the missing vitamins. The people for whom
// everything goes well have followed these tips: vegetables, fish, milk and seeds stand on their table.
const VARIED = [
  { name: 'Брокколи варёная', grams: 150, kcal: 52.5, protein: 3.6, fat: 0.6, carbs: 10.8 },
  { name: 'Морковь', grams: 100, kcal: 41, protein: 0.9, fat: 0.2, carbs: 9.6 },
  { name: 'Сардины в масле', grams: 100, kcal: 208, protein: 24.6, fat: 11.4, carbs: 0 },
  { name: 'Сельдь', grams: 100, kcal: 203, protein: 23, fat: 11.6, carbs: 0 },
  { name: 'Семечки', grams: 30, kcal: 175, protein: 6.2, fat: 15.4, carbs: 6 },
]
export const gym = [
  null,
  {
    name: 'Всё тело А',
    lifts: [
      lift('Жим лёжа', 4, 8),
      lift('Тяга штанги в наклоне', 4, 8),
      lift('Приседания', 4, 8),
      lift('Махи в стороны', 3, 12),
      lift('Скручивания', 3, 15),
    ],
  },
  null,
  {
    name: 'Всё тело Б',
    lifts: [
      lift('Жим гантелей на наклонной', 4, 10),
      lift('Тяга верхнего блока', 4, 10),
      lift('Жим ногами', 4, 10),
      lift('Сгибания на бицепс', 3, 12),
    ],
  },
  null,
  {
    name: 'Всё тело В',
    lifts: [
      lift('Жим лёжа', 4, 8),
      lift('Тяга верхнего блока', 4, 10),
      lift('Приседания', 4, 8),
      lift('Скручивания', 3, 15),
      lift('Разгибания на блоке', 3, 12),
    ],
  },
  null,
]
export const gains = {
  about: { sex: 'm', born: 2005, height: 180, aim: 'gain' },
  weight: 82,
  pace: 0.25,
  weightSince: from,
  week: gym,
  weekSince: from,
  perWeek: 3,
  kcal: 2630,
  protein: 135,
  fat: 65,
  carbs: 375,
}
const both = {
  name: 'Всё тело и кардио',
  lifts: [
    part('warm', 'Разминка', 10),
    lift('Приседания с гантелью', 3, 12),
    lift('Отжимания с колен', 3, 10),
    lift('Тяга гантели одной рукой', 3, 12),
    part('cardio', 'Кардио', 25),
  ],
}
export const loses = {
  about: { sex: 'f', born: 2005, height: 165, aim: 'lose' },
  weight: 58,
  pace: 0.5,
  weightSince: from,
  week: [both, null, both, null, both, both, null],
  weekSince: from,
  perWeek: 4,
  kcal: 1660,
  protein: 120,
  fat: 60,
  carbs: 160,
  steps: 8000,
}

// Every week is a line: `train` holds the weekdays, `more` how much heavier the weights are than in the
// first week, `food` [kcal, protein] of a day, `varied` table, `kg` the middle of the week, `sleep` hours of a night and
// `felt` { weekday: answers }.
export function eightWeeks(goals, weeks) {
  const items = []
  weeks.forEach((w, n) => {
    const dates = days(shift(from, n * 7), 7)
    for (const i of w.train)
      for (const l of plannedOn({ ...goals, ease: null }, dates[i]).lifts)
        items.push(
          l.part
            ? entry('workouts', dates[i], { name: l.name, minutes: l.minutes })
            : entry('workouts', dates[i], {
                name: l.name,
                setsData: Array.from({ length: l.sets }, () => ({
                  kg: KG[l.name] ? Math.round(KG[l.name] * (1 + (w.more ?? 0)) * 2) / 2 : 0,
                  reps: l.reps + (KG[l.name] ? 0 : (w.reps ?? 0)),
                  done: true,
                })),
              }),
        )
    const next = weeks[n + 1] ?? w,
      before = weeks[n + 1] ? w : weeks[n - 1]
    dates.forEach((date, i) => {
      const more = w.varied ? VARIED : []
      const besides = (key) => more.reduce((sum, food) => sum + food[key], 0)
      const [kcal, protein] = w.food
      items.push(...eat(date, kcal - besides('kcal'), protein - besides('protein')))
      items.push(...more.map((food) => entry('meals', date, { meal: 'Ужин', ...food })))
      const kg = w.kg + ((next.kg - before.kg) * (i - 3)) / 7 + SWING[i]
      items.push(entry('weight', date, { kg: Math.round(kg * 10) / 10 }))
      items.push(entry('sleep', date, { hours: w.sleep }))
      if (w.steps) items.push(entry('steps', date, { count: w.steps }))
      if (w.felt?.[i]) items.push(entry('feeling', date, w.felt[i]))
    })
  })
  return items
}
const line = (make) => Array.from({ length: WEEKS }, (_, n) => make(n))
const his = (more) =>
  line((n) => ({
    ...{ train: [1, 3, 5], food: [2620, 132], sleep: 7.6, kg: 74 + 0.18 * n, reps: 0 },
    ...(typeof more === 'function' ? more(n) : more),
  }))
const her = (more) =>
  line((n) => ({
    ...{ train: [0, 2, 4, 5], food: [1650, 118], sleep: 7.5, steps: 8600, kg: 66 - 0.33 * n },
    ...(typeof more === 'function' ? more(n) : more),
  }))
const grows = (n) => ({ more: 0.02 * n, reps: Math.floor(n / 2) })

export const people = {
  hungry: { who: 'Набор, еды не хватает', goals: gains, weeks: his({ food: [2150, 130], kg: 74 }) },
  same: { who: 'Набор, еды хватает, нагрузка та же', goals: gains, weeks: his() },
  sleepless: {
    who: 'Набор, мало сна',
    goals: gains,
    weeks: his({ sleep: 5.8, felt: { 2: { morning: 'soso' }, 4: { morning: 'empty' } } }),
  },
  losing: { who: 'Снижение, всё получается', goals: loses, weeks: her({ varied: true }) },
  fast: {
    who: 'Снижение, слишком быстро',
    goals: loses,
    weeks: her((n) => ({ food: [1200, 90], kg: 66 - 0.95 * n })),
  },
  shoulder: {
    who: 'Набор, болит плечо',
    goals: gains,
    weeks: his((n) => ({
      ...grows(n),
      ...(n === WEEKS - 1 && { felt: { 5: { after: 'hard', pain: 'shoulder' } } }),
    })),
  },
  good: {
    who: 'Набор, всё идёт хорошо',
    goals: gains,
    weeks: his((n) => ({
      ...grows(n),
      varied: true,
      felt: { 1: { after: 'right' }, 2: { morning: 'strong' } },
    })),
  },
}
export const diaryOf = ({ goals, weeks }) => eightWeeks(goals, weeks)
export const told = (person, on = today) => coach(diaryOf(person), person.goals, start, on)

// "4 × 8, 60 кг", "2150", "Вт Чт Сб"
const cell = (side, of) =>
  of === 'lift'
    ? side
      ? `${side.name} ${side.value}${side.kg ? `, ${String(side.kg).replace('.', ',')} кг` : ''}`
      : 'нет в плане'
    : of === 'days'
      ? side.map((d) => 'Пн Вт Ср Чт Пт Сб Вс'.split(' ')[d]).join(' ')
      : of === 'sleep'
        ? side.toFixed(1).replace('.', ',') + ' ч'
        : String(side)
export const table = () =>
  [
    '| Человек | Что говорит тренер | Предложение | Было | Стало |',
    '| --- | --- | --- | --- | --- |',
    ...Object.values(people).map((person) => {
      const { verdict, note, step } = told(person)
      const { turn } = step
      const row = [
        person.who,
        [verdict, note].filter(Boolean).join(' '),
        turn ? step.text : `План не меняет. ${step.text}`,
        turn ? cell(turn.from, turn.of) : '—',
        turn ? cell(turn.to, turn.of) : '—',
      ]
      return `| ${row.join(' | ')} |`.replaceAll('\u00a0', ' ')
    }),
  ].join('\n')
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) console.log(table())
