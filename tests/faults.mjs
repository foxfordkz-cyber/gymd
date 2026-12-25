// Faults of the site: nothing of a diary may be in them, and one phone may not fill the list.
import assert from 'node:assert/strict'
import { timingSafeEqual } from 'node:crypto'
import test from 'node:test'
import { BROWSER } from '../src/faultWords.js'
import { base } from './made-up/base.mjs'

if (!crypto.subtle.timingSafeEqual) crypto.subtle.timingSafeEqual = timingSafeEqual
const { dropProblem, listFaults, saveFault, saveProblem, tidy } = await import('../server/faults.js')

const now = Date.parse('2026-12-25T10:00:00Z')
const place = { version: '07b60fe', browser: 'Chrome 143, Android 16' }
const boom = { kind: 'TypeError', screen: 'food edit', ...place }

function setup(t) {
  t.mock.method(Date, 'now', () => now)
  const { db, DB, person } = base(t)
  person('she', { admin: 1 })
  person('he')
  const call = (does, id, body) =>
    does(new Request('https://example.test/', { method: 'POST', body: JSON.stringify(body) }), DB, {
      id,
      admin: id === 'she',
    })
  const list = async (admin = true) => (await listFaults(DB, { id: 'she', admin })).json()
  return { db, DB, call, list }
}

test('the same fault of a day is one row with a count and without a person', async (t) => {
  const { db, call, list } = setup(t)
  await call(saveFault, 'he', boom)
  await call(saveFault, 'she', boom)
  await call(saveFault, 'he', { ...boom, kind: 'GET history 500', screen: 'day' })
  const { faults } = await list()
  assert.deepEqual(
    faults.map(({ kind, count }) => [kind, count]),
    [
      ['TypeError', 2],
      ['GET history 500', 1],
    ],
  )
  const columns = db.prepare('PRAGMA table_info(faults)').all()
  assert.deepEqual(
    columns.map(({ name }) => name),
    ['date', 'kind', 'screen', 'version', 'browser', 'count'],
  )
  assert.doesNotMatch(JSON.stringify(db.prepare('SELECT * FROM faults').all()), /"(?:he|she)"/)
  await assert.rejects(list(false), { status: 403 })
})

test('words, food, weights and names are not taken as a fault', async (t) => {
  const { db, call } = setup(t)
  for (const wrong of [
    { kind: 'съела 300 ккал' },
    { kind: 'Cannot read Гречка' },
    { kind: 'GET entries/17 500' },
    { kind: 'GET barcode?code=4870001 500' },
    { screen: 'день' },
    { screen: 'food edit Anna' },
    { screen: 'weight 71' },
    { version: 'Anna' },
    { version: undefined },
    { browser: 'Chrome 143, Android 16; Anna' },
    { browser: 'Mozilla/5.0 (Linux; Android 16; Pixel 9)' },
  ])
    await assert.rejects(call(saveFault, 'he', { ...boom, ...wrong }), { status: 400 })
  assert.equal(db.prepare('SELECT COUNT(*) n FROM faults').get().n, 0)
})

test('one person has a limit for a day, the others are still heard', async (t) => {
  const { call, list } = setup(t)
  for (let i = 0; i < 20; i++) await call(saveFault, 'he', boom)
  await assert.rejects(call(saveFault, 'he', boom), { status: 429 })
  await call(saveFault, 'she', boom)
  assert.equal((await list()).faults[0].count, 21)
  for (let i = 0; i < 5; i++) await call(saveProblem, 'he', { words: 'Не открывается ' + i, ...place })
  await assert.rejects(call(saveProblem, 'he', { words: 'Ещё раз', ...place }), { status: 429 })
  assert.equal((await list()).problems.length, 5)
})

test('a message keeps the words of the person, the administrator reads and removes it', async (t) => {
  const { db, call, list } = setup(t)
  const words = 'Нажимаю «Сохранить»,\nи ничего не происходит'
  await call(saveProblem, 'he', { words, ...place, weight: 71 })
  for (const bad of ['', ' ', 'я'.repeat(601), 7])
    await assert.rejects(call(saveProblem, 'he', { words: bad, ...place }), { status: 400 })
  const { problems } = await list()
  const [{ id }] = problems
  assert.deepEqual(problems, [{ id, name: 'he', at: now, words, ...place }])
  await assert.rejects(call(dropProblem, 'he', { id }), { status: 403 })
  await call(dropProblem, 'she', { id })
  await assert.rejects(call(dropProblem, 'she', { id }), { status: 404 })
  assert.equal(db.prepare('SELECT COUNT(*) n FROM problems').get().n, 0)
})

test('faults go after 30 days and messages after 90, as the rules say', async (t) => {
  const { db, DB, call } = setup(t)
  await call(saveFault, 'he', boom)
  await call(saveProblem, 'he', { words: 'Не открывается', ...place })
  const count = () =>
    ['faults', 'problems'].map((name) => db.prepare(`SELECT COUNT(*) n FROM ${name}`).get().n)
  const after = async (days) => {
    Date.now.mock.mockImplementation(() => now + days * 86400000)
    await tidy(DB)
    return count()
  }
  assert.deepEqual(await after(29), [1, 1])
  assert.deepEqual(await after(30), [0, 1])
  assert.deepEqual(await after(90), [0, 0])
  // The site before schema.sql has been applied.
  db.exec('DROP TABLE faults')
  await tidy(DB)
})

test('the phone names the browser in the words that the server takes', async () => {
  const { browser } = await import('../src/faults.js')
  const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) '
  const linux = 'Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) '
  const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 '
  for (const [agent, name] of [
    [linux + 'Chrome/143.0.0.0 Mobile Safari/537.36', 'Chrome 143, Android 16'],
    [linux + 'SamsungBrowser/29.0 Chrome/136.0.0.0 Mobile Safari/537.36', 'Samsung 29, Android 16'],
    [linux + 'Chrome/140.0.0.0 YaBrowser/25.12.1 Mobile Safari/537.36', 'Yandex 25, Android 16'],
    [iphone + 'Version/18.5 Mobile/15E148 Safari/604.1', 'Safari 18, iOS 18'],
    // From the home screen an iPhone names no browser.
    [iphone + 'Mobile/15E148', 'Safari, iOS 18'],
    [iphone + 'CriOS/143.0.1 Mobile/15E148 Safari/604.1', 'Chrome 143, iOS 18'],
    [mac + 'Version/26.1 Safari/605.1.15', 'Safari 26, macOS'],
    [
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:145.0) Gecko/20100101 Firefox/145.0',
      'Firefox 145, Windows',
    ],
    ['something else', 'Browser, System'],
  ]) {
    assert.equal(browser(agent), name)
    assert.match(name, BROWSER)
  }
})

test('a fault leaves the phone once, without its message, and never from the demo', async (t) => {
  const { at, badAnswer, broken } = await import('../src/faults.js')
  const sent = []
  t.mock.method(globalThis, 'fetch', async (url, { body }) => {
    sent.push(JSON.parse(body))
    return Response.json({ ok: true })
  })
  globalThis.document ??= { querySelector: () => ({ content: '07b60fe' }) }
  t.after(() => delete globalThis.document)
  broken(new TypeError('Гречка 300 ккал'))
  assert.equal(sent.length, 0)
  at('food edit')
  broken(new TypeError('Гречка 300 ккал'))
  broken(new TypeError('Рис 200 ккал'))
  class Анна extends Error {
    name = 'Анна'
  }
  broken(new Анна('71 кг'))
  badAnswer('PUT', 'entries/2f1c', 500)
  badAnswer('GET', 'history?from=2026-12-01&owner=anna', 500)
  assert.deepEqual(
    sent.map(({ kind, screen, version }) => [kind, screen, version]),
    [
      ['TypeError', 'food edit', '07b60fe'],
      ['Error', 'food edit', '07b60fe'],
      ['PUT entries 500', 'food edit', '07b60fe'],
      ['GET history 500', 'food edit', '07b60fe'],
    ],
  )
  // A site that breaks again and again does not send without end.
  for (let i = 0; i < 30; i++) {
    at('screen' + 'abcdefghijklmnopqrstuvwxyzabcdefgh'.slice(i % 20, (i % 20) + 4))
    broken(new Error(''))
  }
  assert.equal(sent.length, 10)
})
