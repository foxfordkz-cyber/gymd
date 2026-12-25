// Warm-up sets, supersets and how many more repetitions were possible: from the pasted plan to the record.
import test from 'node:test'
import assert from 'node:assert/strict'
import { leftOf, setMark, stepLeft, tapMark, withMarks, workingSets } from '../src/feel.js'
import { newRecord, openWork, trained } from '../src/gym.js'
import { strengthProgress, strengthSummary, targets } from '../src/lifting.js'
import { inTurn, nextTurn, tidyPairs, tie, tied } from '../src/pairs.js'
import { askedLeft, askedWarm, otherWords } from '../src/planWords.js'
import { askWeek, readWeek, weekFrom } from '../src/weekText.js'
import { entryData, goals as checkGoals } from '../server/shared.js'

const today = '2026-12-23'
const set = (kg, reps, more) => ({ kg, reps, done: true, ...more })
const warm = (kg, reps) => set(kg, reps, { warm: true })
const bench = (date, ...setsData) => ({ id: date, date, type: 'workouts', name: 'Жим лёжа', setsData })
const lifts = (text) => readWeek(text).days.flatMap((day) => day.lifts)

test('a warm-up set is no record, no volume and no target of the next training', () => {
  const plain = [set(60, 8), set(60, 8)]
  // More kilograms than any working set and more repetitions than any of them.
  const all = [warm(80, 5), warm(20, 30), ...plain]
  assert.deepEqual(strengthSummary(all), strengthSummary(plain))
  const before = [bench('2026-12-16', set(60, 8))]
  assert.equal(newRecord(before, today, 'Жим лёжа', all, 0), null)
  assert.equal(newRecord(before, today, 'Жим лёжа', all, 1), null)
  const one = strengthProgress([bench('2026-12-20', ...all)], 'Жим лёжа')
  assert.deepEqual(one, strengthProgress([bench('2026-12-20', ...plain)], 'Жим лёжа'))
  assert.deepEqual(
    targets([bench('2026-12-20', ...all)], today, 'Жим лёжа', 2),
    targets([bench('2026-12-20', ...plain)], today, 'Жим лёжа', 2),
  )
})

test('only warm-up sets are no training yet, and one that was left out keeps nothing open', () => {
  assert.equal(trained(bench(today, warm(20, 10), { kg: 60, reps: 8, done: false })), false)
  const skipped = { ...warm(20, 10), done: false }
  assert.equal(openWork([bench(today, skipped, set(60, 8))], ['Жим лёжа']).open, undefined)
  assert.equal(openWork([bench(today, warm(20, 10), { ...set(60, 8), done: false })], []).open.id, today)
})

test('how many more were possible is a finer word for the mark, never another one', () => {
  const easy = set(60, 8, { feel: 'easy' })
  assert.equal(leftOf(easy), null)
  // The first step says a number inside of the mark, the next ones go on into the neighbour.
  let now = set(60, 8, { feel: 'right' })
  const way = [1, 1, 1, -1, -1, -1, -1, -1].map((step) => {
    now = stepLeft(now, step)
    return [now.left, now.feel]
  })
  assert.deepEqual(way, [
    [3, 'right'],
    [4, 'easy'],
    [5, 'easy'],
    [4, 'easy'],
    [3, 'right'],
    [2, 'right'],
    [1, 'hard'],
    [0, 'hard'],
  ])
  assert.equal(stepLeft(now, -1).left, 0)
  // A number that does not belong to the mark is no answer.
  assert.equal(leftOf({ ...easy, left: 1 }), null)
  // Another mark takes the number of the old one away.
  assert.equal(tapMark({ ...easy, left: 5 }, 'hard', 8).left, null)
  assert.equal(setMark({ ...easy, warm: true }), null)
})

test('the server keeps warm-up sets and the reserve and refuses what cannot be true', () => {
  const send = (...setsData) => entryData({ type: 'workouts', date: today, name: 'Жим лёжа', setsData })
  const kept = [warm(20, 10), set(60, 8, { feel: 'right', left: 2 }), set(60, 8)]
  const saved = send(...kept)
  assert.deepEqual(saved.setsData, kept)
  assert.deepEqual([saved.sets, saved.kg, saved.reps], [2, 60, 8])
  // `false` and `null` are "no" and leave the text of the record as it always was.
  assert.deepEqual(send(set(60, 8, { warm: false, left: null })).setsData, [set(60, 8)])
  for (const wrong of [
    { warm: 'yes' },
    { warm: true, feel: 'easy' },
    { left: 2 },
    { feel: 'hard', left: 5 },
    { feel: 'easy', left: 11 },
    { feel: 'right', left: 2.5 },
  ])
    assert.throws(() => send(set(60, 8, wrong)), undefined, JSON.stringify(wrong))
})

test('a page from before the warm-up sets does not lose them', () => {
  const before = [warm(20, 10), set(60, 8, { feel: 'right', left: 2 })]
  const old = [set(20, 10), set(60, 8)]
  assert.deepEqual(workingSets({ setsData: withMarks(old, before) }).length, 1)
  assert.equal(withMarks(old, before)[1].left, 2)
  // The number of repetitions may have changed, a mark that is not true any more takes the reserve along.
  assert.equal(leftOf(withMarks([old[0], { ...old[1], feel: 'hard' }], before)[1]), null)
  // The new page says it for every set.
  const said = [set(20, 10, { warm: false }), set(60, 8, { feel: null, left: null })]
  assert.deepEqual(withMarks(said, before), said)
})

const PLANS = {
  'one line with a plus': [
    'Понедельник: Руки\nСуперсет 1: Подъём штанги на бицепс 3x12 + Французский жим 3x12\nМолотки 3x12',
    [1, 1, undefined],
  ],
  'a heading with the sets': [
    'Понедельник: Плечи\nСуперсет (3 подхода):\n- Махи гантелями в стороны 15 раз\n- Тяга к лицу 15 раз\nСкручивания 3x15',
    [1, 1, undefined],
  ],
  'letters with numbers': [
    'Среда: Верх\nA1. Жим лёжа 4x8\nA2. Тяга штанги в наклоне 4x8\nB1. Жим гантелей на наклонной 3x10\nB2. Тяга верхнего блока 3x10\nC. Планка 3x40 сек',
    [1, 1, 2, 2, undefined],
  ],
  English: [
    'Monday: Push\nBench press 4x8\nSuperset: Lateral raise 3x15 + Triceps pushdown 3x12',
    [undefined, 1, 1],
  ],
  Kazakh: [
    'Дүйсенбі: Қол\nСуперсет: Жатып жим 3x12 + Отжимания 3x12\nПланка 3x40 сек',
    [1, 1, undefined],
  ],
  'no superset at all': ['Среда: Верх\n1. Жим лёжа 4x8\n2. Приседания 4x8', [undefined, undefined]],
}
for (const [name, [text, pairs]] of Object.entries(PLANS))
  test('a superset of a pasted plan stays one: ' + name, () => {
    const found = lifts(text)
    assert.deepEqual(
      found.map((lift) => lift.pair),
      pairs,
      JSON.stringify(found),
    )
    // The names and the sets are the same as without the words around them.
    for (const lift of found) assert.ok(lift.sets >= 3 && lift.reps >= 8, JSON.stringify(lift))
  })

test('the reserve and the warm-up sets stay in the note, and the set screen understands them', () => {
  const [press, legs, squats] = lifts(
    'Вторник: Ноги\nЖим лёжа 4x8, запас 2, 2 разминочных подхода\nЖим ногами 3x12, оставляй 1-2 повтора в запасе\nПриседания 4x6 RPE 8\n',
  )
  assert.deepEqual([press.sets, press.reps], [4, 8])
  assert.deepEqual([askedLeft(press), askedWarm(press)], [[2, 2], 2])
  assert.deepEqual([askedLeft(legs), askedWarm(legs)], [[1, 2], 0])
  assert.deepEqual(askedLeft(squats), [2, 2])
})

test('what a plan may say about the reserve and about warm-up sets', () => {
  const left = (note) => askedLeft({ note })
  for (const [note, range] of [
    ['RIR 2', [2, 2]],
    ['1-2 RIR', [1, 2]],
    ['RPE 7-8', [2, 3]],
    ['RPE 8.5', [2, 2]],
    ['до отказа, RPE 10', [0, 0]],
    ['2 reps in reserve', [2, 2]],
    ['қорда 2 рет', [2, 2]],
    ['отдых 2 мин', null],
    ['запас 5 кг', null],
    ['запас времени 10 мин', null],
    [undefined, null],
  ])
    assert.deepEqual(left(note), range, note)
  const sets = (note) => askedWarm({ note })
  for (const [note, count] of [
    ['2 разминочных подхода', 2],
    ['разминочные подходы: 3', 3],
    ['2 warm-up sets', 2],
    ['разминочный подход с пустым грифом', 1],
    ['разомнись как следует', 0],
    [undefined, 0],
  ])
    assert.equal(sets(note), count, note)
})

test('the note says once more only what the screen does not say itself', () => {
  for (const [note, left] of [
    ['запас 1–2, 2 разминочных подхода', ''],
    ['RIR 2. Отдых 2 мин после суперсета', 'Отдых 2 мин после суперсета'],
    ['отдых 90 сек, RPE 8', 'отдых 90 сек'],
    ['оставляй 1–2 в запасе. Спина прямая', 'Спина прямая'],
    ['2 разминочных подхода по 10 с пустым грифом', '2 разминочных подхода по 10 с пустым грифом'],
    [undefined, ''],
  ])
    assert.equal(otherWords(note, 'left', 'warm'), left, note)
  // What the screen does not show stays in the note.
  assert.equal(otherWords('RIR 2, 2 разминочных подхода', 'left'), '2 разминочных подхода')
})

test('the request for a plan names a form that comes back complete', () => {
  const asked = askWeek({ goals: {}, items: [], date: today, days: [1, 3], place: 'gym', wish: '' })
  for (const word of ['суперсет', '«A1.»', 'запас', 'разминочных подхода'])
    assert.ok(asked.includes(word), word)
  const [press, , fly] = lifts(
    'Понедельник: Верх\nA1. Жим лёжа 4x8, запас 2, 2 разминочных подхода\nA2. Тяга верхнего блока 3x10\nПланка 3x40 сек',
  )
  assert.deepEqual([press.name, press.pair, fly.pair], ['Жим лёжа', 1, undefined])
})

test('the examples of the Kazakh request are read too', () => {
  const [press, pull] = lifts(
    'Дүйсенбі: Үстіңгі дене\nA1. Жатып жим 4x8, қорда 2, 2 қыздыру тәсілі\nA2. Жоғарғы блокты тарту 3x10\n',
  )
  assert.deepEqual([press.pair, askedLeft(press), askedWarm(press)], [1, [2, 2], 2])
  assert.deepEqual([pull.pair, pull.sets, pull.reps], [1, 3, 10])
})

test('a plan with a superset goes through the server as it is', () => {
  const plan = readWeek(PLANS['letters with numbers'][0])
  const { week } = weekFrom({}, plan, false, today, () => 'id')
  const pairs = (goals) => goals.week[2].lifts.map((lift) => lift.pair)
  assert.deepEqual(pairs({ week }), [1, 1, 2, 2, undefined])
  assert.deepEqual(pairs(checkGoals({ week })), [1, 1, 2, 2, undefined])
})

const named = (...names) => names.map((name) => ({ name, sets: 3, reps: 10 }))
const marks = (list) => list.map(({ pair }) => pair ?? 0)
test('neighbours are tied and cut, and an exercise alone is no superset', () => {
  const four = named('А', 'Б', 'В', 'Г')
  const two = tie(four, 1)
  assert.deepEqual(marks(two), [1, 1, 0, 0])
  assert.deepEqual(marks(tie(two, 3)), [1, 1, 2, 2])
  assert.deepEqual(marks(tie(two, 2)), [1, 1, 1, 0])
  // Two supersets become one, and one is cut in the middle.
  assert.deepEqual(marks(tie(tie(two, 3), 2)), [1, 1, 1, 1])
  assert.deepEqual(marks(tie(tie(tie(two, 3), 2), 2)), [1, 1, 2, 2])
  assert.deepEqual(marks(tie(two, 1)), [0, 0, 0, 0])
  assert.deepEqual(
    [0, 1, 2, 3].map((i) => tied(two, i)),
    [false, true, false, false],
  )
  // Somebody moves another exercise between them, or takes one away.
  assert.deepEqual(marks(tidyPairs([two[0], two[2], two[1]])), [0, 0, 0])
  assert.deepEqual(marks(tidyPairs([two[1], two[2]])), [0, 0])
  // A plan without supersets keeps its very text.
  assert.deepEqual(tidyPairs(four), four)
})

test('the exercises of a superset go in turn, one rest after both', () => {
  const plan = tie(named('Жим лёжа', 'Подтягивания', 'Планка'), 1)
  plan[1].sets = 2
  const done = { 'Жим лёжа': 0, Подтягивания: 0 }
  const entries = () =>
    Object.entries(done).map(([name, count]) => ({
      name,
      setsData: [
        // The warm-up is no turn.
        { ...set(20, 10), warm: true },
        ...plan
          .filter((lift) => lift.name === name)
          .flatMap(({ sets }) => Array.from({ length: sets }, (_, i) => ({ done: i < count }))),
      ],
    }))
  const way = []
  let now = 'Жим лёжа'
  while (way.length < 10) {
    done[now]++
    const next = nextTurn(inTurn(plan, entries(), now), now)
    way.push([now, next?.rest])
    if (!next) break
    now = next.name
  }
  assert.deepEqual(way, [
    ['Жим лёжа', false],
    ['Подтягивания', true],
    ['Жим лёжа', false],
    ['Подтягивания', true],
    ['Жим лёжа', undefined],
  ])
  assert.deepEqual(inTurn(plan, [], 'Планка'), [])
  assert.deepEqual(inTurn(undefined, [], 'Планка'), [])
})
