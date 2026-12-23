import assert from 'node:assert/strict'
import { test } from 'node:test'
import { findExercise } from '../src/catalog.js'
import { counts } from '../src/kazakh.js'
import { partOfEntry } from '../src/parts.js'
import { readWeek, weekFrom } from '../src/weekText.js'

const stored = (text) => {
  const { week } = weekFrom({}, readWeek(text), false, '2026-12-24', () => 'id')
  return (week ?? []).flatMap((day, i) =>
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
}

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

test('sets and repetitions in Kazakh', () => {
  for (const [line, short] of [
    ['4 рет 12-ден', '4×12'],
    ['4 рет 12', '4×12'],
    ['15-тен 3 рет', '3×15'],
    ['12 қайталаудан 3 жиын', '3×12'],
    ['3 жиын 40 секундтан', '3×40 сек'],
    ['3 жиын, әр аяққа 10 рет', '3×10 әр аяққа'],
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
  ])
    assert.equal(findExercise(name)?.id, id, name)
  for (const [name, kind] of [
    ['Қыздыру', 'warm'],
    ['Созылу', 'cool'],
    ['Жүгіру', 'cardio'],
  ])
    assert.equal(partOfEntry({ name }), kind, name)
})
