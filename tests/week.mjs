import assert from 'node:assert/strict'
import test from 'node:test'
import { days, goesOn } from '../src/day.js'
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
  repsBySet,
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
const said = (l) =>
  l.part
    ? `${l.part}: ` + [l.name, amount(l), l.note].filter(Boolean).join(', ')
    : `${l.name} ${l.sets}×${l.reps}`
const short = (found) => found.days.map((d) => [d.days.join('+'), d.name, d.lifts.map(said)])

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
      [
        'Приседания со штангой 4×8',
        'Румынская тяга 3×10',
        'Жим ногами 3×12',
        'Планка 3×40',
        'cardio: Кардио, 20 мин',
      ],
    ],
    ['3', 'Верх', ['Жим лёжа 4×8', 'Подтягивания 3×10', 'cool: Растяжка, 10 мин']],
    ['5', 'Всё тело', ['Жим лёжа 3×8', 'Тяга верхнего блока 3×12', 'cool: Растяжка, 10 мин']],
  ])
  assert.deepEqual(found.things, [])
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
    ['Планка 1:30', 'Планка', 1, 90],
    ['Планка 2 минуты', 'Планка', 1, 120],
    ['Планка 60-45-30 сек', 'Планка', 3, 60, { volume: '60–45–30 сек' }],
    ['Беговая дорожка 3x5 мин', 'Беговая дорожка', 3, 300],
    ['Wall sit 3 sets of 45 seconds', 'Стульчик у стены', 3, 45],
    ['Dead hang 3x30s', 'Вис на турнике', 3, 30],
    ['Скакалка 3x1 мин', 'Скакалка', 3, 60],
    ['Прогулка фермера 24 кг x 3 x 40 сек', 'Прогулка фермера', 3, 40, { volume: '24 кг × 3 × 40 сек' }],
    // The catalogue counts repetitions here, the plan wants seconds and gets them.
    ['Бёрпи 3x40 сек', 'Бёрпи', 3, 40],
    ['Приседания 3x1 мин', 'Приседания', 3, 60],
    // Always done for a time: the usual seconds, and the words of the plan.
    ['Скалолаз 3x20 повторов', 'Скалолаз', 3, 30, { said: '20 повторов' }],
    ["Farmer's walk 3x40 m", 'Прогулка фермера', 3, 40, { said: '40 м', volume: '3 × 40 m' }],
  ]
  // A pause is not a time to hold.
  const counted = [
    ['Приседания 4x8, 60 сек отдых', 'Приседания', 4, 8, { note: '60 сек отдых' }],
    ['Приседания 4 подхода 90 сек отдых', 'Приседания', 4, 10],
    ['Приседания 3x10 с гантелями', 'Приседания', 3, 10],
    // The hour of the training is not a time to hold.
    ['18:30 Приседания 3x8', 'Приседания', 3, 8],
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
})

// A line of a plan, then the part: its kind, name, minutes, words and note.
const partCases = [
  ['20 минут на дорожке', 'cardio', 'Беговая дорожка', 20, '20 мин'],
  ['15 min on the bike', 'cardio', 'Велотренажёр', 15, '15 мин'],
  ['Treadmill 20 min', 'cardio', 'Беговая дорожка', 20, '20 мин'],
  ['Беговая дорожка 20–30 мин, пульс 120', 'cardio', 'Беговая дорожка', 20, '20–30 мин', 'Пульс 120'],
  ['Кардио 15 минут (велотренажёр)', 'cardio', 'Кардио', 15, '15 мин', 'Велотренажёр'],
  ['Rowing machine 10 min', 'cardio', 'Гребной тренажёр', 10, '10 мин'],
  ['Elliptical 15 min', 'cardio', 'Эллипсоид', 15, '15 мин'],
  ['Эллипс 20 минут', 'cardio', 'Эллипс', 20, '20 мин'],
  ['Бег 15 мин', 'cardio', 'Бег', 15, '15 мин'],
  ['Растяжка 10 минут', 'cool', 'Растяжка', 10, '10 мин'],
  ['Кардио 20 минут', 'cardio', 'Кардио', 20, '20 мин'],
  ['Плавание 40 минут', 'cardio', 'Плавание', 40, '40 мин'],
  ['Разминка 5 минут на дорожке', 'warm', 'Разминка', 5, '5 мин', 'На дорожке'],
  // The ways to write a time are the same as for sets.
  ['Кардио 1,5 часа', 'cardio', 'Кардио', 90, '90 мин'],
  ['Кардио 1:30 ч', 'cardio', 'Кардио', 90, '90 мин'],
  ['Разминка 7:30 мин', 'warm', 'Разминка', 7.5, '7,5 мин'],
  ['Разминка 1,5 мин', 'warm', 'Разминка', 1.5, '1,5 мин'],
  ['Разминка 1 мин 30 сек', 'warm', 'Разминка', 1.5, '1,5 мин'],
  ['Кардио 3x1:30', 'cardio', 'Кардио', 4.5, '3 × 1,5 мин'],
  ['Кардио 5 мин x 3', 'cardio', 'Кардио', 15, '3 × 5 мин'],
  ['Бег 3x20 мин', 'cardio', 'Бег', 60, '3 × 20 мин'],
  // An hour and a half or ninety seconds? The words stay, no minutes are invented.
  ['Кардио 1:30', 'cardio', 'Кардио', undefined, '1:30'],
  // A pace is not a time.
  ['Бег 5:30 мин/км, 20 минут', 'cardio', 'Бег', 20, '20 мин', '5:30 мин/км'],
  ['Бег 5 км, 5:30 мин/км', 'cardio', 'Бег', undefined, '5 км', '5:30 мин/км'],
]
test('warm-up, cardio and cool-down are parts with minutes, however the time is written', () => {
  for (const [line, part, name, minutes, volume, note] of partCases) {
    const found = readWeek('Пн: Ноги\nЖим ногами 3x12\n' + line)
    const own = found.days[0].lifts.filter((lift) => lift.part)
    const expected = {
      name,
      sets: 1,
      reps: 1,
      part,
      ...(minutes && { minutes }),
      volume,
      ...(note && { note }),
    }
    assert.deepEqual(own, [expected], line)
    assert.deepEqual([found.days[0].lifts.length, found.things, found.skipped], [2, [], []], line)
  }
  const cardio = readWeek('Среда\n20 минут на дорожке')
  assert.deepEqual(
    cardio.days.map((d) => [d.days, d.name, d.lifts.map((l) => [l.name, l.part, l.minutes])]),
    [[[2], 'Кардио', [['Беговая дорожка', 'cardio', 20]]]],
  )
  // The second time on the same machine is not lost.
  const twice = readWeek('Пн\n10 минут на дорожке\nПриседания 3x8\nБеговая дорожка 20 минут')
  assert.deepEqual(
    twice.days[0].lifts.map((l) => [l.name, l.minutes]),
    [
      ['Беговая дорожка', 10],
      ['Приседания', undefined],
      ['Беговая дорожка 2', 20],
    ],
  )
  assert.deepEqual([twice.things, twice.skipped], [[], []])
})

test('one training holds a warm-up, exercises for a time and cardio', () => {
  const { days, things, skipped } = readWeek(`Вторник: Кор
Разминка 10 минут
Планка 3x40 сек
Поза ворона 3 × 10–30 сек
Приседания 3x1 мин
Жим лёжа 4x8
Кардио 1,5 часа
Заминка 5 минут

Четверг: Ноги
Выпады 3x12
Кардио 15 минут`)
  assert.deepEqual(days[0].lifts, [
    { name: 'Разминка', sets: 1, reps: 1, part: 'warm', minutes: 10, volume: '10 мин' },
    { name: 'Планка', sets: 3, reps: 40, sec: true },
    { name: 'Поза ворона', sets: 3, reps: 10, sec: true, volume: '3 × 10–30 сек' },
    { name: 'Приседания', sets: 3, reps: 60, sec: true },
    { name: 'Жим лёжа', sets: 4, reps: 8 },
    { name: 'Кардио', sets: 1, reps: 1, part: 'cardio', minutes: 90, volume: '90 мин' },
    { name: 'Заминка', sets: 1, reps: 1, part: 'cool', minutes: 5, volume: '5 мин' },
  ])
  assert.deepEqual(days[1].lifts.at(-1), {
    name: 'Кардио',
    sets: 1,
    reps: 1,
    part: 'cardio',
    minutes: 15,
    volume: '15 мин',
  })
  assert.deepEqual([things, skipped], [[], []])
  assert.deepEqual(days[0].lifts.map(amount), [
    '10 мин',
    '3 × 40 сек',
    '3 × 10–30 сек',
    '3 × 1 мин',
    '4 × 8',
    '90 мин',
    '5 мин',
  ])
})

test('minutes without an exercise of the catalogue stay things to do', () => {
  for (const line of [
    'Бёрпи 5 минут',
    // Metres on a machine are not a time.
    'Гребля 500 м',
    // A cool-down above it does not swallow it.
    'Заминка 5 минут\nГребля 500 м',
  ]) {
    const found = readWeek('Пн: Ноги\nЖим ногами 3x12\n' + line)
    assert.equal(found.days[0].lifts.filter((lift) => !lift.part).length, 1, line)
    assert.deepEqual(found.things, [{ name: line.split('\n').at(-1), days: [0] }], line)
  }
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
          name: 'Разминка',
          sets: 1,
          reps: 1,
          part: 'warm',
          minutes: 5,
          volume: '5–7 мин',
          note: 'Суставная разминка',
        },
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
    { name: 'Беговая дорожка', sets: 1, reps: 1, part: 'cardio', minutes: 20, volume: '20 мин' },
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
  assert.deepEqual(all.week[1].lifts.map(said), [
    'Приседания 3×8',
    'cool: Растяжка, 10 мин',
    'cardio: Кардио, 15 мин',
  ])
  assert.equal('habits' in all, false)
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

const chats = [
  [
    'one training with everything on its own line',
    `Четверг: Ноги и ягодицы
Разминка: 5–10 минут на дорожке
1. Приседания 4x12
2. Ягодичный мост 4x15
Кардио: 20 минут ходьбы в гору
Заминка: растяжка 5 минут`,
    [
      [
        '3',
        'Ноги и ягодицы',
        [
          'warm: Разминка, 5–10 мин, На дорожке',
          'Приседания 4×12',
          'Ягодичный мост 4×15',
          'cardio: Кардио, 20 мин, Ходьба в гору',
          'cool: Заминка, 5 мин, Растяжка',
        ],
      ],
    ],
  ],
  [
    'bold headings with lists below them',
    `**Четверг — Ноги и ягодицы**

**Разминка (5–7 минут):**
- Ходьба на дорожке — 5 минут
- Вращения тазом, круги коленями

**Основная часть:**
- Приседания 4×12
- Ягодичный мост 4×15

**Кардио:**
- Эллипс — 20 минут

**Заминка:**
- Растяжка ног и ягодиц`,
    [
      [
        '3',
        'Ноги и ягодицы',
        [
          'warm: Разминка, 5–7 мин, Ходьба на дорожке — 5 минут. Вращения тазом, круги коленями',
          'Приседания 4×12',
          'Ягодичный мост 4×15',
          'cardio: Эллипс, 20 мин',
          'cool: Заминка, Растяжка ног и ягодиц',
        ],
      ],
    ],
  ],
  [
    'no weekday at all',
    `Тренировка: ноги и ягодицы
Разминка 10 минут
Приседания 3x12
Ягодичный мост 3x15
Кардио 20 минут`,
    [
      [
        '',
        'Ноги и ягодицы',
        ['warm: Разминка, 10 мин', 'Приседания 3×12', 'Ягодичный мост 3×15', 'cardio: Кардио, 20 мин'],
      ],
    ],
  ],
  [
    'bare words, and cardio under its own name',
    `Вторник: Ноги
Разминка
Приседания 3x8
Кардио

Четверг: Верх
Разминка
Жим лёжа 4x8
Бег 30 мин`,
    [
      ['1', 'Ноги', ['warm: Разминка', 'Приседания 3×8', 'cardio: Кардио']],
      ['3', 'Верх', ['warm: Разминка', 'Жим лёжа 4×8', 'cardio: Бег, 30 мин']],
    ],
  ],
  [
    'machines with one set of minutes',
    `Понедельник: Ноги
Велотренажёр 1x10 мин
Приседания 3x8
Бег на дорожке 1 подход 25 минут`,
    [
      [
        '0',
        'Ноги',
        ['cardio: Велотренажёр, 10 мин', 'Приседания 3×8', 'cardio: Бег на дорожке, 25 мин'],
      ],
    ],
  ],
  [
    'the squats after a blank line are not a part of the warm-up',
    `Вт: Ноги
Разминка:
- Ходьба 5 минут

Приседания 4x12
Жим ногами 3x10`,
    [['1', 'Ноги', ['warm: Разминка, 5 мин, Ходьба', 'Приседания 4×12', 'Жим ногами 3×10']]],
  ],
  [
    'not even without the blank line',
    `Вт: Ноги
Разминка:
- Ходьба 5 минут
- Приседания 4x12
- Жим ногами 3x10`,
    [['1', 'Ноги', ['warm: Разминка, 5 мин, Ходьба', 'Приседания 4×12', 'Жим ногами 3×10']]],
  ],
  [
    'warm-up sets stay in the note, the main part follows',
    `### Пятница: Верх

**Разминка (5–10 минут)**

- Велотренажёр — 5 минут
- Вращения плечами — 2×15
- Отжимания без веса 1×10

**Основная часть (40 минут)**

1. Жим лёжа — 4×8
2. Тяга верхнего блока — 3×10

**Кардио (15–20 минут)**

- Гребной тренажёр или эллипс

**Заминка**

- Растяжка груди 2×30 сек
- Растяжка спины 2×30 сек

Пей воду во время тренировки.`,
    [
      [
        '4',
        'Верх',
        [
          'warm: Разминка, 5–10 мин, Велотренажёр — 5 минут. Вращения плечами — 2×15. Отжимания без веса 1×10',
          'Жим лёжа 4×8',
          'Тяга верхнего блока 3×10',
          'cardio: Гребной тренажёр или эллипс, 15–20 мин',
          'cool: Заминка, Растяжка груди 2×30 сек. Растяжка спины 2×30 сек',
        ],
      ],
    ],
    { skipped: ['Пей воду во время тренировки.'] },
  ],
  [
    'a light day and steps are things',
    `Вт: Ноги
Приседания 3x8
Ср: лёгкий день, 10 минут мобильности
Пт: Верх
Жим лёжа 3x8
10 000 шагов`,
    [
      ['1', 'Ноги', ['Приседания 3×8']],
      ['4', 'Верх', ['Жим лёжа 3×8']],
    ],
    { things: ['4 10 000 шагов', '2 Лёгкий день, 10 минут мобильности'] },
  ],
  [
    'a rest day keeps its walk as a thing',
    `Вторник: Ноги
Приседания 3x8
Среда — отдых
Прогулка 30 минут
Растяжка 10 минут`,
    [['1', 'Ноги', ['Приседания 3×8']]],
    { things: ['2 Прогулка 30 минут', '2 Растяжка 10 минут'] },
  ],
  [
    'the time of a training and a pause are neither',
    `Вторник: Ноги
Время: 40 минут
Приседания 3x8
Отдых 2 минуты
Жим ногами 3x10
Длительность: 1 час`,
    [['1', 'Ноги', ['Приседания 3×8', 'Жим ногами 3×10']]],
    { skipped: ['Время: 40 минут', 'Длительность: 1 час'] },
  ],
  [
    'rows of a table',
    `| День | Упражнение | Подходы | Повторы |
|---|---|---|---|
| Вт | Разминка | 10 мин |
| | Приседания | 4 | 12 |
| | Кардио | 1 | 20 мин |
| Чт | Верх | Разминка | суставная гимнастика | 5 мин |
| | Жим лёжа | 4 | 8 |
| | Заминка | растяжка груди |`,
    [
      ['1', 'Ноги и ягодицы', ['warm: Разминка, 10 мин', 'Приседания 4×12', 'cardio: Кардио, 20 мин']],
      [
        '3',
        'Верх',
        ['warm: Разминка, 5 мин, Суставная гимнастика', 'Жим лёжа 4×8', 'cool: Заминка, Растяжка груди'],
      ],
    ],
  ],
  [
    'columns of a table',
    `| День | Разминка | Тренировка | Кардио |
|---|---|---|---|
| Вт | 10 мин | Ноги | 20 мин |
| Чт | 5–7 мин | Приседания 4x8, жим лёжа 3x10 | 15 мин |
| Ср | — | Отдых | — |`,
    [
      ['1', 'Ноги', ['warm: Разминка, 10 мин', 'cardio: Кардио, 20 мин']],
      [
        '3',
        'Ноги, ягодицы и грудь',
        ['warm: Разминка, 5–7 мин', 'Приседания 4×8', 'Жим лёжа 3×10', 'cardio: Кардио, 15 мин'],
      ],
    ],
  ],
  [
    'a cell with line breaks',
    `День	Группа	Упражнения
Вт	Ноги	Разминка 10 мин, Приседания 4x8, Выпады 3x12, Кардио 20 мин
Чт	Верх	Жим лёжа 4x8<br>Подтягивания 3x6<br>Кардио 15 мин`,
    [
      [
        '1',
        'Ноги',
        ['warm: Разминка, 10 мин', 'Приседания 4×8', 'Выпады 3×12', 'cardio: Кардио, 20 мин'],
      ],
      ['3', 'Верх', ['Жим лёжа 4×8', 'Подтягивания 3×6', 'cardio: Кардио, 15 мин']],
    ],
  ],
  [
    'one line for a day',
    `Вт: Разминка 10 мин, приседания 4x12, жим ногами 3x12, кардио 20 мин
Чт: Верх + кардио 15 минут
Жим лёжа 4x8
Сб: Кардио 40 минут (бег или велосипед)`,
    [
      [
        '1',
        'Ноги и ягодицы',
        ['warm: Разминка, 10 мин', 'Приседания 4×12', 'Жим ногами 3×12', 'cardio: Кардио, 20 мин'],
      ],
      ['3', 'Верх', ['Жим лёжа 4×8', 'cardio: Кардио, 15 мин']],
      ['5', 'Кардио', ['cardio: Кардио, 40 мин, Бег или велосипед']],
    ],
  ],
  [
    'English',
    `Tuesday: Legs
Warm-up: 5-10 min treadmill walk
Squats 4x12
Hip thrust 3x15
Cardio: 20 min incline walk
Cool-down: stretching 5 min

Thursday - Upper
Warm-up
- 5 min rowing
- Arm circles
Main workout:
- Bench press 4x8
Cool-down
- Chest stretch`,
    [
      [
        '1',
        'Legs',
        [
          'warm: Разминка, 5–10 мин, Treadmill walk',
          'Приседания 4×12',
          'Ягодичный мост 3×15',
          'cardio: Кардио, 20 мин, Incline walk',
          'cool: Заминка, 5 мин, Stretching',
        ],
      ],
      [
        '3',
        'Upper',
        [
          'warm: Разминка, 5 мин, 5 min rowing. Arm circles',
          'Жим лёжа 4×8',
          'cool: Заминка, Chest stretch',
        ],
      ],
    ],
  ],
  [
    'Kazakh',
    `Сейсенбі
Вторник: Аяқ
Бой жазу 10 минут
Отырып-тұру 3x12
Жүгіру 20 минут
Созылу 5 минут`,
    [
      [
        '1',
        'Аяқ',
        ['warm: Бой жазу, 10 мин', 'Отырып-тұру 3×12', 'cardio: Жүгіру, 20 мин', 'cool: Созылу, 5 мин'],
      ],
    ],
  ],
  [
    'a long answer with headings',
    `Вот тренировка на ноги и ягодицы 🍑

## Разминка (5–10 минут)
1. Ходьба на беговой дорожке — 5 минут
2. Круговые движения тазом — 10 раз в каждую сторону
3. Приседания без веса — 15 повторений

## Основная тренировка
1. **Приседания со штангой** — 4 × 10–12
Отдых: 90 секунд
2. **Румынская тяга** — 3 × 12
3. **Выпады с гантелями** — 3 × 12 на каждую ногу

## Кардио (по желанию)
- 15–20 минут на эллипсе, пульс 120–130 уд/мин

## Заминка (5 минут)
- Растяжка квадрицепсов
- Растяжка ягодиц

💧 Не забывай пить воду!`,
    [
      [
        '',
        'Ноги и ягодицы',
        [
          'warm: Разминка, 5–10 мин, Ходьба на беговой дорожке — 5 минут. Круговые движения тазом — 10 раз в каждую сторону. Приседания без веса — 15 повторений',
          'Приседания со штангой 4×10',
          'Румынская тяга 3×12',
          'Выпады с гантелями 3×12',
          'cardio: Кардио, 15–20 мин, По желанию. На эллипсе, пульс 120–130 уд/мин',
          'cool: Заминка, 5 мин, Растяжка квадрицепсов. Растяжка ягодиц',
        ],
      ],
    ],
    { skipped: ['Не забывай пить воду!'] },
  ],
  [
    'a numbered list',
    `Четверг: Ягодицы
1. Разминка: 10 минут беговая дорожка (темп 5–6 км/ч)
2. Ягодичный мост: 4 подхода по 12 повторений
3. Отведение ноги: 3 подхода по 15
4. Кардио: 25 минут, наклон 10%, скорость 5
5. Заминка: 5–7 минут растяжки`,
    [
      [
        '3',
        'Ягодицы',
        [
          'warm: Разминка, 10 мин, Беговая дорожка (темп 5–6 км/ч)',
          'Ягодичный мост 4×12',
          'Отведение ноги 3×15',
          'cardio: Кардио, 25 мин, Наклон 10%, скорость 5',
          'cool: Заминка, 5–7 мин, Растяжка',
        ],
      ],
    ],
  ],
  [
    'numbered days and a rule for all of them',
    `День 1 — Ноги
Разминка — 5 мин
Присед 4х10
Кардио — 15 мин

День 2 — Верх
Разминка — 5 мин
Жим 4х10
Кардио — 15 мин

Разминка перед каждой тренировкой обязательна.`,
    [
      ['', 'Ноги', ['warm: Разминка, 5 мин', 'Присед 4×10', 'cardio: Кардио, 15 мин']],
      ['', 'Верх', ['warm: Разминка, 5 мин', 'Жим 4×10', 'cardio: Кардио, 15 мин']],
    ],
    { skipped: ['Разминка перед каждой тренировкой обязательна.'] },
  ],
  [
    'details on the lines below',
    `Среда: Спина
Разминка 10 минут
Суставная гимнастика
Тяга 3x10
Кардио
20 минут в гору
пульс 130`,
    [
      [
        '2',
        'Спина',
        [
          'warm: Разминка, 10 мин, Суставная гимнастика',
          'Тяга 3×10',
          'cardio: Кардио, 20 мин, В гору. Пульс 130',
        ],
      ],
    ],
  ],
  [
    'a timetable first',
    `График:
- Вт: Ноги
- Чт: Кардио
- Сб: Верх

**Ноги**
Разминка 5 минут
Приседания 4x8
Кардио 10 минут

**Кардио**
- Бег 30 минут

**Верх**
Разминка 5 минут
Жим лёжа 4x8`,
    [
      ['1', 'Ноги', ['warm: Разминка, 5 мин', 'Приседания 4×8', 'cardio: Кардио, 10 мин']],
      ['3', 'Кардио', ['cardio: Бег, 30 мин']],
      ['5', 'Верх', ['warm: Разминка, 5 мин', 'Жим лёжа 4×8']],
    ],
  ],
  [
    'capital letters',
    `ВТОРНИК
РАЗМИНКА 10 МИНУТ
ПРИСЕДАНИЯ 3Х8
КАРДИО 20 МИНУТ`,
    [['1', 'Ноги и ягодицы', ['warm: Разминка, 10 мин', 'Приседания 3×8', 'cardio: Кардио, 20 мин']]],
  ],
]
for (const [title, text, days, { things = [], skipped = [] } = {}] of chats)
  test('warm-up and cardio from a chat: ' + title, () => {
    const found = readWeek(text)
    assert.deepEqual(short(found), days)
    assert.deepEqual(
      found.things.map((t) => t.days.join('+') + ' ' + t.name),
      things,
    )
    assert.deepEqual(found.skipped, skipped)
  })

test('a machine in minutes is not cut to a thousand seconds', () => {
  const [day] = readWeek('Пн: Ноги\nБег на дорожке 1 подход 25 минут\nПриседания 3x8').days
  assert.deepEqual(day.lifts[0], {
    name: 'Бег на дорожке',
    sets: 1,
    reps: 1,
    part: 'cardio',
    minutes: 25,
    volume: '25 мин',
  })
})

test('a thing of a rest day joins the same thing of the diary', () => {
  const goals = {
    week: assign(routine('full'), [1, 3, 5]),
    weekSince: monday,
    habits: [{ id: 'old', name: 'Растяжка 10 минут', days: [0], since: monday }],
  }
  const found = readWeek('Вт: Ноги\nПриседания 3x8\nСр: отдых\nРастяжка 10 минут\nПрогулка 30 минут')
  assert.deepEqual(weekFrom(goals, found, true, '2026-12-23', () => 'new').habits, [
    { id: 'old', name: 'Растяжка 10 минут', days: [0, 2], since: monday },
    { id: 'new', name: 'Прогулка 30 минут', days: [2], since: '2026-12-23' },
  ])
})

test('one training without a weekday joins the others instead of taking their day', () => {
  const read = (text) => readWeek(text).days
  const legs = read('Тренировка: ноги\nРазминка 10 минут\nПриседания 3x12')
  const back = read('Тренировка: спина\nТяга 3x10\nКардио 20 минут')
  const on = (days, goals) => spread(days, goals).map((d) => d.days)
  assert.deepEqual(on(legs, {}), [[0]])
  const first = weekFrom({}, { days: spread(legs, {}), things: [] }, true, monday)
  // The free day that is farthest from Monday.
  const [day] = on(back, first)
  assert.deepEqual(day, [3])
  const both = weekFrom(first, { days: spread(back, first), things: [] }, true, monday)
  assert.deepEqual(plannedDays(both), [0, 3])
  // The same training again takes its own days, a full week leaves the choice to the person.
  assert.deepEqual(on(legs, both), [[0]])
  assert.deepEqual(on(back, { week: Array(7).fill({ name: 'Йога', lifts: [] }) }), [[]])
})

test('the request for another AI asks for warm-up and cardio with minutes', () => {
  const text = askWeek({ goals: {}, items: [], date: monday, days: [], place: 'gym', wish: '' })
  const example = text.slice(text.indexOf('Вторник: '), text.indexOf('В строке упражнения'))
  const kinds = readWeek(example).days.flatMap((d) => d.lifts.map((l) => l.part))
  assert.ok(kinds.includes('warm') && kinds.includes('cardio'))
  assert.match(text, /отдельными строками с минутами/)
})

test('weekdays in Kazakh are read, with or without its own letters', () => {
  const on = (text) => readWeek(text).days.map((d) => [d.days, d.name])
  const text = `Дүйсенбі: Аяқ
Қыздыру 10 минут
Приседания 4x12

Сәрсенбі күні: Арқа
Тяга верхнего блока 3x12

ЖҰМА
Жим лёжа 4x8`
  assert.deepEqual(on(text), [
    [[0], 'Аяқ'],
    [[2], 'Арқа'],
    [[4], 'Грудь'],
  ])
  const names = [
    ['Дүйсенбі', 'дуйсенби', 'Дс'],
    ['Сейсенбі', 'сейсенби', 'Сс'],
    ['Сәрсенбі', 'сарсенби', 'Ср'],
    ['Бейсенбі', 'бейсенби', 'Бс'],
    ['Жұма', 'жума', 'Жм'],
    ['Сенбі', 'сенби', 'Сб'],
    ['Жексенбі', 'жексенби', 'Жс'],
  ]
  for (const [day, spellings] of names.entries())
    for (const name of spellings)
      assert.deepEqual(readWeek(name + ':\nПриседания 3x8').days[0].days, [day], name)
  assert.deepEqual(readWeek('Дс, Ср, Жм: Аяқ\nПриседания 3x8').days[0].days, [0, 2, 4])
  // A shortened "жим" is not a Friday.
  assert.deepEqual(
    readWeek('Понедельник: Верх\nЖм лёжа 3x8').days.map((d) => d.days),
    [[0]],
  )
  assert.equal(readWeek('Дүйсенбі: Аяқ\nПриседания 3x8\n\nСейсенбі: Демалыс').days.length, 1)
})

test('sets are read the way people write them to a friend', () => {
  const said = (text) =>
    readWeek(text).days.map(({ days, lifts }) => [
      days.join(),
      ...lifts.map(
        (l) =>
          l.part ??
          `${l.name} ${l.sets}x${l.reps}${l.sec ? 's' : ''}${l.volume ? ` (${l.volume})` : ''}`,
      ),
    ])
  for (const line of ['присед 4 по 12', 'присед 4 12', 'присед 4/12', 'присед 4 подхода по 12 раз'])
    assert.deepEqual(said('пн ноги\n' + line), [['0', 'Присед 4x12']], line)
  // Every set has its own number of repetitions.
  assert.deepEqual(
    said('Вт: Грудь\nЖим лёжа 12-10-8-6\nЖим гантелей 4x12/10/8/6\nСб: Спина\nСтановая тяга 5/5/5'),
    [
      ['1', 'Жим лёжа 4x12 (12–10–8–6)', 'Жим гантелей 4x12 (4 × 12/10/8/6)'],
      ['5', 'Становая тяга 3x5 (5/5/5)'],
    ],
  )
  // The speed of a movement and the weight of two dumbbells are no sets.
  const legs = said('Пт: Ноги\nПриседания 4x10, темп 3-1-2-0\nВыпады 3x12, гантели 2 по 12 кг')
  assert.deepEqual(
    legs[0].slice(1).map((l) => l.split(' ')[1]),
    ['4x10', '3x12'],
  )
  assert.deepEqual(said('Чт: интервалы 8x400 м'), [['3', 'Интервалы 8x400 (8 × 400 м)']])
})

test('a circuit gives its rounds to every exercise', () => {
  const said = (text) =>
    readWeek(text).days.map(({ days, lifts }) => [
      days.join(),
      ...lifts.map((l) => l.part ?? `${l.name} ${l.sets}x${l.reps}${l.sec ? 's' : ''}`),
    ])
  const list = 'Отжимания 15 раз\nПриседания 20 раз\nПланка 40 секунд'
  const three = ['Отжимания 3x15', 'Приседания 3x20', 'Планка 3x40s']
  assert.deepEqual(said('Пн, ср, пт: Дома\n3 круга:\n' + list), [['0,2,4', ...three]])
  assert.deepEqual(said('Вт: Дома\n' + list + '\nПовторить 3 раза'), [['1', ...three]])
  assert.deepEqual(said('Вт: 3 круга: ' + list.replaceAll('\n', ', ')), [['1', ...three]])
  assert.deepEqual(said('Ср: Дома\nРазминка 5 минут\n3 круга:\n- ' + list.replaceAll('\n', '\n- ')), [
    ['2', 'warm', ...three],
  ])
  // Without rounds it is one set, not three sets of ten.
  assert.deepEqual(said('Ср: Утро\nОтжимания 20 раз'), [['2', 'Отжимания 1x20']])
  // The next training does not inherit the rounds.
  assert.deepEqual(said('Вт: Дома\n3 круга:\n' + list + '\nЧт: Утро\nОтжимания 20 раз')[1], [
    '3',
    'Отжимания 1x20',
  ])
})

test('an easy run is a training and keeps its distance and time', () => {
  const { days, things } = readWeek(
    'Вторник: лёгкий бег 5 км, 30 минут\nСреда: лёгкая прогулка 40 минут',
  )
  assert.deepEqual(
    days.map(({ days, lifts }) => [days, lifts.map((l) => [l.part, l.name, l.minutes])]),
    [[[1], [['cardio', 'Лёгкий бег 5 км', 30]]]],
  )
  assert.deepEqual(
    things.map((t) => t.days),
    [[2]],
  )
})

test('a ladder gives every set its own repetitions', () => {
  const each = (text) => repsBySet(readWeek('Вт: Грудь\n' + text).days[0].lifts[0])
  assert.deepEqual(each('Жим лёжа 12-10-8'), [12, 10, 8])
  assert.deepEqual(each('Жим лёжа 4x12/10/8/6'), [12, 10, 8, 6])
  for (const text of ['Жим лёжа 3x8-10', 'Жим лёжа 2x8-10', 'Жим лёжа 3x8', 'Планка 3x40 сек'])
    assert.deepEqual(each(text), [], text)
})

test('every day, working days and a span of days', () => {
  const said = (text) => readWeek(text).days.map((d) => [d.days.join(''), d.name])
  const core = '\nПланка 3x40 сек'
  for (const every of ['Каждый день: Кор', 'Ежедневно — кор', 'Пн-вс: Кор', 'Every day: Кор'])
    assert.deepEqual(said(every + core), [['0123456', 'Кор']], every)
  for (const work of ['По будням: Кор', 'Пн–Пт: Кор'])
    assert.deepEqual(said(work + core), [['01234', 'Кор']], work)
  // Two trainings with two days each, and a day between that belongs to another training.
  const two = (a, b) => said(a + '\nЖим лёжа 3x8\n' + b + '\nПриседания 3x8')
  assert.deepEqual(two('Пн-Чт: Верх', 'Вт-Пт: Низ'), [
    ['03', 'Верх'],
    ['14', 'Низ'],
  ])
  assert.deepEqual(two('Пн-Пт: Верх', 'Ср: Низ'), [
    ['04', 'Верх'],
    ['2', 'Низ'],
  ])
  assert.deepEqual(two('Вт: Верх', 'Каждый день: Ноги'), [
    ['1', 'Верх'],
    ['023456', 'Ноги'],
  ])
  // Advice for every day is no training.
  const { days, things, skipped } = readWeek(
    'Вт: Ноги\nПриседания 3x8\nКаждый день: прогулка 30 минут\nЕжедневно: пей больше воды',
  )
  assert.equal(days.length, 1)
  assert.deepEqual(things, [{ name: 'Прогулка 30 минут', days: [0, 1, 2, 3, 4, 5, 6] }])
  assert.deepEqual(skipped, ['пей больше воды'])
})

test('a training of an evening goes on until four in the morning', () => {
  const at = (time) => new Date('2026-12-24T' + time)
  assert.equal(goesOn('2026-12-24', at('00:10:00')), true)
  assert.equal(goesOn('2026-12-23', at('00:10:00')), true)
  assert.equal(goesOn('2026-12-23', at('03:59:00')), true)
  assert.equal(goesOn('2026-12-23', at('04:00:00')), false)
  assert.equal(goesOn('2026-12-22', at('00:10:00')), false)
  assert.equal(goesOn('2026-12-25', at('23:50:00')), false)
  // Over the end of a year.
  assert.equal(goesOn('2026-12-31', new Date('2027-01-01T01:00:00')), true)
})
