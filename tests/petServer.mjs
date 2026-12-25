import assert from 'node:assert/strict'
import { createHash, timingSafeEqual } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'
import { CONSENT } from '../src/consent.js'
import { shift } from '../src/day.js'
import { he, she, dayOf } from './made-up/petWeeks.mjs'

if (!crypto.subtle.timingSafeEqual) crypto.subtle.timingSafeEqual = timingSafeEqual
const { default: worker } = await import('../server/index.js')
const { safeGoals } = await import('../server/pet.js')

const site = 'https://example.test'
const code = 'synthetic code for this test'
const today = '2026-12-24'
// Kazakhstan is five hours ahead.
const at = (time, date = today) => Date.parse(`${date}T${time}:00+05:00`)

// The administrator can only ask, the diary opens when its owner says yes.
async function opens(admin, owner, viewer, types) {
  const share = { owner: owner.id, viewer: viewer.id, types }
  await admin.call('shares', 'POST', share)
  await owner.call('shares', 'POST', share)
}

// The whole Worker with a database in memory. `trips` counts the ways to the database.
async function fixture(t, start = at('12:00')) {
  t.mock.timers.enable({ apis: ['Date'], now: start })
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  db.exec('PRAGMA foreign_keys = ON')
  const sql = readFileSync(new URL('../schema.sql', import.meta.url), 'utf8')
  db.exec(sql)
  db.exec(sql)
  const trips = []
  const went = (n, work) => {
    trips.push(n)
    return work()
  }
  const env = {
    OWNER_INVITE_HASH: createHash('sha256').update(code).digest('hex'),
    DB: {
      prepare(sql) {
        const stmt = db.prepare(sql)
        const bind = (...args) => ({
          rows: () => stmt.all(...args),
          first: async () => went(1, () => stmt.get(...args) ?? null),
          run: async () => went(1, () => stmt.run(...args)),
          all: async () => went(1, () => ({ results: stmt.all(...args) })),
        })
        return { bind, ...bind() }
      },
      // One transaction, as on D1: other requests wait outside.
      async batch(list) {
        return went(list.length, () => {
          db.exec('BEGIN')
          try {
            const results = list.map((query) => ({ results: query.rows() }))
            db.exec('COMMIT')
            return results
          } catch (error) {
            db.exec('ROLLBACK')
            throw error
          }
        })
      },
    },
  }
  const person = () => ({
    cookie: '',
    async call(route, method = 'GET', data, status = 200, cf) {
      const request = new Request(site + '/api/' + route, {
        method,
        headers: { 'Content-Type': 'application/json', Origin: site, Cookie: this.cookie },
        body: data === undefined ? null : JSON.stringify(data),
      })
      if (cf) Object.defineProperty(request, 'cf', { value: cf })
      const response = await worker.fetch(request, env)
      const text = await response.text()
      if (status) assert.equal(response.status, status, `${method} ${route} ${text}`)
      const cookie = response.headers.get('Set-Cookie')
      if (cookie) this.cookie = cookie.split(';')[0]
      return status ? JSON.parse(text) : response.status
    },
    async join(username, invite = code) {
      const password = 'just-for-local-tests'
      const { user } = await this.call('register', 'POST', {
        username,
        password,
        invite,
        name: username,
        ...{ adult: true, agree: true, consent: CONSENT, lang: 'ru' },
      })
      this.id = user.id
      return this
    },
    look: async function (more = '') {
      return (await this.call('pet?date=' + today + more)).pet
    },
    // A made-up diary by the book, straight into the tables.
    async writes(goals, from, to, more = {}) {
      await db.prepare('UPDATE users SET goals=? WHERE id=?').run(JSON.stringify(goals), this.id)
      for (let date = from; date <= to; date = shift(date, 1)) {
        const day = dayOf(goals, date, more)
        const put = (type, data) =>
          db
            .prepare('INSERT INTO entries(id,owner,date,type,data,created) VALUES (?,?,?,?,?,?)')
            .run(crypto.randomUUID(), this.id, date, type, JSON.stringify(data), at('12:00', date))
        for (let i = 0; i < 4; i++)
          put('meals', {
            name: 'Блюдо ' + this.id.slice(0, 4),
            parts: [{ id: 1, grams: 321 }],
            ...{ kcal: day.kcal / 4, protein: day.protein / 4, fat: day.fat / 4, carbs: 40 },
          })
        put('sleep', { hours: day.sleep })
        put('weight', { kg: 77.7 })
        if (day.trained)
          put('workouts', { name: 'Приседания', sets: 1, setsData: [{ kg: 60, reps: 8, done: true }] })
        db.prepare('INSERT INTO water VALUES (?,?,?)').run(this.id, date, day.water)
        db.prepare("INSERT INTO steps VALUES (?,?,?,'device',0)").run(
          this.id,
          date,
          Math.round(day.steps),
        )
      }
    },
  })
  const me = await person().join('owner')
  const guest = async (name) => person().join(name, (await me.call('invites', 'POST', {})).invite)
  return {
    db,
    env,
    trips,
    person,
    me,
    guest,
    count: (table) => db.prepare(`SELECT count(*) n FROM ${table}`).get().n,
  }
}
const nothing = { pet: null, invites: [], gone: null }
const together = async (me, friend, more) => {
  const { pet } = await me.call('pet', 'POST', { name: 'Мося', kind: 'cat', invite: friend.id, ...more })
  await friend.call('pet/answer', 'POST', { id: pet.id, yes: true })
  return pet.id
}

test('a pet starts with a kind and a name, alone or with an invitation', async (t) => {
  const { me, guest } = await fixture(t)
  const friend = await guest('friend')
  assert.deepEqual(await me.call('pet?date=' + today), nothing)
  for (const wrong of [
    {},
    { name: 'Мося' },
    { name: 'Мося', kind: 'camel' },
    { name: '', kind: 'cat' },
    { name: '  ', kind: 'cat' },
    { name: '7', kind: 'cat' },
    { name: 'М'.repeat(25), kind: 'cat' },
    { name: 'Мо\u202eся', kind: 'cat' },
    { name: 7, kind: 'cat' },
  ])
    await me.call('pet', 'POST', wrong, 400)
  await me.call('pet', 'POST', { name: 'Мося', kind: 'cat', invite: 'nobody' }, 404)
  const { pet, invites } = await me.call('pet', 'POST', {
    name: ' Ай\n  Қыз ',
    kind: 'capy',
    invite: friend.id,
  })
  assert.deepEqual(invites, [])
  assert.deepEqual(
    [pet.name, pet.kind, pet.born, pet.stage, pet.days, pet.next, pet.wears, pet.mood],
    ['Ай Қыз', 'capy', today, 0, 0, 3, null, 'calm'],
  )
  assert.deepEqual(pet.waiting, { name: 'friend' })
  assert.deepEqual(
    pet.parents.map((p) => [p.name, p.me, p.written]),
    [['owner', true, false]],
  )
  await me.call('pet', 'POST', { name: 'Второй', kind: 'cat' }, 409)
  assert.deepEqual(await friend.call('pet'), {
    pet: null,
    invites: [{ id: pet.id, name: 'Ай Қыз', kind: 'capy', from: { id: me.id, name: 'owner' } }],
    gone: null,
  })
})

test('nothing of the inviting person is seen before the yes, and nothing of the guest', async (t) => {
  const { me, guest } = await fixture(t)
  const friend = await guest('friend')
  await friend.writes(she, today, today)
  await me.writes(he, today, today)
  await me.call('pet', 'POST', { name: 'Мося', kind: 'cat', invite: friend.id })
  assert.equal((await me.look()).parents.length, 1)
  const seen = await friend.call('pet')
  assert.equal(seen.pet, null)
  assert.doesNotMatch(JSON.stringify(seen), /mine|needs|bowls|written/)
})

test('no is no, and an invitation can be taken back', async (t) => {
  const { me, guest } = await fixture(t)
  const friend = await guest('friend')
  const { pet } = await me.call('pet', 'POST', { name: 'Мося', kind: 'cat', invite: friend.id })
  await friend.call('pet/answer', 'POST', { id: pet.id }, 400)
  assert.deepEqual(await friend.call('pet/answer', 'POST', { id: pet.id, yes: false }), nothing)
  assert.equal((await me.look()).waiting, null)
  await friend.call('pet/answer', 'POST', { id: pet.id, yes: true }, 404)
  assert.deepEqual((await me.call('pet', 'PUT', { invite: friend.id })).pet.waiting, { name: 'friend' })
  assert.equal((await me.call('pet', 'PUT', { invite: null })).pet.waiting, null)
  await friend.call('pet/answer', 'POST', { id: pet.id, yes: true }, 404)
})

test('only people who share a diary can be invited, others are not even confirmed to exist', async (t) => {
  const { me, guest } = await fixture(t)
  const friend = await guest('friend')
  const other = await guest('other')
  await friend.call('pet', 'POST', { name: 'Мося', kind: 'cat', invite: other.id }, 404)
  await friend.call('pet', 'POST', { name: 'Мося', kind: 'cat', invite: friend.id }, 404)
  await opens(me, other, friend, ['steps'])
  const { pet } = await friend.call('pet', 'POST', { name: 'Мося', kind: 'cat', invite: other.id })
  assert.deepEqual(pet.waiting, { name: 'other' })
})

test('two people share one pet, a third one and the administrator get nothing', async (t) => {
  const { me, guest } = await fixture(t)
  const one = await guest('one')
  const two = await guest('two')
  await opens(me, one, two, ['steps'])
  const id = await together(one, two)
  const [his, hers] = [await one.look(), await two.look()]
  assert.equal(his.id, hers.id)
  assert.equal(his.waiting, null)
  assert.deepEqual(
    his.parents.map((p) => [p.id, p.me]),
    [
      [one.id, true],
      [two.id, false],
    ],
  )
  assert.deepEqual(
    hers.parents.map((p) => [p.id, p.me]),
    [
      [one.id, false],
      [two.id, true],
    ],
  )
  // `me` is the administrator here.
  assert.deepEqual(await me.call('pet?date=' + today), nothing)
  assert.deepEqual(await me.call('pet?id=' + id), nothing)
  await me.call('pet/answer', 'POST', { id, yes: true }, 404)
  await me.call('pet', 'PUT', { name: 'Чужой' }, 404)
  await me.call('pet', 'DELETE', {}, 404)
  await me.call('pet', 'POST', { back: id }, 404)
  await me.call('pet/care', 'POST', { kind: 'stroke' }, 404)
  await one.call('pet', 'PUT', { invite: two.id }, 409)
  assert.doesNotMatch(JSON.stringify(await me.call('people')), /Мося/)
})

const LEAK = ['kcal', 'grams', 'protein":', 'fat":', '"steps"', '"sleep":', 'zone', 'goals', 'halves']
test('no number, dish or weight of the other parent is in any answer', async (t) => {
  const { me, guest, db } = await fixture(t, at('22:00'))
  const friend = await guest('friend')
  const goals = { ...she, about: null, kcal: 1637, fat: 59, protein: 113, steps: 7919 }
  const change = { kcal: 0.97, fat: 1.43, steps: 0.83, sleep: 6.37 }
  await me.writes(he, shift(today, -10), today)
  await friend.writes(goals, shift(today, -10), today, change)
  await together(me, friend)
  const answers = [
    await me.call('pet?date=' + today),
    await me.call('pet/care', 'POST', { kind: 'play' }),
    await me.call('pet', 'PUT', { name: 'Мося' }),
  ]
  for (const answer of answers) {
    // His own bowls hold his own dishes, everything else is searched.
    // The three known ids are random and may hold any number by chance.
    const ids = new RegExp([answer.pet.id, me.id, friend.id].join('|'), 'g')
    const text = JSON.stringify(answer, (_, value) =>
      value?.mine === true ? 'his own' : value,
    ).replace(ids, 'id')
    for (const word of LEAK) assert.ok(!text.includes(word), word)
    // Her own numbers, their sums, parts of the norm, and what everything looks like without a comma.
    const day = dayOf(goals, today, change)
    const secret = [
      ...[day.kcal, day.kcal / 4, day.fat, day.fat / 4, day.protein, day.steps, Math.round(day.steps)],
      ...[6.37, 77.7, 1637, 7919, 0.97, 1.43, 0.83, goals.water ?? 2000],
    ]
    for (const n of secret) assert.ok(!text.includes(String(n)), `${n} is in the answer`)
    assert.ok(!text.includes('Блюдо ' + friend.id.slice(0, 4)))
    const { pet } = answer
    // Everything about her is this and only this, not even how many meals there were.
    assert.deepEqual(pet.parents[1], { id: friend.id, name: 'friend', me: false, written: true })
    assert.deepEqual([pet.today.bowls.length, pet.today.bowls.every((bowl) => bowl.mine)], [4, true])
    assert.equal(JSON.stringify(pet).split(friend.id).length, 2, 'she is named once')
    assert.deepEqual(Object.keys(pet).sort(), [
      ...['born', 'calm', 'days', 'foodless', 'id', 'kind', 'mine', 'mood', 'name', 'needs', 'next'],
      ...['parents', 'rest', 'stage', 'strong', 'things', 'today', 'visit', 'waiting', 'wears', 'wish'],
    ])
    for (const n of Object.values(pet.needs)) assert.ok([1, 2, 3, null].includes(n))
  }
  // His own bowls keep their names. Hers are there with the access to food, and only then.
  const dish = 'Блюдо ' + friend.id.slice(0, 4)
  const sees = async () => JSON.stringify(await me.look()).includes(dish)
  const open = (types) => opens(me, friend, me, types)
  assert.match(JSON.stringify(answers[0]), new RegExp('Блюдо ' + me.id.slice(0, 4)))
  await open(['workouts', 'steps', 'sleep'])
  assert.equal(await sees(), false)
  await open(['meals'])
  assert.equal(await sees(), true)
  assert.doesNotMatch(JSON.stringify(await me.look()), /kcal|"fat"/)
  assert.ok(!JSON.stringify(await friend.look()).includes('Блюдо ' + me.id.slice(0, 4)), 'one direction')
  await open([])
  assert.equal(await sees(), false)
  // Well-being is not even read.
  const before = await me.look()
  db.prepare('INSERT INTO feelings VALUES (?,?,?)').run(
    friend.id,
    today,
    '{"pain":"knee","after":"hard"}',
  )
  assert.deepEqual(await me.look(), before)
})

test('the answer is the same for every diary of the other one that looks alike from outside', async (t) => {
  const { me, guest, db } = await fixture(t, at('22:00'))
  const friend = await guest('friend')
  await together(me, friend)
  db.prepare('UPDATE pet_parents SET since=?').run(shift(today, -10))
  await me.writes(he, shift(today, -10), today)
  const seen = async (change) => {
    db.prepare('DELETE FROM entries WHERE owner=?').run(friend.id)
    for (const table of ['water', 'steps'])
      db.prepare(`DELETE FROM ${table} WHERE owner=?`).run(friend.id)
    await friend.writes(she, shift(today, -10), today, change)
    return JSON.stringify(await me.look())
  }
  const plain = await seen({})
  for (const change of [
    { kcal: 1.09, protein: 1.4, fat: 0.7, steps: 1.9, sleep: 9.5 },
    { kcal: 0.86, protein: 0.92, fat: 1.09, steps: 0.95, sleep: 6.9, water: 1500 },
  ])
    assert.equal(await seen(change), plain)
  // Far too little and far too much are one and the same step.
  const low = await seen({ kcal: 0.62 })
  assert.equal(await seen({ kcal: 1.48 }), low)
  // That she feeds it tells that there were meals, so it does not reach him either.
  const meals = db.prepare("SELECT id FROM entries WHERE owner=? AND type='meals' AND date=?")
  for (const { id } of meals.all(friend.id, today))
    await friend.call('pet/care', 'POST', { kind: 'feed', meal: id })
  assert.equal(JSON.stringify(await me.look()), low)
})

test('ten days without eating: only the own phone knows', async (t) => {
  const { me, guest } = await fixture(t, at('12:00', shift(today, -9)))
  const friend = await guest('friend')
  const first = shift(today, -9)
  await me.writes(he, first, today)
  await friend.writes(she, first, today, { kcal: 0.05, fat: 0.05, protein: 0.05 })
  await together(me, friend)
  for (let n = 0; n < 10; n++) {
    t.mock.timers.setTime(at('22:00', shift(first, n)))
    const date = shift(first, n)
    const { pet: hers } = await friend.call('pet?date=' + date)
    const { pet: his } = await me.call('pet?date=' + date)
    assert.equal(hers.calm, n > 2, String(n))
    assert.equal(hers.mood, n > 2 ? 'calm' : 'hungry')
    assert.equal(hers.mine.light, null)
    assert.equal(hers.mine.food, n > 2 ? null : 0)
    // Two days of a lower need, then it is only his half. Nothing else, and no word about it.
    assert.deepEqual([his.calm, his.needs.food, his.wish.kind], [false, n > 2 ? 3 : 2, 'none'])
    assert.equal(his.days, n + 1)
  }
})

test('the pet never asks the table of feelings, and the weight only for the safety of the norm', () => {
  const source = ['server/pet.js', 'src/pet.js'].map((name) =>
    readFileSync(new URL('../' + name, import.meta.url), 'utf8'),
  )
  assert.doesNotMatch(source.join(''), /feelings/)
  assert.doesNotMatch(source[1], /\bkg\b/)
})

test('that both have trained is shown only with the access to trainings', async (t) => {
  const { me, guest } = await fixture(t, at('20:00'))
  const friend = await guest('friend')
  const run = { type: 'workouts', date: today, name: 'Бег', minutes: 30 }
  await friend.call('entries', 'POST', run)
  await together(me, friend)
  await opens(me, friend, me, ['workouts'])
  const trained = async (one) => {
    const { today } = await one.look()
    return [today.trained, today.both]
  }
  assert.deepEqual(
    [await trained(me), await trained(friend)],
    [
      [false, false],
      [true, false],
    ],
  )
  await me.call('entries', 'POST', run)
  assert.deepEqual(
    [await trained(me), await trained(friend)],
    [
      [true, true],
      [true, false],
    ],
  )
})

test('a person never has two pets, and an invitation is accepted once, also in parallel', async (t) => {
  const { me, guest, count } = await fixture(t)
  const friend = await guest('friend')
  const other = await guest('other')
  const start = { name: 'Мося', kind: 'cat' }
  const started = await Promise.all(
    [1, 2, 3, 4].map(() => me.call('pet', 'POST', { ...start, invite: friend.id }, 0)),
  )
  assert.deepEqual(started.sort(), [200, 409, 409, 409])
  assert.deepEqual([count('pets'), count('pet_parents'), count('pet_invites')], [1, 1, 1])
  const { id } = await me.look()
  // Somebody else with the number of the pet has no invitation.
  await other.call('pet/answer', 'POST', { id, yes: true }, 404)
  const yes = await Promise.all(
    [1, 2, 3].map(() => friend.call('pet/answer', 'POST', { id, yes: true }, 0)),
  )
  assert.equal(yes.filter((status) => status === 200).length, 1)
  assert.deepEqual([count('pets'), count('pet_parents'), count('pet_invites')], [1, 2, 0])
  await friend.call('pet', 'POST', start, 409)

  // Two invitations at the same time end in one pet as well, and so does a start against a yes.
  await opens(me, other, friend, ['steps'])
  const third = await guest('third')
  const fourth = await guest('fourth')
  await opens(me, fourth, other, ['steps'])
  await opens(me, fourth, third, ['steps'])
  const { pet: a } = await other.call('pet', 'POST', { ...start, invite: fourth.id })
  const { pet: b } = await third.call('pet', 'POST', { ...start, invite: fourth.id })
  assert.equal((await fourth.call('pet')).invites.length, 2)
  const both = await Promise.all([
    fourth.call('pet/answer', 'POST', { id: a.id, yes: true }, 0),
    fourth.call('pet/answer', 'POST', { id: b.id, yes: true }, 0),
    fourth.call('pet', 'POST', start, 0),
  ])
  assert.equal(both.filter((status) => status === 200).length, 1, both.join())
  assert.equal(count('pet_parents WHERE owner=' + `'${fourth.id}'`), 1)
  assert.equal(count('(SELECT pet FROM pet_parents GROUP BY pet HAVING count(*)>2)'), 0)
})

test('somebody with an own pet has to leave it before a yes', async (t) => {
  const { me, guest } = await fixture(t)
  const friend = await guest('friend')
  await friend.call('pet', 'POST', { name: 'Своя', kind: 'capy' })
  const { pet } = await me.call('pet', 'POST', { name: 'Мося', kind: 'cat', invite: friend.id })
  const seen = await friend.call('pet')
  assert.deepEqual([seen.pet.name, seen.invites.length], ['Своя', 1])
  await friend.call('pet/answer', 'POST', { id: pet.id, yes: true }, 409)
  await friend.call('pet', 'DELETE', {})
  assert.equal((await friend.call('pet/answer', 'POST', { id: pet.id, yes: true })).pet.name, 'Мося')
})

test('days together are kept, a changed diary takes nothing away', async (t) => {
  const { me, guest, db, count } = await fixture(t, at('12:00', shift(today, -9)))
  const friend = await guest('friend')
  const first = shift(today, -9)
  await me.writes(he, first, today)
  await friend.writes(she, first, today)
  await together(me, friend)
  t.mock.timers.setTime(at('12:00'))
  const pet = await me.look()
  assert.deepEqual([pet.days, pet.stage, pet.next, pet.wears], [10, 1, 21, 'takiya'])
  assert.deepEqual(pet.things, ['wool', 'scarf', 'takiya'])
  assert.equal(count('pet_days'), 10)
  await friend.look()
  assert.equal(count('pet_days'), 10)
  db.prepare('DELETE FROM entries').run()
  assert.equal((await me.look()).days, 10)
  // Clothes: one that is earned, none, or the newest. The toy is not worn.
  assert.equal(
    (await friend.call('pet', 'PUT', { wears: 'scarf', name: 'Тося', kind: 'capy' })).pet.wears,
    'scarf',
  )
  const dressed = await me.look()
  assert.deepEqual([dressed.wears, dressed.name, dressed.kind], ['scarf', 'Тося', 'capy'])
  assert.equal((await me.call('pet', 'PUT', { wears: null })).pet.wears, null)
  await me.call('pet', 'PUT', { wears: 'bell' }, 400)
  await me.call('pet', 'PUT', { wears: 'wool' }, 400)
  await me.call('pet', 'PUT', { kind: 'horse' }, 400)
})

test('who leaves needs no consent, both keep a copy and nothing is exchanged any more', async (t) => {
  const { me, guest, count } = await fixture(t, at('12:00', shift(today, -3)))
  const friend = await guest('friend')
  await me.writes(he, shift(today, -3), today)
  await friend.writes(she, shift(today, -3), today)
  const id = await together(me, friend)
  await opens(me, friend, me, ['meals', 'workouts', 'steps'])
  t.mock.timers.setTime(at('12:00'))
  await friend.call('pet/care', 'POST', { kind: 'stroke' })
  await me.call('pet', 'PUT', { wears: null })
  const { pet: copy } = await friend.call('pet', 'DELETE', { id })
  const left = await me.look()
  assert.notEqual(copy.id, id)
  assert.equal(left.id, id)
  for (const pet of [copy, left]) {
    assert.deepEqual([pet.name, pet.kind, pet.born], ['Мося', 'cat', shift(today, -3)])
    assert.deepEqual([pet.days, pet.stage, pet.wears, pet.parents.length], [4, 1, null, 1])
    assert.ok(pet.today.bowls.every((bowl) => bowl.mine))
  }
  assert.ok(!JSON.stringify(left).includes(friend.id) && !JSON.stringify(copy).includes(me.id))
  assert.deepEqual([copy.today.care.stroke, left.today.care.stroke], [1, 0])
  // From here on each pet lives from one diary.
  await friend.call('pet', 'PUT', { name: 'Айка' })
  assert.equal((await me.look()).name, 'Мося')
  await me.call('entries', 'POST', {
    type: 'meals',
    date: today,
    name: 'Торт',
    kcal: 9000,
    protein: 9,
    fat: 900,
    carbs: 9,
  })
  assert.equal((await friend.look()).mood, 'glad')
  // The same tap once more does not remove the copy.
  await friend.call('pet', 'DELETE', { id }, 404)
  assert.deepEqual([count('pets'), count('pet_parents'), count('pet_days')], [2, 2, 8])
})

test('a removed pet waits thirty days and comes back as it was', async (t) => {
  const { me, guest, count } = await fixture(t, at('12:00', shift(today, -3)))
  const friend = await guest('friend')
  await me.writes(he, shift(today, -3), today)
  const { pet } = await me.call('pet', 'POST', { name: 'Мося', kind: 'cat', invite: friend.id })
  t.mock.timers.setTime(at('12:00'))
  await me.call('pet', 'PUT', { foodless: true })
  const gone = { id: pet.id, name: 'Мося', kind: 'cat' }
  assert.deepEqual(await me.call('pet', 'DELETE', {}), { ...nothing, gone })
  // The invitation is gone as well, and nobody else can bring the pet back.
  assert.deepEqual(await friend.call('pet'), nothing)
  await friend.call('pet', 'POST', { back: pet.id }, 404)
  await me.call('pet', 'POST', { back: 'nothing' }, 404)
  const { pet: back } = await me.call('pet', 'POST', { back: pet.id })
  assert.deepEqual([back.id, back.days, back.stage, back.foodless], [pet.id, 4, 1, true])
  await me.call('pet', 'POST', { back: pet.id }, 404)
  // With another pet there is no way back until that one is put away.
  await me.call('pet', 'DELETE', {})
  await me.call('pet', 'POST', { name: 'Вторая', kind: 'capy' })
  await me.call('pet', 'POST', { back: pet.id }, 409)
  await me.call('pet', 'DELETE', {})
  assert.equal((await me.call('pet')).gone.name, 'Вторая', 'the last one')
  t.mock.timers.setTime(at('12:00', shift(today, 31)))
  // By now both have to sign in again.
  for (const [one, username] of [
    [me, 'owner'],
    [friend, 'friend'],
  ])
    await one.call('login', 'POST', { username, password: 'just-for-local-tests' })
  assert.deepEqual(await me.call('pet'), nothing)
  await me.call('pet', 'POST', { back: pet.id }, 404)
  // The next start of anybody clears what is over.
  await friend.call('pet', 'POST', { name: 'Новая', kind: 'cat' })
  assert.deepEqual([count('pets'), count('pet_days'), count('pet_care')], [1, 0, 0])
})

test('both leave at the same moment, or one taps twice: nothing is lost and nothing is shared', async (t) => {
  const { me, guest, count } = await fixture(t)
  for (const taps of [1, 2, 3]) {
    const friend = await guest('friend' + taps)
    const id = await together(me, friend)
    const all = [me, ...Array(taps).fill(friend)]
    await Promise.all(all.map((one) => one.call('pet', 'DELETE', { id }, 0)))
    const seen = []
    for (const one of [me, friend]) {
      const { pet, gone } = await one.call('pet')
      if (pet) assert.equal(pet.parents.length, 1)
      // Whoever taps after the other one has left puts away a pet that was already alone.
      seen.push((pet ?? gone).id)
      if (pet) await one.call('pet', 'DELETE', { id: pet.id })
    }
    assert.equal(new Set(seen).size, 2)
    assert.equal(count('pet_parents'), 0)
  }
})

test('a rest of one to fourteen days, asked for by either of them', async (t) => {
  const { me, guest, db } = await fixture(t, at('12:00', shift(today, -2)))
  const friend = await guest('friend')
  await me.writes(he, shift(today, -2), today)
  await friend.writes(she, shift(today, -2), today)
  await together(me, friend)
  t.mock.timers.setTime(at('12:00'))
  for (const rest of [15, -1, 1.5, '3', null, true]) await me.call('pet', 'PUT', { rest }, 400)
  const { pet } = await friend.call('pet', 'PUT', { rest: 5 })
  assert.deepEqual([pet.rest, pet.mood, pet.wish.kind], [{ until: shift(today, 4) }, 'calm', 'none'])
  // The other one sees the rest and not whose wish it was.
  const his = await me.look()
  assert.deepEqual(his.rest, { until: shift(today, 4) })
  assert.equal(JSON.stringify(his).split(friend.id).length, 2)
  const rests = () => JSON.parse(db.prepare('SELECT rests FROM pets').get().rests)
  await me.call('pet', 'PUT', { rest: 14 })
  assert.deepEqual(rests(), [[today, shift(today, 13)]])
  // Ended on the same day it was no rest, later it was one until yesterday.
  assert.equal((await me.call('pet', 'PUT', { rest: 0 })).pet.rest, null)
  assert.deepEqual(rests(), [])
  await me.call('pet', 'PUT', { rest: 3 })
  const later = shift(today, 2)
  t.mock.timers.setTime(at('12:00', later))
  const ended = await me.call('pet', 'PUT', { rest: 0 })
  assert.equal(ended.pet.rest, null)
  assert.deepEqual(rests(), [[today, shift(today, 1)]])
  assert.equal(ended.pet.visit, null, 'a rest is no silence')
})

test('food can be taken out of the pet, for one person and without a word to the other', async (t) => {
  const { me, guest } = await fixture(t, at('20:00'))
  const friend = await guest('friend')
  await me.writes(he, today, today)
  await friend.writes(she, today, today, { fat: 2, kcal: 1.5 })
  await together(me, friend)
  await me.call('shares', 'POST', { owner: me.id, viewer: friend.id, types: ['meals'] })
  await friend.call('pet', 'PUT', { foodless: 'yes' }, 400)
  const { pet } = await friend.call('pet', 'PUT', { foodless: true })
  assert.deepEqual(
    [pet.foodless, pet.needs.food, pet.needs.light, pet.today.bowls],
    [true, null, null, []],
  )
  const his = await me.look()
  assert.deepEqual([his.foodless, his.needs.food, his.today.bowls.length], [false, 3, 4])
  assert.equal((await friend.call('pet', 'PUT', { foodless: false })).pet.foodless, false)
})

test('who stops is not waited for, with the first word it is half and half again', async (t) => {
  const start = shift(today, -8)
  const { me, guest } = await fixture(t, at('12:00', start))
  const friend = await guest('friend')
  await me.writes(he, start, today)
  await me.call('pet', 'POST', { name: 'Мося', kind: 'cat', invite: friend.id })
  t.mock.timers.setTime(at('12:00', shift(today, -4)))
  // Nobody looked for four days. The yes itself keeps them, and today was already written.
  const id = (await friend.call('pet')).invites[0].id
  assert.equal((await friend.call('pet/answer', 'POST', { id, yes: true })).pet.days, 5)
  t.mock.timers.setTime(at('12:00', shift(today, -2)))
  assert.equal((await me.call('pet')).pet.days, 5, 'she is new and waited for')
  t.mock.timers.setTime(at('12:00'))
  const pet = await me.look()
  assert.equal(pet.days, 7, 'three silent days, then the days are his')
  assert.deepEqual(pet.parents[1], { id: friend.id, name: 'friend', me: false, written: false })
  assert.deepEqual(pet.needs, { food: 3, light: 3, power: 3, energy: 3 })
  assert.deepEqual([pet.mood, pet.wish.kind], ['glad', 'none'], 'not a word about it')
  // The first word of hers.
  t.mock.timers.setTime(at('22:00'))
  await friend.writes(she, today, today, { kcal: 2 })
  assert.equal((await me.look()).needs.food, 2)
})

test('what somebody wrote before the yes is not used', async (t) => {
  const { me, guest } = await fixture(t, at('12:00'))
  const friend = await guest('friend')
  await friend.writes(she, shift(today, -10), shift(today, -1), { fat: 2, kcal: 1.6 })
  await together(me, friend)
  const pet = await friend.look()
  assert.deepEqual(pet.mine, { food: null, light: null, power: null, energy: null })
  assert.equal(pet.needs.food, null)
})

test('an account that is deleted takes its half along', async (t) => {
  const { me, guest, db, count } = await fixture(t)
  const friend = await guest('friend')
  await friend.writes(she, today, today)
  await together(me, friend)
  await friend.call('pet/care', 'POST', { kind: 'stroke' })
  db.prepare('DELETE FROM users WHERE id=?').run(friend.id)
  const pet = await me.look()
  assert.equal(pet.parents.length, 1)
  assert.deepEqual([pet.today.bowls, pet.today.care], [[], { stroke: 0, play: 0 }])
  assert.ok(!JSON.stringify(pet).includes(friend.id))
  assert.equal(count('pet_care'), 0)
  // The pet of somebody who was alone with it goes with the next start.
  const other = await guest('other')
  await other.call('pet', 'POST', { name: 'Ничья', kind: 'cat' })
  db.prepare('DELETE FROM users WHERE id=?').run(other.id)
  const third = await guest('third')
  await third.call('pet', 'POST', { name: 'Новая', kind: 'cat' })
  assert.equal(count("pets WHERE name='Ничья'"), 0)
  // And a pet that is put away goes with the account at once.
  await third.call('pet', 'DELETE', {})
  assert.equal(count("pets WHERE name='Новая'"), 1)
  db.prepare('DELETE FROM users WHERE id=?').run(third.id)
  assert.equal(count("pets WHERE name='Новая'"), 0)
})

test('strokes, games and bowls are counted for the day of the person', async (t) => {
  const { me, guest, db, count } = await fixture(t, at('19:00'))
  const friend = await guest('friend')
  await friend.writes(she, today, today)
  await me.writes(he, shift(today, -1), today)
  await together(me, friend)
  const id = db.prepare("SELECT id FROM entries WHERE owner=? AND type='meals'").get(friend.id).id
  // A bowl of the other one is there only for somebody who may see the meals.
  await me.call('pet/care', 'POST', { kind: 'feed', meal: id }, 404)
  await opens(me, friend, me, ['meals'])
  const before = await me.look()
  const bowl = before.today.bowls.find((b) => !b.mine && b.id === id)
  await me.call('pet/care', 'POST', { kind: 'kick' }, 400)
  await me.call('pet/care', 'POST', { kind: 'feed' }, 400)
  await me.call('pet/care', 'POST', { kind: 'feed', meal: 'nothing' }, 404)
  await me.call('pet/care', 'POST', { kind: 'stroke' })
  await friend.call('pet/care', 'POST', { kind: 'stroke' })
  const { pet } = await me.call('pet/care', 'POST', { kind: 'feed', meal: bowl.id })
  assert.deepEqual(pet.today.care, { stroke: 2, play: 0 })
  assert.deepEqual(
    pet.today.bowls.filter((b) => b.fed).map((b) => b.id),
    [bowl.id],
  )
  assert.deepEqual(pet.needs, before.needs)
  await friend.call('pet/care', 'POST', { kind: 'feed', meal: bowl.id })
  for (let i = 0; i < 60; i++) await me.call('pet/care', 'POST', { kind: 'play' })
  assert.equal((await me.look()).today.care.play, 50)
  // A meal of a stranger is no bowl of this pet.
  const other = await guest('other')
  await other.call('pet', 'POST', { name: 'Другая', kind: 'cat' })
  await other.call('pet/care', 'POST', { kind: 'feed', meal: bowl.id }, 404)
  // The next day starts with nothing, a week later nothing is stored either.
  t.mock.timers.setTime(at('09:00', shift(today, 1)))
  const next = await me.call('pet?date=' + shift(today, 1))
  assert.deepEqual([next.pet.today.care, next.pet.today.bowls], [{ stroke: 0, play: 0 }, []])
  t.mock.timers.setTime(at('09:00', shift(today, 9)))
  await me.call('pet/care', 'POST', { kind: 'stroke' })
  assert.equal(count(`pet_care WHERE owner='${me.id}'`), 1)
})

test('two parents in different time zones each have their own day', async (t) => {
  // Six in the morning of the 24th in Almaty is eight in the evening of the 23rd in New York.
  const { me, guest, db } = await fixture(t, at('06:00'))
  const friend = await guest('friend')
  const before = shift(today, -1)
  await me.writes(he, shift(today, -3), before)
  await friend.writes(she, shift(today, -3), before)
  await together(me, friend)
  db.prepare('UPDATE pet_parents SET since=?').run(shift(today, -3))
  db.prepare('UPDATE pets SET born=?,counted=?').run(shift(today, -3), shift(today, -3))
  const hers = await friend.call(`pet?date=${before}&zone=America/New_York`)
  const his = await me.call(`pet?date=${today}&zone=Asia/Almaty`)
  assert.deepEqual(
    his.pet.parents.map((p) => p.written),
    [false, true],
    'his day is new, hers goes on',
  )
  assert.deepEqual([his.pet.today.bowls.length, hers.pet.today.bowls.length], [0, 4])
  // Both have written on the 23rd, so it counts, although it is not over for her. Hers is judged by
  // her own evening: at eight nothing is missing yet.
  assert.deepEqual([his.pet.days, hers.pet.days], [3, 3])
  assert.deepEqual(his.pet.needs, hers.pet.needs)
  // The 24th begins for him alone. It waits for her, and she cannot write into it yet.
  await me.call('water', 'PUT', { date: today, ml: 500 })
  assert.equal((await me.look()).days, 3)
  // Without a word of the page the place of the request decides, a date of nowhere is refused.
  await me.call('pet', 'GET', undefined, 200, { timezone: 'Europe/London' })
  assert.equal(db.prepare('SELECT zone FROM pet_parents WHERE owner=?').get(me.id).zone, 'Europe/London')
  await me.call('pet', 'GET', undefined, 200, { timezone: 'Mars/Base' })
  await me.call('pet?zone=Mars/Base', 'GET', undefined, 400)
  await me.call('pet?date=2026-12-20', 'GET', undefined, 400)
  await me.call('pet?date=2026-12-27', 'GET', undefined, 400)
  await me.call('pet?date=yesterday', 'GET', undefined, 400)
  // A zone that contradicts the date of the phone is not kept.
  await me.call(`pet?date=${today}`, 'GET', undefined, 200, { timezone: 'Pacific/Pago_Pago' })
  assert.equal(db.prepare('SELECT zone FROM pet_parents WHERE owner=?').get(me.id).zone, 'Europe/London')
})

test('a norm that is too low to be safe never fills the bowl', async (t) => {
  const { me } = await fixture(t, at('22:00'))
  // 900 kcal, far under the energy at rest. The screens hide this norm.
  await me.writes({ ...she, kcal: 900 }, today, today)
  await me.call('pet', 'POST', { name: 'Мося', kind: 'cat' })
  assert.equal((await me.call('me')).goals.kcal, null)
  const { mine, wish } = await me.look()
  assert.equal(mine.food, 0)
  assert.deepEqual(wish, { need: 'food', kind: 'eat', mine: true })
  // Typed by hand without height and age it counts as the lowest safe one.
  assert.equal(safeGoals({ kcal: 900 }, null, today).kcal, 1200)
  assert.equal(safeGoals({ kcal: 2400 }, null, today).kcal, 2400)
  assert.equal(safeGoals({ kcal: null }, null, today).kcal, null)
  const child = { ...she, about: { ...she.about, born: 2012 } }
  assert.equal(safeGoals(child, 50, today).kcal, null)
})

test('the rows of the database make the same day as the records of the page', async (t) => {
  const { me } = await fixture(t, at('22:00'))
  const { daysOf, petOf } = await import('../src/pet.js')
  const put = (type, data) => me.call('entries', 'POST', { type, date: today, ...data })
  await me.call('goals', 'PUT', { kcal: 2400, protein: 120, fat: 70, carbs: 300 })
  await put('meals', { name: 'Плов', kcal: 900.5, protein: 30.1, fat: 40.2, carbs: 80 })
  await put('meals', { name: 'Суп', kcal: 800, protein: 50, fat: 20, carbs: 80 })
  await put('sleep', { hours: 6 })
  await put('weight', { kg: 70 })
  await put('workouts', { name: 'Жим', setsData: [{ kg: 40, reps: 8, done: false }] })
  await me.call('water', 'PUT', { date: today, ml: 1500 })
  await me.call('steps', 'PUT', { date: today, count: 5000 })
  await me.call('pet', 'POST', { name: 'Мося', kind: 'cat' })
  const check = async () => {
    const pet = await me.look()
    const { entries } = await me.call('day?date=' + today)
    const { goals } = await me.call('me')
    const parent = { id: me.id, name: 'owner', me: true, goals, days: daysOf(entries) }
    const same = petOf({ parents: [parent], date: today, hour: 22, born: today })
    for (const key of ['needs', 'mine', 'strong', 'days', 'mood', 'wish', 'parents'])
      assert.deepEqual(pet[key], same[key], key)
    return pet.today.trained
  }
  assert.equal(await check(), false)
  await put('workouts', { name: 'Бег', minutes: 20 })
  assert.equal(await check(), true)
})

test('a full diary costs a few ways to the database', async (t) => {
  const { me, guest, trips } = await fixture(t, at('12:00', shift(today, -10)))
  const friend = await guest('friend')
  await me.writes(he, shift(today, -40), today)
  await friend.writes(she, shift(today, -40), today)
  await together(me, friend)
  t.mock.timers.setTime(at('12:00'))
  const cost = async () => {
    trips.length = 0
    await me.look()
    return [...trips]
  }
  // The first look of a day keeps the new days together and the session and tidies up old faults of the site,
  // the next ones only read and count.
  assert.ok((await cost()).length <= 6)
  // One for the session, two in one for the limit, one batch of nine.
  assert.deepEqual(await cost(), [1, 2, 9])
})

test('one person can neither look nor stroke without end, the other one does not notice', async (t) => {
  const { me, guest } = await fixture(t, at('12:00'))
  const friend = await guest('friend')
  await together(me, friend)
  const stroke = (status) => me.call('pet/care', 'POST', { kind: 'stroke' }, status)
  for (let i = 0; i < 80; i++) await stroke()
  await stroke(429)
  // Who strokes too much still sees the pet.
  let looks = 0
  while ((await me.call('pet', 'GET', undefined, null)) === 200) looks++
  assert.ok(looks > 100 && looks <= 120, looks + ' looks')
  await friend.look()
  await friend.call('pet/care', 'POST', { kind: 'stroke' })
  t.mock.timers.setTime(at('13:00'))
  await me.look()
  await stroke()
})

test('the export holds the own half and nobody else', async (t) => {
  const { me, guest } = await fixture(t, at('19:00'))
  const friend = await guest('friend')
  assert.ok(!('pet' in (await me.call('export'))))
  await together(me, friend)
  await me.call('pet/care', 'POST', { kind: 'stroke' })
  const data = await me.call('export')
  assert.deepEqual(data.pet, {
    ...{ kind: 'cat', name: 'Мося', born: today, since: today, zone: 'Asia/Almaty', wears: null },
    ...{ foodless: false, days: 0, care: [{ date: today, kind: 'stroke', count: 1 }] },
  })
  const text = JSON.stringify(data)
  assert.ok(!text.includes(friend.id) && !text.includes('friend'))
})
