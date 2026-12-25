// What has to hold before people who do not know each other use one installation.
import assert from 'node:assert/strict'
import { createHash, timingSafeEqual } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'
import { outbox } from '../src/outbox.js'

if (!crypto.subtle.timingSafeEqual) crypto.subtle.timingSafeEqual = timingSafeEqual
const { default: worker } = await import('../server/index.js')

const site = 'https://example.test'
const code = 'synthetic code for this test'
const password = 'just-for-local-tests'
const day = '2026-12-23'

// The whole Worker with a database in memory. The clock stands at three in the afternoon in Almaty.
function fixture(t, start = Date.parse(day + 'T10:00:00Z')) {
  let now = start
  t.mock.method(Date, 'now', () => now)
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  db.exec('PRAGMA foreign_keys = ON')
  db.exec(readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'))
  const bound = (stmt, args) => ({
    first: () => stmt.get(...args) ?? null,
    run: () => stmt.run(...args),
    all: () => ({ results: stmt.all(...args) }),
  })
  const env = {
    OWNER_INVITE_HASH: createHash('sha256').update(code).digest('hex'),
    DB: {
      prepare(sql) {
        const stmt = db.prepare(sql)
        return { bind: (...args) => bound(stmt, args), ...bound(stmt, []) }
      },
      batch: (list) => list.map((query) => query.all()),
    },
  }
  const person = (ip = '203.0.113.1') => ({
    cookie: '',
    async call(route, method = 'GET', data, status = 200, from = ip) {
      const request = new Request(site + '/api/' + route, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Origin: site,
          Cookie: this.cookie,
          'CF-Connecting-IP': from,
        },
        body: data === undefined ? null : JSON.stringify(data),
      })
      const response = await worker.fetch(request, env)
      const body = await response.json()
      assert.equal(response.status, status, route + ' ' + JSON.stringify(body))
      const cookie = response.headers.get('Set-Cookie')
      if (cookie) this.cookie = cookie.split(';')[0]
      return body
    },
    async join(username, invite = code) {
      const body = { username, password, invite, name: username }
      this.id = (await this.call('register', 'POST', body)).user.id
      return this
    },
    login(username, status, from, word = password) {
      return this.call('login', 'POST', { username, password: word }, status, from)
    },
    async invite() {
      return (await this.call('invites', 'POST', {})).invite
    },
    async record(type, data) {
      return (await this.call('entries', 'POST', { type, date: day, ...data })).entry
    },
    async today(more = '') {
      return (await this.call('day?date=' + day + more)).entries
    },
  })
  const pair = async () => {
    const owner = await person().join('owner')
    return [owner, await person('203.0.113.2').join('guest', await owner.invite())]
  }
  return { db, env, person, pair, wait: (ms) => (now += ms) }
}

test('wrong passwords from a foreign network do not keep a person out', async (t) => {
  const { person, pair } = fixture(t)
  await pair()
  const stranger = person('198.51.100.7')
  for (let i = 0; i < 12; i++) await stranger.login('guest', 401, undefined, 'a wrong password ' + i)
  for (let i = 0; i < 100; i++) await stranger.login('guest', 429, undefined, 'a wrong password')
  await person('203.0.113.2').login('guest')
})

test('guesses from many networks together have a limit too', async (t) => {
  const { person, pair, wait } = fixture(t)
  await pair()
  for (let i = 0; i < 100; i++)
    await person().login('guest', 401, `198.51.100.${Math.floor(i / 10)}`, 'a wrong password')
  await person('203.0.113.2').login('guest', 429)
  wait(15 * 60000)
  await person('203.0.113.2').login('guest')
})

test('one IPv6 network counts as one address', async (t) => {
  const { person, pair } = fixture(t)
  await pair()
  const at = (i) => '2001:db8:1:2::' + i.toString(16)
  for (let i = 1; i <= 35; i++) await person().login('nobody' + i, 401, at(i))
  await person().login('nobody', 429, at(99))
  await person().login('guest', 200, '2001:db8:1:3::1')
})

test('wrong reset codes from a foreign network do not spoil the right one', async (t) => {
  const { person, pair } = fixture(t)
  const [owner, guest] = await pair()
  const reset = await owner.call('resets', 'POST', { user: guest.id })
  const send = (who, value, status) =>
    who.call('reset', 'POST', { username: 'guest', code: value, password }, status)
  const stranger = person('198.51.100.7')
  for (let i = 0; i < 12; i++) await send(stranger, 'wrong', 403)
  await send(stranger, 'wrong', 429)
  await send(person('203.0.113.2'), reset.code, 200)
})

test('the note of a training stays with its writer', async (t) => {
  const { pair } = fixture(t)
  const [owner, guest] = await pair()
  const note = 'болит колено'
  const set = { kg: 40, reps: 8, done: true }
  await guest.record('workouts', { name: 'Присед', setsData: [set], note })
  await owner.call('shares', 'POST', { owner: guest.id, viewer: owner.id, types: ['workouts'] })
  const [seen] = await owner.today('&owner=' + guest.id)
  assert.equal(seen.name, 'Присед')
  assert.equal(seen.note, '')
  assert.equal((await guest.today())[0].note, note)
})

test('a person sees who may read the diary', async (t) => {
  const { person, pair } = fixture(t)
  const [owner, guest] = await pair()
  const third = await person('203.0.113.3').join('third', await owner.invite())
  assert.deepEqual((await guest.call('people')).shares, [])
  await owner.call('shares', 'POST', { owner: guest.id, viewer: owner.id, types: ['weight', 'sleep'] })
  await owner.call('shares', 'POST', { owner: third.id, viewer: owner.id, types: ['meals'] })
  assert.deepEqual((await guest.call('people')).shares, [
    { owner: guest.id, viewer: owner.id, types: ['weight', 'sleep'], name: 'owner' },
  ])
  // Being read opens nothing of the reader.
  assert.equal((await guest.call('people')).people.length, 1)
})

test('a weight corrected on one phone keeps what another one has added', async (t) => {
  const { pair } = fixture(t)
  const [, guest] = await pair()
  const old = await guest.record('weight', { kg: 70 })
  await guest.record('weight', { waist: 80 })
  const { entry } = await guest.call('entries/' + old.id, 'PUT', { ...old, kg: 71, previous: old })
  assert.equal(entry.kg, 71)
  assert.equal(entry.waist, 80)
  // A value that this phone knew and took out goes.
  const { waist, ...rest } = entry
  await guest.call('entries/' + old.id, 'PUT', { ...rest, previous: entry })
  assert.equal('waist' in (await guest.today())[0], false)
  // Two phones that each take out what the other one keeps never leave an empty record.
  await guest.call('entries/' + old.id, 'PUT', { ...rest, kg: undefined, waist, previous: entry }, 409)
  assert.equal((await guest.today())[0].kg, 71)
})

test('a list changed on another device is not written over', async (t) => {
  const { pair } = fixture(t)
  const [, guest] = await pair()
  const food = (name) => ({ name, protein: 10, fat: 5, carbs: 3 })
  const save = (patch, status) => guest.call('goals', 'PUT', patch, status)
  const first = (await save({ foods: [food('Творог')] })).goals.foods
  const laptop = (await save({ foods: [...first, food('Рис')], previous: { foods: first } })).goals.foods
  // The phone has been open since the morning and knows only the first product.
  await save({ foods: [...first, food('Яйца')], previous: { foods: first } }, 409)
  assert.deepEqual((await guest.call('me')).goals.foods, laptop)
  // The same request again after a lost answer.
  await save({ foods: laptop, previous: { foods: first } })
  await save({ kcal: null, foods: [...laptop, food('Яйца')], previous: { foods: laptop } })
})

test('conflicting weight edits, moved dates and stale deletes from a second device return 409', async (t) => {
  const { pair } = fixture(t)
  const [, guest] = await pair()
  const base = await guest.record('weight', { kg: 70, waist: 80 })
  const path = 'entries/' + base.id

  // Device A edits kg; Device B editing the same field from the stale copy gets 409.
  const deviceA = (await guest.call(path, 'PUT', { ...base, kg: 71, previous: base })).entry
  await guest.call(path, 'PUT', { ...base, kg: 72, previous: base }, 409)
  assert.equal((await guest.today())[0].kg, 71)
  // Retrying Device A's own request after a lost response succeeds.
  assert.equal((await guest.call(path, 'PUT', { ...base, kg: 71, previous: base })).entry.kg, 71)
  // Disjoint measurement addition from Device B still merges cleanly.
  const merged = (await guest.call(path, 'PUT', { ...base, chest: 100, previous: base })).entry
  assert.deepEqual([merged.kg, merged.waist, merged.chest], [71, 80, 100])

  // Device A updates waist; Device B removing waist from a stale copy gets 409.
  const updated = (await guest.call(path, 'PUT', { ...merged, waist: 82, previous: merged })).entry
  const { waist: _, ...withoutWaist } = merged
  await guest.call(path, 'PUT', { ...withoutWaist, previous: merged }, 409)
  assert.equal((await guest.today())[0].waist, 82)

  // Device A moves the weight entry to another date; Device B editing from the old date gets 409.
  const moved = (await guest.call(path, 'PUT', { ...updated, date: '2026-12-22', previous: updated }))
    .entry
  await guest.call(path, 'PUT', { ...updated, arm: 35, previous: updated }, 409)
  assert.equal((await guest.today()).length, 0)
  assert.equal((await guest.call('day?date=2026-12-22')).entries[0].waist, 82)

  // Deleting with a stale previous copy is rejected; deleting with the current copy succeeds.
  await guest.call(path, 'DELETE', { previous: deviceA }, 409)
  await guest.call(path, 'DELETE', { previous: moved })
  assert.equal((await guest.call('day?date=2026-12-22')).entries.length, 0)
})

test('a weight that was added after the measurements can be deleted and changed', async (t) => {
  const { pair } = fixture(t)
  const [, guest] = await pair()
  // The server keeps the values in the order in which they came: the waist first.
  await guest.record('weight', { waist: 80 })
  const both = await guest.record('weight', { kg: 70 })
  const path = 'entries/' + both.id
  const next = (await guest.call(path, 'PUT', { ...both, kg: 71, previous: both })).entry
  await guest.call(path, 'DELETE', { previous: both }, 409)
  // A copy without the waist or with one more value is an old one too.
  const { waist: _, ...less } = next
  await guest.call(path, 'DELETE', { previous: less }, 409)
  await guest.call(path, 'DELETE', { previous: { ...next, chest: 100 } }, 409)
  await guest.call(path, 'DELETE', { previous: next })
  assert.deepEqual(await guest.today(), [])
})

test('a weight that was changed on two phones waits on the second one until the person decides', async (t) => {
  const { pair } = fixture(t)
  const [, guest] = await pair()
  const base = await guest.record('weight', { kg: 70 })
  let kept = null,
    online = false,
    refused = true
  const box = outbox({
    owner: guest.id,
    storage: () => ({
      getItem: () => kept,
      setItem: (key, value) => (kept = value),
      removeItem: () => (kept = null),
    }),
    lock: (key, fn) => navigator.locks.request(key, fn),
    online: () => online,
    // What the page does with an answer: every status but 200 is an error with its text.
    send: (path, body, method = body ? 'POST' : 'GET') => {
      const status = path.startsWith('entries/') && body.kg === 72 && refused ? 409 : 200
      return guest.call(path, method, body, status).then((answer) => {
        if (status !== 200) throw Object.assign(Error(answer.error), { status })
        return answer
      })
    },
    change: () => {},
    saved: () => {},
  })
  await box.write({ ...base, kg: 72 }, base)
  await box.write({ type: 'sleep', date: day, hours: 8 })
  const other = (await guest.call('entries/' + base.id, 'PUT', { ...base, kg: 71, previous: base }))
    .entry
  online = true
  await box.flush()
  // The number of the other phone stands, the typed one is still here with the reason, nothing is lost.
  assert.deepEqual(
    (await guest.today()).map((e) => e.kg),
    [71],
  )
  const [weight, sleep] = box.read()
  assert.deepEqual([weight.body.kg, weight.error.status, sleep.body.hours], [72, 409, 8])
  assert.match(weight.error.message, /Запись изменилась/)
  // «Заменить версию на сервере»
  refused = false
  await box.decide(weight.version, 'replace', other)
  assert.deepEqual(box.read(), [])
  const now = await guest.today()
  assert.deepEqual([now.find((e) => e.kg)?.kg, now.find((e) => e.hours)?.hours], [72, 8])
})

test('stale sleep updates and stale goals patches for packs or scalars return 409', async (t) => {
  const { pair } = fixture(t)
  const [, guest] = await pair()

  // Sleep: second device editing or deleting from a stale copy gets 409.
  const first = await guest.record('sleep', { hours: 7 })
  const path = 'entries/' + first.id
  const newer = (await guest.call(path, 'PUT', { ...first, hours: 8, previous: first })).entry
  await guest.call(path, 'PUT', { ...first, hours: 6, previous: first }, 409)
  assert.equal((await guest.today())[0].hours, 8)
  // Idempotent retry after a lost response succeeds.
  assert.equal((await guest.call(path, 'PUT', { ...first, hours: 8, previous: first })).entry.hours, 8)
  await guest.call(path, 'DELETE', { previous: first }, 409)
  await guest.call(path, 'DELETE', { previous: newer })
  assert.equal((await guest.today()).length, 0)

  // Goals: packs and scalar fields checked against previous.
  const pack = (name) => ({ name, kcal: 120, protein: 10, fat: 5, carbs: 8, grams: 100 })
  const p1 = pack('Йогурт')
  const p2 = pack('Кефир')
  const p3 = pack('Творог')
  const save = (body, status) => guest.call('goals', 'PUT', body, status)
  const initial = (await save({ packs: [p1], kcal: 2000 })).goals
  const laptop = (await save({ packs: [p2, p1], kcal: 2100, previous: { packs: [p1], kcal: 2000 } }))
    .goals
  await save({ packs: [p3, p1], previous: { packs: [p1] } }, 409)
  await save({ kcal: 1900, previous: { kcal: 2000 } }, 409)
  assert.deepEqual((await guest.call('me')).goals.packs, laptop.packs)
  assert.equal((await guest.call('me')).goals.kcal, 2100)
  // Retrying the laptop request succeeds, and changing an unrelated field keeps laptop's edits.
  await save({ packs: [p2, p1], kcal: 2100, previous: { packs: [p1], kcal: 2000 } })
  const kept = (await save({ water: 2500, previous: { water: initial.water } })).goals
  assert.deepEqual([kept.kcal, kept.water, kept.packs.length], [2100, 2500, 2])
})

test('a traveller records the steps of the day that has begun there', async (t) => {
  // Two in the morning of the 24th in Seoul.
  const { pair } = fixture(t, Date.parse('2026-12-23T17:00:00Z'))
  const [, guest] = await pair()
  await guest.call('steps', 'PUT', { date: '2026-12-24', count: 300 })
  await guest.call('steps', 'PUT', { date: '2026-12-25', count: 300 }, 400)
})
