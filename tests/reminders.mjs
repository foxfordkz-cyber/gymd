import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash, timingSafeEqual } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import words from '../src/kk.js'
import {
  KINDS,
  REMINDERS,
  TIMES,
  TRIAL,
  dueNow,
  localTime,
  remindersOf,
  wanted,
} from '../src/reminders.js'
import { Clock } from '../server/clock.js'
import { pushAddress, pushKeys, sender, vapid } from '../server/push.js'

if (!crypto.subtle.timingSafeEqual) crypto.subtle.timingSafeEqual = timingSafeEqual
const { default: worker } = await import('../server/index.js')

const file = (name) => fileURLToPath(new URL('../' + name, import.meta.url))
const site = 'https://example.test'
// A pair for this run only. It lives in memory and opens nothing.
const secret = execFileSync(process.execPath, [file('tools/pushKey.mjs')], { encoding: 'utf8' })
const google = 'https://fcm.googleapis.com/fcm/send/made-up-'
const almaty = 'Asia/Almaty'
// A Thursday. Kazakhstan is five hours ahead.
const at = (time, date = '2026-12-24') => Date.parse(`${date}T${time}:00+05:00`)

const decode = (part) => Buffer.from(part, 'base64url')

test('the token of a push message follows RFC 8292', async () => {
  const keys = await pushKeys({ VAPID_PRIVATE_KEY: '\uFEFF' + secret + '\n' })
  const open = decode(keys.open)
  assert.equal(open.length, 65)
  assert.equal(open[0], 4)
  const now = at('18:00')
  const header = await vapid(keys, 'https://fcm.googleapis.com', site, now)
  const [, token, key] = /^vapid t=([\w-]+\.[\w-]+\.[\w-]+), k=([\w-]+)$/.exec(header)
  assert.equal(key, keys.open)
  const [head, body, signature] = token.split('.')
  assert.deepEqual(JSON.parse(decode(head)), { typ: 'JWT', alg: 'ES256' })
  const { aud, exp, sub } = JSON.parse(decode(body))
  assert.equal(aud, 'https://fcm.googleapis.com')
  assert.equal(sub, site)
  assert.ok(exp > now / 1000 && exp <= now / 1000 + 24 * 3600)
  const curve = { name: 'ECDSA', namedCurve: 'P-256' }
  const check = await crypto.subtle.importKey('raw', open, curve, false, ['verify'])
  const verify = (text) =>
    crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      check,
      decode(signature),
      new TextEncoder().encode(text),
    )
  assert.equal(await verify(head + '.' + body), true)
  assert.equal(await verify(head + '.' + body + 'x'), false)
})

test('without a key or with a broken one nothing is offered', async () => {
  assert.equal(await pushKeys({}), null)
  assert.equal(await pushKeys({ VAPID_PRIVATE_KEY: 'not a key' }), null)
  assert.equal(await pushKeys({ VAPID_PRIVATE_KEY: '{"kty":"EC"}' }), null)
})

test('only the known push services are called', () => {
  for (const good of [
    google + '1',
    'https://updates.push.services.mozilla.com/wpush/v2/made-up',
    'https://web.push.apple.com/made-up',
    'https://db5p.notify.windows.com/w/?token=made-up',
  ])
    assert.equal(pushAddress(good), good)
  for (const bad of [
    'http://fcm.googleapis.com/fcm/send/1',
    'https://example.test/push',
    'https://fcm.googleapis.com.example.test/1',
    'https://example.test/fcm.googleapis.com',
    'https://evilpush.apple.com/1',
    'https://push.apple.com.example.test/1',
    'https://user:pass@fcm.googleapis.com/1',
    'https://fcm.googleapis.com:8443/1',
    'https://127.0.0.1/1',
    'fcm.googleapis.com',
    google + 'x'.repeat(1000),
    null,
    {},
  ])
    assert.equal(pushAddress(bad), null, String(bad))
})

test('the words exist in both languages and hold nothing of the diary', () => {
  for (const { ru, kk } of [...Object.values(REMINDERS), TRIAL]) {
    assert.equal(ru.length, 2)
    ru.forEach((text, i) => assert.equal(words[text], kk[i], text))
    for (const text of [...ru, ...kk]) assert.doesNotMatch(text, /\d|\{|ккал|кг|!/)
  }
  for (const { at } of Object.values(REMINDERS)) assert.ok(TIMES.includes(at))
  assert.equal(TIMES[0], '07:00')
  assert.equal(TIMES.at(-1), '21:30')
})

const on = (kind, time) => ({
  ...remindersOf(null),
  [kind]: { on: true, at: time ?? REMINDERS[kind].at },
})
const kindsAt = (now, more) =>
  dueNow({ reminders: on('training'), zone: almaty, ...more }, now).kinds.join()

test('a reminder comes at the time of the phone, also a little late, never at night', () => {
  assert.equal(kindsAt(at('17:59')), '')
  assert.equal(kindsAt(at('18:00')), 'training')
  assert.equal(kindsAt(at('18:44')), 'training')
  assert.equal(kindsAt(at('18:45')), '')
  // The same moment is one in the afternoon in London and eight in the morning in New York.
  assert.equal(kindsAt(at('18:00'), { zone: 'Europe/London' }), '')
  assert.equal(
    kindsAt(at('18:00'), { zone: 'America/New_York', reminders: on('weight', '08:00') }),
    'weight',
  )
  const evening = { reminders: on('food', '21:30') }
  assert.equal(kindsAt(at('21:59'), evening), 'food')
  assert.equal(kindsAt(at('22:00'), evening), '')
  assert.equal(kindsAt(at('00:05'), evening), '')
  assert.equal(kindsAt(at('07:00'), { reminders: on('weight', '07:00') }), 'weight')
  assert.equal(kindsAt(at('18:00'), { reminders: remindersOf(null) }), '')
})

test('the date is the one of the phone around midnight', () => {
  assert.deepEqual(localTime(at('00:00'), almaty), { date: '2026-12-24', minute: 0 })
  assert.deepEqual(localTime(at('23:59'), almaty), { date: '2026-12-24', minute: 1439 })
  assert.equal(localTime(at('02:00'), 'Europe/London').date, '2026-12-23')
  assert.equal(localTime(at('18:00'), 'Pacific/Kiritimati').date, '2026-12-25')
})

test('a kind comes once a day, a failed one three times at most', () => {
  const state = (day, ok, tries = 1) => ({ state: { training: { day, ok, tries } } })
  assert.equal(kindsAt(at('18:15'), state('2026-12-24', true)), '')
  assert.equal(kindsAt(at('18:15'), state('2026-12-23', true)), 'training')
  assert.equal(kindsAt(at('18:15'), state('2026-12-24', false)), 'training')
  assert.equal(kindsAt(at('18:30'), state('2026-12-24', false, 3)), '')
  // A phone that said yes at ten past six starts with the next day.
  assert.equal(kindsAt(at('18:15'), { since: at('18:10') }), '')
  assert.equal(kindsAt(at('18:15', '2026-12-25'), { since: at('18:10') }), 'training')
})

test('nothing comes when there is nothing to remind of', () => {
  const date = '2026-12-24'
  const day = (more) => ({ workouts: [], kcal: 0, meals: 0, weighed: null, ...more })
  const week = [null, null, null, { name: 'Ноги', lifts: [] }, null, null, null]
  assert.equal(wanted('training', { week }, day(), date), true)
  assert.equal(wanted('training', { week, weekSince: '2026-12-28' }, day(), date), false)
  assert.equal(wanted('training', { week: null }, day(), date), false)
  assert.equal(
    wanted('training', { week }, day({ workouts: [{ name: 'Бег', minutes: 20 }] }), date),
    false,
  )
  const untouched = { name: 'Жим', setsData: [{ kg: 40, reps: 8, done: false }] }
  assert.equal(wanted('training', { week }, day({ workouts: [untouched] }), date), true)
  assert.equal(wanted('food', { kcal: 2000 }, day({ kcal: 1199, meals: 2 }), date), true)
  assert.equal(wanted('food', { kcal: 2000 }, day({ kcal: 1200, meals: 2 }), date), false)
  assert.equal(wanted('food', { kcal: 2000 }, day({ complete: true }), date), false)
  assert.equal(wanted('food', {}, day(), date), true)
  assert.equal(wanted('food', {}, day({ kcal: 90, meals: 1 }), date), false)
  assert.equal(wanted('weight', {}, day(), date), true)
  assert.equal(wanted('weight', {}, day({ weighed: '2026-12-21' }), date), true)
  assert.equal(wanted('weight', {}, day({ weighed: '2026-12-22' }), date), false)
})

// The whole Worker with a database in memory. Nothing leaves it: `sent` collects the push messages.
function fixture(t, { key = secret, start = at('12:00') } = {}) {
  t.mock.timers.enable({ apis: ['Date'], now: start })
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  db.exec('PRAGMA foreign_keys = ON')
  const sql = readFileSync(file('schema.sql'), 'utf8')
  db.exec(sql)
  db.exec(sql)
  const bound = (stmt, args) => ({
    first: () => stmt.get(...args) ?? null,
    run: () => stmt.run(...args),
    all: () => ({ results: stmt.all(...args) }),
  })
  const env = {
    VAPID_PRIVATE_KEY: key,
    OWNER_INVITE_HASH: createHash('sha256').update('synthetic code for this test').digest('hex'),
    DB: {
      prepare(sql) {
        const stmt = db.prepare(sql)
        return { bind: (...args) => bound(stmt, args), ...bound(stmt, []) }
      },
      batch: (list) => list.map((query) => query.all()),
    },
  }
  const sent = []
  const service = { status: 201 }
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    sent.push({ url, ...init })
    if (service.status === 0) throw Error('no network')
    return new Response(null, { status: service.status })
  })
  const person = () => ({
    cookie: '',
    async call(route, method = 'GET', data, status = 200) {
      const request = new Request(site + '/api/' + route, {
        method,
        headers: { 'Content-Type': 'application/json', Origin: site, Cookie: this.cookie },
        body: data === undefined ? null : JSON.stringify(data),
      })
      const response = await worker.fetch(request, env)
      const text = await response.text()
      assert.equal(response.status, status, route + ' ' + text)
      assert.doesNotMatch(text, /made-up-|"d":/)
      const cookie = response.headers.get('Set-Cookie')
      if (cookie) this.cookie = cookie.split(';')[0]
      return JSON.parse(text)
    },
    async join(username, invite = 'synthetic code for this test') {
      const password = 'just-for-local-tests'
      return this.call('register', 'POST', { username, password, invite, name: username })
    },
    phone(name, more, status) {
      const body = { endpoint: google + name, lang: 'ru', zone: almaty, ...more }
      return this.call('device', 'PUT', body, status)
    },
  })
  const run = async (time, date) => {
    t.mock.timers.setTime(at(time, date))
    sent.length = 0
    await worker.scheduled({}, env, {})
    return sent.length
  }
  return { db, env, person, run, sent, service }
}
const thursday = { name: 'Ноги', lifts: [{ name: 'Приседания', sets: 3, reps: 8 }] }
const week = [null, null, null, thursday, null, null, null]

test('a training of the plan is reminded of once, without a word inside the message', async (t) => {
  const { person, run, sent, db } = fixture(t)
  const me = person()
  const { pushKey } = await me.join('owner')
  assert.equal(pushKey, (await pushKeys({ VAPID_PRIVATE_KEY: secret })).open)
  await me.call('goals', 'PUT', { week, reminders: on('training') })
  assert.equal(await run('18:00'), 0, 'no phone said yes yet')
  t.mock.timers.setTime(at('12:00'))
  assert.deepEqual(await me.call('device'), { on: false })
  await me.phone('one')
  assert.deepEqual(await me.call('device'), { on: true })
  assert.equal(await run('17:45'), 0)
  assert.equal(await run('18:00'), 1)
  const [push] = sent
  assert.equal(push.url, google + 'one')
  assert.equal(push.method, 'POST')
  assert.equal(push.body, undefined)
  assert.equal(push.redirect, 'manual')
  assert.deepEqual(Object.keys(push.headers).sort(), ['Authorization', 'TTL', 'Topic', 'Urgency'])
  assert.equal(push.headers.TTL, '7200')
  assert.deepEqual(await me.call('reminder'), {
    lang: 'ru',
    reminders: [{ kind: 'training', title: REMINDERS.training.ru[0], text: REMINDERS.training.ru[1] }],
  })
  for (const time of ['18:00', '18:15', '18:30', '19:00', '23:00'])
    assert.equal(await run(time), 0, time)
  assert.equal(await run('18:00', '2026-12-25'), 0, 'no training on Friday')
  assert.equal(await run('18:20', '2026-12-31'), 1, 'a late run on the next Thursday')
  assert.equal(db.prepare('SELECT count(*) n FROM devices').get().n, 1)
})

test('a finished training sends nothing', async (t) => {
  const { person, run } = fixture(t)
  const me = person()
  await me.join('owner')
  await me.call('goals', 'PUT', { week, reminders: on('training') })
  await me.phone('one')
  const setsData = [{ kg: 60, reps: 8, done: true }]
  await me.call('entries', 'POST', {
    type: 'workouts',
    date: '2026-12-24',
    name: 'Приседания',
    setsData,
  })
  assert.equal(await run('18:00'), 0)
})

test('a day that a pause has emptied is not reminded of, a lighter one is', async (t) => {
  const { person, run } = fixture(t)
  const me = person()
  await me.join('owner')
  await me.call('goals', 'PUT', { week, reminders: on('training') })
  await me.phone('one')
  const ease = { since: '2026-12-22', until: '2026-12-28' }
  await me.call('goals', 'PUT', { ease: { ...ease, places: ['knee'] } })
  assert.equal(await run('18:00'), 0)
  assert.equal(await run('18:00', '2026-12-31'), 1, 'the pause is over')
  await me.call('goals', 'PUT', { ease: { since: '2027-01-05', until: '2027-01-11', light: true } })
  assert.equal(await run('18:00', '2027-01-07'), 1)
})

test('two reminders of one moment wake the phone once, in its language', async (t) => {
  const { person, run } = fixture(t)
  const me = person()
  await me.join('owner')
  const reminders = { ...on('food', '08:00'), weight: { on: true, at: '08:00' } }
  await me.call('goals', 'PUT', { reminders })
  await me.phone('one', { lang: 'kk' })
  assert.equal(await run('08:00', '2026-12-25'), 1)
  const shown = await me.call('reminder')
  assert.equal(shown.lang, 'kk')
  assert.deepEqual(
    shown.reminders.map((r) => [r.kind, r.title]),
    ['food', 'weight'].map((kind) => [kind, REMINDERS[kind].kk[0]]),
  )
})

test('a late evening message does not wait for the night', async (t) => {
  const { person, run, sent } = fixture(t)
  const me = person()
  await me.join('owner')
  await me.call('goals', 'PUT', { reminders: on('food', '21:30') })
  await me.phone('one')
  assert.equal(await run('21:45'), 1)
  assert.equal(sent[0].headers.TTL, '900')
})

test('a phone that no longer listens is forgotten, a failure is tried twice more', async (t) => {
  const { person, run, service, db } = fixture(t)
  const me = person()
  await me.join('owner')
  await me.call('goals', 'PUT', { reminders: on('food') })
  await me.phone('one')
  service.status = 503
  assert.equal(await run('20:00'), 1)
  service.status = 0
  assert.equal(await run('20:15'), 1)
  assert.equal(await run('20:30'), 1)
  assert.equal(await run('20:40'), 0)
  service.status = 503
  assert.equal(await run('20:00', '2026-12-25'), 1)
  service.status = 201
  assert.equal(await run('20:15', '2026-12-25'), 1)
  assert.equal(await run('20:30', '2026-12-25'), 0)
  service.status = 410
  assert.equal(await run('20:00', '2026-12-26'), 1)
  assert.equal(db.prepare('SELECT count(*) n FROM devices').get().n, 0)
  assert.deepEqual(await me.call('device'), { on: false })
})

test('two runs at the same moment send one message', async (t) => {
  const { person, env, sent } = fixture(t)
  const me = person()
  await me.join('owner')
  await me.call('goals', 'PUT', { reminders: on('food') })
  await me.phone('one')
  t.mock.timers.setTime(at('20:00'))
  await Promise.all([worker.scheduled({}, env, {}), worker.scheduled({}, env, {})])
  assert.equal(sent.length, 1)
})

test('signing out, an old session and a switch end the reminders', async (t) => {
  const { person, run, db } = fixture(t)
  const me = person()
  await me.join('owner')
  await me.call('goals', 'PUT', { reminders: on('food') })
  await me.phone('one')
  await me.call('goals', 'PUT', { reminders: remindersOf(null) })
  assert.equal(await run('20:00'), 0)
  await me.call('goals', 'PUT', { reminders: on('food') })
  // The phone asks what to show, and that alone keeps nobody signed in.
  t.mock.timers.setTime(at('12:00', '2027-01-05'))
  const { cookie } = me
  await me.call('reminder')
  assert.equal(me.cookie, cookie)
  assert.equal(await run('20:00', '2027-01-08'), 0)
  t.mock.timers.setTime(at('12:00', '2026-12-26'))
  await me.call('logout', 'POST', {})
  assert.equal(db.prepare('SELECT count(*) n FROM devices').get().n, 0)
  await me.call('reminder', 'GET', undefined, 401)
  await me.call('device', 'GET', undefined, 401)
})

test('the trial goes to this phone at once', async (t) => {
  const { person, sent, service } = fixture(t)
  const me = person()
  await me.join('owner')
  await me.call('device/test', 'POST', {}, 409)
  await me.phone('one')
  await me.call('device/test', 'POST', {})
  assert.equal(sent.length, 1)
  assert.equal((await me.call('reminder')).reminders[0].title, TRIAL.ru[0])
  service.status = 500
  await me.call('device/test', 'POST', {}, 502)
  service.status = 404
  await me.call('device/test', 'POST', {}, 409)
  assert.deepEqual(await me.call('device'), { on: false })
  await me.phone('one')
  await me.call('device', 'DELETE', {})
  assert.deepEqual(await me.call('device'), { on: false })
})

test('a phone is checked before it is kept, five of them at most', async (t) => {
  const { person, db } = fixture(t)
  const me = person()
  await me.join('owner')
  await me.phone('one', { endpoint: 'https://example.test/hook' }, 400)
  await me.phone('one', { zone: 'Mars/Base' }, 400)
  await me.phone('one', { lang: 'en' }, 400)
  await me.call('goals', 'PUT', { reminders: { food: { on: true, at: '20:00' } } }, 400)
  await me.call('goals', 'PUT', { reminders: on('food', '23:00') }, 400)
  await me.call('goals', 'PUT', { reminders: on('food', '20:07') }, 400)
  const login = { username: 'owner', password: 'just-for-local-tests' }
  for (let i = 1; i < 6; i++) {
    const other = person()
    await other.call('login', 'POST', login)
    await other.phone('other-' + i)
    // The same phone again takes no second place.
    await other.phone('other-' + i, { lang: 'kk' })
  }
  await me.phone('one', {}, 409)
  assert.equal(db.prepare('SELECT count(*) n FROM devices').get().n, 5)
  // A browser that changed hands belongs to the last person who said yes in it.
  const guest = person()
  await guest.join('guest', await invited(me))
  await guest.phone('other-1')
  assert.equal(db.prepare('SELECT count(*) n FROM devices WHERE endpoint LIKE ?').get('%other-1').n, 1)
  await me.phone('one')
})
const invited = async (admin) => (await admin.call('invites', 'POST', {})).invite

test('reminders stay with their person', async (t) => {
  const { person, run } = fixture(t)
  const me = person()
  const { user } = await me.join('owner')
  const friend = person()
  const { user: other } = await friend.join('friend', await invited(me))
  const types = ['meals', 'workouts', 'sleep', 'weight', 'steps']
  await me.call('shares', 'POST', { owner: user.id, viewer: other.id, types })
  await me.call('goals', 'PUT', { reminders: on('food') })
  await me.phone('one')
  await friend.phone('two')
  assert.equal(await run('20:00'), 1)
  assert.deepEqual((await friend.call('reminder')).reminders, [])
  for (const route of ['people', 'day?date=2026-12-24&owner=' + user.id, 'me'])
    assert.doesNotMatch(JSON.stringify(await friend.call(route)), /"reminders"|20:00/, route)
  // The export holds the times. `call` checks that no answer ever holds an address.
  const data = await me.call('export')
  assert.equal(data.goals.reminders.food.at, '20:00')
})

test('a site without a key offers nothing and stays the same', async (t) => {
  const { person, run } = fixture(t, { key: null })
  const me = person()
  assert.equal((await me.join('owner')).pushKey, null)
  await me.phone('one', {}, 503)
  await me.call('goals', 'PUT', { reminders: on('food') })
  assert.equal(await run('20:00'), 0)
})

test('one token serves all phones of a push service', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 201 }))
  const keys = await pushKeys({ VAPID_PRIVATE_KEY: secret })
  const sign = t.mock.method(crypto.subtle, 'sign')
  const send = sender(keys, at('18:00'))
  await Promise.all([1, 2, 3].map((n) => send({ endpoint: google + n, site }, 60)))
  assert.equal(sign.mock.callCount(), 1)
})

// src/sw.js in a made-up browser.
function serviceWorker({
  answer,
  lang,
  windows = [],
  caches = { match: async () => lang && new Response(lang) },
}) {
  const heard = {}
  const shown = []
  const opened = []
  const self = {
    addEventListener: (name, fn) => (heard[name] = fn),
    location: { origin: site },
    registration: { showNotification: async (title, options) => shown.push({ title, ...options }) },
    clients: { matchAll: async () => windows, openWindow: async (url) => opened.push(url) },
  }
  const source = "const VERSION = 'test', FILES = ['/']\n" + readFileSync(file('src/sw.js'), 'utf8')
  vm.runInNewContext(source, { self, caches, fetch: answer, URL, Request })
  const fire = async (name, event) => {
    let work
    heard[name]({ ...event, waitUntil: (promise) => (work = promise) })
    await work
  }
  return { fire, shown, opened }
}

test('the service worker shows the words of the Worker, and neutral ones without it', async () => {
  const reminders = [{ kind: 'food', title: 'Дневник еды', text: 'Дописать?' }]
  const online = serviceWorker({ answer: async () => Response.json({ lang: 'ru', reminders }) })
  await online.fire('push')
  assert.equal(online.shown.length, 1)
  assert.equal(online.shown[0].title, 'Дневник еды')
  assert.equal(online.shown[0].body, 'Дописать?')
  assert.equal(online.shown[0].data.open, 'food')
  const offline = async () => {
    throw Error('no network')
  }
  const signedOut = async () => Response.json({ error: 'Войдите в аккаунт.' }, { status: 401 })
  for (const answer of [offline, signedOut])
    for (const [lang, text] of [
      ['ru', 'Загляни в дневник'],
      ['kk', 'Күнделікке қарап қой'],
      [undefined, undefined],
    ]) {
      const quiet = serviceWorker({ answer, lang })
      await quiet.fire('push')
      assert.deepEqual(
        quiet.shown.map(({ title, body }) => [title, body]),
        [['Gymd', text]],
      )
    }
})

test('the end of a rest is said with the words that the page has left, without a network', async () => {
  const note = (until) => ({
    until,
    title: 'Отдых окончен',
    text: 'Пора к следующему подходу.',
    lang: 'ru',
  })
  const fire = async (until) => {
    const left = new Map([['/signal', JSON.stringify(note(until))]])
    const worker = serviceWorker({
      answer: async () => Promise.reject(Error('no network')),
      caches: {
        match: async (key) => (left.has(key) ? new Response(left.get(key)) : undefined),
        open: async () => ({ delete: async (key) => left.delete(key) }),
      },
    })
    await worker.fire('push')
    assert.equal(worker.shown.length, 1)
    return [worker.shown[0], left]
  }
  const [shown, left] = await fire(Date.now() + 500)
  assert.deepEqual(
    [shown.title, shown.body, shown.tag, shown.renotify],
    ['Отдых окончен', 'Пора к следующему подходу.', 'gymd-rest', true],
  )
  assert.equal(shown.data.open, 'rest')
  // The note counts once.
  assert.equal(left.size, 0)
  // A reminder of the evening does not repeat the rest of the morning.
  for (const until of [Date.now() - 3600000, Date.now() + 3600000])
    assert.equal((await fire(until))[0].title, 'Gymd')
})

test('a tap opens the right place, in the open window if there is one', async () => {
  const notification = { data: { open: 'weight' }, close() {} }
  const closed = serviceWorker({})
  await closed.fire('notificationclick', { notification })
  assert.deepEqual(closed.opened, ['/?open=weight'])
  const messages = []
  const page = { focus: async () => {}, postMessage: ({ open }) => messages.push(open) }
  const open = serviceWorker({ windows: [page] })
  await open.fire('notificationclick', { notification })
  assert.deepEqual(open.opened, [])
  assert.deepEqual(messages, ['weight'])
})

test('the demo keeps the switches in memory and calls nobody', async (t) => {
  const fetched = t.mock.method(globalThis, 'fetch', async () => assert.fail('the demo has no network'))
  const { sandbox } = await import('../src/api.js')
  const { api, me } = sandbox()
  assert.equal(me.goals.reminders, undefined)
  const { goals } = await api('goals', { reminders: on('food') }, 'PUT')
  assert.equal(goals.reminders.food.on, true)
  assert.equal(goals.reminders.training.on, false)
  assert.equal(fetched.mock.callCount(), 0)
  assert.deepEqual(KINDS, Object.keys(goals.reminders))
})

// Storage and binding of a Durable Object, as small as the clock needs them.
function clockOf(env) {
  const made = { alarm: null, starts: 0, kept: new Map() }
  const storage = {
    get: async (key) => made.kept.get(key),
    put: async (key, value) => void made.kept.set(key, value),
    delete: async (key) => made.kept.delete(key),
    getAlarm: async () => made.alarm,
    setAlarm: async (time) => void ((made.alarm = time), made.starts++),
    deleteAlarm: async () => void (made.alarm = null),
  }
  made.object = new Clock({ storage }, env)
  env.CLOCK = {
    idFromName: (name) => name,
    get: () => ({ fetch: (asked) => made.object.fetch(asked instanceof Request ? asked : undefined) }),
  }
  // The runtime takes the alarm away before it calls the object.
  made.ring = async (t) => {
    t.mock.timers.setTime(made.alarm)
    made.alarm = null
    await made.object.alarm()
  }
  return made
}

test('the clock starts with the first phone, rings every quarter and rests without phones', async (t) => {
  const { db, env, person, sent } = fixture(t)
  const clock = clockOf(env)
  const me = person()
  await me.join('owner')
  await me.call('goals', 'PUT', { week, reminders: on('training') })
  assert.equal(clock.alarm, null)
  t.mock.timers.setTime(at('17:31'))
  await me.phone('one')
  assert.equal(clock.alarm, at('17:45'))
  await me.call('device')
  assert.equal(clock.starts, 1, 'a running clock is not wound up again')
  await clock.ring(t)
  assert.equal(sent.length, 0)
  assert.equal(clock.alarm, at('18:00'))
  await clock.ring(t)
  assert.equal(sent.length, 1)
  await clock.ring(t)
  assert.equal(sent.length, 1, 'once a day')
  db.prepare('DELETE FROM devices').run()
  await clock.ring(t)
  assert.equal(clock.alarm, null)
  t.mock.timers.setTime(at('19:01'))
  await me.phone('two')
  assert.equal(clock.alarm, at('19:15'))
})

test('a rest behind a dark screen wakes the phone once, at its end and at once', async (t) => {
  const { env, person, sent, service, db } = fixture(t)
  const clocks = new Map()
  const me = person()
  await me.join('owner')
  // A site without the clock says so.
  await me.call('signal', 'PUT', { seconds: 90 }, 503)
  env.CLOCK = {
    idFromName: (name) => name,
    get: (name) => {
      if (!clocks.has(name)) clocks.set(name, clockOf({ ...env }))
      return {
        fetch: (asked) => clocks.get(name).object.fetch(asked instanceof Request ? asked : undefined),
      }
    },
  }
  await me.call('signal', 'PUT', { seconds: 90 }, 409)
  await me.phone('one')
  await me.call('signal', 'PUT', { seconds: 90 })
  const [name] = [...clocks.keys()].filter((key) => key.startsWith('rest '))
  const clock = clocks.get(name)
  assert.equal(clock.alarm, at('12:00') + 90000)
  assert.equal(sent.length, 0)
  await clock.ring(t)
  assert.equal(sent.length, 1)
  const [push] = sent
  assert.equal(push.url, google + 'one')
  assert.equal(push.body, undefined)
  assert.deepEqual([push.headers.Urgency, push.headers.TTL, push.headers.Topic], ['high', '60', 'rest'])
  // Nothing goes on after it: the next alarm is only set by the next rest.
  assert.deepEqual([clock.alarm, clock.kept.size], [null, 0])

  // The page is seen again before the end.
  await me.call('signal', 'PUT', { seconds: 60 })
  await me.call('signal', 'PUT', { seconds: 0 })
  assert.deepEqual([clock.alarm, clock.kept.size], [null, 0])
  // A longer rest replaces the shorter one.
  await me.call('signal', 'PUT', { seconds: 60 })
  await me.call('signal', 'PUT', { seconds: 120 })
  const end = clock.alarm
  assert.equal(end, Date.now() + 120000)
  // An alarm that comes a minute late is no help to anybody.
  t.mock.timers.setTime(end + 60000)
  clock.alarm = null
  await clock.object.alarm()
  assert.equal(sent.length, 1)

  // After signing out the phone stays silent, and a phone that is gone is forgotten.
  await me.call('signal', 'PUT', { seconds: 30 })
  service.status = 410
  await clock.ring(t)
  assert.equal(sent.length, 2)
  assert.equal(db.prepare('SELECT count(*) n FROM devices').get().n, 0)
  await me.phone('one')
  await me.call('signal', 'PUT', { seconds: 30 })
  await me.call('logout', 'POST', {})
  await clock.ring(t)
  assert.equal(sent.length, 2)
  await me.call('signal', 'PUT', { seconds: 30 }, 401)
})

test('only a sensible time is counted for a rest', async (t) => {
  const { env, person } = fixture(t)
  clockOf(env)
  const me = person()
  await me.join('owner')
  await me.phone('one')
  for (const seconds of [-1, 1.5, '90', null, 5 * 3600, undefined])
    await me.call('signal', 'PUT', { seconds }, 400)
})

test('a broken run does not stop the clock, a broken clock does not stop a request', async (t) => {
  const { env, person } = fixture(t)
  const clock = clockOf(env)
  const me = person()
  await me.join('owner')
  t.mock.timers.setTime(at('17:31'))
  await me.phone('one')
  const quiet = t.mock.method(console, 'error', () => {})
  const { DB } = env
  env.DB = { prepare: () => assert.fail('the database is away') }
  await clock.ring(t)
  assert.equal(clock.alarm, at('18:00'))
  env.DB = DB
  env.CLOCK.get = () => ({ fetch: async () => assert.fail('no clock') })
  assert.deepEqual(await me.phone('one'), { on: true })
  assert.equal(quiet.mock.callCount(), 2)
})
