// Who deletes the diary leaves nothing behind. The test walks through every table of schema.sql: a new table
// has to get a row of the person in `fill` below, and the test fails when that row is still there at the end.
import assert from 'node:assert/strict'
import { createHash, timingSafeEqual } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'
import { reserve } from '../server/ai.js'
import { purse } from '../server/spend.js'
import { CONSENT } from '../src/consent.js'
import { forgetPhone } from '../src/forgetPhone.js'

if (!crypto.subtle.timingSafeEqual) crypto.subtle.timingSafeEqual = timingSafeEqual
const { default: worker } = await import('../server/index.js')

const site = 'https://example.test'
const code = 'synthetic code for this test'
const password = 'just-for-local-tests'
// Both ticks of the registration.
const yes = { adult: true, agree: true, consent: CONSENT, lang: 'ru' }
const day = '2026-12-23'
// Stands in everything that the person writes.
const word = 'Марципан'

// Tables without a row of a person, and why.
const NOBODY = {
  settings: 'the key of Claude and other settings of the installation',
  faults: 'what broke on which screen, without a person. tests/faults.mjs looks at its columns',
  request_limits: 'digests that name nobody and are deleted within a day',
}

function fixture(t) {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  // D1 keeps the foreign keys as well: https://developers.cloudflare.com/d1/sql-api/foreign-keys/
  db.exec('PRAGMA foreign_keys = ON')
  db.exec(readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'))
  const bound = (stmt, args) => ({
    first: () => stmt.get(...args) ?? null,
    run: () => stmt.run(...args),
    all: () => ({
      results: stmt.all(...args),
      meta: { changes: db.prepare('SELECT changes() n').get().n },
    }),
  })
  const env = {
    OWNER_INVITE_HASH: createHash('sha256').update(code).digest('hex'),
    DB: {
      prepare(sql) {
        const stmt = db.prepare(sql)
        return { bind: (...args) => bound(stmt, args), ...bound(stmt, []) }
      },
      batch(list) {
        db.exec('BEGIN')
        const done = list.map((query) => query.all())
        db.exec('COMMIT')
        return done
      },
    },
  }
  const person = () => ({
    cookie: '',
    async call(route, method = 'GET', data, status = 200, headers = {}) {
      const request = new Request(site + '/api/' + route, {
        method,
        headers: { 'Content-Type': 'application/json', Origin: site, Cookie: this.cookie, ...headers },
        body: data === undefined ? null : JSON.stringify(data),
      })
      const response = await worker.fetch(request, env)
      const body = await response.json()
      assert.equal(response.status, status, route + ' ' + JSON.stringify(body))
      const cookie = response.headers.get('Set-Cookie')
      if (cookie) this.cookie = cookie.split(';')[0]
      return body
    },
    async join(username, invite = code, name = username) {
      this.id = (
        await this.call('register', 'POST', { username, password, invite, name, ...yes })
      ).user.id
      return this
    },
    async invite() {
      return (await this.call('invites', 'POST', {})).invite
    },
  })
  const tables = () =>
    db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")
      .all()
      .map(({ name }) => name)
  // The tables that say something about a person.
  const about = (...signs) =>
    tables().filter((name) => {
      const rows = JSON.stringify(db.prepare(`SELECT * FROM "${name}"`).all())
      return signs.some((sign) => rows.includes(sign))
    })
  return { db, env, person, tables, about }
}

// One record of every kind, and a row in every table that knows people.
async function fill({ db, env }, guest, owner) {
  const write = (type, data) => guest.call('entries', 'POST', { type, date: day, ...data })
  await write('meals', { name: word, kcal: 100, protein: 5, fat: 5, carbs: 9, price: 300 })
  await write('workouts', { name: 'Присед', note: word, setsData: [{ kg: 40, reps: 8, done: true }] })
  await write('sleep', { hours: 8 })
  await write('weight', { kg: 70, waist: 80 })
  await write('tasks', { name: word, clientId: crypto.randomUUID() })
  await guest.call('water', 'PUT', { date: day, ml: 500 })
  await guest.call('feeling', 'PUT', { date: day, pain: 'knee' })
  await guest.call('steps', 'PUT', { date: day, count: 4000 })
  await guest.call('goals', 'PUT', { goal: word })
  await owner.call('shares', 'POST', { owner: owner.id, viewer: guest.id, types: ['meals'] })
  await owner.call('shares', 'POST', { owner: guest.id, viewer: owner.id, types: ['sleep'] })
  const again = (await owner.call('resets', 'POST', { user: guest.id })).code
  await guest.call('reset', 'POST', { username: 'lola', code: again, password })
  await guest.call('login', 'POST', { username: 'lola', password })
  await owner.call('resets', 'POST', { user: guest.id })
  const { key } = await guest.call('steps/keys', 'POST', { name: word })
  const { hash } = db.prepare('SELECT hash FROM sessions WHERE owner=?').get(guest.id)
  db.prepare(
    'INSERT INTO devices(id,owner,session,endpoint,site,lang,zone,created) VALUES (?,?,?,?,?,?,?,?)',
  ).run(...['phone', guest.id, hash, 'https://push.example/' + word, site, 'ru', 'Asia/Almaty', 1])
  await guest.call('problems', 'POST', { words: word, version: 'dev', browser: 'Safari 18, iOS 18' })
  // A pet that was given up and can come back, and a new one with an open invitation.
  const kept = await guest.call('pet', 'POST', { name: word, kind: 'cat' })
  await guest.call('pet', 'DELETE', { id: kept.pet.id })
  const { pet } = await guest.call('pet', 'POST', { name: word, kind: 'cat', invite: owner.id })
  db.prepare('INSERT OR IGNORE INTO pet_days VALUES (?,?)').run(pet.id, day)
  await guest.call('pet/care', 'POST', { kind: 'stroke' })
  await reserve(env.DB, guest.id)
  await reserve(env.DB, guest.id, undefined, 'chat:')
  const money = purse(env.DB, guest.id, 'claude-sonnet-5-6')
  await money.open(100, [100])
  money.count({ input_tokens: 10, output_tokens: 10 })
  await money.close()
  return [key, pet.id]
}

test('nothing of a person stays in any table', async (t) => {
  const all = fixture(t)
  const { db, person, tables, about } = all
  const owner = await person().join('owner')
  await owner.call('entries', 'POST', { type: 'sleep', date: day, hours: 7 })
  const guest = await person().join('lola', await owner.invite(), word)
  const [key, pet] = await fill(all, guest, owner)
  const second = person()
  await second.call('login', 'POST', { username: 'lola', password })

  const known = about(guest.id, pet)
  const forgotten = tables().filter((name) => !known.includes(name) && !(name in NOBODY))
  assert.deepEqual(
    forgotten,
    [],
    'new tables: write a row of the person in fill(), then this test sees whether it goes',
  )
  assert.deepEqual(
    Object.keys(NOBODY).filter((name) => about(guest.id, word, 'lola').includes(name)),
    [],
  )

  await guest.call('account', 'DELETE', { password: 'a wrong password' }, 403)
  await guest.call('account', 'DELETE', {}, 403)
  assert.deepEqual(about(guest.id, pet), known)
  const cookie = guest.cookie
  await guest.call('account', 'DELETE', { password })
  assert.equal(guest.cookie, '__Host-gymd=')

  assert.deepEqual(about(guest.id, pet, word, 'lola'), [], 'these tables still know the person')
  // Every way back is closed: the old cookie, another phone, the key for the steps and the password.
  guest.cookie = cookie
  assert.deepEqual(await guest.call('me'), { user: null })
  assert.deepEqual(await second.call('me'), { user: null })
  const steps = { date: day, count: 100 }
  const phone = person()
  await phone.call('steps/device', 'POST', steps, 401, { Authorization: 'Bearer ' + key })
  await second.call('login', 'POST', { username: 'lola', password }, 401)
  // The others keep what is theirs.
  assert.equal((await owner.call('day?date=' + day)).entries.length, 1)
  assert.deepEqual((await owner.call('people')).shares, [])
  assert.equal(db.prepare('SELECT count(*) n FROM users').get().n, 1)
  // The name is free again and opens an empty diary.
  const again = await person().join('lola', await owner.invite())
  assert.deepEqual((await again.call('day?date=' + day)).entries, [])
})

test('a pet of two stays with the other parent, without the days of the one who left', async (t) => {
  const { db, person } = fixture(t)
  const owner = await person().join('owner')
  const guest = await person().join('guest', await owner.invite())
  const { pet } = await owner.call('pet', 'POST', { name: 'Мося', kind: 'cat', invite: guest.id })
  await guest.call('pet/answer', 'POST', { id: pet.id, yes: true })
  await guest.call('pet/care', 'POST', { kind: 'stroke' })
  await guest.call('account', 'DELETE', { password })
  const left = (await owner.call('pet')).pet
  assert.deepEqual([left.id, left.name, left.parents.length], [pet.id, 'Мося', 1])
  assert.equal(db.prepare('SELECT count(*) n FROM pet_care').get().n, 0)
})

test('the only administrator stays while there is anybody else', async (t) => {
  const { db, env, person } = fixture(t)
  const owner = await person().join('owner')
  const guest = await person().join('guest', await owner.invite())
  const { error } = await owner.call('account', 'DELETE', { password }, 409)
  assert.match(error, /администратор/)
  assert.equal((await owner.call('me')).user.admin, true)
  await guest.call('account', 'DELETE', { password })
  // Alone the administrator may go. Nothing is left, and the code of the owner opens the site anew.
  await owner.invite()
  await env.DB.prepare('INSERT INTO settings VALUES (?,?)').bind('anthropic_key', 'sealed').run()
  await owner.call('account', 'DELETE', { password })
  for (const table of ['users', 'sessions', 'invites', 'settings'])
    assert.equal(db.prepare('SELECT count(*) n FROM ' + table).get().n, 0, table)
  assert.equal((await (await person().join('owner')).call('me')).user.admin, true)
})

// Every name under which src/ keeps something on the phone, so that a new one cannot be forgotten here.
const NAMES = (() => {
  const dir = new URL('../src/', import.meta.url)
  const found = new Set()
  for (const file of readdirSync(dir).filter((name) => /\.jsx?$/.test(name))) {
    const source = readFileSync(new URL(file, dir), 'utf8')
    for (const [, name] of source.matchAll(/(?:recall|remember)\(\s*'([a-z-]+)'/g)) found.add(name)
    for (const [, name] of source.matchAll(/(?:KEY|key) = '([a-z-]+)'/g)) found.add(name)
    for (const [, name] of source.matchAll(/'gymd-([a-z]+-?)'/g)) found.add(name)
  }
  // Boxes of the service worker, no keys: the thing that was shared goes at the sign-out, the other is a language.
  for (const box of ['shared', 'words']) found.delete(box)
  return [...found]
})()

test('the phone forgets who signs out and who deletes the diary, and keeps the diary of somebody else', () => {
  const [mine, other] = [crypto.randomUUID(), crypto.randomUUID()]
  // The advice of the coach, the card about a rest with the place that hurts, words that were put aside, timers.
  for (const name of ['coach-', 'relief-', 'later-', 'talk-', 'plan-', 'course-', 'outbox-'])
    assert.ok(NAMES.includes(name), name)
  for (const name of ['part-timer', 'guide-timer', 'signout', 'active']) assert.ok(NAMES.includes(name))
  const own = (name) => name.endsWith('-')
  const phone = (options, active = mine) => {
    const kept = new Map([['of another site', 'x']])
    for (const name of NAMES)
      for (const id of own(name) ? [mine, other] : ['']) kept.set('gymd-' + name + id, 'x')
    kept.set('gymd-active', active)
    const storage = {
      get length() {
        return kept.size
      },
      key: (i) => [...kept.keys()][i],
      getItem: (key) => kept.get(key) ?? null,
      removeItem: (key) => kept.delete(key),
    }
    forgetPhone(mine, { ...options, storage })
    const left = [...kept.keys()].filter((key) => !key.endsWith(other))
    // Nothing of the other person is touched but what the pet has shown, that has no name of a person.
    assert.equal(
      kept.size - left.length,
      NAMES.filter((n) => own(n) && !/^pet-(seen|finds)-/.test(n)).length,
    )
    return left.map((key) => key.replace(/^gymd-/, '').replace(mine, '')).sort()
  }
  const settings = ['bar', 'lang', 'of another site', 'pages', 'rest', 'rest-big']
  // A sign-out without a network is finished later, `signout` has to stay for that.
  assert.deepEqual(phone(), [...settings, 'resets-', 'rules-', 'signout'].sort())
  assert.deepEqual(phone({ deleted: true }), [...settings, 'signout'].sort())
  // Another tab has signed somebody else in meanwhile.
  assert.ok(phone({}, other).includes('active'))
})
