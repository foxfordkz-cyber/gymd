import assert from 'node:assert/strict'
import { createHash, timingSafeEqual } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'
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
const together = async (me, friend, more) => {
  const { pet } = await me.call('pet', 'POST', { name: 'Мося', kind: 'cat', invite: friend.id, ...more })
  await friend.call('pet/answer', 'POST', { id: pet.id, yes: true })
  return pet.id
}

test('a pet starts with a kind and a name, alone or with an invitation', async (t) => {
  const { me, guest } = await fixture(t)
  const friend = await guest('friend')
  assert.deepEqual(await me.call('pet?date=' + today), { pet: null, invites: [] })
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
    [pet.name, pet.kind, pet.born, pet.stage, pet.good, pet.next, pet.wears, pet.mood],
    ['Ай Қыз', 'capy', today, 0, 0, 7, null, 'calm'],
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
  assert.doesNotMatch(JSON.stringify(seen), /halves|needs|bowls/)
})

test('no is no, and an invitation can be taken back', async (t) => {
  const { me, guest } = await fixture(t)
  const friend = await guest('friend')
  const { pet } = await me.call('pet', 'POST', { name: 'Мося', kind: 'cat', invite: friend.id })
  await friend.call('pet/answer', 'POST', { id: pet.id }, 400)
  assert.deepEqual(await friend.call('pet/answer', 'POST', { id: pet.id, yes: false }), {
    pet: null,
    invites: [],
  })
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
  await me.call('shares', 'POST', { owner: other.id, viewer: friend.id, types: ['steps'] })
  const { pet } = await friend.call('pet', 'POST', { name: 'Мося', kind: 'cat', invite: other.id })
  assert.deepEqual(pet.waiting, { name: 'other' })
})

test('two people share one pet, a third one and the administrator get nothing', async (t) => {
  const { me, guest } = await fixture(t)
  const one = await guest('one')
  const two = await guest('two')
  await me.call('shares', 'POST', { owner: one.id, viewer: two.id, types: ['steps'] })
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
  assert.deepEqual(await me.call('pet?date=' + today), { pet: null, invites: [] })
  assert.deepEqual(await me.call('pet?id=' + id), { pet: null, invites: [] })
  await me.call('pet/answer', 'POST', { id, yes: true }, 404)
  await me.call('pet', 'PUT', { name: 'Чужой' }, 404)
  await me.call('pet', 'DELETE', {}, 404)
  await me.call('pet/care', 'POST', { kind: 'stroke' }, 404)
  await one.call('pet', 'PUT', { invite: two.id }, 409)
  assert.doesNotMatch(JSON.stringify(await me.call('people')), /Мося/)
})

const LEAK = ['kcal', 'grams', 'protein":', 'fat":', '"steps"', '"sleep":', 'zone', 'goals', 'days']
test('no number, dish or weight of the other parent is in any answer', async (t) => {
  const { me, guest, db } = await fixture(t, at('20:00'))
  const friend = await guest('friend')
  const goals = { ...she, about: null, kcal: 1637, fat: 59, protein: 113, steps: 7919 }
  await me.writes(he, shift(today, -10), today)
  await friend.writes(goals, shift(today, -10), today, {
    kcal: 0.97,
    fat: 1.43,
    steps: 0.83,
    sleep: 6.37,
  })
  await together(me, friend)
  const answers = [
    await me.call('pet?date=' + today),
    await me.call('pet/care', 'POST', { kind: 'play' }),
    await me.call('pet', 'PUT', { name: 'Мося' }),
  ]
  for (const answer of answers) {
    // His own bowls hold his own dishes, everything else is searched.
    const text = JSON.stringify(answer, (_, value) => (value?.parent === me.id ? 'his own bowl' : value))
    for (const word of LEAK) assert.ok(!text.includes(word), word)
    // Her own numbers, their sums, parts of the norm, and what everything looks like without a comma.
    const day = dayOf(goals, today, { kcal: 0.97, fat: 1.43, steps: 0.83, sleep: 6.37 })
    const secret = [
      ...[day.kcal, day.kcal / 4, day.fat, day.fat / 4, day.protein, day.steps, Math.round(day.steps)],
      ...[6.37, 77.7, 1637, 7919, 0.97, 1.43, 0.83, goals.water ?? 2000],
    ]
    for (const n of secret) assert.ok(!text.includes(String(n)), `${n} is in the answer`)
    assert.ok(!text.includes('Блюдо ' + friend.id.slice(0, 4)))
    const { pet } = answer
    const hers = pet.today.bowls.filter((bowl) => bowl.parent === friend.id)
    assert.equal(hers.length, 4)
    for (const bowl of hers) assert.deepEqual([bowl.name, bowl.parts], [null, null])
    // Everything about her is this and only this.
    const { halves, ...rest } = pet.parents[1]
    assert.deepEqual(rest, { id: friend.id, name: 'friend', me: false, written: true })
    for (const half of Object.values(halves))
      assert.ok(half === null || [0, 1, 2, 3, 4, 5].includes(half))
    assert.deepEqual(Object.keys(pet).sort(), [
      ...['body', 'born', 'good', 'id', 'kind', 'mood', 'name', 'needs', 'next', 'parents', 'stage'],
      ...['things', 'today', 'waiting', 'wears', 'wish'],
    ])
    for (const n of [...Object.values(pet.needs), pet.body.round, pet.today.road])
      assert.ok(Math.abs(n * 10 - Math.round(n * 10)) < 1e-9, `${n} is finer than the five steps`)
  }
  // His own bowls keep their names. Hers get them with the access to food, and only then.
  assert.match(JSON.stringify(answers[0]), new RegExp('Блюдо ' + me.id.slice(0, 4)))
  await me.call('shares', 'POST', {
    owner: friend.id,
    viewer: me.id,
    types: ['workouts', 'steps', 'sleep'],
  })
  assert.ok(!JSON.stringify(await me.look()).includes('Блюдо ' + friend.id.slice(0, 4)))
  await me.call('shares', 'POST', { owner: friend.id, viewer: me.id, types: ['meals'] })
  assert.ok(JSON.stringify(await me.look()).includes('Блюдо ' + friend.id.slice(0, 4)))
  assert.ok(!JSON.stringify(await friend.look()).includes('Блюдо ' + me.id.slice(0, 4)), 'one direction')
  await me.call('shares', 'POST', { owner: friend.id, viewer: me.id, types: [] })
  assert.ok(!JSON.stringify(await me.look()).includes('Блюдо ' + friend.id.slice(0, 4)))
  // Well-being is not even read.
  const before = await me.look()
  db.prepare('INSERT INTO feelings VALUES (?,?,?)').run(
    friend.id,
    today,
    '{"pain":"knee","after":"hard"}',
  )
  assert.deepEqual(await me.look(), before)
})

test('the pet never asks the table of feelings, and the weight only for the safety of the norm', () => {
  const source = ['server/pet.js', 'src/pet.js'].map((name) =>
    readFileSync(new URL('../' + name, import.meta.url), 'utf8'),
  )
  assert.doesNotMatch(source.join(''), /feelings/)
  assert.doesNotMatch(source[1], /\bkg\b/)
})

test('a training of the other parent is shown only with the access to trainings', async (t) => {
  const { me, guest } = await fixture(t, at('20:00'))
  const friend = await guest('friend')
  await friend.call('entries', 'POST', { type: 'workouts', date: today, name: 'Бег', minutes: 30 })
  await together(me, friend)
  assert.deepEqual((await me.look()).today.trained, [])
  assert.deepEqual((await friend.look()).today.trained, [friend.id])
  await me.call('shares', 'POST', { owner: friend.id, viewer: me.id, types: ['workouts'] })
  assert.deepEqual((await me.look()).today.trained, [friend.id])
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
  await me.call('shares', 'POST', { owner: other.id, viewer: friend.id, types: ['steps'] })
  const third = await guest('third')
  const fourth = await guest('fourth')
  await me.call('shares', 'POST', { owner: fourth.id, viewer: other.id, types: ['steps'] })
  await me.call('shares', 'POST', { owner: fourth.id, viewer: third.id, types: ['steps'] })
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

test('good days are kept, a changed diary and a person who leaves take nothing away', async (t) => {
  const { me, guest, db, count } = await fixture(t, at('12:00', shift(today, -9)))
  const friend = await guest('friend')
  const first = shift(today, -9)
  await me.writes(he, first, today)
  await friend.writes(she, first, today)
  const id = await together(me, friend)
  t.mock.timers.setTime(at('12:00'))
  const pet = await me.look()
  assert.deepEqual([pet.good, pet.stage, pet.next, pet.wears], [9, 1, 21, 'takiya'])
  assert.deepEqual(pet.things, ['scarf', 'takiya'])
  assert.equal(count('pet_days'), 9)
  await friend.look()
  assert.equal(count('pet_days'), 9)
  db.prepare("DELETE FROM entries WHERE type='meals'").run()
  assert.equal((await me.look()).good, 9)
  // Clothes: one that is earned, none, or the newest.
  assert.equal(
    (await friend.call('pet', 'PUT', { wears: 'scarf', name: 'Тося', kind: 'capy' })).pet.wears,
    'scarf',
  )
  const dressed = await me.look()
  assert.deepEqual([dressed.wears, dressed.name, dressed.kind], ['scarf', 'Тося', 'capy'])
  assert.equal((await me.call('pet', 'PUT', { wears: null })).pet.wears, null)
  await me.call('pet', 'PUT', { wears: 'bell' }, 400)
  await me.call('pet', 'PUT', { kind: 'horse' }, 400)
  // She leaves: he keeps the pet with its days, she sees nothing of it any more.
  assert.deepEqual(await friend.call('pet', 'DELETE', {}), { pet: null, invites: [] })
  const left = await me.look()
  assert.deepEqual([left.id, left.good, left.parents.length], [id, 9, 1])
  assert.ok(!JSON.stringify(left).includes(friend.id))
  await friend.call('pet/care', 'POST', { kind: 'stroke' }, 404)
  // The days before are settled, they do not become good only because one half is gone.
  assert.equal(count('pet_days'), 9)
  await me.call('pet', 'DELETE', {})
  for (const table of ['pets', 'pet_parents', 'pet_days', 'pet_care', 'pet_invites'])
    assert.equal(count(table), 0, table)
})

test('days of one parent stay, from the yes on both have to write', async (t) => {
  const start = shift(today, -8)
  const { me, guest } = await fixture(t, at('12:00', start))
  const friend = await guest('friend')
  await me.writes(he, start, today)
  await me.call('pet', 'POST', { name: 'Мося', kind: 'cat', invite: friend.id })
  t.mock.timers.setTime(at('12:00', shift(today, -4)))
  // Nobody looked for four days. The yes itself keeps them.
  const id = (await friend.call('pet')).invites[0].id
  assert.equal((await friend.call('pet/answer', 'POST', { id, yes: true })).pet.good, 4)
  t.mock.timers.setTime(at('12:00'))
  const pet = await me.look()
  assert.equal(pet.good, 4, 'she writes nothing')
  assert.deepEqual(pet.parents[1].halves, { food: null, light: null, power: null, energy: null })
  assert.equal(pet.needs.food, 1, 'the pet is well and waits')
})

test('what somebody wrote before the yes is not used', async (t) => {
  const { me, guest } = await fixture(t, at('12:00'))
  const friend = await guest('friend')
  await friend.writes(she, shift(today, -10), shift(today, -1), { fat: 2, kcal: 1.6 })
  await together(me, friend)
  const { parents, body } = await me.look()
  assert.deepEqual(parents[1].halves, { food: null, light: null, power: null, energy: null })
  assert.equal(body.round, 0)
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
  assert.equal(count('pet_care'), 0)
  // The pet of somebody who was alone with it goes with the next start.
  const other = await guest('other')
  await other.call('pet', 'POST', { name: 'Ничья', kind: 'cat' })
  db.prepare('DELETE FROM users WHERE id=?').run(other.id)
  const third = await guest('third')
  await third.call('pet', 'POST', { name: 'Новая', kind: 'cat' })
  assert.equal(count("pets WHERE name='Ничья'"), 0)
})

test('strokes, games and bowls are counted for the day of the person', async (t) => {
  const { me, guest, count } = await fixture(t, at('19:00'))
  const friend = await guest('friend')
  await friend.writes(she, today, today)
  await me.writes(he, shift(today, -1), today)
  await together(me, friend)
  const before = await me.look()
  const bowl = before.today.bowls.find((b) => b.parent === friend.id)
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
  assert.deepEqual(
    his.pet.today.bowls.map((b) => b.parent),
    Array(4).fill(friend.id),
  )
  assert.deepEqual([his.pet.good, hers.pet.good], [2, 2], 'the 23rd is not over for both')
  t.mock.timers.setTime(at('11:00'))
  assert.equal((await me.look()).good, 3)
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
  const { needs, wish } = await me.look()
  assert.equal(needs.food, 0)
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
    for (const key of ['needs', 'body', 'mood', 'wish', 'parents'])
      assert.deepEqual(pet[key], same[key], key)
    return pet.today.trained
  }
  assert.deepEqual(await check(), [])
  await put('workouts', { name: 'Бег', minutes: 20 })
  assert.deepEqual(await check(), [me.id])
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
  // The first look keeps the new good days and the session, the next ones only read.
  assert.ok((await cost()).length <= 4)
  // One for the session, one batch of eight.
  assert.deepEqual(await cost(), [1, 8])
})

test('the export holds the own half and nobody else', async (t) => {
  const { me, guest } = await fixture(t, at('19:00'))
  const friend = await guest('friend')
  assert.equal((await me.call('export')).pet, null)
  await together(me, friend)
  await me.call('pet/care', 'POST', { kind: 'stroke' })
  const data = await me.call('export')
  assert.deepEqual(data.pet, {
    ...{ kind: 'cat', name: 'Мося', born: today, since: today, zone: 'Asia/Almaty', wears: null },
    ...{ goodDays: 0, care: [{ date: today, kind: 'stroke', count: 1 }] },
  })
  const text = JSON.stringify(data)
  assert.ok(!text.includes(friend.id) && !text.includes('friend'))
})
