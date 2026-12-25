// The person is told what goes to Claude. Here one kind of record after the other is taken out of the diary:
// if the request changes, that kind was sent and has to be named, and nothing else may be named.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { handleAI } from '../server/ai.js'
import { TOOLS, isOffer, reader, run } from '../server/chatTools.js'
import { TYPES } from '../server/shared.js'
import { SENT_WITH_PLAN, SENT_WITH_QUESTION } from '../src/sentToClaude.js'
import kk from '../src/kk.js'
import { base } from './made-up/base.mjs'
import { entry } from './made-up/summer.mjs'
import { people, today, hour } from './asked/people.mjs'

const records = (take) => (one) => ({ ...one, items: take(one.items) })
const not = (type) => records((items) => items.filter((item) => item.type !== type))
const without = (field) => records((items) => items.map(({ [field]: _, ...item }) => item))
const plainSets = records((items) =>
  items.map(({ setsData, ...item }) => ({
    ...item,
    ...(setsData && { setsData: setsData.map(({ feel: _, aim: __, ...set }) => set) }),
  })),
)
const unsaid =
  (field) =>
  ({ goals: { [field]: _, ...goals }, items }) => ({ goals, items })
const undated = ({ goals: { until: _, ...goals }, items }) => ({ goals, items })
// [the table or the type, its words in both languages, how to take it out]
const KINDS = [
  ['meals', 'еда', 'тамақ', not('meals')],
  ['price', 'траты', 'шығын', without('price')],
  ['workouts', 'тренировки', 'жаттығу', not('workouts')],
  ['marks', 'отметки подходов', 'тәсіл белгілері', plainSets],
  ['the date', 'дата цели', 'мақсат күні', undated],
  ['feelings', 'самочувствие и что болит', 'хал-жағдай мен ауырған жер', not('feeling')],
  ['weight', 'вес', 'салмақ', not('weight')],
  ['waist', 'замеры', 'өлшемдер', without('waist')],
  ['sleep', 'сон', 'ұйқы', not('sleep')],
  ['water', 'вода', 'су', not('water')],
  ['steps', 'шаги', 'қадам', not('steps')],
  ['tasks', 'личные задачи', 'жеке істер', not('tasks')],
  ['health', 'ответы о здоровье', 'денсаулық туралы жауаптар', unsaid('health')],
  ['Ramadan', 'Ораза', 'Ораза', unsaid('fasting')],
]
const she = {
  goals: {
    ...people.she.goals,
    until: '2027-05-01',
    health: { has: ['illness'], date: today },
    fasting: { since: '2026-12-20', until: '2027-01-10' },
  },
  items: [
    ...people.she.items.filter(
      ({ type, date }) => type !== 'weight' || !['2026-12-20', '2026-11-22'].includes(date),
    ),
    entry('weight', '2026-12-20', { kg: 70, waist: 77, hips: 101 }),
    entry('weight', '2026-11-22', { kg: 71.3, waist: 80, hips: 103 }),
    entry('workouts', '2026-12-20', {
      name: 'Жим лёжа',
      setsData: [
        { kg: 35, reps: 10, done: true, feel: 'hard' },
        { kg: 35, reps: 7, done: true, feel: 'failed', aim: 10 },
      ],
    }),
    entry('tasks', today, { name: 'Купить кроссовки', done: false }),
    ...['2026-12-19', '2026-12-20', today].map((date) => ({
      type: 'feeling',
      date,
      morning: 'empty',
      after: 'hard',
      pain: 'knee',
    })),
  ],
}

// Every tool that reads, with everything it can be asked.
const LOOKS = [
  ['day', {}],
  ['day', { date: '2026-12-19' }],
  ['may_eat', { wanted: [{ name: 'Плов' }] }],
  ['need', { nutrient: 'Железо' }],
  ['compare', { foods: [{ name: 'Плов' }, { name: 'Лагман' }] }],
  ['idea', {}],
  ['week', {}],
  ['usual', {}],
  ['money', {}],
  ['plan', {}],
  ['plan', { exercise: 'Жим ногами' }],
  ['plan', { exercise: 'Жим лёжа' }],
  ['weight', {}],
  ...['sleep', 'water', 'steps'].map((kind) => ['habits', { kind }]),
  ['coach', {}],
  ['tasks', { question: 'вес не уходит, что делать' }],
  ['tasks', { question: 'жим ногами не растёт' }],
  // Two subjects whose cards ask about an illness and about Ramadan.
  ['tasks', { question: 'белка мало' }],
  ['tasks', { question: 'хожу голодный весь день' }],
  ['tasks', { question: 'что съесть перед тренировкой' }],
]
const CHAT = async (t, one) => {
  const { DB, person } = base(t)
  person('she', one)
  const diary = { ...reader(DB, 'she', { goals: one.goals, today }), hour }
  const said = []
  for (const [name, input] of LOOKS) {
    const { text, failed } = await run(name, input, diary)
    assert.ok(!failed, name + ': ' + text)
    said.push(text)
  }
  return said.join('\n')
}
const PLAN = async (t, one) => {
  const { DB, person } = base(t)
  person('she', one)
  let sent = null
  const network = t.mock.method(globalThis, 'fetch', async (url, options) => {
    sent = JSON.stringify(JSON.parse(options.body).messages)
    return Response.json({ type: 'error', error: { type: 'api_error', message: 'no' } }, { status: 500 })
  })
  const request = new Request('https://example.test/api/ai', {
    method: 'POST',
    body: JSON.stringify({
      mode: 'week',
      date: today,
      text: 'Составь план',
      days: [0, 2],
      place: 'gym',
    }),
  })
  await handleAI(request, { DB }, { id: 'she' }, async () => 'test-only')
  network.mock.restore()
  assert.ok(sent, 'nothing was sent')
  return sent
}

for (const [name, request, sentence] of [
  ['a question', CHAT, SENT_WITH_QUESTION],
  ['a plan of the week', PLAN, SENT_WITH_PLAN],
])
  test(`${name} names every kind of record that goes to Claude and no other, in both languages`, async (t) => {
    t.mock.method(Date, 'now', () => Date.parse(today + 'T13:00:00Z'))
    const all = await request(t, she)
    for (const [kind, russian, kazakh, take] of KINDS) {
      const sent = (await request(t, take(she))) !== all
      const named = (words, text) => new RegExp(`(?<!\\p{L})${words}(?!\\p{L})`, 'u').test(text)
      assert.equal(named(russian, sentence), sent, `${kind}: sent ${sent}`)
      assert.equal(named(kazakh, kk[sentence]), sent, `${kind} in Kazakh: sent ${sent}`)
    }
  })

test('a new tool, a new type of record or a new table has to be looked at here', () => {
  const looked = new Set(LOOKS.map(([name]) => name))
  assert.deepEqual(
    TOOLS.map(({ name }) => name).filter((name) => !isOffer(name) && !looked.has(name)),
    [],
  )
  const kinds = new Set(KINDS.map(([kind]) => kind))
  assert.deepEqual(
    TYPES.filter((type) => !kinds.has(type)),
    [],
  )
  // Tables of a person that hold no record of the diary: signing in, sharing, limits, devices.
  const service = [
    'sessions',
    'invites',
    'shares',
    'entries',
    'plans',
    'step_keys',
    'devices',
    'ai_costs',
  ]
  const schema = readFileSync(new URL('../schema.sql', import.meta.url), 'utf8')
  const own = [...schema.matchAll(/CREATE TABLE IF NOT EXISTS (\w+) \(([^;]*)\);/g)]
    .filter(([, , columns]) => /\bowner\b/.test(columns))
    .map(([, name]) => name)
  assert.ok(own.includes('feelings'))
  assert.deepEqual(
    own.filter((name) => !kinds.has(name) && !service.includes(name)),
    [],
  )
})
