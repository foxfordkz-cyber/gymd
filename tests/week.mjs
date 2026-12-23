import assert from 'node:assert/strict'
import test from 'node:test'
import { days } from '../src/day.js'
import { norm } from '../src/norms.js'
import {
  agenda,
  aimOf,
  amount,
  assign,
  balance,
  dayList,
  habitKey,
  habitsOn,
  plannedDays,
  routines,
  suggest,
  weekPatch,
} from '../src/schedule.js'
import { askWeek, readWeek, spread, weekFrom } from '../src/weekText.js'

// 2026-12-21 is a Monday.
const monday = '2026-12-21'
const routine = (id) => routines.find((r) => r.id === id)
const done = (date, name = 'Приседания') => ({
  type: 'workouts',
  date,
  name,
  setsData: [{ kg: 60, reps: 8, done: true }],
})
const short = (found) =>
  found.days.map((d) => [d.days.join('+'), d.name, d.lifts.map((l) => `${l.name} ${l.sets}×${l.reps}`)])

test('a program lands on the chosen weekdays, whatever they are', () => {
  const week = assign(routine('full'), [5, 1, 3])
  assert.deepEqual(plannedDays({ week }), [1, 3, 5])
  assert.deepEqual(
    [1, 3, 5].map((d) => week[d].name),
    ['Всё тело А', 'Всё тело Б', 'Всё тело В'],
  )
  assert.equal(assign(routine('split'), [0, 1, 2, 3, 4, 5, 6]).filter(Boolean).length, 7)
  assert.deepEqual(
    [1, 3, 4, 5, 6, 7].map((n) => suggest('gym', n).id),
    ['full', 'full', 'split', 'split', 'ppl', 'ppl'],
  )
  assert.equal(suggest('home', 6).id, 'home')
  assert.equal(dayList([1, 3, 5]), 'вт, чт, сб')
  assert.equal(dayList([0, 1, 2, 3, 4, 5, 6]), 'каждый день')
})

test('a missed training is offered once and a free day can cover it', () => {
  const goals = { week: assign(routine('full'), [1, 3, 5]), weekSince: monday }
  const [, tue, wed, thu, fri] = days(monday, 7)
  assert.equal(agenda({}, [], tue, tue), null)
  assert.equal(agenda(goals, [], tue, tue).day.name, 'Всё тело А')
  assert.equal(agenda(goals, [], tue, tue).missed, null)
  assert.equal(agenda(goals, [], wed, wed).missed.date, tue)
  assert.equal(agenda(goals, [], wed, wed).next.date, thu)
  assert.equal(agenda(goals, [done(tue)], wed, wed).missed, null)
  // Nothing is owed on a training day, the plan of that day comes first.
  assert.equal(agenda(goals, [], thu, thu).missed, null)
  assert.equal(agenda(goals, [done(wed), done(thu)], fri, fri).missed, null)
  // A plan made on Wednesday does not blame for Tuesday.
  assert.equal(agenda({ ...goals, weekSince: wed }, [], wed, wed).missed, null)
})

test('a new week counts from today only if its days have moved', () => {
  const old = { week: assign(routine('full'), [1, 3, 5]), weekSince: monday }
  assert.equal(weekPatch(old, assign(routine('home'), [1, 3, 5]), '2026-12-23').weekSince, monday)
  const moved = weekPatch(old, assign(routine('full'), [0, 2]), '2026-12-23')
  assert.equal(moved.weekSince, '2026-12-23')
  assert.equal(moved.perWeek, 2)
  assert.deepEqual(weekPatch(old, Array(7).fill(null), monday), { week: null, weekSince: null })
})

test('the plan gives sets for an exercise and shows what the week leaves out', () => {
  const goals = { week: assign(routine('home'), [0, 3]), weekSince: monday }
  assert.deepEqual(
    aimOf(goals, monday, (n) => n === 'Отжимания'),
    { name: 'Отжимания', sets: 4, reps: 10 },
  )
  assert.equal(
    aimOf(goals, monday, (n) => n === 'Становая тяга'),
    null,
  )
  const { muscles, rows } = balance(goals.week)
  assert.equal(muscles.chest, 'main')
  assert.equal(rows.find((r) => r.id === 'chest').sets, 4)
  assert.equal(rows.find((r) => r.id === 'abs').sets, 6)
})

test('a weekly habit appears on its days until it is ticked', () => {
  const id = '6f1c0a52-8f0e-4c37-9d3b-0a1b2c3d4e5f'
  const habits = [{ id, name: 'Растяжка', days: [1, 3], since: '2026-12-22' }]
  assert.equal(habitsOn(habits, [], '2026-12-22').length, 1)
  assert.equal(habitsOn(habits, [], '2026-12-23').length, 0)
  assert.equal(habitsOn(habits, [], '2026-12-17').length, 0)
  assert.equal(habitsOn(habits, [{ habit: id }], '2026-12-22').length, 0)
  const key = habitKey(id, '2026-12-22')
  assert.match(key, /^[a-f0-9-]{36}$/)
  assert.notEqual(key, habitKey(id, '2026-12-24'))
})

test('the daily norm is counted for adults and never cuts food for a thin person', () => {
  const man = { sex: 'm', age: 21, height: 180, kg: 75, trainings: 3 }
  const gain = norm({ ...man, aim: 'gain' }),
    keep = norm({ ...man, aim: 'keep' }),
    lose = norm({ ...man, aim: 'lose' })
  assert.ok(lose.kcal < keep.kcal && keep.kcal < gain.kcal)
  for (const n of [gain, keep, lose])
    assert.ok(Math.abs(4 * n.protein + 9 * n.fat + 4 * n.carbs - n.kcal) < 25)
  const thin = norm({ ...man, kg: 55, aim: 'lose' })
  assert.equal(thin.thin, true)
  assert.equal(thin.kcal, thin.keep)
  assert.equal(norm({ ...man, age: 16, aim: 'lose' }).reason, 'young')
  assert.equal(norm({ sex: 'm', aim: 'keep' }).reason, 'empty')
})

test('a plan from a chat is read with its days, sets and extra things', () => {
  const found = readWeek(`Вот твой план на неделю! 💪

### **Вторник — Ноги и ягодицы** 🍑
1. **Приседания со штангой** — 4×8–10 (отдых 2 мин)
2. Румынская тяга: 3 подхода по 10-12 повторений
3. *Жим ногами* 3x12
4. Планка — 3×40 сек
- Кардио 20 минут

### Четверг: Верх
• Жим лёжа 60 кг 4х8
• Подтягивания — 3 × максимум
Растяжка 10 минут

**Среда** — отдых

### Суббота (всё тело)
Bench press 3x8
Lat pulldown – 3 sets of 12 reps
Растяжка 10 минут

Питание: 2 600 ккал, белки 140 г, жиры 80 г, углеводы 330 г
Если что-то болит, пропусти упражнение.`)
  assert.deepEqual(short(found), [
    [
      '1',
      'Ноги и ягодицы',
      ['Приседания со штангой 4×8', 'Румынская тяга 3×10', 'Жим ногами 3×12', 'Планка 3×40'],
    ],
    ['3', 'Верх', ['Жим лёжа 4×8', 'Подтягивания 3×10']],
    ['5', 'Всё тело', ['Жим лёжа 3×8', 'Тяга верхнего блока 3×12']],
  ])
  assert.deepEqual(found.things, [
    { name: 'Кардио 20 минут', days: [1] },
    { name: 'Растяжка 10 минут', days: [3, 5] },
  ])
  assert.deepEqual(found.norm, { kcal: 2600, protein: 140, fat: 80, carbs: 330 })
  assert.deepEqual(found.skipped, ['Если что-то болит, пропусти упражнение.'])
})

test('tables, English and one-line plans are read too', () => {
  const cases = [
    [
      '| День | Упражнение | Подходы | Повторы |\n|---|---|:-:|---|\n| Пн | Жим лёжа | 4 | 8-10 |\n| | Приседания | 5 | 5 |\n| Пт | Становая тяга | 3 | 5 |',
      [
        ['0', 'Грудь, ноги и ягодицы', ['Жим лёжа 4×8', 'Приседания 5×5']],
        ['4', null, ['Становая тяга 3×5']],
      ],
    ],
    [
      'День\tГруппа\tУпражнения\nВт\tНоги\tПриседания 4x8, Выпады 3x12\nЧт\tВерх\tЖим лёжа 4x8<br>Подтягивания 3x6',
      [
        ['1', 'Ноги', ['Приседания 4×8', 'Выпады 3×12']],
        ['3', 'Верх', ['Жим лёжа 4×8', 'Подтягивания 3×6']],
      ],
    ],
    [
      'Tuesday: Legs\nSquat 3x8\nThursday (Upper)\n1) Overhead press — 3 x 8-10 reps\nSaturday - Rest',
      [
        ['1', 'Legs', ['Приседания 3×8']],
        ['3', 'Upper', ['Жим стоя 3×8']],
      ],
    ],
    [
      'Пн/Чт: Верх. Жим лёжа 4x8, подтягивания 3x6\nВторник и пятница - Низ: присед 80х5х5; выпады 3x12\nСреда: Бассейн',
      [
        ['0+3', 'Верх', ['Жим лёжа 4×8', 'Подтягивания 3×6']],
        ['1+4', 'Низ', ['Присед 5×5', 'Выпады 3×12']],
        ['2', 'Бассейн', []],
      ],
    ],
    [
      'Вторник, 18:00 — Ноги\nПриседания: 4 подхода, 8 повторений, 60 кг\nВыпады — 3 подхода\nПланка: 3 подхода по 1 минуте',
      [['1', 'Ноги', ['Приседания 4×8', 'Выпады 3×10', 'Планка 3×60']]],
    ],
    ['Пн: Ноги\nA1. Присед 5x5x80\nA2) Выпады 20х10х3', [['0', 'Ноги', ['Присед 5×5', 'Выпады 3×10']]]],
    // "Вс" is Sunday, "Всё" is not.
    ['Понедельник\nВсё тело: приседания 3x8', [['0', 'Всё тело', ['Приседания 3×8']]]],
    ['Пн\nПриседания 3x8\nНеделя 2\nПн\nВыпады 5x5', [['0', null, ['Приседания 3×8']]]],
  ]
  for (const [text, expected] of cases)
    assert.deepEqual(
      short(readWeek(text)).map(([on, name, lifts], i) => [on, expected[i]?.[1] && name, lifts]),
      expected,
      text,
    )
  for (const text of ['', 'Привет, как дела? Сегодня вторник.', 'Не ешь меньше 800 ккал'])
    assert.deepEqual(readWeek(text).days, [], text)
  assert.equal(readWeek('Пн: Ноги\nПрисед 3x8\nНорма 800 ккал').norm, null)
})

test('seconds and minutes become a time, and the plan decides what is counted in them', () => {
  // A line of a plan, then the lift: name, sets, seconds, and which words of the plan are kept.
  const timed = [
    ['Планка 3x40 сек', 'Планка', 3, 40],
    ['Планка 3x40с', 'Планка', 3, 40],
    ['3x40 sec Side plank', 'Боковая планка', 3, 40],
    ['Side plank 3x30s each side', 'Боковая планка', 3, 30, { volume: '3 × 30s each side' }],
    // The catalogue does not know it, a letter glued to the number is still a second.
    ['Human flag 3x30s each side', 'Human flag', 3, 30, { volume: '3 × 30s each side' }],
    ['Crow pose 3x30s', 'Поза ворона', 3, 30],
    ['Mountain climbers 3x40 sec', 'Скалолаз', 3, 40],
    ['Планка 40 сек x 3', 'Планка', 3, 40],
    ['Планка: 3 подхода, 1 мин 30 сек', 'Планка', 3, 90],
    ['Планка 3x1:30', 'Планка', 3, 90],
    ['Планка 3 x 1,5 мин', 'Планка', 3, 90],
    ['Планка 3x30-45 сек', 'Планка', 3, 30, { volume: '3 × 30–45 сек' }],
    ['Планка 3 × максимум', 'Планка', 3, 40, { volume: '3 × максимум' }],
    ['Планка', 'Планка', 3, 40],
    ['Скалолаз 3x20', 'Скалолаз', 3, 20],
    ['20 минут на дорожке', 'Беговая дорожка', 1, 1200],
    ['Treadmill 20 min', 'Беговая дорожка', 1, 1200],
    [
      'Беговая дорожка 20–30 мин, пульс 120',
      'Беговая дорожка',
      1,
      1200,
      { volume: '20–30 мин', note: 'пульс 120' },
    ],
    ['Кардио 15 минут (велотренажёр)', 'Велотренажёр', 1, 900],
    ['Rowing machine 10 min', 'Гребной тренажёр', 1, 600],
    ['Elliptical 15 min', 'Эллипсоид', 1, 900],
    ['Wall sit 3 sets of 45 seconds', 'Стульчик у стены', 3, 45],
    ['Dead hang 3x30s', 'Вис на турнике', 3, 30],
    ['Скакалка 3x1 мин', 'Скакалка', 3, 60],
    ['Прогулка фермера 24 кг x 3 x 40 сек', 'Прогулка фермера', 3, 40, { volume: '24 кг × 3 × 40 сек' }],
    // The catalogue counts repetitions here, the plan wants seconds and gets them.
    ['Бёрпи 3x40 сек', 'Бёрпи', 3, 40],
    ['Приседания 3x1 мин', 'Приседания', 3, 60],
    // Always done for a time: the usual seconds, and the words of the plan.
    ['Скалолаз 3x20 повторов', 'Скалолаз', 3, 30, { said: '20 повторов' }],
    ["Farmer's walk 3x40 m", 'Прогулка фермера', 3, 40, { said: '40 м' }],
  ]
  // A pause is not a time to hold.
  const counted = [
    ['Приседания 4x8, 60 сек отдых', 'Приседания', 4, 8, { note: '60 сек отдых' }],
    ['Приседания 4 подхода 90 сек отдых', 'Приседания', 4, 10],
    ['Приседания 3x10 с гантелями', 'Приседания', 3, 10],
  ]
  for (const [cases, mark] of [
    [timed, { sec: true }],
    [counted, {}],
  ])
    for (const [line, name, sets, reps, kept] of cases) {
      const found = readWeek('Пн: Ноги\nЖим ногами 3x12\n' + line)
      assert.deepEqual(found.days[0].lifts[1], { name, sets, reps, ...mark, ...kept }, line)
      assert.deepEqual([found.things, found.skipped], [[], []], line)
    }
  const table = readWeek(
    '| День | Упражнение | Подходы | Повторы |\n|---|---|---|---|\n| Пн | Планка | 3 | 40 сек |\n| | Бёрпи | 3 | 30 сек |\n| | Скакалка | 3 | 1,5 мин |',
  )
  assert.deepEqual(table.days[0].lifts, [
    { name: 'Планка', sets: 3, reps: 40, sec: true },
    { name: 'Бёрпи', sets: 3, reps: 30, sec: true },
    { name: 'Скакалка', sets: 3, reps: 90, sec: true },
  ])
  const cardio = readWeek('Среда\n20 минут на дорожке')
  assert.deepEqual(short(cardio), [['2', 'Кардио', ['Беговая дорожка 1×1200']]])
})

test('minutes without an exercise of the catalogue stay things to do', () => {
  for (const line of [
    'Растяжка 10 минут',
    'Кардио 20 минут',
    'Плавание 40 минут',
    'Разминка 5 минут на дорожке',
    'Бёрпи 5 минут',
    // Metres on a machine are not a time.
    'Гребля 500 м',
  ]) {
    const found = readWeek('Пн: Ноги\nЖим ногами 3x12\n' + line)
    assert.equal(found.days[0].lifts.length, 1, line)
    assert.deepEqual(found.things, [{ name: line, days: [0] }], line)
  }
  // The second time on the same machine is not lost.
  const twice = readWeek('Пн\n10 минут на дорожке\nПриседания 3x8\nБеговая дорожка 20 минут')
  assert.equal(twice.days[0].lifts.length, 2)
  assert.deepEqual(twice.things, [{ name: 'Беговая дорожка 20 минут', days: [0] }])
})

test('a timetable first and one list of exercises below it make one training', () => {
  const found = readWeek(`ПЛАН НА НЕДЕЛЮ (6 УПРАЖНЕНИЙ)
Время: ~40 минут

ГРАФИК
- Вт, Чт, Сб: полная тренировка (все 6 упражнений)
- Ср, Пт: лёгкий день (10 минут — мобильность и баланс)
- Вс: полный отдых

---

1. РАЗМИНКА
1) Суставная разминка — 5–7 мин

2. БАЛАНС
2) Поза ворона (Crow Pose) — 3 × 10–30 сек | Отдых: 60–90 сек
Взгляд чуть вперёд, пальцами упирайся в пол.

3) Баланс на одной ноге — 2 × 30 сек на ногу | Отдых: 30 сек
Чтобы усложнить, закрой глаза.

3. ПРЕСС
4) Медленные касания плеч в планке — 3 × 12–16 касаний
5) Сжатия эспандера (передняя сторона) — 2–3 × 10–20 повт. на руку
Возьми эспандер ближе к краю, локоть прижат к боку; либо выжимание полотенца 2 × 30 сек в каждую сторону.

6) Подтягивания — 3 × 6`)
  assert.deepEqual(found.days, [
    {
      days: [1, 3, 5],
      name: 'Полная тренировка',
      lifts: [
        {
          name: 'Поза ворона',
          sets: 3,
          reps: 10,
          sec: true,
          volume: '3 × 10–30 сек',
          note: 'Отдых: 60–90 сек. Взгляд чуть вперёд, пальцами упирайся в пол',
        },
        {
          name: 'Баланс на одной ноге',
          sets: 2,
          reps: 30,
          sec: true,
          volume: '2 × 30 сек на ногу',
          note: 'Отдых: 30 сек. Чтобы усложнить, закрой глаза',
        },
        { name: 'Медленные касания плеч в планке', sets: 3, reps: 12, volume: '3 × 12–16 касаний' },
        {
          name: 'Сжатия эспандера (передняя сторона)',
          sets: 2,
          reps: 10,
          volume: '2–3 × 10–20 на руку',
          note: 'Возьми эспандер ближе к краю, локоть прижат к боку; либо выжимание полотенца 2 × 30 сек в каждую сторону',
        },
        { name: 'Подтягивания', sets: 3, reps: 6 },
      ],
    },
  ])
  assert.deepEqual(found.things, [
    { name: 'Суставная разминка — 5–7 мин', days: [1, 3, 5] },
    { name: 'Лёгкий день (10 минут — мобильность и баланс)', days: [2, 4] },
  ])
  assert.deepEqual(found.skipped, [])
})

test('advice below an exercise is not another exercise, a short line with one is', () => {
  const { days, skipped } = readWeek(`Пн: Пресс
1. Планка 3x40 сек
Держи планку 20 сек, если тяжело
2. Приседания 3x8
Чтобы усложнить, задержись внизу на 3 сек.
Беговая дорожка 20 мин
3. Отжимания 3x10`)
  assert.deepEqual(days[0].lifts, [
    { name: 'Планка', sets: 3, reps: 40, sec: true, note: 'Держи планку 20 сек, если тяжело' },
    { name: 'Приседания', sets: 3, reps: 8, note: 'Чтобы усложнить, задержись внизу на 3 сек' },
    { name: 'Беговая дорожка', sets: 1, reps: 1200, sec: true },
    { name: 'Отжимания', sets: 3, reps: 10 },
  ])
  assert.deepEqual(skipped, [])
})

test('the amount of a plan says seconds, minutes or the words of the plan', () => {
  assert.equal(amount({ name: 'Приседания', sets: 3, reps: 8 }), '3 × 8')
  assert.equal(amount({ name: 'Поза ворона', sets: 3, reps: 10, sec: true }), '3 × 10 сек')
  assert.equal(amount({ name: 'Беговая дорожка', sets: 1, reps: 1200, sec: true }), '1 × 20 мин')
  assert.equal(
    amount({ name: 'Выпады', sets: 3, reps: 8, volume: '3 × 8–12 на ногу' }),
    '3 × 8–12 на ногу',
  )
  // Saved before the countdown: planks were seconds, everything else was repetitions and stays so.
  assert.equal(amount({ name: 'Планка', sets: 3, reps: 40 }), '3 × 40 сек')
  assert.equal(amount({ name: 'Скалолаз', sets: 3, reps: 20 }), '3 × 20')
})

test('trainings named in a timetable are filled where they are described', () => {
  const cases = [
    [
      'Пн: Тренировка А\nСр: Тренировка Б\nПт: Тренировка А\n\nТренировка А: Верх\nЖим лёжа 4x8\n\nТренировка Б: Низ\nПриседания 3x8',
      [
        ['0+4', 'Верх', ['Жим лёжа 4×8']],
        ['2', 'Низ', ['Приседания 3×8']],
      ],
    ],
    [
      '- Вторник: Верх\n- Четверг: Низ\n- Суббота: Футбол\n\n**Верх**\n1. Жим лёжа 4x8\n\n**Низ:**\n1. Приседания 3x8',
      [
        ['1', 'Верх', ['Жим лёжа 4×8']],
        ['3', 'Низ', ['Приседания 3×8']],
        ['5', 'Футбол', []],
      ],
    ],
    // A day of rest above a training does not swallow it, and a named day keeps its own exercises.
    [
      'Понедельник: Отдых\nВторник: Ноги\n\nПриседания 3x8\n\nСреда: Отдых\nЧетверг: Верх\n\nЖим лёжа 4x8',
      [
        ['1', 'Ноги', ['Приседания 3×8']],
        ['3', 'Верх', ['Жим лёжа 4×8']],
      ],
    ],
    ['Дни тренировок: вт, чт, сб\n\nПриседания 3x8', [['1+3+5', 'Ноги и ягодицы', ['Приседания 3×8']]]],
  ]
  for (const [text, expected] of cases) assert.deepEqual(short(readWeek(text)), expected, text)
  const many = Array.from(
    { length: 32 },
    (_, i) => `Упражнение ${'абвгдежзик'[i % 10]}${'лмно'[i % 4]}${'прс'[i % 3]}${i} 3x8`,
  )
  const full = readWeek('Вт: Всё\n' + many.join('\n'))
  assert.equal(full.days[0].lifts.length, 30)
  assert.equal(full.skipped.length, 2)
})

test('trainings without weekdays take the usual days and never share one', () => {
  const text = 'День 1 – Push\nЖим лежа 4*8\nДень 2 – Pull\nПодтягивания 4*10\nДень 3 – Legs\nПрисед 5x5'
  const on = (goals) => spread(readWeek(text).days, goals).map((d) => d.days)
  assert.deepEqual(on({}), [[0], [2], [4]])
  assert.deepEqual(on({ week: assign(routine('full'), [1, 3, 5]) }), [[1], [3], [5]])
  const clash = [{ days: [1, 3] }, { days: [1] }, { days: [] }]
  assert.deepEqual(
    spread(clash, {}).map((d) => d.days),
    [[1, 3], [0], [2]],
  )
})

test('a plan that was read replaces the week, or only its own days', () => {
  const goals = {
    week: assign(routine('full'), [1, 3, 5]),
    weekSince: monday,
    habits: [{ id: 'old', name: 'Растяжка 10 минут', days: [0], since: monday }],
  }
  const found = readWeek('Вт: Ноги\nПриседания 3x8\nРастяжка 10 минут\nКардио 15 минут\n2500 ккал')
  const all = weekFrom(goals, found, false, '2026-12-23', () => 'new')
  assert.deepEqual(plannedDays(all), [1])
  assert.equal(all.week[1].name, 'Ноги')
  assert.equal(all.kcal, 2500)
  assert.deepEqual(all.habits, [
    { id: 'old', name: 'Растяжка 10 минут', days: [0, 1], since: monday },
    { id: 'new', name: 'Кардио 15 минут', days: [1], since: '2026-12-23' },
  ])
  // What the plan has said is shown once and never stored. Its seconds, words and advice are.
  const read = readWeek('Вт\nБёрпи 3x40 сек\nПланка 3x40-60 сек, дыши\nСкалолаз 3x20 повторов')
  assert.equal(read.days[0].lifts[2].said, '20 повторов')
  const timed = weekFrom({}, read, false, '2026-12-23')
  assert.deepEqual(timed.week[1].lifts, [
    { name: 'Бёрпи', sets: 3, reps: 40, sec: true },
    { name: 'Планка', sets: 3, reps: 40, sec: true, volume: '3 × 40–60 сек', note: 'дыши' },
    { name: 'Скалолаз', sets: 3, reps: 30, sec: true },
  ])
  const some = weekFrom(goals, { ...found, things: [], norm: null }, true, '2026-12-23')
  assert.deepEqual(plannedDays(some), [1, 3, 5])
  assert.equal(some.week[3].name, 'Всё тело Б')
  assert.equal('habits' in some || 'kcal' in some, false)
})

test('the request for another AI holds the diary, and its own example can be read back', () => {
  const text = askWeek({
    goals: {
      about: { sex: 'm', born: 2005, height: 180, aim: 'gain' },
      goal: 'Подтянуться 10 раз',
      kcal: 2600,
      protein: 140,
      fat: 80,
      carbs: 330,
    },
    items: [
      { type: 'weight', date: '2026-12-20', kg: 74.5 },
      { type: 'weight', date: '2026-12-22', waist: 80 },
      { type: 'sleep', date: '2026-12-22', hours: 7.5 },
      done('2026-12-20', 'Жим лёжа'),
      { ...done('2026-12-19'), name: 'Планка', setsData: [{ kg: 0, reps: 90, done: true }] },
    ],
    date: '2026-12-23',
    days: [1, 3, 5],
    place: 'home',
    wish: 'Упор на грудь.',
  })
  for (const part of [
    'Упор на грудь.',
    'вт, чт, сб',
    'дома, без оборудования',
    'набрать мышцы',
    'Подтянуться 10 раз',
    'мужчина, возраст 21, рост 180 см, вес 74,5 кг',
    '2600 ккал',
    '7,5 ч',
    'Жим лёжа: 60 кг × 8',
    'Планка: 1:30 мин',
    'Беговая дорожка',
  ])
    assert.ok(text.includes(part), part)
  const example = text.slice(text.indexOf('Вторник: '), text.indexOf('В строке упражнения'))
  assert.deepEqual(
    readWeek(example).days.map((d) => d.days),
    [[1], [3]],
  )
  // An empty diary still gives a usable request without gaps.
  const empty = askWeek({ goals: {}, items: [], date: monday, days: [], place: 'gym', wish: '' })
  assert.doesNotMatch(empty, /undefined|null|NaN/)
})
