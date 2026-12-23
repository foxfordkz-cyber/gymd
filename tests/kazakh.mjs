import assert from 'node:assert/strict'
import { test } from 'node:test'
import { catalog, findExercise } from '../src/catalog.js'
import { counts } from '../src/kazakh.js'
import { inDiaryWords } from '../src/kazakhPlan.js'
import words from '../src/kk.js'
import { calendar } from '../src/kkDates.js'
import { joinThings, kindOf, partOfEntry } from '../src/parts.js'
import { amount, dayNames, routines, shortDays } from '../src/schedule.js'
import { translator } from '../src/translate.js'
import { askWeek, readWeek, weekFrom } from '../src/weekText.js'

const say = translator({ ...calendar, ...words })
// The screens put a hard space between a number and its unit.
const shown = (text) => say(text).replaceAll('\u00a0', ' ')
const read = (text) => inDiaryWords(readWeek(text))
const line = (lift) => `${lift.name} ${amount(lift)}`
const saved = (found) => weekFrom({}, found, false, '2026-12-24', () => 'id').week ?? []
const stored = (text) =>
  saved(read(text)).flatMap((day, i) =>
    day
      ? [
          [
            i,
            day.name,
            ...day.lifts.map((l) => `${l.name} ${l.part ? l.minutes : l.sets + 'x' + l.reps}`),
          ],
        ]
      : [],
  )

test('a plan in Kazakh is stored under the names of the catalogue', () => {
  const plan = `Дүйсенбі: Аяқ және бөксе
Қыздыру 10 минут
Отырып-тұру 4 рет 12-ден
Аяқ жимі 3 жиын 15 қайталау
Жүгіру 20 минут
Созылу 5 минут`
  const week = [
    [0, 'Ноги и ягодицы', 'Разминка 10', 'Приседания 4x12', 'Жим ногами 3x15', 'Бег 20', 'Заминка 5'],
  ]
  assert.deepEqual(stored(plan), week)
  // The same plan typed without the Kazakh letters.
  const plain = { ү: 'у', ұ: 'у', і: 'и', қ: 'к', ө: 'о', ғ: 'г', ә: 'а', ң: 'н' }
  assert.deepEqual(stored(plan.replace(/[үұіқөғәң]/g, (letter) => plain[letter])), week)
})

// A person copies what the screen shows, and the request to an AI lists the same names.
test('every exercise that the site shows in Kazakh is found again by that name', () => {
  for (const { id, name } of catalog) {
    assert.equal(findExercise(shown(name))?.id, id, shown(name))
    const [lift] = read(`Дүйсенбі: Аяқ\n${shown(name)} 3x12`).days[0].lifts
    assert.equal(lift.name, name, shown(name))
  }
  // Names beside the catalogue: the coach offers them, the reader makes them.
  for (const name of [
    'Австралийские подтягивания',
    'Обратные отжимания',
    'Стойка у стены',
    'Приседания без веса',
    'Выпады без веса',
    'Ягодичный мост без веса',
    'Подъёмы на носки без веса',
    'Приседания на одной ноге',
    'Подъёмы на носки на одной ноге',
  ])
    assert.equal(read(`Дүйсенбі: Аяқ\n${shown(name)} 3x12`).days[0].lifts[0].name, name, shown(name))
})

test('every part that the site shows in Kazakh is found again by that name', () => {
  for (const name of [
    'Разминка',
    'Суставная разминка',
    'Кардио',
    'Заминка',
    'Бег',
    'Ходьба',
    'Плавание',
    'Велосипед',
    'Скакалка',
    'Беговая дорожка',
    'Велотренажёр',
    'Гребной тренажёр',
    'Эллипсоид',
  ]) {
    assert.equal(kindOf(shown(name)), kindOf(name), shown(name))
    const { lifts } = read(`Дүйсенбі: Аяқ\nОтырып-тұру 3x8\n${shown(name)} 20 минут`).days[0]
    assert.equal(lifts.find((l) => l.part)?.name, name, shown(name))
  }
})

test('every training that the site shows in Kazakh is found again by that name', () => {
  const given = routines.flatMap((routine) => [routine.name, ...routine.days.map((day) => day.name)])
  const others = ['Тренировка', 'Полная тренировка', 'Силовая тренировка', 'Кардио', 'Футбол', 'Бассейн']
  const groups = ['Грудь', 'Спина', 'Плечи', 'Руки', 'Бицепс', 'Трицепс', 'Ноги', 'Ягодицы', 'Пресс']
  for (const name of [
    ...given,
    ...others,
    ...groups,
    'Йога',
    'Ходьба',
    'Бег',
    'Кор',
    'Спина, бицепс и пресс',
  ])
    assert.equal(
      read(`${shown('Среда')}: ${shown(name)}\nПланка 3x40 сек`).days[0].name,
      name,
      shown(name),
    )
})

test('a week copied from the Kazakh screen is the same week again', () => {
  for (const { id, days } of routines) {
    const week = days.map((day, i) => ({ ...day, days: [i] }))
    for (const names of [dayNames, shortDays]) {
      const text = week.map((day) =>
        [
          `${shown(names[day.days[0]])}: ${shown(day.name)}`,
          ...day.lifts.map((l) => shown(line(l))),
        ].join('\n'),
      )
      const found = read(text.join('\n\n'))
      assert.deepEqual(found.skipped, [], id)
      assert.deepEqual(
        found.days.map((day) => [day.days, day.name, day.lifts.map(line)]),
        week.map((day) => [day.days, day.name, day.lifts.map(line)]),
      )
    }
  }
})

test('the request shown in Kazakh asks for a plan that the site understands', () => {
  const goals = { week: Array(7).fill(null) }
  const ask = { goals, items: [], date: '2026-12-24', days: [1, 3], place: 'gym', wish: '' }
  const example = (text) => text.split('\n\n').slice(3, 5).join('\n\n')
  globalThis.untranslated = new Set()
  const [russian, kazakh] = [askWeek(ask), shown(askWeek(ask))].map(example)
  const left = [...globalThis.untranslated]
  delete globalThis.untranslated
  assert.deepEqual(left, [])
  assert.match(kazakh, /Сейсенбі: Аяқ\nҚыздыру 10 минут\nОтырып-тұру 3x8/)
  assert.deepEqual(read(kazakh), read(russian))
})

// Claude writes names of the list in Russian and the rest in Kazakh, see inKazakh in server/ai.js.
test('a plan that Claude wrote in Kazakh is read in one language by everybody', () => {
  const lift = (name, sets, reps, more) => ({ name, sets, reps, ...more })
  const found = inDiaryWords(
    joinThings({
      days: [
        {
          days: [1],
          name: 'Ноги и ягодицы',
          lifts: [
            lift('Приседания', 4, 8, { note: 'Демалыс 90 секунд' }),
            lift('Болгарские выпады', 3, 10, { volume: '3 × 10–12 әр аяққа' }),
            lift('Планка', 3, 40, { sec: true, volume: '3 × шаршағанша' }),
            // Not in the list, so it came in Kazakh.
            lift('Гантельмен отырып-тұру', 3, 12),
          ],
        },
      ],
      things: [
        { name: 'Қыздыру 10 минут', days: [1] },
        { name: 'Жеңіл созылу 5 минут', days: [1, 6] },
        { name: 'Жаяу жүру 30 минут', days: [3] },
        { name: '30 минут серуендеу', days: [5] },
        { name: '8000 қадам', days: [0] },
      ],
      note: 'Тізең ауырса, салмақты азайт.',
    }),
  )
  assert.deepEqual(found.days, [
    {
      days: [1],
      name: 'Ноги и ягодицы',
      lifts: [
        { name: 'Разминка', sets: 1, reps: 1, part: 'warm', minutes: 10, volume: '10 мин' },
        lift('Приседания', 4, 8, { note: 'Отдых 90 сек' }),
        lift('Болгарские выпады', 3, 10, { volume: '3 × 10–12 на ногу' }),
        lift('Планка', 3, 40, { sec: true, volume: '3 × до отказа' }),
        lift('Приседания 2', 3, 12, { note: 'Гантельмен отырып-тұру' }),
        {
          ...{ name: 'Заминка', sets: 1, reps: 1, part: 'cool', minutes: 5, volume: '5 мин' },
          note: 'Жеңіл созылу',
        },
      ],
    },
  ])
  assert.deepEqual(found.things, [
    { name: 'Жеңіл созылу 5 минут', days: [6] },
    { name: 'Ходьба 30 мин', days: [3, 5] },
    { name: '8000 шагов', days: [0] },
  ])
  // What is stored in Russian has a Kazakh text, so a Kazakh screen shows no Russian.
  globalThis.untranslated = new Set()
  const texts = found.days.flatMap((day) => [
    day.name,
    ...day.lifts.flatMap((l) => [
      l.name,
      amount(l),
      ...(/[әғқңөұүһі]/i.test(l.note) ? [] : [l.note ?? '']),
    ]),
  ])
  const things = found.things.slice(1).map((thing) => thing.name)
  const kazakh = [...texts, ...things].map(shown)
  const left = [...globalThis.untranslated]
  delete globalThis.untranslated
  assert.deepEqual(left, [])
  assert.ok(kazakh.includes('3 × 10–12 әр аяққа') && kazakh.includes('Демалыс 90 сек'))
})

// A new entry like «{} на одной ноге» would take a piece out of a longer name.
test('the name of an exercise stays whole inside a sentence', () => {
  for (const { name } of catalog) {
    assert.equal(say('Как обычно, ' + name), `Әдеттегідей, ${say(name)}`)
    assert.equal(say(`${name}, ${name}`), `${say(name)}, ${say(name)}`)
  }
})

test('things for many days get the same days as in a Russian plan', () => {
  const things = (plan, line) => read(plan + '\n\n' + line).things
  for (const [kazakh, russian, days] of [
    ['Күн сайын: созылу 10 минут', 'Каждый день: растяжка 10 минут', [0, 1, 2, 3, 4, 5, 6]],
    ['Күнде: созылу 10 минут', 'Ежедневно: растяжка 10 минут', [0, 1, 2, 3, 4, 5, 6]],
    ['Жұмыс күндері: созылу 10 минут', 'По будням: растяжка 10 минут', [0, 1, 2, 3, 4]],
    ['Демалыс күндері: созылу 10 минут', 'Выходные: растяжка 10 минут', [5, 6]],
  ]) {
    assert.deepEqual(things('Сейсенбі: Аяқ\nОтырып-тұру 3x8', kazakh), [
      { name: 'Растяжка 10 мин', days },
    ])
    assert.deepEqual(things('Вторник: Ноги\nПриседания 3x8', russian), [
      { name: 'Растяжка 10 минут', days },
    ])
  }
})

test('a Russian plan and the own words of a person stay letter by letter', () => {
  const text = `Вторник: Верх тела
Жим гантелей сидя 3x10 на каждую руку
Моя тяга 3x12, отдых 60 сек
Велосипед 20 минут

Среда: Йога 1 час`
  assert.deepEqual(read(text), readWeek(text))
  const own = 'Дүйсенбі: Менің күнім\nАрқан тарту 3x12'
  assert.deepEqual(read(own), readWeek(own))
})

test('sets and repetitions in Kazakh', () => {
  for (const [line, short] of [
    ['4 рет 12-ден', '4×12'],
    ['4 рет 12', '4×12'],
    ['15-тен 3 рет', '3×15'],
    ['12 қайталаудан 3 жиын', '3×12 повт'],
    ['3 жиын 40 секундтан', '3×40 сек'],
    ['3 жиын, әр аяққа 10 рет', '3×10 повт әр аяққа'],
    ['3 рет жарты минут', '3×30 сек'],
    // The week and a pause are no sets, and Russian lines stay as they are.
    ['аптасына 3 рет 45 минуттан', 'аптасына 3 рет 45 минуттан'],
    ['3 жиын 60 секунд демалыс', '3 жиын 60 секунд демалыс'],
    ['3 подхода по 12 повторений', '3 подхода по 12 повторений'],
  ])
    assert.equal(counts(line), short, line)
})

test('records that already hold Kazakh names are recognised', () => {
  for (const [name, id] of [
    ['Отырып-тұру', 'squat'],
    ['Отырып туру', 'squat'],
    ['Жатып жим', 'bench'],
    ['Планкада жүгіру', 'climber'],
    ['Іш жаттығулары', 'crunch'],
  ])
    assert.equal(findExercise(name)?.id, id, name)
  for (const [name, kind] of [
    ['Қыздыру', 'warm'],
    ['Созылу', 'cool'],
    ['Жүгіру', 'cardio'],
  ])
    assert.equal(partOfEntry({ name }), kind, name)
})
