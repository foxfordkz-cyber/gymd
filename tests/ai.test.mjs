import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { checkKey, handleAI } from '../server/ai.js'
import { trainingName } from '../src/kazakh.js'
import words from '../src/kk.js'
import { translator } from '../src/translate.js'

const say = translator(words)

// The SDK is real. Only its network transport is replaced.
function setup(t, withKey = true) {
  t.mock.method(Date, 'now', () => Date.parse('2026-12-23T10:00:00Z'))
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  db.exec(readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'))
  for (const name of ['alice', 'bob']) {
    db.prepare(
      'INSERT INTO users(id,username,name,salt,password_hash,goals,created) VALUES(?,?,?,?,?,?,0)',
    ).run(name, name, name, 'unused', 'unused', JSON.stringify({ kcal: 2100, goal: 'goal-' + name }))
  }
  const DB = {
    prepare(sql) {
      return {
        bind(...args) {
          const go = () => {
            const statement = db.prepare(sql)
            if (sql.startsWith('SELECT')) return { results: statement.all(...args) }
            return { meta: statement.run(...args) }
          }
          go.first = async () => db.prepare(sql).get(...args) ?? null
          go.all = go.run = async () => go()
          return go
        },
      }
    },
    async batch(queries) {
      db.exec('BEGIN')
      try {
        const result = queries.map((q) => q())
        db.exec('COMMIT')
        return result
      } catch (e) {
        db.exec('ROLLBACK')
        throw e
      }
    },
  }
  const env = { DB, ANTHROPIC_API_KEY: withKey ? 'test-only' : '' }
  const date = '2026-12-23'
  async function run(body, id = 'alice') {
    const req = new Request('https://example.invalid/api/ai', {
      method: 'POST',
      body: JSON.stringify({ date, ...body }),
    })
    const result = await handleAI(req, env, { id }, () => env.ANTHROPIC_API_KEY)
    return { status: result.status, body: await result.json() }
  }
  const log = []
  const mock = { output: { answer: 'Отдохните.' }, status: 200, stop: 'end_turn' }
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const req = new Request(url, options)
    log.push(await req.json())
    if (mock.status !== 200)
      return Response.json(
        { type: 'error', error: { message: 'private-error' } },
        { status: mock.status },
      )
    return Response.json({
      content: [{ type: 'text', text: JSON.stringify(mock.output) }],
      stop_reason: mock.stop,
      ...(mock.usage && { usage: mock.usage }),
    })
  })
  function add(type, data, owner = 'alice', day = date) {
    db.prepare('INSERT INTO entries(id,owner,date,type,data,created) VALUES (?,?,?,?,?,0)').run(
      crypto.randomUUID(),
      owner,
      day,
      type,
      JSON.stringify(data),
    )
  }
  return { db, env, run, log, mock, add }
}

test('No key means local plans and summaries, no outbound calls or invented meal', async (t) => {
  const { run, log, add } = setup(t, false)
  add('meals', { kcal: 220, protein: 7, fat: 4, carbs: 39 })
  add('meals', { kcal: 115, protein: 9, fat: 3, carbs: 13 })
  add('tasks', { name: 'Прогулка', done: false })
  add('tasks', { name: 'Сделано', done: true })
  add('weight', { kg: 82 }, 'bob')
  add('sleep', { hours: 6 })
  const { body } = await run({ mode: 'coach' })
  assert.equal(body.mode, 'local')
  assert.match(body.answer, /335 из цели 2100/)
  assert.match(body.answer, /16\/7\/52/)
  assert.match(body.answer, /Прогулка/)
  assert.doesNotMatch(body.answer, /Сделано|82 кг/)
  const plan = await run({ mode: 'plan', text: '- Бег\n2. Растяжка' })
  assert.deepEqual(plan.body.tasks, [
    { name: 'Бег', offset: 0 },
    { name: 'Растяжка', offset: 0 },
  ])
  assert.equal((await run({ mode: 'meal', text: 'Банан' })).status, 503)
  assert.equal(log.length, 0)
})

test('Coach receives 14 days of own totals, workout details and checklist, no notes or other profile', async (t) => {
  const { run, add, log, db } = setup(t)
  const steps = db.prepare(
    "INSERT INTO steps(owner,date,count,source,updated) VALUES (?,?,?,'device',0)",
  )
  steps.run('alice', '2026-12-10', 0)
  steps.run('alice', '2026-12-23', 9876)
  steps.run('alice', '2026-12-09', 55)
  steps.run('alice', '2026-12-24', 66)
  steps.run('bob', '2026-12-23', 77)
  add('meals', { name: 'private-meal', kcal: 150, protein: 10, fat: 4, carbs: 15, price: 450 })
  add(
    'workouts',
    { name: 'Squats', note: 'private-note', sets: 3, reps: 8, kg: 45 },
    'alice',
    '2026-12-10',
  )
  add('workouts', { name: 'expired' }, 'alice', '2026-12-09')
  add('workouts', { name: 'future' }, 'alice', '2026-12-24')
  add('tasks', { name: 'Walk', done: false })
  add('tasks', { name: 'Stretch', done: true })
  add('tasks', { name: 'secret' }, 'bob')
  assert.deepEqual(await run({ mode: 'coach', text: 'План?', owner: 'bob' }), {
    status: 200,
    body: { mode: 'claude', answer: 'Отдохните.' },
  })
  const data = log[0].messages[0].content[0].text
  assert.doesNotMatch(data, /private-|expired|future|secret|bob/)
  const { diary } = JSON.parse(data)
  assert.deepEqual(diary.steps, [
    { date: '2026-12-10', count: 0 },
    { date: '2026-12-23', count: 9876 },
  ])
  assert.equal(diary.workouts[0].sets, 3)
  assert.equal(diary.workouts[0].kg, 45)
  assert.equal(diary.workouts[0].reps, 8)
  assert.equal(diary.workouts[0].setsData, undefined)
  assert.equal(diary.days.length, 2)
  assert.equal(diary.days[0].kcal, null)
  assert.equal(diary.days[1].kcal, 150)
  assert.deepEqual(
    diary.days.map((d) => d.spent),
    [null, 450],
  )
  assert.deepEqual(diary.tasks.map((x) => x.done).sort(), [false, true])
  assert.equal(diary.goals.goal, 'goal-alice')
})

test('Coach keeps distinct loads, session dates and exercise variants without counting pending sets', async (t) => {
  const { run, add, log } = setup(t)
  const name = 'Упражнение с длинным названием для проверки различения конкретного варианта'
  const missed = { kg: 999, reps: 42, done: false }
  const first = { kg: 42.5, reps: 12, done: true }
  const last = { kg: 47, reps: 6, done: true }
  add('workouts', {
    name: name + ' А',
    kg: 999,
    reps: 42,
    sets: 3,
    setsData: [first, missed, last],
  })
  add('workouts', { name: name + ' Б', setsData: [{ kg: 0, reps: 7, done: true }] })
  add('workouts', { name: name + ' А', setsData: [missed] }, 'alice', '2026-12-22')
  add('workouts', { name: 'Другой', setsData: [last] }, 'bob')
  assert.equal((await run({ mode: 'coach' })).status, 200)
  const content = log[0].messages[0].content[0].text
  assert.doesNotMatch(content, /999|Другой/)
  const { workouts, days } = JSON.parse(content).diary
  assert.deepEqual(
    days.map((d) => d.workouts),
    [0, 2],
  )
  assert.equal(workouts.length, 3)
  const a = workouts.find((w) => w.name === name + ' А' && w.date === '2026-12-23')
  assert.deepEqual(a.setsData, [{ kg: 42.5, reps: 12 }, null, { kg: 47, reps: 6 }])
  assert.equal(a.sets, 2)
  assert.equal(a.incomplete, true)
  assert.equal(a.kg, undefined)
  assert.equal(a.reps, undefined)
  const b = workouts.find((w) => w.name === name + ' Б')
  assert.deepEqual(b.setsData, [{ kg: 0, reps: 7 }])
  assert.equal(b.incomplete, false)
  assert.equal(workouts[2].sets, 0)
  assert.equal(workouts[2].incomplete, true)
  assert.match(log[0].system, /не предлагай повышать нагрузку/)
  assert.match(log[0].system, /план пользователя/)
})

test('Coach reads how hard the sets were in words, also the one that gave nothing', async (t) => {
  const { run, add, log } = setup(t)
  add('workouts', {
    name: 'Жим лёжа',
    setsData: [
      { kg: 60, reps: 12, done: true, feel: 'hard' },
      { kg: 60, reps: 8, done: true, feel: 'failed', aim: 12 },
      { kg: 60, reps: null, done: false, feel: 'failed', aim: 12 },
      { kg: 60, reps: 12, done: false },
    ],
  })
  assert.equal((await run({ mode: 'coach' })).status, 200)
  const [row] = JSON.parse(log[0].messages[0].content[0].text).diary.workouts
  assert.deepEqual(row.setsData, [
    { kg: 60, reps: 12, feel: 'тяжело' },
    { kg: 60, reps: 8, feel: 'не вышло', aim: 12 },
    { kg: 60, reps: 0, feel: 'не вышло', aim: 12 },
    null,
  ])
  assert.equal(row.sets, 2)
  assert.match(
    log[0].system,
    /После «не вышло» нагрузку не повышай, после «тяжело» — если таких подходов/,
  )
})

test('Local summary distinguishes a plan from a training day', async (t) => {
  const { run, add, log } = setup(t, false)
  const missed = { kg: 88, reps: 8, done: false }
  add('workouts', { name: 'Жим', setsData: [missed] })
  const before = await run({ mode: 'coach' })
  assert.match(before.body.answer, /две недели — 0/)
  assert.match(before.body.answer, /Жим — выполнено 0 из 1/)
  add('workouts', { name: 'Тяга', setsData: [{ kg: 40, reps: 6, done: true }, missed] })
  const after = await run({ mode: 'coach' })
  assert.match(after.body.answer, /две недели — 1/)
  assert.match(after.body.answer, /Тяга — выполнено 1 из 2. 40 кг × 6/)
  assert.doesNotMatch(after.body.answer, /88/)
  assert.equal(log.length, 0)
})

test('History keeps the latest 12 exercises and 14 daily totals', async (t) => {
  const { run, add, log } = setup(t)
  const setsData = Array.from({ length: 20 }, (_, i) => ({ kg: i + 1, reps: i + 2, done: true }))
  for (let i = 10; i <= 23; i++) {
    add('workouts', { name: 'Жим ' + i, setsData }, 'alice', '2026-12-' + i)
  }
  await run({ mode: 'coach' })
  const { diary } = JSON.parse(log[0].messages[0].content[0].text)
  assert.equal(diary.workoutHistoryTruncated, true)
  assert.equal(diary.workouts.length, 12)
  assert.equal(diary.workouts[0].name, 'Жим 23')
  assert.equal(diary.workouts.at(-1).name, 'Жим 12')
  assert.ok(diary.workouts.every((w) => w.setsData.length === 20))
  assert.equal(diary.days.length, 14)
})

test('Large context drops whole older exercises before tasks or goals', async (t) => {
  const { run, add, log, db } = setup(t)
  const long = '動'
  db.prepare("UPDATE users SET goals=? WHERE id='alice'").run(JSON.stringify({ goal: long.repeat(500) }))
  for (let i = 0; i < 20; i++) add('tasks', { name: long.repeat(80), done: false })
  for (let i = 12; i <= 23; i++) {
    const setsData = Array.from({ length: 20 }, () => ({ kg: 40 + 1 / 3, reps: 12, done: true }))
    add('workouts', { name: long.repeat(120), setsData, minutes: 15 }, 'alice', '2026-12-' + i)
    add('meals', { kcal: 1278, protein: 99, fat: 73, carbs: 194 }, 'alice', '2026-12-' + i)
  }
  const result = await run({ mode: 'coach', text: long.repeat(600) })
  assert.equal(result.status, 200)
  const content = log[0].messages[0].content[0].text
  assert.ok(Buffer.byteLength(content) <= 24000)
  const { diary } = JSON.parse(content)
  assert.equal(diary.workoutHistoryTruncated, true)
  assert.ok(diary.workouts.length < 12)
  assert.equal(diary.workouts[0].date, '2026-12-23')
  assert.ok(diary.workouts.every((w) => w.setsData.length === 20))
  assert.equal(diary.tasks.length, 20)
  assert.equal(diary.goals.goal, long.repeat(500))
})

test('Meal mode sends only meal input and computes its own serving energy without autosaving', async (t) => {
  const { run, log, mock, db } = setup(t)
  mock.output = {
    recognized: true,
    name: 'Обед',
    grams: 300,
    kcal: 999,
    protein: 21,
    fat: 11,
    carbs: 31,
    note: 'Проверьте соус.',
  }
  // Synthetic header for exercising transport, not a decodable photo.
  const image =
    'data:image/jpeg;base64,' + btoa('\xff\xd8\xff\xc0\x00\x08\x08\x00\x20\x00\x20\x01\xff\xd9')
  const reply = await run({ mode: 'meal', image })
  assert.equal(reply.body.meal.kcal, 307)
  assert.equal(log[0].messages[0].content[0].source.media_type, 'image/jpeg')
  assert.doesNotMatch(JSON.stringify(log[0]), /goal-alice|test-only/)
  assert.equal(db.prepare('SELECT COUNT(*) n FROM entries').get().n, 0)
  mock.output.grams = 50
  assert.equal((await run({ mode: 'meal', text: 'Обед' })).status, 422)
  mock.output.recognized = false
  assert.equal((await run({ mode: 'meal', text: '?' })).status, 422)
})

test('Validate mode, date, text, size and JPEG before reserving', async (t) => {
  const { run, log, db } = setup(t)
  for (const input of [
    { mode: 'plan', text: ' ' },
    { mode: 'toString' },
    { mode: 'coach', date: '2026-02-29' },
    { mode: 'coach', image: 's' },
    { mode: 'meal', image: 'data:image/jpeg;base64,aGVsbG8=' },
    { mode: 'meal', text: 'x'.repeat(601) },
    { mode: 'meal', image: 'https://example.invalid/a.jpg' },
  ])
    assert.equal((await run(input)).status, 400)
  assert.equal((await run({ mode: 'meal', image: 'x'.repeat(1400001) })).status, 413)
  assert.equal(log.length, 0)
  assert.equal(db.prepare('SELECT COUNT(*) n FROM ai_usage').get().n, 0)
})

test('Plan offsets must fit seven days, malformed plans and truncated answers rejected', async (t) => {
  const { run, mock } = setup(t)
  mock.output = { tasks: [{ name: 'Прогулка', offset: 6 }], note: '' }
  const input = { mode: 'plan', text: 'Прогулка' }
  assert.deepEqual((await run(input)).body.tasks, mock.output.tasks)
  mock.output.tasks[0].offset = 7
  assert.equal((await run(input)).status, 422)
  mock.output.tasks = Array(15).fill({ name: 'Бег', offset: 0 })
  assert.equal((await run(input)).status, 422)
  mock.stop = 'max_tokens'
  assert.equal((await run(input)).status, 422)
})

test('Concurrent failures retain reservations, no retries or raw errors, all quotas atomic', async (t) => {
  const { run, mock, log, db } = setup(t)
  mock.status = 500
  const results = await Promise.all(Array.from({ length: 7 }, () => run({ mode: 'coach' })))
  assert.equal(log.length, 4)
  assert.equal(results.filter((r) => r.status === 429).length, 3)
  assert.doesNotMatch(JSON.stringify(results), /private-error|test-only/)
  db.exec("UPDATE ai_usage SET count=12 WHERE bucket LIKE 'all:m:%'")
  assert.equal((await run({ mode: 'coach' }, 'bob')).status, 429)
  assert.equal(db.prepare("SELECT count(*) n FROM ai_usage WHERE bucket LIKE 'user:bob:%'").get().n, 0)
  assert.equal(log.length, 4)
})

test('UTC minute and day boundaries release only the matching quota', async (t) => {
  const { run, db, log } = setup(t)
  const ask = () => run({ mode: 'coach' })
  const at = (iso) => Date.now.mock.mockImplementation(() => Date.parse(iso))
  assert.equal((await ask()).status, 200)
  db.exec("UPDATE ai_usage SET count=12 WHERE bucket LIKE 'all:m:%'")
  assert.equal((await ask()).status, 429)
  at('2026-12-23T10:01:01Z')
  assert.equal((await ask()).status, 200)
  db.exec("UPDATE ai_usage SET count=32 WHERE bucket LIKE 'user:alice:d:%'")
  at('2026-12-23T23:59:59Z')
  assert.equal((await ask()).status, 429)
  at('2026-12-24T00:00:00Z')
  assert.equal((await ask()).status, 200)
  assert.equal(log.length, 3)
})

test('If the reservation database fails, the model is never contacted', async (t) => {
  const { run, db, log } = setup(t)
  db.exec('DROP TABLE ai_usage')
  const reply = await run({ mode: 'plan', text: 'Бег' })
  assert.equal(reply.status, 503)
  assert.equal(log.length, 0)
  assert.doesNotMatch(reply.body.error, /ai_usage/)
})

test('a photo or a plan is paid from the same purse as the talk', async (t) => {
  const { run, db, log, mock } = setup(t)
  const cost = () => db.prepare("SELECT cost FROM ai_costs WHERE owner='alice'").get()?.cost
  mock.output = { tasks: [], note: '' }
  mock.usage = { input_tokens: 1000, output_tokens: 200 }
  const plan = { mode: 'plan', text: 'Бег' }
  assert.equal((await run(plan)).status, 200)
  // 1000 × $2 + 200 × $10 for a million, the booking is given back.
  assert.equal(cost(), 4000)
  mock.status = 500
  assert.equal((await run(plan)).status, 502)
  assert.equal(cost(), 4000)
  mock.status = 200
  const set = db.prepare("UPDATE ai_costs SET cost=? WHERE owner='alice'")
  set.run(299_000)
  const day = await run(plan)
  assert.equal(day.status, 429)
  assert.equal(log.length, 2)
  // Nobody asks Claude when nobody could count it.
  db.exec('DROP TABLE ai_costs')
  const blind = await run(plan)
  assert.equal(blind.status, 503)
  assert.match(blind.body.error, /обновить базу/)
  assert.equal(log.length, 2)
})

test('a page that is closed before the answer gives the booked money back all the same', async (t) => {
  const { env, db, mock } = setup(t)
  mock.output = { tasks: [{ name: 'Бег', offset: 0 }], note: '' }
  mock.usage = { input_tokens: 1000, output_tokens: 200 }
  const cost = () => db.prepare("SELECT cost FROM ai_costs WHERE owner='alice'").get()?.cost
  const kept = []
  let booked
  const request = new Request('https://example.invalid/api/ai', {
    method: 'POST',
    body: JSON.stringify({ date: '2026-12-23', mode: 'plan', text: 'Бег' }),
  })
  // Cloudflare stops the answer of a page that is gone and only goes on with what it was asked to wait for.
  const answer = handleAI(request, env, { id: 'alice' }, () => 'test-only', {
    waitUntil(work) {
      booked = cost()
      kept.push(work)
    },
  })
  answer.catch(() => {})
  for (let i = 0; i < 1000 && !kept.length; i++) await new Promise((done) => setImmediate(done))
  assert.equal(kept.length, 1)
  assert.ok(booked > 20000, 'the longest answer is booked first')
  await Promise.all(kept)
  assert.equal(cost(), 4000)
})

test('under 18 no photo, no plan and no list goes to Claude', async (t) => {
  const { run, db, log, mock } = setup(t)
  const born = (year) =>
    db
      .prepare('UPDATE users SET goals=? WHERE id=?')
      .run(JSON.stringify({ about: { sex: 'f', born: year, height: 165 } }), 'alice')
  const week = { mode: 'week', text: '', days: [0, 2], place: 'home' }
  born(2010)
  const meal = await run({ mode: 'meal', text: 'Банан' })
  assert.equal(meal.status, 403)
  assert.match(meal.body.error, /До 18 лет/)
  assert.equal((await run(week)).status, 403)
  const list = await run({ mode: 'plan', text: 'Бег\nРастяжка' })
  assert.deepEqual([list.body.mode, list.body.tasks.length], ['local', 2])
  assert.equal((await run({ mode: 'coach' })).body.mode, 'local')
  assert.equal((await run({ mode: 'norm' })).body.mode, 'local')
  assert.equal(log.length, 0)
  assert.equal(db.prepare('SELECT COUNT(*) n FROM ai_usage').get().n, 0)
  // Only the own age counts, and only while it is under 18.
  mock.output = { tasks: [], note: '' }
  await run({ mode: 'plan', text: 'Бег' }, 'bob')
  born(2005)
  await run({ mode: 'plan', text: 'Бег' })
  assert.equal(log.length, 2)
})

test('one person cannot use up the month of everybody, and nothing but money limits it', async (t) => {
  const { run, db } = setup(t)
  // Many cheap requests stop nobody while there is money left, the administrator sees no second limit.
  for (let day = 1; day <= 22; day++)
    db.prepare('INSERT INTO ai_costs VALUES (?,?,40,0,0,0,?)').run(
      'alice',
      '2026-12-' + String(day).padStart(2, '0'),
      100000,
    )
  assert.equal((await run({ mode: 'coach' })).status, 200)
  const buckets = db.prepare('SELECT bucket FROM ai_usage').all()
  assert.deepEqual(buckets.map(({ bucket }) => bucket.replace(/\d.*/, '')).sort(), [
    'all:m:',
    'user:alice:d:',
    'user:alice:m:',
  ])
  db.exec("UPDATE ai_costs SET cost=cost+800000 WHERE date='2026-12-01'")
  const { status, body } = await run({ mode: 'coach' })
  assert.equal(status, 429)
  assert.match(body.error, /Твой лимит Claude на этот месяц/)
  assert.equal((await run({ mode: 'coach' }, 'bob')).status, 200)
})

test('Local checklist preserves distances, clock times and dates', async (t) => {
  const { run, add } = setup(t, false)
  const lines = ['1.5 км бегом', '10.30 созвон', '23.12.2026 отдых']
  const plan = await run({ mode: 'plan', text: lines.join('\n') })
  assert.deepEqual(
    plan.body.tasks.map((t) => t.name),
    lines,
  )
  add('sleep', { hours: 7 + 1 / 6 })
  assert.match((await run({ mode: 'coach' })).body.answer, /7 ч 10 мин/)
})

test('A new key is tried once: good, no money, refused, no access, no answer', async (t) => {
  const reply = (status, message, type = 'invalid_request_error') =>
    t.mock.method(globalThis, 'fetch', async () =>
      status === 200
        ? Response.json({ content: [], stop_reason: 'max_tokens' })
        : Response.json({ type: 'error', error: { type, message } }, { status }),
    )
  const calls = reply(200)
  assert.equal(await checkKey('good'), null)
  assert.equal(calls.mock.callCount(), 1)
  // The key is fine, so it is saved. The owner only has to add money.
  for (const [status, message] of [
    [400, 'Your credit balance is too low to access the Anthropic API.'],
    [402, 'billing'],
  ]) {
    reply(status, message)
    assert.match(await checkKey('poor'), /нет денег/)
  }
  // Everything else must not be saved, and 401 must not look like an expired session.
  for (const [status, expected, message] of [
    [401, 400, /не принял ключ/],
    [403, 400, /закрыт доступ/],
    [404, 400, /закрыт доступ/],
    [400, 503, /не сохранён/],
    [429, 503, /не сохранён/],
    [529, 503, /не сохранён/],
  ]) {
    reply(status, 'upstream-detail')
    await assert.rejects(checkKey('bad'), (e) => {
      assert.equal(e.status, expected)
      assert.match(e.message, message)
      assert.doesNotMatch(e.message, /upstream/)
      return true
    })
  }
  t.mock.method(globalThis, 'fetch', async () => {
    throw new TypeError('network down')
  })
  await assert.rejects(checkKey('offline'), /не сохранён/)
})

test('An empty balance is named instead of a general failure', async (t) => {
  const { run } = setup(t)
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json(
      {
        type: 'error',
        error: { type: 'invalid_request_error', message: 'Your credit balance is too low' },
      },
      { status: 400 },
    ),
  )
  const answer = await run({ mode: 'coach', text: 'Привет' })
  assert.equal(answer.status, 503)
  assert.match(answer.body.error, /нет денег/)
})

test('Week mode returns checked trainings for any days and sends no age, height or sex', async (t) => {
  const { db, run, log, mock, add } = setup(t)
  add('workouts', { name: 'Жим лёжа', setsData: [{ kg: 60, reps: 8, done: true }] })
  db.prepare('INSERT INTO water(owner,date,ml) VALUES (?,?,?)').run('alice', '2026-12-23', 750)
  db.prepare('UPDATE users SET goals=? WHERE id=?').run(
    JSON.stringify({
      kcal: 2100,
      about: { sex: 'm', born: 2005, height: 187, aim: 'gain' },
      week: [
        null,
        { name: 'Ноги', lifts: [{ name: 'Приседания', sets: 3, reps: 8 }] },
        ...Array(5).fill(null),
      ],
      habits: [{ id: 'x', name: 'Растяжка', days: [1, 3], since: '2026-12-01' }],
      reminders: { food: { on: true, at: '20:30' } },
    }),
    'alice',
  )
  mock.output = {
    days: [
      { weekdays: [5, 1, 1], name: 'Грудь', lifts: [{ name: 'Жим лёжа', sets: 40, reps: 0 }] },
      { weekdays: [3], name: 'Футбол', lifts: [] },
      {
        weekdays: [6],
        name: 'Баланс',
        lifts: Array.from({ length: 21 }, (_, i) => ({
          name: 'Поза ' + i,
          sets: 3,
          reps: 10,
          seconds: i === 0,
          volume: i ? '' : '3 × 10–30 сек',
          note: i ? ' ' : 'Д'.repeat(300),
        })),
      },
    ],
    things: [
      { name: 'Растяжка 10 минут', weekdays: [1] },
      { name: 'Без дня', weekdays: [] },
    ],
    note: '',
  }
  const ask = { mode: 'week', text: 'Хочу набрать массу', days: [1, 3, 5], place: 'gym' }
  const { status, body } = await run(ask)
  assert.equal(status, 200)
  assert.deepEqual(body.days, [
    { days: [1, 5], name: 'Грудь', lifts: [{ name: 'Жим лёжа', sets: 20, reps: 1 }] },
    { days: [3], name: 'Футбол', lifts: [] },
    {
      days: [6],
      name: 'Баланс',
      lifts: Array.from({ length: 21 }, (_, i) => ({
        name: 'Поза ' + i,
        sets: 3,
        reps: 10,
        ...(i === 0 && { sec: true, volume: '3 × 10–30 сек', note: 'Д'.repeat(240) }),
      })),
    },
  ])
  assert.deepEqual(body.things, [{ name: 'Растяжка 10 минут', days: [1] }])
  const sent = JSON.parse(log[0].messages[0].content[0].text)
  assert.deepEqual(sent.days, [1, 3, 5])
  assert.deepEqual(sent.diary.goals.plan, ['Вторник: Ноги. Приседания 3 × 8'])
  assert.deepEqual(sent.diary.goals.habits, ['Растяжка: Вт, Чт'])
  assert.equal(sent.diary.goals.aim, 'gain')
  assert.deepEqual(sent.diary.water, [{ date: '2026-12-23', ml: 750 }])
  assert.doesNotMatch(JSON.stringify(log[0]), /2005|187|"sex"/)
  assert.doesNotMatch(JSON.stringify(sent), /reminders|20:30/)
  assert.ok(log[0].max_tokens > 1600)

  for (const patch of [{ days: [7] }, { days: 'вт' }, { place: 'park' }, { text: 'а'.repeat(6001) }])
    assert.equal((await run({ ...ask, ...patch })).status, 400)
  assert.equal(log.length, 1)
  mock.output = { ...mock.output, days: [{ weekdays: [9], name: 'Ноги', lifts: [] }] }
  assert.equal((await run(ask)).status, 422)
})

test('A person who reads Kazakh gets a Kazakh answer, names of exercises stay as in the catalogue', async (t) => {
  const { run, log } = setup(t)
  await run({ mode: 'coach', text: 'Бүгін қалай?', lang: 'kk' })
  await run({ mode: 'coach', text: 'Как сегодня?' })
  await run({ mode: 'coach', text: 'Как сегодня?', lang: 'en' })
  assert.match(log[0].system, /Отвечай по-казахски/)
  assert.match(log[0].system, /названия упражнений из списка.*оставь по-русски/)
  for (const { system } of log.slice(1)) {
    assert.match(system, /Отвечай по-русски/)
    assert.doesNotMatch(system, /казах/)
  }
})

test('Every word that Claude may use for a training has a Kazakh text', async (t) => {
  const { run, log } = setup(t)
  await run({ mode: 'coach', text: 'Бүгін қалай?', lang: 'kk' })
  const [, list] = /Название тренировки составь только из этих слов.*?: (.+?)\./.exec(log[0].system)
  const names = list.split(', ')
  assert.ok(names.length > 10)
  for (const name of [...names, 'Грудь, плечи и трицепс', 'Всё тело и кардио'])
    assert.equal(trainingName(say(name)), name)
})

test('Week mode without a key asks to paste a ready plan', async (t) => {
  const { run, log } = setup(t, false)
  const { status, body } = await run({ mode: 'week', text: '', days: [1], place: 'gym' })
  assert.equal(status, 503)
  assert.match(body.error, /Вставьте готовый план/)
  assert.equal(log.length, 0)
})

test('Claude is told what is counted in seconds and may plan any exercise in them', async (t) => {
  const { db, run, log, mock, add } = setup(t)
  const setsData = [{ kg: 0, reps: 20, done: true }]
  const old = Date.parse('2026-12-01')
  add('workouts', { name: 'Поза ворона', setsData, sec: true })
  add('workouts', { name: 'Скалолаз', setsData })
  add('workouts', { name: 'Планка', setsData })
  db.prepare('UPDATE entries SET created = ?').run(old)
  const lifts = [
    { name: 'Поза ворона', sets: 3, reps: 10, sec: true },
    { name: 'Беговая дорожка', sets: 1, reps: 1200, sec: true },
    { name: 'Скалолаз', sets: 3, reps: 20 },
  ]
  db.prepare('UPDATE users SET goals=? WHERE id=?').run(
    JSON.stringify({ week: [{ name: 'Баланс', lifts }, ...Array(6).fill(null)] }),
    'alice',
  )
  const lift = (name, reps, seconds) => ({ name, sets: 1, reps, seconds, volume: '', note: '' })
  mock.output = {
    days: [
      {
        weekdays: [1],
        name: 'Кардио',
        lifts: [lift('Беговая дорожка', 1200, true), lift('Приседания', 1200, false)],
      },
    ],
    things: [],
    note: '',
  }
  const { body } = await run({ mode: 'week', text: '', days: [1], place: 'gym' })
  assert.deepEqual(body.days[0].lifts, [
    { name: 'Беговая дорожка', sets: 1, reps: 1200, sec: true },
    { name: 'Приседания', sets: 1, reps: 1000 },
  ])
  const { diary } = JSON.parse(log[0].messages[0].content[0].text)
  assert.deepEqual(diary.goals.plan, [
    'Понедельник: Баланс. Поза ворона 3 × 10 сек, Беговая дорожка 1 × 20 мин, Скалолаз 3 × 20',
  ])
  assert.deepEqual(Object.fromEntries(diary.workouts.map((w) => [w.name, !!w.inSeconds])), {
    'Поза ворона': true,
    Скалолаз: false,
    Планка: true,
  })
})

test('A full week in the goals still leaves room for a question', async (t) => {
  const { db, run, log } = setup(t)
  const lifts = Array.from({ length: 15 }, (_, i) => ({ name: 'ы'.repeat(118) + i, sets: 3, reps: 8 }))
  const week = Array(7).fill({ name: 'День', lifts })
  db.prepare('UPDATE users SET goals=? WHERE id=?').run(JSON.stringify({ kcal: 2100, week }), 'alice')
  assert.equal((await run({ mode: 'coach', text: 'Как неделя?' })).status, 200)
  const { goals } = JSON.parse(log[0].messages[0].content[0].text).diary
  assert.equal(goals.kcal, 2100)
  assert.equal('plan' in goals, false)
})

function normProfile(db, add, born = 2000) {
  db.prepare('UPDATE users SET goals=? WHERE id=?').run(
    JSON.stringify({
      kcal: 2400,
      protein: 140,
      fat: 70,
      carbs: 300,
      about: { sex: 'm', born, height: 180, aim: 'keep' },
      foods: [{ name: 'Творог', protein: 17, fat: 5, carbs: 2 }],
      goal: 'secret',
    }),
    'alice',
  )
  add('weight', { kg: 78 })
  add('weight', { kg: 145 }, 'bob')
}

test('barcode numbers and personal labels stay out of coach and norm requests', async (t) => {
  const { db, run, add, log } = setup(t)
  normProfile(db, add)
  db.exec(
    `UPDATE users SET goals=json_set(goals,'$.packs',json('[{"code":"96385074","name":"Личная упаковка","grams":100,"kcal":50,"protein":5,"fat":2,"carbs":3}]')) WHERE id='alice'`,
  )
  for (const mode of ['coach', 'norm']) await run({ mode })
  assert.equal(log.length, 2)
  for (const request of log)
    assert.doesNotMatch(JSON.stringify(request.messages), /packs|96385074|Личная упаковка/i)
})

test('the private weight smoothing setting stays out of coach and norm requests', async (t) => {
  const { db, run, add, log } = setup(t)
  normProfile(db, add)
  db.exec(`UPDATE users SET goals=json_set(goals,'$.about.cycle',json('true')) WHERE id='alice'`)
  await run({ mode: 'coach' })
  await run({ mode: 'norm' })
  assert.equal(log.length, 2)
  for (const request of log) assert.doesNotMatch(JSON.stringify(request.messages), /cycle|цикл/i)
})

test('norm uses only code sentences from this account with or without Claude', async (t) => {
  const { db, run, add, log, mock } = setup(t)
  normProfile(db, add)
  const keys = ['product', 'energy', 'spend', 'balance', 'basis', 'protein', 'fat', 'carbs']
  const lines = keys.map((key) => ({ key, index: 0 }))
  mock.output = { lines }
  const { body } = await run({ mode: 'norm', text: '1800 ккал', owner: 'bob' })
  assert.equal(body.mode, 'claude')
  assert.match(body.answer, /^Творог · 150 г дают 25,5 г/)
  assert.match(body.answer, /2.400 ккал/)
  assert.doesNotMatch(log[0].messages[0].content[0].text, /secret|height|born|1800|bob/)
  for (const bad of [
    { lines, answer: 'Две тысячи ккал' },
    { lines: [...lines, { key: '1200', index: 0 }] },
    { lines: lines.slice(1) },
  ]) {
    mock.output = bad
    assert.equal((await run({ mode: 'norm' })).status, 422)
  }
})

test('norm without a key explains the same daily target and a measured portion locally', async (t) => {
  const { db, run, add, log } = setup(t, false)
  normProfile(db, add)
  const { body } = await run({ mode: 'norm' })
  assert.equal(body.mode, 'local')
  assert.match(body.answer, /2.400 ккал/)
  assert.match(body.answer, /Творог · 150 г дают 25,5 г/)
  assert.equal(log.length, 0)
})

test('old targets saved before an age correction do not reach the norm coach', async (t) => {
  const { db, run, add, log } = setup(t)
  normProfile(db, add, 2012)
  for (const mode of ['norm', 'coach']) {
    const { body } = await run({ mode })
    assert.equal(body.mode, 'local')
    assert.doesNotMatch(body.answer, /ккал|2400|140 г/)
  }
  assert.equal(log.length, 0)
})

test('Coach gets the own answers about well-being in words and looks for one reason in a fixed order', async (t) => {
  const { db, run, log } = setup(t)
  const say = (owner, date, answers) =>
    db
      .prepare('INSERT INTO feelings(owner,date,data) VALUES (?,?,?)')
      .run(owner, date, JSON.stringify(answers))
  say('alice', '2026-12-09', { pain: 'neck' })
  say('alice', '2026-12-20', { after: 'hard', pain: 'shoulder' })
  say('alice', '2026-12-21', { morning: 'empty' })
  say('alice', '2026-12-22', { morning: 'skip' })
  say('bob', '2026-12-22', { pain: 'knee' })
  const ease = (more) =>
    db
      .prepare("UPDATE users SET goals=json_set(goals,'$.ease',json(?)) WHERE id='alice'")
      .run(JSON.stringify({ since: '2026-12-22', until: '2026-12-28', ...more }))
  ease({ light: true, places: ['shoulder'] })
  await run({ mode: 'coach', text: 'Почему нет результата?' })
  ease({ until: '2026-12-22', light: true })
  await run({ mode: 'week', text: '', days: [1], place: 'home' })
  const [first, second] = log.map(({ messages }) => {
    const text = [messages[0].content].flat().at(-1).text ?? messages[0].content
    return JSON.parse(text).diary
  })
  const feelings = [
    { date: '2026-12-20', after: 'тяжело', pain: 'плечо' },
    { date: '2026-12-21', morning: 'сил нет' },
  ]
  assert.deepEqual(first.feelings, feelings)
  assert.deepEqual(second.feelings, feelings)
  assert.equal(
    first.goals.rest,
    'с 2026-12-22 до 2026-12-28, вдвое меньше подходов, без упражнений на плечо',
  )
  assert.equal(second.goals.rest, undefined)
  for (const { goals } of [first, second]) assert.equal(goals.ease, undefined)

  // The same order as in src/coach.js: rest first, then the reasons one after another.
  const prompt = [log[0].system]
    .flat()
    .map((part) => part.text ?? part)
    .join(' ')
  const order = [
    ...['Сначала боль и усталость', 'мало сделанных тренировок', 'мало еды или белка'],
    ...['вес не идёт к цели', 'мало сна', 'одна и та же нагрузка неделями'],
  ].map((words) => prompt.indexOf(words))
  assert.ok(order[0] > 0)
  assert.deepEqual(
    order,
    [...order].sort((a, b) => a - b),
  )
  assert.match(prompt, /роста мышц не обещай/)
})
