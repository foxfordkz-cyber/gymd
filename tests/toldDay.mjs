// A day told in words on the page of food: every meal gets its foods, and what nobody knows is named.
import assert from 'node:assert/strict'
import test from 'node:test'

const kept = new Map()
globalThis.localStorage = {
  getItem: (key) => kept.get(key) ?? null,
  setItem: (key, value) => kept.set(key, String(value)),
  removeItem: (key) => kept.delete(key),
}
globalThis.window = new EventTarget()
const { toldDay } = await import('../src/toldDay.js')
const { offered, recordOf } = await import('../src/pastedMeals.js')
const { talkOf } = await import('../src/talk.js')

const diary = { goals: { kcal: 2200 }, items: [], today: '2026-12-25', hour: 21 }
const told = (text) => toldDay(text, diary)
const foods = (text) => told(text)?.rows.map(({ meal, name }) => `${meal}: ${name}`)

test('every meal of the sentence gets its own foods', () => {
  const day = ['Завтрак: Овсянка на воде', 'Обед: Борщ', 'Обед: Хлеб белый', 'Ужин: Кефир, айран']
  for (const text of [
    'Утром овсянка, в обед борщ и хлеб, на ужин кефир',
    'Завтрак: овсянка. Обед: борщ, хлеб. Ужин: кефир',
    'утром\nовсянка\nднём\nборщ и хлеб\nвечером\nкефир',
    'Овсянка утром, борщ и хлеб в обед, кефир вечером',
    'Позавтракала овсянкой, пообедала: борщ и хлеб, на ужин кефир',
  ])
    assert.deepEqual(foods(text), day, text)
  assert.deepEqual(foods('Таңертең ботқа, түсте палау'), ['Завтрак: Овсянка на воде', 'Обед: Плов'])
  assert.deepEqual(foods('Второй завтрак: банан, обед: плов'), ['Перекус: Банан', 'Обед: Плов'])
})

test('one meal, a question and words without food are no day', () => {
  for (const text of [
    'плов и чай',
    'на обед плов и чай',
    'Можно на ужин плов, если на обед борщ?',
    'завтрак и обед были вкусные',
  ])
    assert.equal(told(text), null, text)
})

test('an unknown food is named, a weight that was not told is called the usual portion', () => {
  const { rows, lost } = told('Утром 3 яйца, в обед брямзик и хлеб')
  assert.deepEqual(lost, ['брямзик'])
  assert.deepEqual(
    rows.map(({ name, grams, portion }) => [name, grams, portion]),
    [
      ['Яйцо', 150, ''],
      ['Хлеб белый', 29, 'обычная порция'],
    ],
  )
  const [{ state, ...row }] = offered(told('Утром 3 яйца, в обед плов'), [], diary)
  assert.equal(state, 'new')
  const { meal, name, grams, kcal, parts } = recordOf(row, diary.today)
  assert.deepEqual([meal, name, grams, kcal], ['Завтрак', 'Яйцо', 150, 232.5])
  assert.equal(parts.length, 1)
})

test('the day of the words is kept', () => {
  assert.equal(told('Вчера на завтрак 3 яйца, на обед плов').date, '2026-12-24')
  assert.equal(told('Кеше таңертең ботқа, түсте палау').date, '2026-12-24')
  assert.equal(told('Утром 3 яйца, в обед плов').date, '2026-12-25')
})

test('words from the page of food are a record, a question stays a question', () => {
  const talk = talkOf('page of food', true)
  const place = { diary, claude: false, online: true, minor: false, account: 'me' }
  const kind = (text, more = { ate: true }) => talk.ask(text, place, more).card?.kind
  assert.equal(kind('плов и чай'), 'write')
  assert.equal(kind('2 яйца, кофе с молоком и банан'), 'write')
  assert.equal(kind('Утром овсянка, в обед борщ'), 'pasted')
  assert.equal(talk.get().at(-1).me, 'Утром овсянка, в обед борщ')
  assert.equal(kind('Можно плов?'), 'eat')
  assert.equal(kind('можно плов'), 'eat')
  // On the page of the day the same words are a question as before.
  assert.equal(kind('плов и чай', {}), 'eat')
  const past = talk.ask('вчера на ужин пицца 2 куска', place, { ate: true }).card
  assert.deepEqual([past.kind, past.date, past.meal], ['write', '2026-12-24', 'Ужин'])
})

test('another day of the text gets a card of its own below the first one', () => {
  const talk = talkOf('two days', true)
  const place = { diary, claude: false, online: true, minor: false, account: 'me' }
  const text =
    'Вчера, 24 декабря\n- Обед: гуляш, 250 г — 380 ккал\n- Ужин: винегрет, 200 г — 190 ккал\nСегодня, 25 декабря\n- Завтрак: блины, 150 г — 340 ккал'
  const { card } = talk.ask(text, place)
  assert.equal(card.day.date, '2026-12-25')
  const [next, ...rest] = card.day.rest
  talk.day({ ...next, rest }, diary)
  const [first, second] = talk.get()
  assert.deepEqual([first.card.day.rows.length, first.saved], [1, null])
  assert.deepEqual(
    [second.card.day.date, second.card.day.rows.length, second.saved],
    ['2026-12-24', 2, null],
  )
  assert.notEqual(first.id, second.id)
})
