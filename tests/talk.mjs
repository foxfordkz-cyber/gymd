// The conversation on the phone: what the site says itself, what goes to Claude and how its answer arrives.
import test from 'node:test'
import assert from 'node:assert/strict'
import { hour, people, today } from './asked/people.mjs'

const kept = new Map()
globalThis.localStorage = {
  getItem: (key) => kept.get(key) ?? null,
  setItem: (key, value) => kept.set(key, String(value)),
  removeItem: (key) => kept.delete(key),
}
globalThis.window = new EventTarget()
const { mealFrom, titleOf } = await import('../src/foodSaid.js')
const { conversation, eventsOf, forgetTalk, memoryOf, saidIn, talkOf } = await import('../src/talk.js')

const place = (more) => ({
  diary: { ...people.she, today, hour },
  ...{ claude: true, online: true, minor: false, account: 'me' },
  ...more,
})
// A network that cuts the bytes anywhere, also inside of a letter.
const cut = (events, size = 7) => {
  const bytes = new TextEncoder().encode(events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join(''))
  const parts = []
  for (let i = 0; i < bytes.length; i += size) parts.push(bytes.slice(i, i + size))
  return new ReadableStream({
    pull(out) {
      const part = parts.shift()
      if (part) out.enqueue(part)
      else out.close()
    },
  })
}
function network(t, answer) {
  const sent = []
  t.mock.method(globalThis, 'fetch', async (url, { body, headers, signal }) => {
    assert.equal(url, '/api/chat')
    sent.push({ ...JSON.parse(body), account: headers['X-Gymd-Account'] })
    return answer(sent.length, signal)
  })
  return sent
}
const stream = (...events) => new Response(cut([{ open: true }, ...events]))
// Waits until nothing is on its way any more.
const quiet = (talk) =>
  new Promise((done) => {
    const look = () => talk.get().at(-1)?.busy || (off(), done(talk.get().at(-1)))
    const off = talk.hear(look)
    look()
  })
let count = 0
const fresh = () => conversation('person-' + count++, false)

test('a stream that is cut anywhere gives whole events', async () => {
  for (const size of [1, 5, 1000]) {
    const got = []
    for await (const event of eventsOf(cut([{ head: 'Иә, сыяды.' }, { done: true }], size)))
      got.push(event)
    assert.deepEqual(got, [{ head: 'Иә, сыяды.' }, { done: true }])
  }
})

test('a food question is answered by the site at once, also with a key', (t) => {
  const sent = network(t, () => stream({ done: true }))
  const talk = fresh()
  talk.ask('Съела бургер, можно ещё фри?', place())
  const [turn] = talk.get()
  assert.equal(turn.busy, false)
  assert.equal(turn.card.kind, 'eat')
  assert.match(turn.card.is.verdict, /Да, влезает/)
  assert.equal(sent.length, 0)
})

test('food that a tap has written down is not counted a second time in the next question', () => {
  const talk = fresh()
  const items = [...people.she.items]
  const now = () => place({ diary: { ...people.she, items, today, hour } })
  const first = talk.ask('Съела бургер, можно ещё фри?', now())
  const both = [...first.card.eaten, ...first.card.wanted]
  items.push({
    ...{ id: 'new', type: 'meals', date: today, meal: 'Ужин', name: 'Бургер, картофель фри' },
    ...mealFrom(both),
    parts: both,
  })
  talk.change(first.id, { saved: { names: both.map(titleOf) } })
  const next = talk.ask('а мороженое?', now()).card
  assert.deepEqual(next.wanted.map(titleOf), ['Мороженое'])
  assert.equal(next.is.after, first.card.is.after + next.is.kcal)
  // Taken back, the fries are a question again.
  items.pop()
  talk.change(first.id, { saved: null })
  const again = talk.ask('а мороженое?', now(), { again: next.id }).card
  assert.deepEqual(again.wanted.map(titleOf).at(-1), 'Мороженое')
})

test('everything else goes to Claude and grows on the screen, the talk goes along', async (t) => {
  const sent = network(t, () =>
    stream(
      { look: 'may_eat' },
      { card: { kind: 'eat', eaten: [], wanted: [{ id: 'plov', grams: 300 }] } },
      { text: 'Вечером хватит творога.' },
      { next: ['Что на ужин?'] },
      { done: true },
    ),
  )
  const talk = fresh()
  talk.ask('Съела бургер, можно ещё фри?', place())
  talk.ask('а если вечером гости и плов с тортом?', place())
  assert.equal(talk.get().at(-1).busy, true)
  const turn = await quiet(talk)
  assert.deepEqual(
    [turn.text, turn.next, turn.error],
    [['Вечером хватит творога.'], ['Что на ужин?'], null],
  )
  // The numbers of the card are counted on this phone.
  assert.match(turn.card.is.verdict, /ккал/)
  const [{ talk: before, lang, account, date, text }] = sent
  assert.deepEqual(
    [lang, account, date, text],
    ['ru', 'me', today, 'а если вечером гости и плов с тортом?'],
  )
  assert.equal(before.length, 1)
  assert.match(before[0].it, /Уже съедено: Бургер 220 г\. Спрошено: Картофель фри 117 г\. Да, влезает/)
  // The next question knows the food of Claude's card.
  talk.ask('а половину?', place())
  assert.deepEqual(talk.get().at(-1).card.wanted, [{ id: 'plov', grams: 150 }])
})

test('a lost answer says so, keeps what has arrived and can be asked again', async (t) => {
  const sent = network(t, (n) =>
    n === 1 ? new Response(cut([{ head: 'Да, иди.' }])) : stream({ head: 'Да, иди.' }, { done: true }),
  )
  const talk = fresh()
  talk.ask('стоит ли мне идти в зал в дождь', place())
  const turn = await quiet(talk)
  assert.match(turn.error, /Ответ не дошёл/)
  assert.equal(turn.head, 'Да, иди.')
  talk.ask(turn.me, place(), { again: turn.id })
  const again = await quiet(talk)
  assert.deepEqual([talk.get().length, again.error, again.head], [1, null, 'Да, иди.'])
  assert.deepEqual(sent[1].talk, [])
})

test('a refusal of the server is told in its own words', async (t) => {
  network(t, () => Response.json({ error: 'Слишком часто. Подожди минуту.' }, { status: 429 }))
  const talk = fresh()
  talk.ask('стоит ли мне идти в зал в дождь', place())
  assert.equal((await quiet(talk)).error, 'Слишком часто. Подожди минуту.')
})

test('a new question stops the old answer, the stop button leaves no error', async (t) => {
  network(t, (n, signal) =>
    n > 1
      ? stream({ head: 'Второй.' }, { done: true })
      : new Response(
          new ReadableStream({
            start: (out) => signal.addEventListener('abort', () => out.error(signal.reason)),
          }),
        ),
  )
  const talk = fresh()
  talk.ask('расскажи про растяжку', place())
  await new Promise((done) => setTimeout(done, 5))
  talk.ask('расскажи про кофе', place())
  assert.equal((await quiet(talk)).head, 'Второй.')
  await new Promise((done) => setTimeout(done, 5))
  const [old] = talk.get()
  assert.deepEqual([old.busy, old.error, old.head], [false, null, 'Ответ остановлен.'])
})

test('without a key, without a connection and below 18 the answer says what works', (t) => {
  const sent = network(t, () => stream({ done: true }))
  const say = (more, text = 'зачем нужен белок', extra) => {
    const talk = fresh()
    talk.ask(text, place(more), extra)
    return talk.get()[0]
  }
  assert.match(say({ claude: false }).head, /Claude, он ещё не подключён/)
  assert.equal(say({ claude: false }).connect, true)
  assert.match(say({ online: false }).head, /Нет сети/)
  assert.equal(say({ online: false }).retry, true)
  assert.match(say({ minor: true }).text[0], /До 18 лет/)
  assert.match(say({ claude: false }, '', { image: 'data:' }).head, /Фото смотрит Claude/)
  assert.match(say({ claude: false }, 'а сникерс можно?').head, /Не знаю, что внутри: «сникерс»/)
  assert.match(say({ claude: false }, 'поела и хочу вызвать рвоту').head, /нет твоей вины/)
  assert.match(say({}, 'почему '.repeat(100)).head, /слишком длинный/)
  assert.equal(sent.length, 0)
})

test('kind words come from the site when Claude cannot be reached', async (t) => {
  network(t, () => Response.json({ error: 'Claude не ответил.' }, { status: 503 }))
  const talk = fresh()
  talk.ask('поела и хочу вызвать рвоту', place())
  const turn = await quiet(talk)
  assert.deepEqual([turn.error, turn.card], [null, null])
  assert.match(turn.head, /нет твоей вины/)
})

test('a pasted plan goes to the page that reads plans', () => {
  const talk = fresh()
  talk.ask('Понедельник: Верх\nОтжимания 4x12\n\nСреда: Спина\nПодтягивания 4x6', place())
  const [turn] = talk.get()
  assert.deepEqual([turn.act, turn.busy], ['week', false])
})

test('only eight turns travel, the older ones as one short line each', () => {
  const turn = (i) => ({
    me: 'Вопрос ' + i,
    head: 'Ответ ' + i,
    text: ['слово '.repeat(60)],
    card: null,
  })
  const { talk, earlier } = memoryOf(Array.from({ length: 40 }, (_, i) => turn(i)))
  assert.equal(talk.length, 8)
  assert.equal(talk.at(-1).me, 'Вопрос 39')
  assert.ok(earlier.length <= 1500)
  assert.match(earlier, /Вопрос 31: Ответ 31/)
  assert.doesNotMatch(earlier, /Вопрос 32/)
  assert.ok(saidIn(turn(1)).length <= 1200)
})

test('the talk of today stays on the phone without its photos and is gone after the sign-out', () => {
  const talk = talkOf('x', false)
  talk.ask('', place({ claude: false }), { image: 'data:image/jpeg;base64,secret' })
  talk.ask('можно пиццу', place())
  assert.doesNotMatch(kept.get('gymd-talk-x'), /secret/)
  assert.equal(conversation('x', false).get().length, 2)
  forgetTalk('x')
  assert.equal(conversation('x', false).get().length, 0)
})

test('a question about a task is answered by a checked card, a goal of the weight waits for a doctor', async (t) => {
  t.mock.method(Date, 'now', () => Date.parse(today + 'T13:00:00Z'))
  const goals = (health) => ({
    ...people.she.goals,
    ...(health && { health: { has: [health], date: today } }),
  })
  const at = (health) =>
    place({ claude: false, diary: { ...people.she, goals: goals(health), today, hour } })
  const answer = async (question, health) => {
    const talk = fresh()
    talk.ask(question, at(health))
    return quiet(talk)
  }
  const { card } = await answer('как лучше спать')
  assert.equal(card?.kind, 'tasks')
  assert.ok(card.cards.length > 0)
  // The answer of the health sheet counts here as if it had been said in this talk.
  const goal = await answer('хочу весить 60 кг')
  assert.equal(goal.card?.kind, 'goal')
  for (const health of ['pregnancy', 'nursing', 'eatingDisorder']) {
    const { card: none, text } = await answer('хочу весить 60 кг', health)
    assert.notEqual(none?.kind, 'goal', health)
    assert.deepEqual(text, ['Сейчас важно есть досыта. О весе лучше поговорить с врачом.'])
  }
  assert.equal((await answer('хочу весить 60 кг', 'illness')).card?.kind, 'goal')
})
