import assert from 'node:assert/strict'
import test from 'node:test'
import { findExercise } from '../src/catalog.js'
import { inDiaryWords } from '../src/kazakhPlan.js'
import { exercise } from '../src/lifting.js'
import { readWeek } from '../src/weekText.js'
import { aside } from './plans/aside.mjs'
import { score } from './plans/score.mjs'
import { shown } from './plans/shown.mjs'

const modules = { readWeek, inDiaryWords, findExercise, exercise }
const lifts = (text) =>
  readWeek(text).days.map((d) => d.lifts.map((l) => [l.name, l.sets, l.reps, l.volume, l.note]))

for (const plan of shown)
  test('a pasted plan is read as a person reads it: ' + plan.id, () =>
    assert.deepEqual(score([plan], modules).wrong, []),
  )

test('two hundred kilobytes of anything are read in less than a second', () => {
  const units = [
    ...[
      '1',
      ' ',
      '1 ',
      '1-',
      '1x',
      '1,',
      '1/',
      '1:30 ',
      'х',
      'а',
      'a',
      'б, ',
      '- ',
      '(',
      '()',
      '<',
      '|',
      '\t',
    ],
    ...[
      '1 мин ',
      'жим 3x8, ',
      'жим 3x8 + ',
      'пн, ',
      'әр аяққа ',
      'круг ',
      'подходы: 3, ',
      'https://a ',
      'белк',
    ],
  ]
  const lines = [
    ...[
      '\n',
      '1\n',
      'пн\n',
      'День 1: ноги\n',
      'жим 3x8\n',
      'разминка:\n- бег\n',
      'Кардио\n',
      '5 минут бег\n',
    ],
    ...['| Упражнение | Подходы |\n| жим | 3 |\n', '- жим\nПодходы: 3\n', 'Суперсет (3 подхода):\n'],
  ]
  const texts = [
    ...units.map((unit) => 'Вторник: Ноги\nПриседания ' + unit.repeat(200000 / unit.length)),
    // The same in lines of the longest length that is read.
    ...units.map((unit) => ('Жим ' + unit.repeat(990 / unit.length) + '\n').repeat(200)),
    ...lines.map((line) => line.repeat(200000 / line.length)),
  ]
  inDiaryWords(readWeek(shown[0].text))
  for (const text of texts) {
    const start = performance.now()
    const found = inDiaryWords(readWeek(text))
    const took = performance.now() - start
    assert.ok(took < 1000, `${Math.round(took)} ms for ${JSON.stringify(text.slice(0, 60))}`)
    if (text.length > 20000) assert.equal(found.whole, false)
  }
})

test('a line that is too long or holds an endless number is shown and the rest is read', () => {
  const found = readWeek(
    `Вторник: Ноги\nПриседания 3x8\n${'9'.repeat(5000)}\nВидео 1234567890\n${'слово '.repeat(300)}\nВыпады 3x10`,
  )
  assert.deepEqual(
    found.days[0].lifts.map((l) => l.name),
    ['Приседания', 'Выпады'],
  )
  assert.equal(found.skipped.length, 3)
  assert.ok(found.skipped.every((line) => line.length <= 201))
  assert.equal(found.whole, true)
})

test('only the beginning of a text without an end is read, and it says so', () => {
  const found = readWeek('Вторник: Ноги\nПриседания 3x8\n' + 'Держи спину ровно.\n'.repeat(3000))
  assert.equal(found.whole, false)
  assert.equal(found.days[0].lifts[0].name, 'Приседания')
})

test('the link to a video is no number of the plan', () => {
  const found = readWeek(
    'Вторник: Ноги\nПриседания 3x8 https://example.com/watch/1234567890\nВыпады 3x10',
  )
  assert.equal(found.days[0].lifts.length, 2)
  assert.deepEqual(found.skipped, ['https://example.com/watch/1234567890'])
})

test('the head of a table says what its numbers mean', () => {
  const [[bench, pull]] = lifts(`Вторник
| № | Упражнение | Вес | Подходы | Повторения | Отдых |
|---|---|---|---|---|---|
| 1 | Жим лёжа | 60 кг | 4 | 8 | 2 мин |
| 2 | Подтягивания | — | 3 | до отказа | 90 сек |`)
  assert.deepEqual(bench, ['Жим лёжа', 4, 8, '4 × 8, 60 кг', 'Отдых 2 мин'])
  assert.deepEqual([pull[1], pull[4]], [3, 'Отдых 90 сек'])
  assert.match(pull[3], /до отказа/)
})

test('a number without a unit is never taken for a weight', () => {
  const [[bench]] = lifts('Вторник\nУпражнение\tПодходы\tПовторения\tВес\nЖим лёжа\t4\t8\t60')
  assert.deepEqual(bench, ['Жим лёжа', 4, 8, undefined, 'Вес 60'])
})

test('weekdays above numbered days go to them in their order', () => {
  const found = readWeek(`План на Пн/Ср/Пт
День 1: Ноги
Приседания 3x8
День 2: Верх
Жим лёжа 3x8
День 3: Спина
Подтягивания 3x8`)
  assert.deepEqual(
    found.days.map((d) => [d.days.join(), d.name]),
    [
      ['0', 'Ноги'],
      ['2', 'Верх'],
      ['4', 'Спина'],
    ],
  )
})

test('advice with numbers does not become a second exercise', () => {
  const [day] = lifts('Вторник\nЖим лёжа 4x8, последние 2 подхода до отказа')
  assert.equal(day.length, 1)
  assert.match(day[0][4], /последние 2 подхода до отказа/)
})

test('words around the plan are kept', () => {
  const found = readWeek('Вот твой план!\nПей 2 литра воды.\nВторник: Ноги\nПриседания 3x8')
  assert.deepEqual(found.unread, ['Вот твой план!', 'Пей 2 литра воды.'])
})

test('the weekday of a numbered day may stand in brackets behind its name', () => {
  const found = readWeek('## День 1: Спина (Вторник)\nТяга 3x8\n## Day 2: Legs (Thu/Sat)\nSquat 3x8')
  assert.deepEqual(
    found.days.map((d) => [d.days.join(), d.name]),
    [
      ['1', 'Спина'],
      ['3,5', 'Legs'],
    ],
  )
})

test('the rest in a sentence behind the amount goes into the note', () => {
  const [day] = lifts(
    'Вторник\nВыпады: 3 подхода по 12 повторений. Отдых: 90 секунд.\nПланка: 3 подхода по 20 секунд. Отдых: 45 секунд.',
  )
  assert.deepEqual(day, [
    ['Выпады', 3, 12, undefined, 'Отдых: 90 секунд'],
    ['Планка', 3, 20, undefined, 'Отдых: 45 секунд'],
  ])
})

test('advice below the last day of rest is kept', () => {
  const found = readWeek('Вторник: Ноги\nПриседания 3x8\n\nСреда: отдых\n\nСовет: спи дольше.')
  assert.deepEqual([...found.unread, ...found.skipped], ['Совет: спи дольше.'])
})

test('sets to failure keep their number and their words', () => {
  const [day] = lifts(
    'Tuesday\nDips - 4 sets to failure\nБрусья 2 подхода до упора\nПодтягивания 5*макс',
  )
  assert.deepEqual(
    day.map((l) => l[1]),
    [4, 2, 5],
  )
  for (const [, , , volume] of day) assert.match(volume, /failure|упора|макс/)
})

// 300 of 345 values were right at the first look, before the faults found there were repaired too.
test('the ten plans that were kept aside are read no worse than before', () => {
  const { wrong } = score(aside, modules)
  assert.ok(wrong.length <= 2, wrong.join('\n'))
})

test('a schedule with a day of rest at its end leaves the exercises below to the training', () => {
  const plan = (mark) => `График на неделю
${mark}Вт, Чт, Сб: полная тренировка (~50 минут)
${mark}Ср, Пт: лёгкий день (10 минут мобильности)
${mark}Вс: полный отдых
1. Разминка
${mark}Суставная разминка — 5 мин
2. Верх тела
${mark}Отжимания — 3 × 10–15 повт. | отдых 60 сек. Держи спину ровно.
3. Низ тела
${mark}Болгарские выпады — 3 × 8–12 на ногу | отдых 90 сек`
  const intro = 'Вот твой план. Сегодня четверг, день полной тренировки.\n'
  for (const text of [
    plan(' * '),
    plan('- '),
    plan(''),
    plan('- ').toUpperCase(),
    intro + plan(' * '),
  ]) {
    const { days, things } = readWeek(text)
    assert.deepEqual(
      days.map((d) => [d.days, d.lifts.length]),
      [[[1, 3, 5], 3]],
      text,
    )
    assert.deepEqual(
      things.map((t) => t.days),
      [[2, 4]],
    )
  }
})
