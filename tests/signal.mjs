// The page and the end of a rest behind a dark screen: what it asks for and when it takes it back.
import test from 'node:test'
import assert from 'node:assert/strict'

const memory = new Map()
globalThis.localStorage = {
  getItem: (key) => memory.get(key) ?? null,
  setItem: (key, value) => memory.set(key, value),
  removeItem: (key) => memory.delete(key),
}
const { remember } = await import('../src/day.js')
const { REST, away, back, listen, reaches, want } = await import('../src/signal.js')

const settle = () => new Promise((done) => setTimeout(done))
function page(t, status = 200) {
  const sent = []
  const kept = new Map()
  const closed = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    sent.push([url, JSON.parse(options.body).seconds, options.keepalive, options.method])
    return { status }
  })
  globalThis.caches = {
    open: async () => ({ put: async (key, body) => kept.set(key, await body.json()) }),
  }
  globalThis.Notification = { permission: 'granted' }
  const worker = {
    getNotifications: async ({ tag }) => [{ close: () => closed.push(tag) }],
  }
  Object.defineProperty(navigator, 'serviceWorker', {
    value: { getRegistration: async () => worker },
    configurable: true,
  })
  t.after(() => {
    back()
    memory.clear()
    listen(null)
    delete globalThis.caches
    delete globalThis.Notification
    delete navigator.serviceWorker
  })
  listen({ id: 'me', pushKey: 'made-up' })
  remember('push-me', ['2026-12-25'])
  return { sent, kept, closed }
}

test('a hidden page hands the rest over and a page that is seen takes it back', async (t) => {
  const { sent, kept, closed } = page(t)
  back()
  await settle()
  assert.deepEqual(sent, [], 'nothing was asked for yet')
  const until = Date.now() + 60000
  away(until, REST)
  await settle()
  assert.deepEqual(sent, [['/api/signal', 60, true, 'PUT']])
  assert.deepEqual(kept.get('/signal'), { until, title: REST[0], text: REST[1], lang: 'ru' })
  back()
  await settle()
  assert.deepEqual(sent.at(-1), ['/api/signal', 0, true, 'PUT'])
  assert.deepEqual(closed, ['gymd-rest'])
  back()
  await settle()
  assert.equal(sent.length, 2)
})

test('nobody is asked when it is over, switched off or not allowed', async (t) => {
  const { sent } = page(t)
  const later = Date.now() + 60000
  away(Date.now() - 5000, REST)
  want(false)
  assert.equal(reaches(), false)
  away(later, REST)
  want(true)
  Notification.permission = 'denied'
  away(later, REST)
  Notification.permission = 'granted'
  listen({ id: 'me', pushKey: null })
  away(later, REST)
  // Somebody else signs in on this phone and has never said yes.
  listen({ id: 'other', pushKey: 'made-up' })
  assert.equal(reaches(), false)
  away(later, REST)
  await settle()
  assert.deepEqual(sent, [])
})

test('a phone that the Worker has forgotten says so before the next rest', async (t) => {
  page(t, 409)
  assert.equal(reaches(), true)
  away(Date.now() + 60000, REST)
  await settle()
  await settle()
  assert.equal(reaches(), false)
})
