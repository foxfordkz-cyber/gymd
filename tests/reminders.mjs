import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash, timingSafeEqual } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import { shift } from '../src/day.js'
import words from '../src/kk.js'
import {
  KINDS,
  REMINDERS,
  TIMES,
  TRIAL,
  dueNow,
  localTime,
  petLine,
  petTopic,
  remindersOf,
  wanted,
} from '../src/reminders.js'
import { Clock } from '../server/clock.js'
import { LINES, said } from '../server/petLines.js'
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

test('the pet has ten lines for each topic, correct for every name and harmless on a locked screen', () => {
  assert.deepEqual(Object.keys(LINES), ['training', 'walk', 'food'])
  const all = []
  for (const { ru, kk } of Object.values(LINES)) {
    assert.deepEqual([ru.length, kk.length], [10, 10])
    for (const [title, text] of [...ru, ...kk]) {
      // The name comes first and once, so it stays as it was given.
      assert.match(title, /^\{\} [^{}]+$/)
      assert.doesNotMatch(title.slice(2) + text, /[\d!{}]/)
      assert.match(text, /[.?]$/)
      all.push(title + text)
    }
    for (const [title, text] of ru) {
      // The verb of now has no sex, a past form or an adjective would give the pet one.
      assert.match(title, /^\{\} [а-яё]+т(ся)?( |$)/)
      // No hunger, no illness, no weight, no second person, no guilt.
      assert.doesNotMatch(
        title + ' ' + text,
        /голод|пуст|боле|плох|груст|скуч|вес|кило|худе|толст|жир|калор|забы|опять|снова|втор|друг|вместе с|мам|пап|реб[её]н|должен|нужно| надо /i,
      )
    }
    for (const [title, text] of kk)
      assert.doesNotMatch(
        title + ' ' + text,
        /(^| )(аш|ауыр|нашар|салмақ|кило|семіз|ұмыт|екінші|ана|әке|бала)(?!л)/i,
      )
  }
  assert.equal(new Set(all).size, 60)
  assert.deepEqual(said('ru', '$& Ай', 'walk', 0), {
    ...{ kind: 'pet', title: '$& Ай сидит у двери', text: 'Пройдёмся немного?' },
  })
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

test('two messages a day at most, three hours apart, the next one waits a little for its turn', () => {
  const all = Object.fromEntries(KINDS.map((kind) => [kind, { on: true, at: REMINDERS[kind].at }]))
  const { pet, ...plain } = all
  const due = (now, heard, more) => {
    const { kinds, left } = dueNow({ reminders: plain, zone: almaty, heard, ...more }, now)
    return left > 0 ? kinds.join() : ''
  }
  const once = [[at('18:00'), 1]]
  // After a training at six the food of eight comes at nine.
  for (const time of ['19:00', '20:00', '20:45']) assert.equal(due(at(time), once), '', time)
  assert.equal(due(at('21:00'), once), 'food')
  assert.equal(due(at('21:44'), once), 'food')
  assert.equal(due(at('21:45'), once), '')
  // What would have to wait longer than an hour and a half falls out.
  const early = { reminders: { ...plain, food: { on: true, at: '19:00' } } }
  assert.equal(due(at('21:00'), once, early), '')
  // Two are enough, also when both came in one moment. Yesterday does not count.
  assert.equal(due(at('21:00'), [[at('08:00'), 1], ...once]), '')
  assert.equal(due(at('18:00'), [[at('08:00'), 2]]), '')
  assert.equal(due(at('18:00'), [[at('08:00', '2026-12-23'), 2]]), 'training')
  // Two phones and a second attempt are one message.
  const two = [...once, [at('18:00'), 1], [at('18:15'), 1]]
  assert.equal(dueNow({ reminders: plain, zone: almaty, heard: two }, at('21:00')).left, 1)
  const failed = { state: { training: { day: '2026-12-24', ok: false, tries: 1 } } }
  assert.equal(due(at('18:15'), once, failed), 'training')
  // The pet has two times: the training or the walk, and the meals two hours later.
  const only = (now, at_ = '18:00', more) => {
    const { kinds, later } = dueNow(
      { reminders: { pet: { on: true, at: at_ } }, zone: almaty, ...more },
      now,
    )
    return kinds.length ? (later ? 'later' : 'now') : ''
  }
  assert.deepEqual(
    ['17:45', '18:00', '18:30', '18:45', '20:00', '20:30', '20:45'].map((time) => only(at(time))),
    ['', 'now', 'now', '', 'later', 'later', ''],
  )
  assert.deepEqual([only(at('20:30'), '20:30'), only(at('21:00'), '20:30')], ['now', 'later'])
  assert.equal(only(at('21:30'), '21:30'), 'later')
  assert.equal(only(at('18:15'), '18:00', { since: at('18:10') }), '')
  assert.equal(only(at('20:00'), '18:00', { since: at('18:10') }), 'later')
})

test('the pet speaks of the training, else of a walk, else of the meals', () => {
  const date = '2026-12-24'
  const nothing = { workouts: [], steps: null, sends: 0, kcal: 0, meals: 0 }
  const topic = (goals, day, later = false) => petTopic(goals, { ...nothing, ...day }, date, later)
  const trained = { workouts: [{ name: 'Бег', minutes: 20 }] }
  assert.equal(topic({ week }, { steps: 100 }), 'training')
  assert.equal(topic({ week }, { ...trained, steps: 100 }), 'walk')
  assert.equal(topic({ week }, trained), null)
  assert.equal(topic({ week }, { steps: 100 }, true), 'food')
  assert.equal(topic({ week, kcal: 2000 }, { kcal: 1900 }, true), null)
  assert.equal(topic({}, { foodless: true }, true), null)
  // What another reminder says anyway is not said twice.
  assert.equal(topic({ week, reminders: on('training') }, { steps: 100 }), 'walk')
  assert.equal(topic({ reminders: on('food') }, {}, true), null)
  // A walk only when steps are known, and never on a leg that hurts.
  assert.equal(topic({}, {}), null, 'nobody ever wrote about steps')
  assert.equal(topic({}, { sends: 3 }), null)
  assert.equal(topic({}, { sends: 4 }), 'walk', 'the phone usually sends them')
  assert.equal(topic({}, { steps: 3999 }), 'walk')
  assert.equal(topic({}, { steps: 4000 }), null)
  assert.equal(topic({ steps: 6000 }, { steps: 3500 }), null)
  assert.equal(topic({ steps: 12000 }, { steps: 5900, sends: 7 }), 'walk')
  const ease = (places, until = date) => ({ ease: { since: '2026-12-20', until, places } })
  assert.equal(topic(ease(['knee']), { steps: 100 }), null)
  assert.equal(topic(ease(['knee'], '2026-12-23'), { steps: 100 }), 'walk')
  assert.equal(topic(ease(['shoulder']), { steps: 100 }), 'walk')
})

test('a first message of the pet that the service lost breaks nothing', async (t) => {
  const { person, run, service } = fixture(t)
  const me = person()
  await me.join('owner')
  await pet(me)
  await me.call('goals', 'PUT', { steps: 8000, reminders: petOn })
  await me.call('steps', 'PUT', { date: '2026-12-24', count: 100 })
  await me.phone('one')
  service.status = 503
  assert.equal(await run('18:00'), 1)
  const { reminders } = await me.call('reminder')
  assert.deepEqual(reminders, [said('ru', 'Мося', 'walk', 0)])
  service.status = 201
  assert.equal(await run('18:15'), 1)
  assert.deepEqual((await me.call('reminder')).reminders, reminders)
})

// Half a year of evenings. `looks` tells whether this person opens Gymd after a message.
function evenings({ daily = false, looks = () => true, topic = () => 'walk', days = 180 }) {
  const past = []
  let seen = 0
  for (let n = 0; n < days; n++) {
    const date = shift('2026-07-01', n)
    const about = topic(n)
    const kept = past.filter(([day]) => day > shift(date, -15))
    const line = petLine({ past: kept, topic: about, count: 10, daily, seen }, date)
    if (line == null) continue
    past.push([date, about, line, at('18:00', date)])
    if (looks(n)) seen = at('18:20', date)
  }
  return past
}
test('one message a day, four a week, and no line twice within fifteen days', () => {
  for (const daily of [false, true])
    for (const topic of [undefined, (n) => ['training', 'walk', 'food'][n % 3]]) {
      const past = evenings({ daily, topic })
      assert.equal(new Set(past.map(([day]) => day)).size, past.length)
      for (const [i, [day, about, line]] of past.entries()) {
        const week = past.filter(([d]) => d > shift(day, -7) && d <= day)
        assert.ok(week.length <= (daily ? 7 : 4), day)
        const same = past.slice(0, i).findLast(([, a, l]) => a === about && l === line)
        assert.ok(!same || same[0] <= shift(day, -15), `${day} says it again after ${same?.[0]}`)
      }
      assert.ok(past.length > 95, 'it does not fall silent for good')
    }
  assert.equal(evenings({ daily: true, topic: (n) => ['training', 'walk'][n % 2] }).length, 180)
})

test('three messages without a look are followed by a week of silence', () => {
  const days = evenings({ looks: () => false, days: 40, daily: true }).map(([day]) => day.slice(5))
  assert.deepEqual(days.slice(0, 7), ['07-01', '07-02', '07-03', '07-11', '07-12', '07-13', '07-21'])
  // One look in between, and it goes on.
  const looks = evenings({ looks: (n) => n % 3 === 1, days: 9, daily: true })
  assert.equal(looks.length, 9)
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

test('a training that was put off for today is not reminded of, the one of next week is', async (t) => {
  const { person, run } = fixture(t)
  const me = person()
  await me.join('owner')
  await me.call('goals', 'PUT', { week, reminders: on('training') })
  await me.phone('one')
  await me.call('putoff', 'PUT', { date: '2026-12-24', all: true })
  assert.equal(await run('18:00'), 0)
  assert.equal(await run('18:00', '2026-12-31'), 1)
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

const pet = (me, more) => me.call('pet', 'POST', { name: 'Мося', kind: 'cat', ...more })
const petOn = { ...remindersOf(null), pet: { on: true, at: '18:00', daily: true } }
test('the pet speaks with its name and says nothing about the other person', async (t) => {
  const { person, run } = fixture(t)
  const me = person()
  await me.join('owner')
  const friend = person()
  const { user } = await friend.join('friend', await invited(me))
  const { pet: mine } = await pet(me, { invite: user.id })
  await friend.call('pet/answer', 'POST', { id: mine.id, yes: true })
  for (const [one, name, lang] of [
    [me, 'one', 'ru'],
    [friend, 'two', 'kk'],
  ]) {
    await one.call('goals', 'PUT', { steps: 8000, reminders: petOn })
    await one.phone(name, { lang })
  }
  // Only the one who has walked little hears about it, the other one is not told.
  await me.call('steps', 'PUT', { date: '2026-12-24', count: 1200 })
  await friend.call('steps', 'PUT', { date: '2026-12-24', count: 6400 })
  assert.equal(await run('18:00'), 1)
  const shown = await me.call('reminder')
  assert.deepEqual(shown.reminders, [said('ru', 'Мося', 'walk', 0)])
  assert.doesNotMatch(JSON.stringify(shown), /\d|friend/)
  assert.deepEqual((await friend.call('reminder')).reminders, [])
  // Once a day, whatever else is missing.
  assert.equal(await run('18:15'), 0)
  assert.equal(await run('20:00'), 1, 'her meals')
  assert.deepEqual((await friend.call('reminder')).reminders, [said('kk', 'Мося', 'food', 0)])
  // The next day it says something else.
  await me.call('steps', 'PUT', { date: '2026-12-24', count: 100 })
  t.mock.timers.setTime(at('12:00', '2026-12-25'))
  await me.call('steps', 'PUT', { date: '2026-12-25', count: 100 })
  assert.equal(await run('18:00', '2026-12-25'), 1)
  assert.deepEqual((await me.call('reminder')).reminders, [said('ru', 'Мося', 'walk', 1)])
  // Without the pet there is nothing to say.
  await me.call('pet', 'DELETE', {})
  await me.call('pet', 'DELETE', {})
  assert.deepEqual((await me.call('reminder')).reminders, [])
  t.mock.timers.setTime(at('12:00', '2026-12-26'))
  await me.call('steps', 'PUT', { date: '2026-12-26', count: 100 })
  assert.equal(await run('18:00', '2026-12-26'), 0)
})

test('the pet is quiet in a rest, on a visit, about food for who eats too little, and when nobody looks', async (t) => {
  const { person, run, db } = fixture(t, { start: at('12:00', '2026-12-01') })
  const me = person()
  const { user } = await me.join('owner')
  await pet(me)
  await me.call('goals', 'PUT', { steps: 8000, kcal: 2000, reminders: petOn })
  await me.phone('one')
  const day = async (n, { steps, kcal, look = true } = {}) => {
    const date = shift('2026-12-01', n)
    t.mock.timers.setTime(at('12:00', date))
    if (steps != null) await me.call('steps', 'PUT', { date, count: steps })
    if (kcal != null)
      await me.call('entries', 'POST', {
        type: 'meals',
        date,
        name: 'Суп',
        kcal,
        protein: 1,
        fat: 1,
        carbs: 1,
      })
    const sent = []
    for (const time of ['18:00', '20:00'])
      if (await run(time, date)) sent.push((await me.call('reminder')).reminders[0].title)
    if (look) await me.call('pet?date=' + date)
    return sent.join()
  }
  const title = (topic, n) => said('ru', 'Мося', topic, n).title
  assert.equal(await day(0, { steps: 100 }), title('walk', 0))
  await me.call('pet', 'PUT', { rest: 2 })
  assert.equal(
    await day(1, { steps: 100 }),
    '',
    'the rest goes from the first of the month to the second',
  )
  assert.equal(await day(2, { steps: 100 }), title('walk', 1))
  // Walked enough: then it is about the meals. Three days of too little food, and it stops asking.
  assert.equal(await day(3, { steps: 9000, kcal: 300 }), title('food', 0))
  assert.equal(await day(4, { steps: 9000, kcal: 300 }), title('food', 1))
  assert.equal(await day(5, { steps: 9000, kcal: 300 }), title('food', 2))
  // Nothing written on these days: usually it would ask.
  for (const n of [6, 7, 8, 9, 10, 11, 12]) assert.equal(await day(n, { steps: 9000 }), '', String(n))
  assert.equal(await day(13, { steps: 9000 }), title('food', 3))
  await me.call('pet', 'PUT', { foodless: true })
  assert.equal(await day(14, { steps: 9000 }), '')
  await me.call('pet', 'PUT', { foodless: false })
  // Three messages that nobody looks at, then a week without one.
  assert.equal(await day(15, { steps: 1, look: false }), title('walk', 2))
  assert.equal(await day(16, { steps: 1, look: false }), title('walk', 3))
  assert.equal(await day(17, { steps: 1, look: false }), title('walk', 4))
  for (const n of [18, 19, 20, 21, 22, 23, 24])
    assert.equal(await day(n, { steps: 1, look: false }), '', String(n))
  assert.equal(await day(25, { steps: 1 }), title('walk', 5))
  // Nobody has written for three days: the pet is on a visit, although the phone still sends steps.
  const add = db.prepare("INSERT INTO steps VALUES (?,?,900,'device',0)")
  for (const n of [26, 27, 28, 29, 30]) add.run(user.id, shift('2026-12-01', n))
  assert.notEqual(await day(26), '')
  assert.notEqual(await day(28), '')
  assert.equal(await day(29), '')
  assert.equal(await day(30), '')
})

test('the usual reminders stay as they are, the pet never speaks at the same time', async (t) => {
  const { person, run } = fixture(t)
  const me = person()
  await me.join('owner')
  await pet(me)
  const reminders = { ...petOn, training: { on: true, at: '18:00' }, weight: { on: true, at: '08:00' } }
  await me.call('goals', 'PUT', { week, steps: 8000, reminders })
  await me.call('steps', 'PUT', { date: '2026-12-24', count: 100 })
  await me.phone('one')
  assert.equal(await run('18:00'), 1)
  const kinds = async () => (await me.call('reminder')).reminders.map(({ kind }) => kind).join()
  assert.equal(await kinds(), 'training')
  // Three hours later it may ask about the meals, that is the second one of the day and the last.
  assert.equal(await run('20:00'), 0)
  assert.equal(await run('21:00'), 1)
  assert.equal(await kinds(), 'pet')
  // The reminder to weigh oneself has nothing to do with the pet.
  t.mock.timers.setTime(at('07:30', '2026-12-25'))
  assert.equal(await run('08:00', '2026-12-25'), 1)
  const { reminders: shown } = await me.call('reminder')
  assert.deepEqual([shown.length, shown[0].kind, shown[0].title], [1, 'weight', REMINDERS.weight.ru[0]])
})

test('the job asks the database as often for ten people as for one', async (t) => {
  const { person, run, env } = fixture(t)
  const me = person()
  await me.join('owner')
  const people = [me]
  for (let i = 0; i < 9; i++) {
    const other = person()
    await other.join('person' + i, await invited(me))
    people.push(other)
  }
  let asked = 0
  const prepare = env.DB.prepare
  env.DB.prepare = (sql) => (asked++, prepare(sql))
  const ready = async (one, date) => {
    await one.call('steps', 'PUT', { date, count: 100 })
    await one.call('goals', 'PUT', { reminders: petOn })
  }
  for (const [i, one] of people.entries()) {
    await pet(one)
    await one.phone('phone-' + i)
  }
  await ready(me, '2026-12-24')
  asked = 0
  assert.equal(await run('18:00'), 1)
  assert.equal(asked, 3, 'the phones, their day, the mark')
  t.mock.timers.setTime(at('12:00', '2026-12-25'))
  for (const one of people) await ready(one, '2026-12-25')
  asked = 0
  assert.equal(await run('18:00', '2026-12-25'), 10)
  assert.equal(asked, 3)
})

test('a phone that wants only the messages of the pet keeps the clock running', async (t) => {
  const { person, env, sent } = fixture(t, { start: at('17:40') })
  const clock = clockOf(env)
  const me = person()
  await me.join('owner')
  await pet(me)
  await me.call('goals', 'PUT', { steps: 8000, reminders: petOn })
  await me.call('steps', 'PUT', { date: '2026-12-24', count: 100 })
  assert.equal(clock.alarm, null)
  await me.phone('one')
  assert.equal(clock.alarm, at('17:45'))
  for (let i = 0; i < 2; i++) await clock.ring(t)
  assert.equal(sent.length, 1)
  assert.equal(clock.alarm, at('18:15'))
  assert.equal((await me.call('reminder')).reminders[0].kind, 'pet')
  for (let i = 0; i < 6; i++) await clock.ring(t)
  assert.equal(clock.alarm, at('19:45'), 'it goes on as long as the phone wants to hear from the pet')
})

test('without a pet that speaks every reminder keeps its own time', async (t) => {
  const { db, person, run } = fixture(t)
  const me = person()
  await me.join('owner')
  const three = Object.fromEntries(
    ['training', 'food', 'weight'].map((kind) => [kind, { on: true, at: REMINDERS[kind].at }]),
  )
  await me.phone('one')
  const kinds = async () => (await me.call('reminder')).reminders.map(({ kind }) => kind).join()
  // Nobody has a pet, somebody has the switch on without one, somebody has a pet that is silent.
  const silent = { on: false, at: '18:00' }
  for (const [date, reminders] of [
    ['2026-12-31', three],
    ['2027-01-07', { ...petOn, ...three }],
    ['2027-01-14', { ...three, pet: silent }],
  ]) {
    if (reminders.pet === silent) await pet(me)
    await me.call('goals', 'PUT', { week, reminders })
    for (const [time, kind] of [
      ['08:00', 'weight'],
      ['18:00', 'training'],
      ['20:00', 'food'],
    ]) {
      assert.equal(await run(time, date), 1, date + ' ' + time)
      assert.equal(await kinds(), kind)
    }
    db.exec('UPDATE sessions SET expires=expires+14*86400000')
  }
  const together = Object.fromEntries(
    Object.keys(three).map((kind) => [kind, { on: true, at: '18:00' }]),
  )
  await me.call('goals', 'PUT', { week, reminders: { ...together, pet: silent } })
  assert.equal(await run('18:00', '2027-01-21'), 1)
  assert.equal(await kinds(), 'training,food,weight')
})

test('one person with two phones hears twice a day, not twice on each', async (t) => {
  const { person, run, service } = fixture(t)
  const me = person()
  await me.join('owner')
  await pet(me)
  const reminders = Object.fromEntries(KINDS.map((kind) => [kind, { on: true, at: REMINDERS[kind].at }]))
  await me.call('goals', 'PUT', {
    week,
    steps: 8000,
    reminders: { ...reminders, training: { on: false, at: '18:00' } },
  })
  await me.phone('one')
  const second = person()
  await second.call('login', 'POST', { username: 'owner', password: 'just-for-local-tests' })
  await second.phone('two')
  const date = '2026-12-31'
  assert.equal(await run('08:00', date), 2, 'the weight, on both phones')
  await me.call('steps', 'PUT', { date, count: 100 })
  assert.equal(await run('18:00', date), 2, 'the pet, on both phones')
  const lines = async () => [me, second].map((one) => one.call('reminder'))
  const [one, two] = await Promise.all(await lines())
  assert.deepEqual(one, two, 'the same line')
  for (const time of ['19:00', '20:00', '21:00', '21:30']) assert.equal(await run(time, date), 0, time)
  // A message that never arrived takes nobody's turn, and the pet tries the same line again.
  const next = '2027-01-01'
  service.status = 503
  assert.equal(await run('08:00', next), 2)
  assert.equal(await run('08:15', next), 2)
  assert.equal(await run('08:30', next), 2)
  await me.call('steps', 'PUT', { date: next, count: 100 })
  assert.equal(await run('18:00', next), 2)
  // The service may have passed it on all the same, then the phone shows the right words.
  const [failed] = await Promise.all(await lines())
  assert.notDeepEqual(failed, one)
  service.status = 201
  assert.equal(await run('18:15', next), 2)
  assert.deepEqual(await Promise.all(await lines()), [failed, failed])
  assert.equal(await run('20:00', next), 0)
})

test('a page from before the pet neither fails nor switches its messages off', async (t) => {
  const { person } = fixture(t)
  const me = person()
  await me.join('owner')
  const { pet: unknown, ...old } = on('food')
  assert.deepEqual(unknown, { on: false, at: '18:00', daily: false })
  const first = await me.call('goals', 'PUT', { reminders: old })
  assert.deepEqual(first.goals.reminders.pet, unknown)
  await me.call('goals', 'PUT', { reminders: { ...old, pet: { on: true, at: '17:30', daily: true } } })
  const kept = await me.call('goals', 'PUT', { reminders: old })
  assert.deepEqual(kept.goals.reminders.pet, { on: true, at: '17:30', daily: true })
  assert.equal(kept.goals.reminders.food.on, true)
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
function serviceWorker({ answer, lang, windows = [] }) {
  const heard = {}
  const shown = []
  const opened = []
  const self = {
    addEventListener: (name, fn) => (heard[name] = fn),
    location: { origin: site },
    registration: { showNotification: async (title, options) => shown.push({ title, ...options }) },
    clients: { matchAll: async () => windows, openWindow: async (url) => opened.push(url) },
  }
  const caches = { match: async () => lang && new Response(lang) }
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
  const made = { alarm: null, starts: 0 }
  const storage = {
    getAlarm: async () => made.alarm,
    setAlarm: async (time) => void ((made.alarm = time), made.starts++),
    deleteAlarm: async () => void (made.alarm = null),
  }
  made.object = new Clock({ storage }, env)
  env.CLOCK = { idFromName: (name) => name, get: () => ({ fetch: () => made.object.fetch() }) }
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
