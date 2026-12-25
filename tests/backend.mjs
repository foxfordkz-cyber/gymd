import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { timingSafeEqual, createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { outbox } from '../src/outbox.js'

const origin = 'https://example.test'
const seed = 'synthetic single use secret for the offline test only'
const password = 'just-for-local-tests'
const day = '2026-12-23'
const sha = (text) => createHash('sha256').update(text).digest('hex')

// The Workers runtime extends WebCrypto with constant-time comparison.
if (!crypto.subtle.timingSafeEqual) crypto.subtle.timingSafeEqual = timingSafeEqual

// Keep route tests independent of the AI service and incapable of making paid calls.
const stubs = registerHooks({
  resolve(specifier, context, next) {
    if (specifier === './ai.js') {
      const stub = `export async function handleAI(request,env,user,apiKey){
        return Response.json({id:user.id,body:await request.json(),key:(await apiKey())??undefined});
      }
      export const checkKey = (key) => globalThis.checkKey(key)`
      return { url: 'data:text/javascript,' + encodeURIComponent(stub), shortCircuit: true }
    }
    if (specifier === './chat.js') {
      const stub = `export const handleChat = (request, env, session) => Response.json({ id: session.user.id })`
      return { url: 'data:text/javascript,' + encodeURIComponent(stub), shortCircuit: true }
    }
    return next(specifier, context)
  },
})
const { default: worker } = await import('../server/index.js')
stubs.deregister()

function fixture(t) {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  db.exec('PRAGMA foreign_keys = ON')
  const sql = readFileSync(new URL('../schema.sql', import.meta.url), 'utf8')
  db.exec(sql)
  db.exec(sql)
  const env = {
    DB: {
      prepare(sql) {
        const stmt = db.prepare(sql)
        return {
          bind(...args) {
            return {
              first: () => stmt.get(...args) ?? null,
              run: () => stmt.run(...args),
              all: () => ({ results: stmt.all(...args) }),
            }
          },
          all: () => ({ results: stmt.all() }),
        }
      },
      batch(queries) {
        db.exec('BEGIN')
        try {
          const ret = queries.map((q) => q.all())
          db.exec('COMMIT')
          return ret
        } catch (e) {
          db.exec('ROLLBACK')
          throw e
        }
      },
    },
    ASSETS: {
      fetch() {
        return new Response('static')
      },
    },
    OWNER_INVITE_HASH: sha(seed),
  }

  function client() {
    return {
      cookie: '',
      async call(route, method = 'GET', data, status = 200, headers = {}) {
        const request = new Request(origin + '/api/' + route, {
          method,
          headers: {
            'Content-Type': 'application/json',
            Origin: origin,
            Cookie: this.cookie,
            ...headers,
          },
          body: data === undefined ? null : JSON.stringify(data),
        })
        const response = await worker.fetch(request, env)
        assert.equal(response.headers.get('Cache-Control'), 'private, no-store')
        const body = await response.json()
        assert.equal(response.status, status, `${route}: ${JSON.stringify(body)}`)
        const cookie = response.headers.get('Set-Cookie')
        if (cookie) {
          assert.match(cookie, /^__Host-gymd=[a-f0-9]*; Path=\/; Secure; HttpOnly; SameSite=Strict;/)
          this.cookie = cookie.split(';')[0]
        }
        return body
      },
      async join(username, invite) {
        const { user } = await this.call('register', 'POST', {
          username,
          invite,
          password,
          name: username,
        })
        this.id = user.id
        return user
      },
      async invite() {
        return (await this.call('invites', 'POST', {})).invite
      },
      async record(type, data) {
        return (await this.call('entries', 'POST', { type, date: day, ...data })).entry
      },
    }
  }
  return { db, env, client }
}

test('replay through the Worker after a committed POST loses its reply', async (t) => {
  const a = fixture(t).client()
  await a.join('Owner', seed)
  const task = await a.record('tasks', { name: 'Walk' })
  let online = false,
    lost = false,
    local = null
  const open = () =>
    outbox({
      owner: a.id,
      online: () => online,
      lock: (key, fn) => navigator.locks.request(key, fn),
      storage: () => ({
        getItem: () => local,
        setItem: (key, value) => {
          local = value
        },
        removeItem: () => {
          local = null
        },
      }),
      send: async (path, body, method) => {
        const result = await a.call(path, method, body, 200, { 'X-Gymd-Account': a.id })
        if (!lost) {
          lost = true
          throw Error('lost after commit')
        }
        return result
      },
      change: () => {},
      saved: () => {},
    })
  const box = open()
  const set = { kg: 40, reps: 8, done: true }
  const workout = { type: 'workouts', date: day, name: 'Press', setsData: [set] }
  const first = await box.write(workout)
  await box.write({ type: 'meals', date: day, name: 'Soup', kcal: 200, protein: 20, fat: 8, carbs: 12 })
  await box.write({ type: 'weight', date: day, kg: 70 })
  await box.write({ type: 'sleep', date: day, hours: 8 })
  await box.write({ type: 'water', date: day, ml: 500 })
  await box.write({ ...task, done: true }, task)
  online = true
  await box.flush()
  assert.equal((await a.call('day?date=' + day)).entries.length, 2)
  online = false
  await open().write({ ...workout, setsData: [set, set] }, first.entry)
  online = true
  await open().flush()
  const { entries } = await a.call('day?date=' + day)
  assert.equal(local, null)
  assert.equal(entries.length, 6)
  const byType = Object.fromEntries(entries.map((e) => [e.type, e]))
  assert.deepEqual(byType.workouts.setsData, [set, set])
  assert.equal(byType.meals.name, 'Soup')
  assert.equal(byType.weight.kg, 70)
  assert.equal(byType.sleep.hours, 8)
  assert.equal(byType.water.ml, 500)
  assert.equal(byType.tasks.done, true)
})

test('queued requests reject a switched session and stale deletes leave the newer entry intact', async (t) => {
  const { client } = fixture(t)
  const a = client(),
    b = client()
  await a.join('Owner', seed)
  await b.join('Member', await a.invite())
  const account = { 'X-Gymd-Account': a.id }
  const body = { date: day, type: 'tasks', name: 'Walk', clientId: crypto.randomUUID() }
  await b.call('entries', 'POST', body, 401, account)
  await b.call('water', 'PUT', { date: day, ml: 250 }, 401, account)
  await b.call('logout', 'POST', {}, 401, account)
  assert.deepEqual((await b.call('day?date=' + day)).entries, [])
  const { entry } = await a.call('entries', 'POST', body, 200, account)
  const path = 'entries/' + entry.id
  const changed = await a.call(path, 'PUT', { ...entry, done: true, previous: entry })
  await a.call(path, 'DELETE', { previous: entry }, 409, account)
  assert.deepEqual((await a.call('day?date=' + day)).entries, [changed.entry])
  await a.call(path, 'DELETE', { previous: changed.entry }, 200, account)
  await a.call(path, 'DELETE', { previous: changed.entry }, 404, account)
})

test('owner can register once, guest registration requires an unused invite', async (t) => {
  const { db, env, client } = fixture(t)
  const a = client(),
    b = client()
  assert.deepEqual(await a.call('me'), { user: null })
  await a.call('register', 'POST', { username: 'test', password, invite: 'abcdef' }, 403)
  assert.equal((await a.join('Owner', seed)).admin, true)
  await b.call('register', 'POST', { username: 'other', password, invite: seed }, 409)
  const invite = await a.invite()
  await b.call('register', 'POST', { username: 'owner', password, invite }, 409)
  const user = await b.join('Bob', invite)
  assert.deepEqual(user, { username: 'bob', name: 'Bob', id: b.id, admin: false })
  await b.call('register', 'POST', { username: 'test', password, invite }, 403)
  const old = await a.invite()
  db.exec('UPDATE invites SET expires=0')
  await b.call('register', 'POST', { username: 'test', password, invite: old }, 403)
  await b.call('invites', 'POST', {}, 403)
  const serialized = ['sessions', 'users', 'invites']
    .map((table) => JSON.stringify(db.prepare('SELECT * FROM ' + table).all()))
    .join('')
  for (const secret of [seed, password, invite, old, a.cookie.split('=')[1]]) {
    assert.ok(!serialized.includes(secret))
  }
  env.ANTHROPIC_API_KEY = 'test'
  assert.equal((await a.call('me')).aiConfigured, true)
  assert.equal(await (await worker.fetch(new Request(origin), env)).text(), 'static')
})

test('session expiry, logout, CSRF, invalid password, throttling', async (t) => {
  const { db, client } = fixture(t)
  const a = client()
  await a.join('Owner', seed)
  const auth = a.cookie
  await a.call('logout', 'POST', {}, 403, { Origin: 'https://other.test' })
  await a.call('logout', 'POST', {}, 415, { 'Content-Type': 'text/plain' })
  assert.ok((await a.call('me')).user)
  await a.call('logout', 'POST', {})
  a.cookie = auth
  assert.deepEqual(await a.call('me'), { user: null })
  await a.call('day?date=' + day, 'GET', undefined, 401)
  await a.call('login', 'POST', { username: 'owner', password: 'incorrect password' }, 401)
  assert.equal((await a.call('login', 'POST', { username: 'owner', password })).user.id, a.id)
  db.exec('UPDATE sessions SET expires=0')
  await a.call('ai', 'POST', {}, 401)
  for (let i = 0; i < 10; i++)
    await a.call('login', 'POST', { username: 'owner', password: 'incorrect password' }, 401)
  await a.call('login', 'POST', { username: 'owner', password }, 429)
})

test('two concurrent sign-ups never consume one invite twice', async (t) => {
  const { db, env, client } = fixture(t)
  const owner = client()
  await owner.join('Owner', seed)
  const invite = await owner.invite()
  const register = (username) =>
    worker.fetch(
      new Request(origin + '/api/register', {
        method: 'POST',
        headers: { Origin: origin, 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password, invite }),
      }),
      env,
    )
  const replies = await Promise.all([register('first'), register('second')])
  const accepted = replies.filter((r) => r.ok)
  const rejected = replies.filter((r) => !r.ok)
  assert.equal(accepted.length, 1)
  assert.equal(rejected.length, 1)
  assert.ok([403, 409].includes(rejected[0].status))
  assert.equal(rejected[0].headers.get('Set-Cookie'), null)
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM users').get().n, 2)
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM invites').get().n, 0)
})

test('the owner saves a Claude key on the site: encrypted, never sent back, only for the owner', async (t) => {
  const { db, env, client } = fixture(t)
  env.KEY_ENCRYPTION_SECRET = 'a random secret of the worker'
  const checked = []
  globalThis.checkKey = async (key) => {
    checked.push(key)
    return null
  }
  t.after(() => delete globalThis.checkKey)
  const key = 'sk-ant-api03-synthetic_key-for-the-offline-test-WXYZ'
  const owner = client(),
    guest = client()
  await owner.join('owner', seed)
  await guest.join('guest', await owner.invite())
  assert.deepEqual(await owner.call('ai-key'), { configured: false, source: null })
  assert.equal((await owner.call('me')).aiConfigured, false)

  // Nobody else can read, replace or remove it.
  for (const method of ['GET', 'PUT', 'DELETE'])
    await guest.call('ai-key', method, method === 'GET' ? undefined : { key }, 403)
  await client().call('ai-key', 'PUT', { key }, 401)

  // Wrong kinds of credential are refused before any request to Anthropic.
  const wrong = [
    '',
    'hello',
    'sk-ant-short',
    key.replace('api03', 'oat01'),
    key.replace('api03', 'admin01'),
  ]
  for (const value of [...wrong, key + ' x', key + '\u0000'])
    await owner.call('ai-key', 'PUT', { key: value }, 400)
  assert.deepEqual(checked, [])
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM settings').get().n, 0)

  const saved = await owner.call('ai-key', 'PUT', { key: `  ${key}\n` })
  assert.deepEqual(saved, { configured: true, source: 'site', hint: 'WXYZ', warning: null })
  assert.deepEqual(checked, [key])
  const stored = db.prepare('SELECT value FROM settings').get().value
  assert.doesNotMatch(stored + Buffer.from(stored, 'base64').toString('latin1'), /sk-ant|WXYZ/)
  assert.equal((await owner.call('me')).aiConfigured, true)

  // Every member's request uses it, and it wins over the Worker secret.
  env.ANTHROPIC_API_KEY = 'sk-ant-api03-from-cloudflare-0000'
  assert.equal((await guest.call('ai', 'POST', { mode: 'coach' })).key, key)
  assert.equal((await guest.call('me')).aiConfigured, true)
  assert.doesNotMatch(JSON.stringify([await owner.call('ai-key'), await guest.call('me')]), /sk-ant/)

  // A refused key leaves the working one in place.
  const { UserError } = await import('../server/shared.js')
  globalThis.checkKey = async () => {
    throw new UserError('Anthropic не принял ключ.')
  }
  await owner.call('ai-key', 'PUT', { key: key + 'new' }, 400)
  assert.equal((await owner.call('ai-key')).hint, 'WXYZ')

  // With another Worker secret the stored text is useless, and the app keeps working.
  env.KEY_ENCRYPTION_SECRET = 'replaced'
  assert.equal((await guest.call('ai', 'POST', {})).key, env.ANTHROPIC_API_KEY)
  env.KEY_ENCRYPTION_SECRET = 'a random secret of the worker'

  assert.equal((await owner.call('ai-key', 'DELETE', {})).source, 'cloudflare')
  delete env.ANTHROPIC_API_KEY
  assert.deepEqual(await owner.call('ai-key'), { configured: false, source: null })
  delete env.KEY_ENCRYPTION_SECRET
  await owner.call('ai-key', 'PUT', { key }, 503)
})

test('no bootstrap credential means no first user', async (t) => {
  const { db, env, client } = fixture(t)
  delete env.OWNER_INVITE_HASH
  await client().call('register', 'POST', { username: 'owner', invite: seed, password }, 403)
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM users').get().n, 0)
})

test('permissions are one-way, read-only, revocable and never include tasks', async (t) => {
  const { client } = fixture(t)
  const a = client(),
    b = client(),
    c = client()
  await a.join('Owner', seed)
  await b.join('Bob', await a.invite())
  await c.join('Cat', await a.invite())
  const weight = await b.record('weight', { kg: 71 })
  await b.record('sleep', { hours: 7.75 })
  await b.record('tasks', { name: 'personal' })
  const own = 'day?date=' + day
  const other = own + '&owner=' + b.id
  await a.call(other, 'GET', undefined, 403)
  assert.equal((await c.call('people')).people.length, 1)
  const pair = { owner: b.id, viewer: a.id, types: ['weight'] }
  await b.call('shares', 'POST', pair, 403)
  await a.call('shares', 'POST', { ...pair, types: ['tasks'] }, 400)
  await a.call('shares', 'POST', pair)
  assert.deepEqual((await a.call('people')).shares, [pair])
  assert.deepEqual(await a.call(other), { types: ['weight'], entries: [weight] })
  await c.call(other, 'GET', undefined, 403)
  await b.call(own + '&owner=' + a.id, 'GET', undefined, 403)
  await a.call('entries/' + weight.id, 'PUT', { ...weight, kg: 1 }, 404)
  await a.call('entries/' + weight.id, 'DELETE', undefined, 404)
  await a.call('shares', 'POST', { ...pair, types: ['meals', 'weight', 'workouts', 'sleep'] })
  const shared = (await a.call('history?from=' + day + '&to=' + day + '&owner=' + b.id)).entries
  assert.equal(shared.length, 2)
  assert.ok(!shared.some((v) => v.type === 'tasks'))
  assert.equal((await b.call(own)).entries.length, 3)
  await a.call('shares', 'POST', { ...pair, types: [] })
  await a.call(other, 'GET', undefined, 403)
  assert.deepEqual((await a.call('people')).shares, [])
  const reply = await a.call('ai', 'POST', { question: 'demo' })
  assert.deepEqual(reply, { id: a.id, body: { question: 'demo' } })
})

test('an export holds every record of its owner and nothing of anybody else', async (t) => {
  const { db, env, client } = fixture(t)
  const a = client(),
    b = client()
  await a.join('Alisa', seed)
  await b.join('Bob', await a.invite())
  // Both see each other's diary. An export still contains only its owner.
  const types = ['meals', 'sleep', 'weight', 'workouts']
  await a.call('shares', 'POST', { owner: a.id, viewer: b.id, types })
  await a.call('shares', 'POST', { owner: b.id, viewer: a.id, types })
  const food = { kcal: 150, protein: 12.5, fat: 10, carbs: 2.5 }
  const foreign = [
    await a.record('meals', { name: 'Ужин Алисы', ...food }),
    await a.record('tasks', { name: 'Секрет Алисы' }),
  ]
  await a.call('goals', 'PUT', { goal: 'Цель Алисы' })
  const invite = await a.invite()
  const { code } = await a.call('resets', 'POST', { user: b.id })
  // The key of the whole installation is a setting, not anybody's record.
  const key = 'sk-ant-synthetic-key-for-this-test'
  env.ANTHROPIC_API_KEY = key
  db.exec('CREATE TABLE IF NOT EXISTS settings (name TEXT PRIMARY KEY, value TEXT NOT NULL)')
  db.prepare('INSERT INTO settings VALUES (?,?)').run('claude', key)

  // One record of every type, two of them further apart than one history request can reach.
  const setsData = [
    { kg: 62.5, reps: 6, done: true },
    { kg: null, reps: null, done: false },
  ]
  const own = [
    await b.record('weight', { date: '2019-01-05', kg: 90 }),
    await b.record('meals', { name: 'Омлет', meal: 'Завтрак', grams: 180, ...food }),
    await b.record('workouts', { name: 'Присед', note: 'легко', setsData }),
    await b.record('workouts', { name: 'Вело', minutes: 20 }),
    await b.record('sleep', { hours: 7.5 }),
    await b.record('weight', { kg: 82.5 }),
    await b.record('tasks', { name: 'Личное', done: true }),
  ]
  const { goals } = await b.call('goals', 'PUT', { kcal: 2100, goal: 'Сила' })
  await b.call('water', 'PUT', { date: day, ml: 750 })
  await a.call('water', 'PUT', { date: day, ml: 999 })
  await b.call('feeling', 'PUT', { date: day, after: 'right' })
  await a.call('feeling', 'PUT', { date: day, after: 'hard', pain: 'neck' })

  const { exportedAt, profile, entries, ...rest } = await b.call('export')
  const time = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/
  assert.match(exportedAt, time)
  assert.match(profile.created, time)
  const feelings = [{ date: day, after: 'right' }]
  assert.deepEqual(rest, { app: 'gymd', goals, water: [{ date: day, ml: 750 }], steps: [], feelings })
  assert.deepEqual({ ...profile, created: 0 }, { username: 'bob', name: 'Bob', created: 0 })
  for (const { created } of entries) assert.match(created, time)
  const byId = (x, y) => x.id.localeCompare(y.id)
  assert.deepEqual(entries.map(({ created, ...row }) => row).sort(byId), own.sort(byId))
  assert.equal(entries[0].date, '2019-01-05')

  const text = JSON.stringify(await b.call('export?owner=' + a.id))
  const hidden = ['sessions', 'invites']
    .flatMap((table) => db.prepare('SELECT hash FROM ' + table).all())
    .map((row) => row.hash)
  for (const user of db.prepare('SELECT salt,password_hash FROM users').all())
    hidden.push(user.salt, user.password_hash)
  hidden.push(password, seed, invite, code, key, b.cookie.split('=')[1], a.id)
  hidden.push('alisa', 'Alisa', 'Алисы', ...foreign.map((row) => row.id))
  assert.ok(hidden.length > 15)
  for (const secret of hidden) assert.ok(!text.includes(secret), secret)

  // The administrator gets no more than anybody else.
  const admin = JSON.stringify(await a.call('export'))
  for (const secret of ['bob', 'Bob', 'Омлет', key]) assert.ok(!admin.includes(secret), secret)
  await client().call('export', 'GET', undefined, 401)
})

test('daily measurements upsert, task rescheduling, history, goals and deleting', async (t) => {
  const { client } = fixture(t)
  const a = client()
  await a.join('Owner', seed)
  const tomorrow = '2026-12-24'
  const later = 'day?date=' + tomorrow
  const earlier = 'day?date=' + day
  const prior = await a.record('weight', { kg: 80 })
  assert.equal((await a.record('weight', { kg: 81 })).id, prior.id)
  await a.record('weight', { kg: 81.25, date: tomorrow })
  await a.call('entries/' + prior.id, 'PUT', { ...prior, date: tomorrow }, 409)
  const task = await a.record('tasks', { name: 'Test' })
  assert.equal(task.done, false)
  await a.call('entries/' + task.id, 'PUT', { ...task, done: true, date: tomorrow, previous: task })
  await a.call('entries/' + task.id, 'PUT', { ...task, previous: task }, 409)
  const meal = { name: 'Sample', protein: 30, fat: 20, carbs: 50, kcal: 500, grams: 250 }
  await a.record('meals', meal)
  await a.record('meals', meal)
  await a.record('workouts', { name: 'Run', minutes: 20 })
  assert.equal((await a.call(earlier)).entries.length, 4)
  assert.equal((await a.call(later)).entries.find((v) => v.type === 'tasks').done, true)
  await a.call('entries/' + task.id, 'DELETE')
  assert.equal((await a.call(later)).entries.length, 1)
  assert.equal((await a.call('history?from=' + day + '&to=' + tomorrow)).entries.length, 5)
  const { goals } = await a.call('goals', 'PUT', { kcal: 2200, perWeek: 4, goal: 'example' })
  assert.equal(goals.perWeek, 4)
  assert.deepEqual((await a.call('me')).goals, goals)
})

test('the foods of a meal are optional, checked and stay with it', async (t) => {
  const { client } = fixture(t)
  const a = client()
  await a.join('Owner', seed)
  const food = { name: 'Плов, яйцо', kcal: 620, protein: 25, fat: 33, carbs: 53 }
  const parts = [
    { id: 'plov', grams: 300 },
    { id: 173424, grams: 50 },
  ]
  const plain = await a.record('meals', food)
  assert.equal('parts' in plain, false)
  const { entry } = await a.call('entries/' + plain.id, 'PUT', { ...plain, parts, previous: plain })
  assert.deepEqual(entry.parts, parts)
  // The stored copy is compared with the one the phone had: the foods must not make them differ.
  const saved = await a.call('entries/' + entry.id, 'PUT', { ...entry, kcal: 600, previous: entry })
  assert.deepEqual(saved.entry.parts, parts)
  assert.deepEqual((await a.call('day?date=' + entry.date)).entries[0].parts, parts)
  for (const wrong of [
    [],
    'plov',
    [null],
    [{ id: 'plov' }],
    [{ id: 'plov', grams: 0 }],
    [{ id: 'Плов', grams: 100 }],
    [{ id: 1.5, grams: 100 }],
    [{ id: -1, grams: 100 }],
    Array(13).fill({ id: 173424, grams: 50 }),
  ])
    await a.call('entries', 'POST', { type: 'meals', date: entry.date, ...food, parts: wrong }, 400)
})

test('prices, the budget and products are optional and private', async (t) => {
  const { client } = fixture(t)
  const a = client(),
    b = client()
  await a.join('Owner', seed)
  await b.join('Bob', await a.invite())
  const food = { name: 'Творог', kcal: 125, protein: 17, fat: 5, carbs: 3 }
  const plain = await b.record('meals', food)
  assert.equal('price' in plain, false)
  // A meal saved before prices existed can still be edited, now with a price.
  const { entry } = await b.call('entries/' + plain.id, 'PUT', { ...plain, price: 500, previous: plain })
  assert.equal(entry.price, 500)
  for (const price of [-1, '500', 1e9])
    await b.call('entries', 'POST', { type: 'meals', date: day, ...food, price }, 400)
  // The administrator who may read the meals does not learn what they cost.
  await a.call('shares', 'POST', { owner: b.id, viewer: a.id, types: ['meals'] })
  const [seen] = (await a.call('day?date=' + day + '&owner=' + b.id)).entries
  assert.equal(seen.kcal, 125)
  assert.equal('price' in seen, false)
  assert.equal((await b.call('day?date=' + day)).entries[0].price, 500)

  const curd = { name: 'Творог 5%', price: 1000, grams: 400, piece: null, protein: 17, fat: 5, carbs: 3 }
  const { goals } = await b.call('goals', 'PUT', { protein: 120, budget: 8000, foods: [curd] })
  assert.equal(goals.budget, 8000)
  assert.deepEqual(goals.foods, [curd])
  assert.deepEqual((await b.call('me')).goals, goals)
  assert.deepEqual((await b.call('goals', 'PUT', {})).goals.foods, [curd])
  assert.deepEqual((await b.call('goals', 'PUT', { foods: [] })).goals.foods, [])
  for (const foods of [
    'curd',
    [null],
    [{ ...curd, name: '' }],
    [{ ...curd, protein: 0 }],
    [{ ...curd, carbs: 90 }],
    [{ ...curd, price: '1000' }],
    Array(31).fill(curd),
  ])
    await b.call('goals', 'PUT', { foods }, 400)
  for (const budget of [0, -1, '8000']) await b.call('goals', 'PUT', { budget }, 400)
})

test('barcode lookup checks the session and GTIN before fetching, with a separate limit per person', async (t) => {
  const { client } = fixture(t)
  const a = client(),
    b = client()
  const path = 'barcode?code=036000291452'
  const upstream = t.mock.method(globalThis, 'fetch', async () => Response.json({ status: 0 }))
  await a.call(path, 'GET', undefined, 401)
  await a.join('Owner', seed)
  await b.join('Guest', await a.invite())
  for (const query of [
    '',
    '?code=',
    '?code=12345678',
    '?code=96385074&code=96385074',
    '?code=96385074%0a',
    '?code=abc',
  ]) {
    await a.call('barcode' + query, 'GET', undefined, 400)
  }
  assert.equal(upstream.mock.callCount(), 0)
  t.mock.method(Date, 'now', () => now)
  let now = new Date().getTime()
  for (let i = 0; i < 60; i++) {
    assert.deepEqual(await a.call(path, 'GET', undefined, 404), { status: 0 })
  }
  await a.call('barcode?code=96385074', 'GET', undefined, 429)
  assert.equal(upstream.mock.callCount(), 60)
  const [url, options] = upstream.mock.calls[0].arguments
  assert.equal(
    url,
    'https://world.openfoodfacts.org/api/v2/product/036000291452.json?fields=code,product_name,product_name_ru,product_name_kk,brands,serving_quantity,product_quantity,nutriments',
  )
  assert.deepEqual(options.headers, { 'User-Agent': 'food-diary/1.0' })
  assert.equal(options.redirect, 'manual')
  assert.equal(options.cf.cacheTtlByStatus[200], 86400)
  assert.equal(options.body, undefined)
  assert.ok(options.signal instanceof AbortSignal)
  upstream.mock.mockImplementation(async () =>
    Response.json({ status: 1, product: { product_name_ru: 'Молоко' } }),
  )
  assert.equal((await b.call(path)).product.name, 'Молоко')
  now += 15 * 60000
  assert.equal((await a.call(path)).incomplete, true)
})

test('private pack labels survive goals patches and replay, never appearing in shared meals', async (t) => {
  const { client } = fixture(t)
  const a = client(),
    b = client()
  await a.join('Owner', seed)
  await b.join('Guest', await a.invite())
  const pack = {
    code: '96385074',
    name: 'Мой товар',
    kcal: 98,
    protein: 0,
    fat: 10,
    carbs: 2,
    grams: 50,
  }
  await b.call('goals', 'PUT', { packs: [{ ...pack, extra: 'discard' }] })
  assert.deepEqual((await b.call('me')).goals.packs, [pack])
  assert.deepEqual((await b.call('goals', 'PUT', { water: 1200 })).goals.packs, [pack])
  for (const bad of [
    null,
    { code: '96385075' },
    { name: '' },
    { name: 'a'.repeat(121) },
    { name: '<b>x' },
    { kcal: 951 },
    { kcal: -1 },
    { protein: '0' },
    { fat: 101 },
    { carbs: -1 },
    { protein: 94 },
    { grams: 0 },
    { grams: 10001 },
  ])
    await b.call('goals', 'PUT', { packs: [bad && { ...pack, ...bad }] }, 400)
  for (const packs of ['x', [pack, pack], Array(201).fill(pack)])
    await b.call('goals', 'PUT', { packs }, 400)
  const meal = {
    type: 'meals',
    date: day,
    name: 'Десерт',
    grams: 25,
    kcal: 24.5,
    protein: 0,
    fat: 2.5,
    carbs: 0.5,
    clientId: crypto.randomUUID(),
    pack: { ...pack, grams: 25 },
  }
  await b.call('entries', 'POST', { ...meal, pack: { ...pack, code: 'x' } }, 400)
  assert.deepEqual((await b.call('day?date=' + day)).entries, [])
  const { entry } = await b.call('entries', 'POST', meal)
  assert.deepEqual((await b.call('entries', 'POST', meal)).entry, entry)
  assert.equal('pack' in entry, false)
  assert.deepEqual((await b.call('me')).goals.packs, [meal.pack])
  const next = { ...pack, code: '036000291452' }
  await b.call('entries/' + entry.id, 'PUT', { ...entry, previous: entry, pack: next })
  assert.deepEqual((await b.call('me')).goals.packs, [next, meal.pack])
  await a.call('shares', 'POST', { owner: b.id, viewer: a.id, types: ['meals'] })
  const shared = await a.call('day?date=' + day + '&owner=' + b.id)
  assert.deepEqual(shared.entries, [entry])
  for (const data of [shared, await a.call('people'), await a.call('me'), await a.call('export')])
    assert.doesNotMatch(JSON.stringify(data), /96385074|036000291452|Мой товар/)
})

test('labels without a barcode are kept by name, with what the person calls them', async (t) => {
  const { client } = fixture(t)
  const a = client()
  await a.join('Owner', seed)
  const numbers = { protein: 11, fat: 6, carbs: 62, grams: 40 }
  const oats = { name: 'Каша «Добрый день»', said: 'моя каша', kcal: 361, ...numbers }
  const bar = { name: 'Батончик', kcal: 400, ...numbers }
  const parts = [{ id: 173904, grams: 40 }]
  const meal = { type: 'meals', date: day, name: 'Каша', kcal: 144.4, ...numbers, parts }
  const post = (pack, status) =>
    a.call('entries', 'POST', { ...meal, clientId: crypto.randomUUID(), pack }, status)
  const { entry } = await post([oats, { ...bar, extra: 'discard' }])
  assert.deepEqual(entry.parts, parts)
  assert.equal('pack' in entry, false)
  assert.deepEqual((await a.call('me')).goals.packs, [bar, oats])
  // The same name with other numbers takes the place of the old label.
  const { said, ...update } = { ...oats, name: 'каша «добрый день»', kcal: 350 }
  await post(update)
  assert.deepEqual((await a.call('me')).goals.packs, [{ ...update, said }, bar])
  for (const bad of [[], Array(13).fill(bar), [bar, { ...bar, said: '' }], { ...bar, said: '<b>' }])
    await post(bad, 400)
  await a.call('goals', 'PUT', { packs: [bar, { ...bar, name: 'БАТОНЧИК' }] }, 400)
  assert.equal((await a.call('day?date=' + day)).entries.length, 2)
})

test('the week plan and weekly habits are kept, checked and changed part by part', async (t) => {
  const { client } = fixture(t)
  const a = client()
  await a.join('Owner', seed)
  const crow = {
    name: 'Поза ворона',
    sets: 3,
    reps: 10,
    sec: true,
    volume: '3 × 10–30 сек',
    note: 'Дыши',
  }
  const legs = { name: 'Ноги', lifts: [{ name: 'Приседания', sets: 3, reps: 8 }, crow] }
  const week = [null, legs, null, { name: 'Футбол', lifts: [] }, null, null, null]
  const habit = {
    id: '6f1c0a52-8f0e-4c37-9d3b-0a1b2c3d4e5f',
    name: 'Растяжка',
    days: [3, 1, 1],
    since: day,
  }
  await a.call('goals', 'PUT', { kcal: 2100, week, weekSince: day })
  const { goals } = await a.call('goals', 'PUT', { habits: [habit] })
  assert.deepEqual(goals.week, week)
  assert.equal(goals.kcal, 2100)
  assert.deepEqual(goals.habits, [{ ...habit, days: [1, 3] }])
  assert.deepEqual((await a.call('me')).goals, goals)
  // A tick keeps the link to its habit.
  const tick = await a.record('tasks', { name: 'Растяжка', done: true, habit: habit.id })
  assert.equal(tick.habit, habit.id)
  const bad = (lift) => ({
    week: [{ name: 'Ноги', lifts: [{ ...legs.lifts[0], ...lift }] }, ...Array(6).fill(null)],
  })
  for (const patch of [
    { week: [legs] },
    { week: 'legs' },
    bad({ sets: 0 }),
    bad({ sets: 21 }),
    bad({ reps: 1.5 }),
    bad({ name: '' }),
    bad({ volume: 'x'.repeat(61) }),
    bad({ note: 'x'.repeat(241) }),
    bad({ note: 5 }),
    { week: [{ name: '', lifts: [] }, ...Array(6).fill(null)] },
    { week: [{ name: 'Много', lifts: Array(31).fill(legs.lifts[0]) }, ...Array(6).fill(null)] },
    { habits: [{ ...habit, days: [] }] },
    { habits: [{ ...habit, days: [7] }] },
    { habits: [{ ...habit, id: 'x' }] },
    { habits: Array(21).fill(habit) },
    { about: { sex: 'x' } },
    null,
    'week',
  ])
    await a.call('goals', 'PUT', patch, 400)
  assert.deepEqual((await a.call('me')).goals, goals)
  assert.equal((await a.call('goals', 'PUT', { week: null, weekSince: null })).goals.week, null)
})

test('a plan keeps its warm-up, cardio and cool-down in minutes', async (t) => {
  const a = fixture(t).client()
  await a.join('Owner', seed)
  const warm = {
    name: 'Разминка',
    sets: 1,
    reps: 1,
    volume: '5–7 мин',
    note: 'Суставная. '.repeat(40).trim(),
    part: 'warm',
    minutes: 5,
  }
  const squats = { name: 'Приседания', sets: 3, reps: 8 }
  const week = (...lifts) => ({ week: [{ name: 'Ноги', lifts }, ...Array(6).fill(null)] })
  const plan = week(warm, squats, { name: 'Кардио', sets: 1, reps: 1, part: 'cardio' })
  assert.deepEqual((await a.call('goals', 'PUT', plan)).goals.week, plan.week)
  for (const lift of [
    { ...warm, part: 'rest' },
    { ...warm, part: 'toString' },
    { ...warm, minutes: 0 },
    { ...warm, minutes: 1441 },
    { ...warm, minutes: 'долго' },
    { ...warm, note: 'x'.repeat(501) },
  ])
    await a.call('goals', 'PUT', week(lift), 400)
  // Parts do not take the place of exercises, but their number has a limit too.
  await a.call('goals', 'PUT', week(...Array(30).fill(squats), ...Array(10).fill(warm)))
  await a.call('goals', 'PUT', week(...Array(31).fill(squats), warm), 400)
  await a.call('goals', 'PUT', week(...Array(41).fill(warm)), 400)
})

test('oddly shaped or oversized goals payloads are rejected without wiping saved data', async (t) => {
  const { env, client } = fixture(t)
  const a = client()
  await a.join('Owner', seed)
  const profile = { sex: 'm', born: 1995, height: 180, aim: 'keep' }
  const habit = {
    id: '6f1c0a52-8f0e-4c37-9d3b-0a1b2c3d4e5f',
    name: 'Растяжка',
    days: [1, 3],
    since: day,
  }
  const squats = { name: 'Приседания', sets: 3, reps: 8 }
  const saved = (await a.call('goals', 'PUT', { about: profile, habits: [habit] })).goals
  const weekOf = (...lifts) => ({ week: [{ name: 'Ноги', lifts }, ...Array(6).fill(null)] })

  for (const patch of [
    // Non-object `about` previously returned 200 and wiped the saved profile to all nulls.
    { about: 'hello' },
    { about: [1, 2] },
    { about: 42 },
    { about: true },
    // Duplicate habit IDs and unbounded weekday lists.
    { habits: [habit, { ...habit, name: 'Другое' }] },
    { habits: [{ ...habit, days: Array(15).fill(0) }] },
    { habits: ['x'] },
    { habits: [[]] },
    // Malformed week day, lift flags, falsy non-string fields, and part rows with non-1 sets/reps.
    { week: ['legs', ...Array(6).fill(null)] },
    { week: [[], ...Array(6).fill(null)] },
    weekOf([]),
    weekOf({ ...squats, sec: 'yes' }),
    weekOf({ ...squats, sec: 1 }),
    weekOf({ ...squats, volume: false }),
    weekOf({ ...squats, volume: 0 }),
    weekOf({ ...squats, note: false }),
    weekOf({ ...squats, note: 0 }),
    weekOf({ name: 'Разминка', sets: 5, reps: 10, part: 'warm' }),
    // Non-object foods, reminders, ease, and array previous.
    { foods: [[]] },
    { reminders: [] },
    { ease: 'x' },
    { ease: [] },
    { ease: { since: day, until: day } },
    { ease: { since: day, until: day, light: 'yes' } },
    { ease: { since: day, until: day, places: Array(17).fill('knee') } },
    { kcal: 2000, previous: [] },
  ])
    await a.call('goals', 'PUT', patch, 400)

  // Saved profile and habits stay intact after rejected requests.
  const after = (await a.call('me')).goals
  assert.deepEqual(after.about, saved.about)
  assert.deepEqual(after.habits, saved.habits)

  // Taking back an ease sets until before since and stays valid while light or places are present.
  await a.call('goals', 'PUT', { ease: { since: '2026-12-23', until: '2026-12-22', light: true } })

  // A streamed body larger than 200 KB without Content-Length is still rejected with 413.
  const chunks = ['{"goal":"', 'x'.repeat(110_000), 'x'.repeat(110_000), '"}']
  const body = new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(new TextEncoder().encode(chunk))
      controller.close()
    },
  })
  const big = await worker.fetch(
    new Request(origin + '/api/goals', {
      method: 'PUT',
      duplex: 'half',
      headers: { 'Content-Type': 'application/json', Origin: origin, Cookie: a.cookie },
      body,
    }),
    env,
  )
  assert.equal(big.status, 413)
})

test('water is one number per day and follows the access to meals', async (t) => {
  const { client } = fixture(t)
  const a = client(),
    b = client()
  await a.join('Owner', seed)
  await b.join('bob', (await a.call('invites', 'POST', {})).invite)
  await b.call('water', 'PUT', { date: day, ml: 250 })
  await b.call('water', 'PUT', { date: day, ml: 500 })
  const drunk = (r) => r.entries.filter((e) => e.type === 'water').map((e) => e.ml)
  const range = 'history?from=' + day + '&to=' + day
  assert.deepEqual(drunk(await b.call(range)), [500])
  await a.call('shares', 'POST', { owner: b.id, viewer: a.id, types: ['sleep'] })
  assert.deepEqual(drunk(await a.call(range + '&owner=' + b.id)), [])
  await a.call('shares', 'POST', { owner: b.id, viewer: a.id, types: ['meals'] })
  assert.deepEqual(drunk(await a.call(range + '&owner=' + b.id)), [500])
  assert.deepEqual(drunk(await a.call(range)), [])
  for (const ml of [-1, 20001, '250', null, 1.5]) await b.call('water', 'PUT', { date: day, ml }, 400)
})

test('answers about well-being are one row a day and nobody else ever reads them', async (t) => {
  const { db, client } = fixture(t)
  const a = client(),
    b = client()
  await a.join('Owner', seed)
  await b.join('bob', await a.invite())
  const range = 'history?from=' + day + '&to=' + day
  assert.deepEqual((await b.call(range)).feelings, [])
  const say = async (answers) => (await b.call('feeling', 'PUT', { date: day, ...answers })).entry
  const row = { id: 'feeling-' + day, type: 'feeling', date: day }
  assert.deepEqual(await say({ morning: 'soso' }), { ...row, morning: 'soso' })
  // The evening adds to the morning, `null` takes one answer back, also before anything was said.
  assert.deepEqual(await say({ after: 'hard' }), { ...row, morning: 'soso', after: 'hard' })
  const felt = { ...row, morning: 'soso', pain: 'shoulder' }
  assert.deepEqual(await say({ after: null, pain: 'shoulder' }), felt)
  assert.deepEqual((await b.call(range)).feelings, [felt])
  const other = { date: '2025-01-01', pain: null }
  assert.deepEqual((await b.call('feeling', 'PUT', other)).entry, {
    ...{ id: 'feeling-2025-01-01', type: 'feeling', date: '2025-01-01' },
  })
  // They are no entry, so a page from before does not meet a type that it does not know.
  assert.deepEqual((await b.call(range)).entries, [])

  // Every category is open to the administrator, the answers and the lighter week are not among them.
  const types = ['meals', 'sleep', 'weight', 'workouts', 'steps']
  await b.call('goals', 'PUT', { ease: { since: day, until: day, places: ['shoulder'] } })
  await b.record('workouts', { name: 'Жим', minutes: 5 })
  await a.call('shares', 'POST', { owner: b.id, viewer: a.id, types })
  await a.call('shares', 'POST', { owner: b.id, viewer: a.id, types: ['feelings'] }, 400)
  await a.call('shares', 'POST', { owner: b.id, viewer: a.id, types: ['feeling'] }, 400)
  const seen = await a.call(range + '&owner=' + b.id)
  assert.equal(seen.entries.length, 1)
  assert.equal(Object.hasOwn(seen, 'feelings'), false)
  const all = [seen, await a.call('day?date=' + day + '&owner=' + b.id), await a.call('people')]
  assert.doesNotMatch(JSON.stringify(all), /shoulder|soso|ease/)
  assert.deepEqual((await a.call(range)).feelings, [])
  // Nobody writes for somebody else.
  await a.call('feeling', 'PUT', { date: day, after: 'easy', owner: b.id })
  assert.deepEqual((await b.call(range)).feelings, [felt])

  for (const wrong of [
    ...[
      {},
      { after: 'great' },
      { morning: 1 },
      { pain: 'heart' },
      { pain: ['neck'] },
      { after: 'toString' },
    ],
    { date: '2025-02-30', after: 'easy' },
  ])
    await b.call('feeling', 'PUT', { date: day, ...wrong }, 400)
  await client().call('feeling', 'PUT', { date: day, after: 'easy' }, 401)

  db.prepare('DELETE FROM users WHERE id=?').run(b.id)
  assert.deepEqual(
    db
      .prepare('SELECT DISTINCT owner FROM feelings')
      .all()
      .map((r) => r.owner),
    [a.id],
  )
})

test('a lighter week, a pause and the weight of the plan are checked and outlive an older page', async (t) => {
  const { client } = fixture(t)
  const a = client()
  await a.join('Owner', seed)
  const put = (goals, status) => a.call('goals', 'PUT', goals, status)
  const ease = { since: '2026-12-01', until: '2026-12-07' }
  const saved = await put({ ease: { ...ease, light: true, places: ['knee', 'knee'], more: 1 } })
  assert.deepEqual(saved.goals.ease, { ...ease, light: true, places: ['knee'] })
  for (const wrong of [
    { ...ease, places: ['heart'] },
    { ...ease, places: 'knee' },
    { since: ease.since },
    { ...ease, until: 'soon' },
  ])
    await put({ ease: wrong }, 400)
  const day1 = (lift) => ({
    week: [{ name: 'Верх', lifts: [lift] }, null, null, null, null, null, null],
  })
  const press = { name: 'Жим лёжа', sets: 5, reps: 6 }
  const { goals } = await put(day1({ ...press, kg: 62.5 }))
  assert.equal(goals.week[0].lifts[0].kg, 62.5)
  for (const kg of [0, -5, 1001, '60']) await put(day1({ ...press, kg }), 400)
  // A page from before sends only what it knows, the rest stays.
  const { goals: later } = await put({ goal: 'Сила' })
  assert.deepEqual([later.ease, later.week], [goals.ease, goals.week])
  assert.equal((await put(day1(press))).goals.week[0].lifts[0].kg, undefined)
  assert.equal((await put({ ease: null })).goals.ease, undefined)
})

test('weight and measurements of one day are added to each other', async (t) => {
  const { client } = fixture(t)
  const a = client()
  await a.join('Owner', seed)
  const first = await a.record('weight', { kg: 74.5 })
  const both = await a.record('weight', { waist: 80, arm: 34.5 })
  assert.equal(both.id, first.id)
  assert.deepEqual([both.kg, both.waist, both.arm], [74.5, 80, 34.5])
  await a.call('entries', 'POST', { type: 'weight', date: day }, 400)
  await a.call('entries', 'POST', { type: 'weight', date: day, waist: -1 }, 400)
})

test('validation rejects invalid dates, malformed goals and out of range entries', async (t) => {
  const { client } = fixture(t)
  const a = client()
  await a.join('Owner', seed)
  await a.call('day?date=2025-02-29', 'GET', undefined, 400)
  await a.call('history?from=2025-02-01&to=2026-12-01', 'GET', undefined, 400)
  await a.call('history?from=2026-12-02&to=2026-12-01', 'GET', undefined, 400)
  await a.call('goals', 'PUT', { weight: -1 }, 400)
  for (const perWeek of [0, 8, 2.5, '3']) await a.call('goals', 'PUT', { perWeek }, 400)
  await a.call('goals', 'PUT', { goal: 'a'.repeat(201_000) }, 413)
  await a.call('goals', 'PUT', [1], 400)
  for (const data of [
    { type: 'tasks', name: 'task', done: 1 },
    { type: 'meals', name: 'food', grams: 1 },
    { type: 'workouts', name: 'squats', reps: 1.5 },
    { type: 'workouts', name: 'squats', kg: -1 },
    { type: 'weight', kg: '123' },
    { type: 'sleep', hours: 25 },
    { type: 'sleep', hours: 0 },
    { type: 'unknown' },
  ])
    await a.call('entries', 'POST', { date: day, ...data }, 400)
  assert.equal((await a.call('day?date=' + day)).entries.length, 0)
})

test('a reviewed plan is atomic, private and retrying never duplicates or restores deleted tasks', async (t) => {
  const { client } = fixture(t)
  const a = client(),
    b = client()
  await a.join('owner', seed)
  await b.join('guest', await a.invite())
  const body = {
    requestId: crypto.randomUUID(),
    tasks: [
      { date: day, name: 'One' },
      { date: day, name: 'Two' },
    ],
  }
  const get = async () => (await a.call('day?date=' + day)).entries
  await a.call('plan', 'POST', { ...body, tasks: [...body.tasks, { date: day, name: '' }] }, 400)
  assert.equal((await get()).length, 0)
  await Promise.all([a.call('plan', 'POST', body), a.call('plan', 'POST', body)])
  const entries = await get()
  assert.deepEqual(
    entries.map((e) => e.name),
    ['One', 'Two'],
  )
  assert.equal((await b.call('day?date=' + day)).entries.length, 0)
  await a.call('entries/' + entries[0].id, 'DELETE', {})
  await a.call('plan', 'POST', body)
  await a.call('plan', 'POST', { ...body, tasks: [body.tasks[0]] }, 409)
  assert.equal((await get()).length, 1)
})

test('strength sets preserve order, count only completed sets and support legacy workouts', async (t) => {
  const a = fixture(t).client()
  await a.join('Owner', seed)
  const first = { kg: 0, reps: 10, done: true }
  const setsData = [first, { kg: 12.5, reps: 6, done: true }, { kg: 20, reps: 4, done: false }]
  const workout = await a.record('workouts', {
    name: '  Pull up  ',
    minutes: 15,
    setsData,
    sets: 999,
    reps: 1000,
    kg: 999,
  })
  assert.deepEqual(workout, {
    id: workout.id,
    type: 'workouts',
    date: day,
    name: 'Pull up',
    minutes: 15,
    setsData,
    sets: 2,
    reps: null,
    kg: null,
    note: '',
  })
  const started = await a.record('workouts', {
    name: 'Press',
    setsData: [{ ...first, done: false }],
  })
  assert.equal(started.sets, 0)
  assert.equal(started.reps, null)
  const full = await a.record('workouts', { name: 'Push up', setsData: Array(20).fill(first) })
  assert.equal(full.sets, 20)
  assert.equal(full.reps, 10)
  assert.equal(full.kg, 0)
  const legacy = await a.record('workouts', { name: 'Press', kg: 12, sets: 2, reps: 10 })
  assert.ok(!('setsData' in legacy))
  assert.equal(legacy.sets, 2)
  const { entry } = await a.call('entries/' + legacy.id, 'PUT', {
    ...legacy,
    previous: legacy,
    setsData,
  })
  assert.equal(entry.sets, 2)
  assert.deepEqual(entry.setsData, setsData)
})

test('a set keeps how hard it was, an older page cannot delete it and nobody else sees it', async (t) => {
  const { db, client } = fixture(t)
  const a = client(),
    b = client()
  await a.join('Owner', seed)
  await b.join('Bob', await a.invite())
  const plain = { kg: 60, reps: 12, done: true }
  const setsData = [
    { ...plain, feel: 'easy' },
    { ...plain, feel: null },
    { kg: 60, reps: 8, done: true, feel: 'failed', aim: 12 },
    { kg: 60, reps: null, done: false, feel: 'failed', aim: 12 },
  ]
  const kept = [setsData[0], plain, setsData[2], setsData[3]]
  const first = await a.record('workouts', { name: 'Press', setsData })
  assert.deepEqual(first.setsData, kept)
  // Nothing done is no completed set.
  assert.equal(first.sets, 3)
  const own = async () => (await a.call('day?date=' + day)).entries[0]
  assert.deepEqual(await own(), first)

  // A record without marks is stored with exactly the text from before, otherwise old copies would clash.
  const bare = await a.record('workouts', { name: 'Row', setsData: [{ ...plain, feel: null }] })
  const { data } = db.prepare('SELECT data FROM entries WHERE id=?').get(bare.id)
  assert.deepEqual(JSON.parse(data).setsData, [plain])
  assert.match(data, /"setsData":\[\{"kg":60,"reps":12,"done":true\}\]/)
  await a.call('entries/' + bare.id, 'DELETE')

  // The page from before the marks sends the sets without a word about them.
  const put = (previous, sets) =>
    a.call('entries/' + first.id, 'PUT', { ...previous, previous, setsData: sets })
  const old = kept.map(({ feel, aim, ...set }) => set)
  const more = [...old, { ...plain, reps: 11 }]
  const second = (await put(first, more)).entry
  assert.deepEqual(second.setsData, [...kept, more[4]])
  // The new page says "none", and a set that is another one now loses the mark that cannot be true.
  const third = (await put(second, [{ ...plain, feel: null }, plain, { ...plain, reps: 12 }, plain]))
    .entry
  assert.deepEqual(third.setsData, [plain, plain, plain, plain])

  // An export can be sent back as it is.
  const again = (await put(third, setsData)).entry
  const [row] = (await a.call('export')).entries
  assert.deepEqual(row.setsData, kept)
  const { id, created, ...copy } = row
  assert.deepEqual((await b.call('entries', 'POST', copy)).entry.setsData, kept)
  assert.deepEqual(again.setsData, kept)

  // Somebody who may read trainings sees the sets and not how they felt.
  await a.call('shares', 'POST', { owner: a.id, viewer: b.id, types: ['workouts'] })
  const seen = (await b.call('day?date=' + day + '&owner=' + a.id)).entries[0]
  assert.deepEqual(seen.setsData, old)
  assert.doesNotMatch(JSON.stringify(seen), /feel|aim|failed/)
})

test('a mark that cannot be true is refused', async (t) => {
  const a = fixture(t).client()
  await a.join('Owner', seed)
  const set = { kg: 60, reps: 8, done: true }
  for (const wrong of [
    { ...set, feel: 'fine' },
    { ...set, feel: 'toString' },
    { ...set, feel: 7 },
    { ...set, feel: 'easy', aim: 12 },
    { ...set, aim: 12 },
    { ...set, done: false, feel: 'easy' },
    { ...set, feel: 'failed' },
    { ...set, feel: 'failed', aim: 8 },
    { ...set, feel: 'failed', aim: 8.5 },
    { ...set, feel: 'failed', aim: '12' },
    { ...set, feel: 'failed', aim: 10001 },
    { ...set, done: false, feel: 'failed', aim: 12 },
  ]) {
    const body = { type: 'workouts', date: day, name: 'Press', setsData: [wrong] }
    const { error } = await a.call('entries', 'POST', body, 400)
    assert.equal(error, 'Проверьте отметку подхода.', JSON.stringify(wrong))
  }
})

test('old repetitions of an exercise that is timed now are marked, never rewritten', async (t) => {
  const { client, db } = fixture(t)
  const a = client()
  await a.join('Owner', seed)
  const stored = (id) => ({ ...db.prepare('SELECT data, created FROM entries WHERE id = ?').get(id) })
  const setsData = [{ kg: 0, reps: 20, done: true }]
  const made = {}
  for (const name of ['Скалолаз', 'Планка', 'Приседания'])
    made[name] = await a.record('workouts', { name, setsData })
  const age = (when) => db.prepare('UPDATE entries SET created = ?').run(Date.parse(when))
  const read = async () =>
    Object.fromEntries((await a.call('day?date=' + day)).entries.map((e) => [e.name, e]))

  age('2027-01-10')
  for (const row of Object.values(await read())) assert.equal('inReps' in row, false, row.name)
  age('2026-12-01')
  const old = await read()
  assert.equal(old['Скалолаз'].inReps, true)
  assert.equal('inReps' in old['Планка'], false)
  assert.equal('inReps' in old['Приседания'], false)

  // The mark comes back with a change of the record and must not reach the database.
  const { entry } = await a.call('entries/' + made['Скалолаз'].id, 'PUT', {
    ...old['Скалолаз'],
    previous: old['Скалолаз'],
    note: 'Легко',
  })
  assert.equal(entry.inReps, true)
  assert.deepEqual(entry.setsData, setsData)
  const { data, created } = stored(entry.id)
  assert.equal('inReps' in JSON.parse(data), false)
  assert.equal(created, Date.parse('2026-12-01'))
})

test('a record says itself that it holds seconds, whenever and of whatever it was made', async (t) => {
  const { client, db } = fixture(t)
  const a = client()
  await a.join('Owner', seed)
  const setsData = [{ kg: 0, reps: 20, done: true }]
  const pose = await a.record('workouts', { name: 'Поза ворона', setsData, sec: true })
  assert.equal(pose.sec, true)
  await a.record('workouts', { name: 'Скалолаз', setsData, sec: true })
  await a.record('workouts', { name: 'Прогулка фермера', setsData, sec: false })
  await a.record('workouts', { name: 'Скакалка', sets: 3, reps: 100 })
  await a.record('workouts', { name: 'Приседания', setsData })
  db.prepare('UPDATE entries SET created = ?').run(Date.parse('2026-12-01'))
  const { entries } = await a.call('day?date=' + day)
  const marks = Object.fromEntries(entries.map((e) => [e.name, [e.sec, e.inReps]]))
  assert.deepEqual(marks, {
    'Поза ворона': [true, undefined],
    Скалолаз: [true, undefined],
    'Прогулка фермера': [false, undefined],
    // Written down before with a form that had one line for all sets.
    Скакалка: [undefined, true],
    Приседания: [undefined, undefined],
  })
  // The mark is a part of the record when it is changed.
  const { entry } = await a.call('entries/' + pose.id, 'PUT', { ...pose, previous: pose, note: 'Легко' })
  assert.deepEqual([entry.sec, entry.note], [true, 'Легко'])
  const stale = { ...entry, note: 'Тяжело', previous: { ...entry, sec: false } }
  await a.call('entries/' + pose.id, 'PUT', stale, 409)
})

test('a plan holds minutes of cardio in seconds', async (t) => {
  const a = fixture(t).client()
  await a.join('Owner', seed)
  const plan = (name, reps) => ({
    week: [{ name: 'Кардио', lifts: [{ name, sets: 1, reps }] }, ...Array(6).fill(null)],
  })
  const { goals } = await a.call('goals', 'PUT', plan('Беговая дорожка', 3600))
  assert.equal(goals.week[0].lifts[0].reps, 3600)
  await a.call('goals', 'PUT', plan('Беговая дорожка', 10001), 400)
  await a.call('goals', 'PUT', plan('Приседания', 1001), 400)
  // Any exercise may be planned in seconds.
  const pose = plan('Поза ворона', 1200)
  Object.assign(pose.week[0].lifts[0], { sec: true, volume: '1 × 20 мин', note: 'Дыши' })
  assert.deepEqual((await a.call('goals', 'PUT', pose)).goals.week[0].lifts, pose.week[0].lifts)
})

test('planned sets retain blank fields and their positions when a workout is saved and resumed', async (t) => {
  const a = fixture(t).client()
  await a.join('Owner', seed)
  const blank = { kg: null, reps: null, done: false }
  const first = { kg: 0, reps: 8, done: true }
  const setsData = [first, blank, blank]
  const previous = await a.record('workouts', { name: 'Pull up', setsData })
  assert.deepEqual(previous.setsData, setsData)
  assert.equal(previous.sets, 1)
  assert.equal(previous.kg, 0)
  assert.deepEqual((await a.call('day?date=' + day)).entries, [previous])

  const draft = [first, { ...blank, kg: 10 }, { ...blank, reps: 4 }]
  const { entry } = await a.call('entries/' + previous.id, 'PUT', {
    ...previous,
    previous,
    setsData: draft,
  })
  assert.equal(entry.sets, 1)
  assert.deepEqual(entry.setsData, draft)
  assert.deepEqual((await a.call('day?date=' + day)).entries, [entry])
})

test('strength API rejects invalid per-set values and malformed client IDs', async (t) => {
  const a = fixture(t).client()
  await a.join('Owner', seed)
  const one = { kg: 0, reps: 1, done: false }
  const base = { date: day, type: 'workouts', name: 'Test' }
  for (const setsData of [
    null,
    {},
    [],
    Array(21).fill(one),
    [null],
    [one, {}],
    [{ ...one, kg: -1 }],
    [{ ...one, kg: '0' }],
    [{ ...one, kg: null, done: true }],
    [{ ...one, reps: null, done: true }],
    [{ kg: null, reps: null, done: true }],
    [{ done: false }],
    [{ ...one, reps: 1.5 }],
    [{ ...one, reps: 0 }],
    [{ ...one, reps: '1' }],
    [{ ...one, done: 'true' }],
    [{ kg: 0, reps: 2 }],
  ])
    await a.call('entries', 'POST', { ...base, setsData }, 400)
  for (const clientId of [null, '', 'abc', 123, '-'.repeat(36)]) {
    await a.call('entries', 'POST', { ...base, clientId }, 400)
  }
  assert.deepEqual((await a.call('day?date=' + day)).entries, [])
})

test('workout retries are atomic per account and stale saves cannot undo newer changes', async (t) => {
  const { client } = fixture(t)
  const a = client(),
    b = client()
  await a.join('Owner', seed)
  await b.join('Guest', await a.invite())
  const clientId = crypto.randomUUID()
  const setsData = [{ kg: 30, reps: 10, done: false }]
  const body = { clientId, type: 'workouts', date: day, name: 'Squat', setsData }
  const save = (who, data = body, status = 200) => who.call('entries', 'POST', data, status)
  const [first, second] = await Promise.all([save(a), save(a)])
  const previous = first.entry
  assert.deepEqual(first, second)
  assert.deepEqual(await save(a, { ...body, clientId: clientId.toUpperCase() }), first)
  assert.equal((await a.call('day?date=' + day)).entries.length, 1)
  assert.notEqual((await save(b)).entry.id, previous.id)
  await save(a, { ...body, name: 'Other' }, 409)
  await save(a, { ...body, date: '2026-12-24' }, 409)
  await a.call('shares', 'POST', { owner: a.id, viewer: b.id, types: ['workouts'] })
  const read = async () => (await b.call('day?date=' + day + '&owner=' + a.id)).entries
  assert.deepEqual(await read(), [previous])
  const path = 'entries/' + previous.id
  const update = { ...previous, previous, setsData: [{ ...setsData[0], done: true }] }
  await b.call(path, 'PUT', update, 404)
  await b.call(path, 'DELETE', undefined, 404)
  const { entry } = await a.call(path, 'PUT', update)
  assert.equal(entry.sets, 1)
  await a.call(path, 'PUT', { ...previous, previous }, 409)
  await save(a, body, 409)
  assert.deepEqual(await read(), [entry])
  await a.call(path, 'DELETE')
  await save(a, body, 409)
  assert.deepEqual(await read(), [])
})

test('changing a password needs the current one and signs out other devices', async (t) => {
  const { client } = fixture(t)
  const phone = client(),
    laptop = client()
  await phone.join('Owner', seed)
  await laptop.call('login', 'POST', { username: 'owner', password })
  const next = 'another-local-password'
  await client().call('password', 'PUT', { current: password, password: next }, 401)
  await phone.call('password', 'PUT', { current: 'not the password', password: next }, 403)
  await phone.call('password', 'PUT', { password: next }, 403)
  await phone.call('password', 'PUT', { current: password, password: 'short' }, 400)
  assert.ok((await laptop.call('me')).user)
  await phone.call('password', 'PUT', { current: password, password: next })
  assert.ok((await phone.call('me')).user)
  assert.equal((await laptop.call('me')).user, null)
  await laptop.call('login', 'POST', { username: 'owner', password }, 401)
  await laptop.call('login', 'POST', { username: 'owner', password: next })
})

test('a reset code works once, for one member, and cannot register an account', async (t) => {
  const { db, client } = fixture(t)
  const a = client(),
    b = client(),
    c = client(),
    guest = client()
  await a.join('Owner', seed)
  await b.join('Bob', await a.invite())
  await c.join('Cat', await a.invite())
  const next = 'fresh-local-password'
  await b.call('resets', 'POST', { user: c.id }, 403)
  await a.call('resets', 'POST', { user: a.id }, 400)
  await a.call('resets', 'POST', { user: 'nobody' }, 404)
  const stale = (await a.call('resets', 'POST', { user: b.id })).code
  const { code } = await a.call('resets', 'POST', { user: b.id })
  const attempt = (username, value, status, chosen = next) =>
    guest.call('reset', 'POST', { username, code: value, password: chosen }, status)
  await attempt('bob', stale, 403)
  await attempt('cat', code, 403)
  await attempt('missing', code, 403)
  await attempt('bob', code, 400, 'short')
  await guest.call('register', 'POST', { username: 'mallory', password, invite: code }, 403)
  await guest.call('register', 'POST', { username: 'mallory', password, invite: `reset:${b.id}:` }, 403)
  assert.ok((await b.call('me')).user)
  await attempt('bob', code, 200)
  assert.equal((await b.call('me')).user, null)
  assert.ok((await c.call('me')).user)
  await b.call('login', 'POST', { username: 'bob', password }, 401)
  await b.call('login', 'POST', { username: 'bob', password: next })
  await attempt('bob', code, 403)
  const old = (await a.call('resets', 'POST', { user: b.id })).code
  db.exec('UPDATE invites SET expires=0')
  await attempt('bob', old, 403)
  const stored = JSON.stringify(db.prepare('SELECT * FROM invites').all())
  assert.ok(!stored.includes(old))
  // An invite is not a reset code either.
  await attempt('bob', await a.invite(), 403)
})

test('a retry after a lost answer succeeds, a real conflict still fails', async (t) => {
  const { db, client } = fixture(t)
  const a = client()
  await a.join('Owner', seed)
  const entries = () => db.prepare('SELECT COUNT(*) AS n FROM entries').get().n
  const set = (reps) => ({ kg: 60, reps, done: true })
  const lift = { type: 'workouts', date: day, name: 'Squat' }
  const first = await a.record('workouts', { name: 'Squat', setsData: [set(8)] })
  const update = { ...lift, setsData: [set(8), set(7)], previous: first }
  const saved = (await a.call('entries/' + first.id, 'PUT', update)).entry
  // The phone never saw that answer and sends the same request again.
  assert.deepEqual((await a.call('entries/' + first.id, 'PUT', update)).entry, saved)
  await a.call('entries/' + first.id, 'PUT', { ...update, setsData: [set(1)] }, 409)

  for (const [type, data] of [
    ['meals', { name: 'Рис', kcal: 300, protein: 6, fat: 1, carbs: 66 }],
    ['tasks', { name: 'Растяжка' }],
    ['workouts', { name: 'Бег', minutes: 30 }],
  ]) {
    const clientId = crypto.randomUUID()
    const before = entries()
    const one = await a.record(type, { ...data, clientId })
    const two = await a.record(type, { ...data, clientId })
    assert.equal(one.id, two.id)
    assert.equal(one.type, type)
    assert.equal(entries(), before + 1)
    await a.call('entries', 'POST', { type, date: day, ...data, name: 'Другое', clientId }, 409)
  }
})

test('a meal edited from an old copy does not overwrite a newer one', async (t) => {
  const { client } = fixture(t)
  const phone = client()
  await phone.join('Owner', seed)
  const meal = { name: 'Суп', kcal: 100, protein: 5, fat: 3, carbs: 12 }
  const old = await phone.record('meals', { ...meal, meal: 'Обед', grams: 250 })
  const put = (changes, status) =>
    phone.call('entries/' + old.id, 'PUT', { ...old, ...changes, previous: old }, status)
  await put({ kcal: 500 }, 200)
  await put({ name: 'Борщ' }, 409)
  const { entries } = await phone.call('day?date=' + day)
  assert.equal(entries[0].kcal, 500)
})

test('sessions in use are extended, at most once a day', async (t) => {
  const { db, client } = fixture(t)
  const a = client()
  await a.join('Owner', seed)
  const expires = () => db.prepare('SELECT expires FROM sessions').get().expires
  const fresh = expires()
  await a.call('day?date=' + day)
  assert.equal(expires(), fresh)
  db.prepare('UPDATE sessions SET expires=?').run(Date.now() + 60000)
  const cookie = a.cookie
  a.cookie = ''
  await a.call('day?date=' + day, 'GET', undefined, 401)
  a.cookie = cookie
  await a.call('day?date=' + day)
  assert.ok(expires() > Date.now() + 13 * 86400000)
  assert.equal(a.cookie, cookie)
})

test('a reset that lands during a login or a password change wins', async (t) => {
  const { db, env, client } = fixture(t)
  const a = client(),
    other = client()
  await a.join('Owner', seed)
  const { batch } = env.DB
  // Replace the stored hash just before the final write, after the old password was accepted.
  const interrupt = () => {
    let calls = 0
    env.DB.batch = (queries) => {
      if (++calls === 2) db.exec("UPDATE users SET password_hash='" + '0'.repeat(64) + "'")
      return batch(queries)
    }
  }
  const original = db.prepare('SELECT password_hash FROM users').get().password_hash
  interrupt()
  await other.call('login', 'POST', { username: 'owner', password }, 401)
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM sessions').get().n, 1)
  db.prepare('UPDATE users SET password_hash=?').run(original)
  interrupt()
  await a.call('password', 'PUT', { current: password, password: 'one more password' }, 409)
  assert.equal(db.prepare('SELECT password_hash FROM users').get().password_hash, '0'.repeat(64))
})

async function stepsFixture(t) {
  let now = Date.parse('2026-12-23T10:00:00Z')
  t.mock.method(Date, 'now', () => now)
  const { client, env, db } = fixture(t)
  const a = client(),
    b = client()
  await a.join('Alice', seed)
  await b.join('Bob', await a.invite())
  const { key, device } = await b.call('steps/keys', 'POST', { name: 'Pixel' })
  const send = async (data, status = 200, token = key, headers = {}) => {
    const request = new Request(origin + '/api/steps/device', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(data),
    })
    const response = await worker.fetch(request, env)
    assert.equal(response.status, status)
    assert.equal(response.headers.get('Cache-Control'), 'private, no-store')
    assert.equal(response.headers.get('Set-Cookie'), null)
    const body = await response.json()
    if (status === 200) assert.deepEqual(body, { ok: true })
    else assert.deepEqual(Object.keys(body), ['error'])
    return body
  }
  return { a, b, client, db, env, key, device, send, advance: (ms) => (now += ms) }
}

test('step keys are write-only, scoped to their creator and individually revocable', async (t) => {
  const { a, b, db, key, device, send, client } = await stepsFixture(t)
  const row = { date: day, count: 1250 }
  const auth = { Authorization: 'Bearer ' + key }
  assert.deepEqual(Object.keys(device).sort(), ['created', 'id', 'name'])
  assert.equal(device.name, 'Pixel')
  assert.deepEqual(await b.call('steps/keys'), { keys: [device] })
  assert.deepEqual(await a.call('steps/keys?owner=' + b.id), { keys: [] })
  assert.equal(db.prepare('SELECT hash FROM step_keys').get().hash, sha(key))
  assert.ok(!JSON.stringify(db.prepare('SELECT * FROM step_keys').all()).includes(key))
  await a.call('steps/keys', 'DELETE', { id: device.id }, 404)
  await client().call('steps/keys', 'POST', {}, 401)
  await client().call('steps', 'PUT', row, 401)
  await b.call('steps/device', 'POST', row, 401)
  await send(row, 401, b.cookie.split('=')[1])
  await send(row, 403, key, { Origin: 'https://other.test' })
  await send(row, 415, key, { 'Content-Type': 'text/plain' })
  for (const route of ['me', 'day?date=' + day, 'people', 'steps/keys', 'export', 'steps/device']) {
    await client().call(route, 'GET', undefined, 401, auth)
    await a.call(route, 'GET', undefined, 401, auth)
  }
  await a.call('water', 'PUT', { date: day, ml: 100 }, 401, auth)
  await a.call('steps', 'PUT', row, 401, auth)
  await a.call('steps/keys', 'POST', {}, 401, auth)
  await a.call('steps/keys', 'DELETE', { id: device.id }, 401, auth)
  await a.call('steps/device?owner=' + a.id, 'POST', row, 400, auth)
  await send({ ...row, owner: a.id }, 400)
  await send({ days: [{ ...row, owner: a.id }] }, 400)
  await send(row, 200, key, { Cookie: a.cookie })
  assert.deepEqual((await a.call('day?date=' + day)).entries, [])
  assert.equal((await b.call('day?date=' + day)).entries[0].count, 1250)
  await b.call('steps/keys', 'DELETE', { id: device.id })
  const revoked = await send(row, 401)
  assert.deepEqual(revoked, await send(row, 401, 'gymd_steps_' + '0'.repeat(64)))
})

test('step totals replace a day, manual corrections win in both orders including zero', async (t) => {
  const { send, b, advance } = await stepsFixture(t)
  const date = '2026-12-22'
  const total = { date: day, count: 4555 }
  await send(total)
  const first = (await b.call('export')).steps
  advance(5)
  await send(total)
  assert.deepEqual((await b.call('export')).steps, first)
  await send({ ...total, count: 4123 })
  assert.equal((await b.call('day?date=' + day)).entries[0].count, 4123)
  await b.call('steps', 'PUT', { date, count: 56 })
  await b.call('steps', 'PUT', { date: day, count: 0, source: 'device' })
  await send({ days: [total, { date, count: 999 }, { date: '2026-12-21', count: 0 }] })
  await send(total)
  const { entries } = await b.call('history?from=2026-12-21&to=' + day)
  assert.deepEqual(
    entries.map((r) => [r.date, r.count, r.source]),
    [
      ['2026-12-21', 0, 'device'],
      [date, 56, 'manual'],
      [day, 0, 'manual'],
    ],
  )
  assert.equal((await b.call('steps', 'PUT', total)).entry.count, total.count)
})

test('step dates and counts are validated before any writes, batches are bounded', async (t) => {
  const { send, b, advance } = await stepsFixture(t)
  const ok = { date: day, count: 1 }
  for (const bad of [
    ...['2025-02-29', '2026-12-24', '2026-1-01', '0000-01-01', '2026-04-31', null].map((date) => ({
      date,
    })),
    ...[-1, 200001, 0.5, '12', null, true].map((count) => ({ count })),
  ]) {
    await b.call('steps', 'PUT', { ...ok, ...bad }, 400)
    await send(
      {
        days: [
          { date: '2026-01-01', count: 9 },
          { ...ok, ...bad },
        ],
      },
      400,
    )
  }
  for (const days of [null, [], [null], [ok, ok], {}, Array(32).fill(ok)]) await send({ days }, 400)
  await send({ ...ok, filler: 'x'.repeat(256 * 1024) }, 413)
  assert.deepEqual((await b.call('export')).steps, [])
  const days = Array.from({ length: 31 }, (_, i) => ({
    date: '2026-01-' + String(i + 1).padStart(2, '0'),
    count: i,
  }))
  await send({ days: [...days, ok] }, 400)
  await send({ days })
  assert.equal((await b.call('export')).steps.length, 31)
  advance(9 * 3600000)
  await send({ date: '2026-12-24', count: 200000 })
  await b.call('goals', 'PUT', { steps: 1.5 }, 400)
  await b.call('goals', 'PUT', { steps: 7500 })
  assert.equal((await b.call('goals', 'PUT', { water: 2000 })).goals.steps, 7500)
})

test('Android webhook uses daily totals only and never adds overlapping intervals', async (t) => {
  const { send, b } = await stepsFixture(t)
  await send({ test: true, message: 'test' })
  const payload = {
    source: 'health_connect',
    sequence: 1,
    daily_totals: [{ date: day, steps: 1234 }],
    steps: [
      { count: 1200, source: 'watch' },
      { count: 1100, source: 'phone' },
    ],
  }
  await send(payload)
  await send({ ...payload, daily_totals: [{ date: day, steps: -1 }] }, 400)
  await send({ ...payload, daily_totals: undefined }, 400)
  const { steps } = await b.call('export')
  assert.deepEqual(steps, [
    { date: day, count: 1234, source: 'device', updated: new Date(Date.now()).toISOString() },
  ])
})

test('steps have a separate read grant, private export and cascading account deletion', async (t) => {
  const { a, b, db, key, send } = await stepsFixture(t)
  const grant = (types) => a.call('shares', 'POST', { owner: b.id, viewer: a.id, types })
  const path = 'day?date=' + day + '&owner=' + b.id
  await grant(['meals', 'workouts', 'sleep', 'weight'])
  await send({ date: day, count: 17 })
  await a.call('steps', 'PUT', { date: day, count: 42 })
  assert.deepEqual((await a.call(path)).entries, [])
  await grant(['steps'])
  await b.call('water', 'PUT', { date: day, ml: 500 })
  const shared = {
    types: ['steps'],
    entries: [{ type: 'steps', id: 'steps-' + day, date: day, count: 17 }],
  }
  assert.deepEqual(await a.call(path), shared)
  assert.deepEqual(await a.call('history?from=' + day + '&to=' + day + '&owner=' + b.id), shared)
  const exported = await b.call('export?owner=' + a.id)
  assert.deepEqual(
    exported.steps.map((r) => r.count),
    [17],
  )
  for (const hidden of [key, sha(key), 'Pixel', 'step_keys'])
    assert.ok(!JSON.stringify(exported).includes(hidden))
  await grant([])
  await a.call(path, 'GET', undefined, 403)
  db.prepare('DELETE FROM users WHERE id=?').run(b.id)
  assert.equal(db.prepare('SELECT count(*) AS n FROM step_keys').get().n, 0)
  assert.deepEqual(
    db
      .prepare('SELECT count FROM steps')
      .all()
      .map((r) => r.count),
    [42],
  )
  await send({ date: day, count: 55 }, 401)
})

test('step key capacity and fixed windows are independent per person and per key', async (t) => {
  const { a, b, device, send, advance } = await stepsFixture(t)
  const create = () => b.call('steps/keys', 'POST', {})
  const others = await Promise.all(Array.from({ length: 4 }, create))
  await b.call('steps/keys', 'POST', {}, 409)
  await a.call('steps/keys', 'POST', {})
  assert.equal((await b.call('steps/keys')).keys.length, 5)
  const data = { date: day, count: 100 }
  for (let i = 0; i < 30; i++) await send(data)
  await send({ ...data, count: 25 }, 429)
  assert.equal((await b.call('export')).steps[0].count, 100)
  await send(data, 200, others[0].key)
  advance(15 * 60000)
  await send(data)
  await b.call('steps/keys', 'DELETE', { id: device.id })
  await create()
})

test('revocation between authentication and upload stops a device write', async (t) => {
  const { db, env, send } = await stepsFixture(t)
  const prepare = env.DB.prepare
  t.mock.method(env.DB, 'prepare', (sql) => {
    if (sql.includes('INSERT INTO steps')) db.exec('DELETE FROM step_keys')
    return prepare(sql)
  })
  await send({ date: day, count: 43 }, 401)
  assert.equal(db.prepare('SELECT count(*) AS n FROM steps').get().n, 0)
})

test('weight targets, age changes and food coverage are checked and kept private', async (t) => {
  t.mock.method(Date, 'now', () => Date.parse(day + 'T10:00Z'))
  const { client } = fixture(t)
  const a = client(),
    b = client()
  await a.join('owner', seed)
  await b.join('guest', await a.invite())
  const about = { sex: 'm', born: 2001, height: 180, aim: 'lose' }
  await a.record('weight', { kg: 80 })
  const set = (body, status) => a.call('goals', 'PUT', body, status)
  await set({ weight: 70 }, 400)
  await set({ about, weight: 55, pace: 0.5 }, 400)
  await set({ about, weight: 70, pace: 1 }, 400)
  await set({ about, weight: 70, pace: 0.5, kcal: 1300 }, 400)
  await set({ about, weight: 70, pace: 0.5, kcal: 2200 })
  assert.equal((await a.call('me')).goals.about.cycle, undefined)
  await set({ about: { ...about, cycle: 'yes' } }, 400)
  await set({ about: { ...about, cycle: true } })
  await set({ about })
  await set({ foodDay: { date: day, complete: false } })
  await set({ foodDay: { date: 'bad', complete: true } }, 400)
  await set({ foodDay: { date: day, complete: 'yes' } }, 400)
  await set({ review: { date: day }, foodDays: {}, weightSince: '2000-01-01' })
  const { goals } = await a.call('me')
  assert.equal(goals.weightSince, day)
  assert.equal(goals.pace, 0.5)
  assert.equal(goals.foodDays[day], false)
  assert.equal(goals.about.cycle, true)
  assert.equal((await b.call('me')).goals.about?.cycle, undefined)
  await set({ about: { ...about, cycle: false } })
  assert.ok(!(await a.call('me')).goals.about.cycle)
  assert.equal(goals.review, null)
  assert.equal((await b.call('me')).goals.foodDays, undefined)
  await set({ foodDay: { date: day, complete: null } })
  assert.deepEqual((await a.call('me')).goals.foodDays, {})
  const minor = { ...about, aim: 'keep', born: 2011 }
  await set({ about: minor })
  const young = (await a.call('me')).goals
  assert.equal(young.kcal, null)
  assert.equal(young.weight, null)
  await set({ kcal: 2100 }, 400)
  await set({ weight: 72 }, 400)
  await set({ about: null, kcal: 2100 }, 400)
  await b.record('weight', { kg: 50 })
  await b.call('goals', 'PUT', { about, kcal: 1800 }, 400)
})

test('the date of a goal is private, optional and survives a page that does not know it', async (t) => {
  t.mock.method(Date, 'now', () => Date.parse(day + 'T10:00Z'))
  const { db, client } = fixture(t)
  const a = client()
  const b = client()
  await a.join('owner', seed)
  await b.join('guest', await a.invite())
  const about = { sex: 'f', born: 2005, height: 160, aim: 'lose' }
  const until = new Date(Date.parse(day) + 128 * 86400000).toISOString().slice(0, 10)
  const set = (body, status) => a.call('goals', 'PUT', body, status)
  await a.record('weight', { kg: 70 })
  const plain = (await set({ about, weight: 63, pace: 0.5, kcal: 1600, perWeek: 3 })).goals
  assert.equal('until' in plain, false)
  for (const bad of ['1 мая', 20270501, '2027-02-30', day, '2010-05-01']) await set({ until: bad }, 400)
  const soon = new Date(Date.parse(day) + 30 * 86400000).toISOString().slice(0, 10)
  await set({ until: soon }, 400)
  const { goals } = await set({ about, weight: 63, until, pace: 0.5745, kcal: 1530 })
  assert.deepEqual([goals.until, goals.pace, goals.weight], [until, 0.5745, 63])
  // The form of an old page and small changes of any page leave it in place.
  await set({ about, weight: 63, pace: 0.5, kcal: 1580 })
  await set({ water: 1800 })
  const kept = (await a.call('me')).goals
  assert.deepEqual([kept.until, kept.pace, kept.kcal], [until, 0.5745, 1580])
  // Others see the shared weight, never the goal. The export of the owner holds the date.
  await a.call('shares', 'POST', { owner: a.id, viewer: b.id, types: ['weight'] })
  const seen = JSON.stringify([
    await b.call('people'),
    await b.call('me'),
    await b.call(`history?from=${day}&to=${day}&owner=${a.id}`),
  ])
  assert.ok(seen.includes('"kg":70'))
  assert.ok(!seen.includes(until))
  assert.equal((await a.call('export')).goals.until, until)
  const free = (await set({ until: null, pace: 0.5 })).goals
  assert.deepEqual(['until' in free, free.pace, free.weight], [false, 0.5, 63])
  const stored = JSON.parse(db.prepare('SELECT goals FROM users WHERE id=?').get(a.id).goals)
  assert.equal('until' in stored, false)
})

test('server recomputes a weekly proposal, rejects a forged step and stale decisions', async (t) => {
  t.mock.method(Date, 'now', () => Date.parse(day + 'T10:00Z'))
  const { db, client } = fixture(t)
  const a = client()
  await a.join('owner', seed)
  const insert = db.prepare('INSERT INTO entries (id,owner,date,type,data,created) VALUES (?,?,?,?,?,0)')
  for (let i = 1; i <= 56; i++) {
    const date = new Date(Date.parse(day) - 86400000 * i).toISOString().slice(0, 10)
    insert.run(crypto.randomUUID(), a.id, date, 'weight', JSON.stringify({ kg: 80 }))
    for (let j = 0; j < 3; j++)
      insert.run(crypto.randomUUID(), a.id, date, 'meals', JSON.stringify({ kcal: 850 }))
  }
  db.prepare('UPDATE users SET goals=? WHERE id=?').run(
    JSON.stringify({
      about: { sex: 'm', born: 1996, height: 180, aim: 'lose' },
      weightSince: '2026-10-28',
      weight: 70,
      pace: 0.5,
      kcal: 2500,
    }),
    a.id,
  )
  const decide = (kcal, status) =>
    a.call('goals', 'PUT', { decision: { end: day, kcal, accept: true } }, status)
  await decide(1900, 409)
  const { goals } = await decide(2350)
  assert.equal(goals.kcal, 2350)
  assert.equal(goals.review.accepted, true)
  assert.equal(goals.protein, 145)
  await decide(2350, 409)
})

test('a page that is still open keeps the plan by weeks', async (t) => {
  const a = fixture(t).client()
  await a.join('Owner', seed)
  const line = { name: 'Беговая дорожка', sets: 1, reps: 1, part: 'cardio', minutes: 15 }
  const stages = [{ sec: 900, kmh: [5, 5.5], up: [4] }]
  const course = {
    since: day,
    week: 1,
    weeks: 4,
    kinds: [{ name: 'А', days: [2], lines: [{ from: 1, to: 4, lift: { ...line, stages } }] }],
  }
  const saved = (await a.call('goals', 'PUT', { course })).goals
  assert.deepEqual(saved.course, course)
  // The page from before knows nothing about it and saves only what it knows.
  const week = Array(7).fill(null)
  week[2] = { name: 'Ноги', lifts: [{ name: 'Приседания', sets: 3, reps: 10 }] }
  const { goals } = await a.call('goals', 'PUT', { week, weekSince: day, perWeek: 1, unknown: 1 })
  assert.deepEqual(goals.course, course)
  assert.equal('course' in (await a.call('goals', 'PUT', { course: null })).goals, false)
  await a.call('goals', 'PUT', { course: { ...course, weeks: 99 } }, 400)
})

test('a missing file of a build is never kept by a phone', async () => {
  const kept = 'public, max-age=31536000, immutable'
  const get = async (path, status) => {
    const ASSETS = {
      fetch: async () => new Response('', { status, headers: { 'Cache-Control': kept } }),
    }
    const response = await worker.fetch(new Request(origin + path), { ASSETS })
    return [response.status, response.headers.get('Cache-Control')]
  }
  assert.deepEqual(await get('/assets/food-1.js', 404), [404, 'no-store'])
  assert.deepEqual(await get('/assets/food-1.js', 200), [200, kept])
})
