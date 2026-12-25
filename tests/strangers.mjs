// What has to hold before people who do not know each other use one installation.
import assert from 'node:assert/strict'
import { createHash, timingSafeEqual } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'
import { CONSENT } from '../src/consent.js'

if (!crypto.subtle.timingSafeEqual) crypto.subtle.timingSafeEqual = timingSafeEqual
const { default: worker } = await import('../server/index.js')

const site = 'https://example.test'
const code = 'synthetic code for this test'
const password = 'just-for-local-tests'
// Both ticks of the registration.
const yes = { adult: true, agree: true, consent: CONSENT, lang: 'ru' }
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
    async call(route, method = 'GET', data, status = 200, from = ip, key) {
      const request = new Request(site + '/api/' + route, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Origin: site,
          Cookie: this.cookie,
          'CF-Connecting-IP': from,
          ...(key && { Authorization: 'Bearer ' + key }),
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
      const body = { username, password, invite, name: username, ...yes }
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
  await guest.call('shares', 'POST', { owner: guest.id, viewer: owner.id, types: ['workouts'] })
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
  await guest.call('shares', 'POST', { owner: guest.id, viewer: owner.id, types: ['weight', 'sleep'] })
  await third.call('shares', 'POST', { owner: third.id, viewer: owner.id, types: ['meals'] })
  assert.deepEqual((await guest.call('people')).shares, [
    {
      ...{ owner: guest.id, viewer: owner.id, types: ['weight', 'sleep'] },
      ...{ name: 'owner', username: 'owner' },
    },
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

test('a traveller records the steps of the day that has begun there', async (t) => {
  // Two in the morning of the 24th in Seoul.
  const { pair } = fixture(t, Date.parse('2026-12-23T17:00:00Z'))
  const [, guest] = await pair()
  await guest.call('steps', 'PUT', { date: '2026-12-24', count: 300 })
  await guest.call('steps', 'PUT', { date: '2026-12-25', count: 300 }, 400)
})

test('the administrator cannot open a diary alone, only ask its owner', async (t) => {
  const { person, pair, wait } = fixture(t)
  const [owner, guest] = await pair()
  await guest.record('sleep', { hours: 8 })
  await guest.record('weight', { kg: 70 })
  const read = (status) => owner.call('day?date=' + day + '&owner=' + guest.id, 'GET', undefined, status)
  const access = (who, types, status) =>
    who.call('shares', 'POST', { owner: guest.id, viewer: owner.id, types }, status)
  // A new person starts with nothing shared.
  assert.deepEqual((await owner.call('people')).shares, [])
  await read(403)

  assert.deepEqual((await access(owner, ['sleep', 'weight'])).asked, ['sleep', 'weight'])
  await read(403)
  // The owner sees by the login who asks: the name of a stranger can be anything, also the one of a friend.
  const question = {
    ...{ owner: guest.id, viewer: owner.id, types: ['sleep', 'weight'] },
    ...{ name: 'owner', username: 'owner', admin: true },
  }
  assert.deepEqual((await guest.call('people')).asks, [question])
  assert.deepEqual((await owner.call('people')).asks, [question])
  assert.deepEqual((await guest.call('people')).shares, [])

  // The owner of the diary opens less than was asked for. The question is answered with that.
  await access(guest, ['sleep'])
  assert.deepEqual((await read(200)).types, ['sleep'])
  assert.deepEqual((await guest.call('people')).asks, [])
  // More is a question again, and what is open stays as it was until then.
  assert.deepEqual((await access(owner, ['sleep', 'weight'])).asked, ['weight'])
  assert.deepEqual((await read(200)).types, ['sleep'])
  // No is an answer as well: the open part stays, the question is gone.
  await access(guest, ['sleep'])
  assert.deepEqual((await guest.call('people')).asks, [])
  assert.deepEqual((await read(200)).types, ['sleep'])
  // To close needs nobody's yes, an open question of the administrator goes with it.
  await access(owner, ['steps'])
  await read(403)
  assert.deepEqual((await access(owner, [])).asked, [])
  assert.deepEqual((await guest.call('people')).asks, [])

  // After a no the same question can come five times a day, not without end. Closing always works.
  for (const _ of ['fourth', 'fifth']) {
    await access(owner, ['weight'])
    await access(guest, [])
  }
  await access(owner, ['weight'], 429)
  await access(owner, [])
  wait(86400000)
  await access(owner, ['weight'])
  await access(guest, ['weight'])
  const [reader] = (await guest.call('people')).shares
  assert.deepEqual([reader.name, reader.username], ['owner', 'owner'])
  // Somebody else can neither open, nor ask, nor answer.
  const third = await person('203.0.113.3').join('third', await owner.invite())
  await access(third, ['sleep'], 403)
  await owner.call('shares', 'POST', { owner: guest.id, viewer: 'nobody', types: ['sleep'] }, 404)
})

test('the owner of a diary takes the access back without the administrator', async (t) => {
  const { person, pair } = fixture(t)
  const [owner, guest] = await pair()
  const third = await person('203.0.113.3').join('third', await owner.invite())
  const give = (who, to, types, status) =>
    who.call('shares', 'POST', { owner: who.id, viewer: to.id, types }, status)
  const read = (who, whose, status) =>
    who.call('day?date=' + day + '&owner=' + whose.id, 'GET', undefined, status)
  // Members do not know each other. Until the administrator asks, one cannot even find out who is here.
  await give(guest, third, ['meals'], 404)
  await give(guest, { id: crypto.randomUUID() }, ['meals'], 404)
  await owner.call('shares', 'POST', { owner: guest.id, viewer: third.id, types: ['meals', 'sleep'] })
  assert.equal((await guest.call('people')).asks[0].name, 'third')
  // Whose diary it is about sees the question, whoever wants to read does not.
  assert.deepEqual((await third.call('people')).asks, [])
  await give(guest, third, ['meals', 'sleep'])
  assert.deepEqual((await read(third, guest)).types, ['meals', 'sleep'])
  await give(guest, third, ['sleep'])
  assert.deepEqual((await read(third, guest)).types, ['sleep'])
  await give(guest, third, [])
  await read(third, guest, 403)
  assert.deepEqual((await guest.call('people')).shares, [])
  // The administrator closes the own diary the same way.
  await give(owner, guest, ['meals'])
  assert.equal((await guest.call('people')).people.length, 2)
  await give(owner, guest, [])
  await read(guest, owner, 403)
})

test('a password reset by a code is told at every next sign-in', async (t) => {
  const { person, pair, wait } = fixture(t)
  const [owner, guest] = await pair()
  assert.deepEqual((await guest.call('me')).resets, [])
  const at = Date.now()
  const change = async (word) => {
    const { code: value } = await owner.call('resets', 'POST', { user: guest.id })
    await person().call('reset', 'POST', { username: 'guest', code: value, password: word })
  }
  // The administrator changes the password twice: once to look inside, once more to hide it.
  await change('a-password-of-somebody')
  const intruder = person()
  assert.deepEqual((await intruder.login('guest', 200, undefined, 'a-password-of-somebody')).resets, [
    at,
  ])
  wait(60000)
  await change('another-local-password')
  const phone = person('203.0.113.2')
  const { resets } = await phone.login('guest', 200, undefined, 'another-local-password')
  assert.deepEqual(resets, [at, at + 60000])
  // An own change of the password is no reset, and nobody else hears of this one.
  await phone.call('password', 'PUT', { current: 'another-local-password', password })
  assert.equal((await phone.call('me')).resets.length, 2)
  assert.deepEqual((await owner.call('me')).resets, [])
  // Who comes back only after months hears of the last one.
  wait(200 * 86400000)
  assert.deepEqual((await person('203.0.113.2').login('guest')).resets, [at + 60000])
})

test('a reset by a code ends the keys that write steps', async (t) => {
  const { person, pair } = fixture(t)
  const [owner, guest] = await pair()
  const steps = (who, key, status) =>
    who.call('steps/device', 'POST', { days: [{ date: day, count: 5000 }] }, status, undefined, key)
  const { key } = await guest.call('steps/keys', 'POST', { name: 'Телефон' })
  const own = await owner.call('steps/keys', 'POST', { name: 'Телефон' })
  // A wrong code changes nothing.
  const reset = (value, status) =>
    person().call('reset', 'POST', { username: 'guest', code: value, password }, status)
  await reset('not the code', 403)
  await steps(person(), key)
  const { code: value } = await owner.call('resets', 'POST', { user: guest.id })
  await reset(value)
  await steps(person(), key, 401)
  await steps(person(), own.key)
})

test('a name can hide nothing from whoever has to decide by it', async (t) => {
  const { person } = fixture(t)
  const [bell, turn, thin] = ['\u0007', '\u202e', '\u200b']
  const owner = person()
  const body = { username: 'owner', password, invite: code, ...yes }
  const { user } = await owner.call('register', 'POST', {
    ...body,
    name: `  Аня${turn}\nПе${thin}тро${bell}ва\u2028 `,
  })
  assert.equal(user.name, 'Аня Петрова')
  const other = { ...body, username: 'other', invite: await owner.invite() }
  await person().call('register', 'POST', { ...other, name: { a: 1 } }, 400)
  // Nothing is left of the name, so the login stands there.
  const next = await person().call('register', 'POST', { ...other, name: thin + turn })
  assert.equal(next.user.name, 'other')
})

test('an answer from an old page opens nothing that was closed since then', async (t) => {
  const { person, pair } = fixture(t)
  const [owner, guest] = await pair()
  const third = await person('203.0.113.3').join('third', await owner.invite())
  const put = (who, body) => who.call('shares', 'POST', { owner: guest.id, viewer: third.id, ...body })
  const seen = async () => (await guest.call('people')).shares[0]?.types ?? []
  await put(owner, { types: ['meals', 'sleep'] })
  await put(guest, { types: ['meals', 'sleep'], add: true })
  assert.deepEqual(await seen(), ['meals', 'sleep'])
  await put(owner, { types: ['meals', 'sleep', 'steps'] })
  // Closed on one phone, the other one still shows the question and the old access.
  await put(guest, { types: ['meals'] })
  await put(owner, { types: ['meals', 'steps'] })
  await put(guest, { types: [], add: true })
  assert.deepEqual(await seen(), ['meals'])
  await put(owner, { types: ['meals', 'steps'] })
  await put(guest, { types: ['steps'], add: true })
  assert.deepEqual(await seen(), ['meals', 'steps'])
  // A no to somebody who reads nothing yet opens nothing.
  await put(guest, { types: [] })
  await put(guest, { types: [], add: true })
  assert.deepEqual(await seen(), [])
})

test('a registration needs 18 years and the consent, each with its own tick', async (t) => {
  const { db, person } = fixture(t)
  const body = { username: 'owner', password, invite: code, name: 'Аня' }
  const old = '2020-01-01'
  for (const [ticks, status] of [
    [{}, 400],
    [{ ...yes, adult: undefined }, 400],
    [{ ...yes, agree: false }, 400],
    [{ ...yes, adult: 'on' }, 400],
    [{ ...yes, consent: undefined }, 409],
    [{ ...yes, consent: old }, 409],
    [{ ...yes, lang: undefined }, 409],
    [{ ...yes, lang: 'en' }, 409],
  ])
    await person().call('register', 'POST', { ...body, ...ticks }, status)
  assert.equal(db.prepare('SELECT count(*) n FROM users').get().n, 0)
  // The code was not used up by the refusals.
  const { user, agreed, rules } = await person().call('register', 'POST', { ...body, ...yes })
  const at = Date.parse(day + 'T10:00:00Z')
  const kept = { owner: user.id, version: CONSENT, lang: 'ru', adult: 1, at }
  assert.deepEqual({ ...db.prepare('SELECT * FROM consents').get() }, kept)
  assert.deepEqual([agreed, rules], [kept.at, CONSENT])
})

test('who had a diary before the rules is asked and not locked out', async (t) => {
  const { db, pair, wait } = fixture(t)
  const [, guest] = await pair()
  db.exec('DELETE FROM consents')
  assert.equal((await guest.call('me')).agreed, null)
  await guest.record('sleep', { hours: 8 })
  assert.equal((await guest.today()).length, 1)
  await guest.call('consent', 'PUT', { ...yes, adult: false }, 400)
  assert.equal((await guest.call('me')).agreed, null)
  await guest.call('consent', 'PUT', yes)
  const { agreed } = await guest.call('me')
  assert.equal(agreed, Date.parse(day + 'T10:00:00Z'))
  // The first answer counts. A new text asks again and keeps what was said to the old one.
  wait(60000)
  await guest.call('consent', 'PUT', yes)
  assert.equal((await guest.call('me')).agreed, agreed)
  db.exec("UPDATE consents SET version='2020-01-01'")
  assert.equal((await guest.call('me')).agreed, null)
  await guest.call('consent', 'PUT', yes)
  assert.equal(db.prepare('SELECT count(*) n FROM consents WHERE owner=?').get(guest.id).n, 2)
})

test('without the new tables the diary still opens', async (t) => {
  const { db, pair } = fixture(t)
  const [, guest] = await pair()
  db.exec('DROP TABLE share_asks; DROP TABLE password_resets; DROP TABLE consents')
  const me = await guest.call('me')
  assert.equal(me.user.username, 'guest')
  // Nobody is asked for an answer that could not be kept.
  assert.equal('agreed' in me, false)
  assert.deepEqual((await guest.call('people')).asks, [])
  await guest.record('sleep', { hours: 8 })
})
