import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { request as ask } from '../src/api.js'
import { month, shift } from '../src/day.js'

const start = readFileSync('public/start.js', 'utf8')
function launch({ online = true, storage = new Map(), account, signOut, now } = {}) {
  const events = {},
    status = {},
    timers = [],
    asked = []
  const page = { status }
  let reloads = 0
  class Element {
    matches(selector) {
      return selector.includes('script')
    }
  }
  const fire = (name) => events[name]?.({ target: new Element() })
  const navigator = { onLine: online }
  const window = {}
  const kept = { 'gymd-active': account, 'gymd-signout': signOut }
  runInNewContext(start, {
    window,
    navigator,
    Element,
    AbortSignal,
    Date: now
      ? class extends Date {
          constructor(...args) {
            super(...(args.length ? args : [now]))
          }
        }
      : Date,
    fetch: async (path, { headers }) => asked.push([path, headers?.['X-Gymd-Account']]),
    localStorage: { getItem: (key) => kept[key] ?? null },
    document: { getElementById: () => page.status },
    location: {
      reload() {
        reloads++
      },
    },
    sessionStorage: {
      getItem: (key) => storage.get(key),
      setItem: (key, value) => storage.set(key, String(value)),
      removeItem: (key) => storage.delete(key),
    },
    addEventListener: (name, cb) => (events[name] = cb),
    setTimeout: (cb) => timers.push(cb),
  })
  return {
    fire,
    status,
    page,
    window,
    asked,
    connect() {
      navigator.onLine = true
      fire('online')
    },
    flush() {
      timers.splice(0).forEach((cb) => cb())
      return reloads
    },
  }
}

test('startup retries are bounded, one per document, and reset after success', () => {
  const storage = new Map()
  for (let i = 0; i < 6; i++) {
    const page = launch({ storage })
    page.fire('error')
    page.fire('error')
    page.fire('load')
    assert.equal(page.flush(), Number(i < 5))
  }
  launch({ storage }).fire('load')
  assert.equal(storage.size, 0)
})

test('running out of storage cannot leave a permanent updating message', () => {
  const storage = new Map()
  storage.set = () => {
    throw new Error('quota')
  }
  const page = launch({ storage })
  assert.doesNotThrow(() => page.fire('error'))
  page.fire('DOMContentLoaded')
  assert.match(page.status.textContent, /Обнови страницу/)
  assert.equal(page.flush(), 0)
})

test('an offline start saves retries for reconnect', () => {
  const storage = new Map()
  const page = launch({ online: false, storage })
  page.fire('error')
  page.fire('load')
  assert.equal(page.flush(), 0)
  assert.equal(storage.size, 0)
  page.connect()
  assert.equal(page.flush(), 1)
})

test('a late script error cannot reload an already open diary', () => {
  const page = launch()
  page.fire('load')
  page.fire('error')
  assert.equal(page.flush(), 0)
})

test('a screen without its file opens the site again, but only while it is on the screen', () => {
  const page = launch()
  page.fire('load')
  page.fire('missing')
  assert.match(page.status.textContent, /Обновляю/)
  assert.equal(page.flush(), 1)

  const left = launch()
  left.fire('load')
  left.fire('missing')
  left.page.status = null
  assert.equal(left.flush(), 0)
  // The next one counts again.
  left.page.status = {}
  left.fire('missing')
  assert.equal(left.flush(), 1)
})

test('offline a screen without its file waits for the network', () => {
  const page = launch({ online: false })
  page.fire('load')
  page.fire('missing')
  assert.match(page.status.textContent, /Жду подключения/)
  // The person looks at another screen that is not here either.
  page.page.status = {}
  page.fire('missing')
  assert.match(page.page.status.textContent, /Жду подключения/)
  assert.equal(page.flush(), 0)
  page.connect()
  assert.equal(page.flush(), 1)

  const left = launch({ online: false })
  left.fire('load')
  left.fire('missing')
  left.page.status = null
  left.connect()
  assert.equal(left.flush(), 0)
})

test('the diary of a signed-in person is asked for before the app is here', () => {
  for (const today of ['2026-01-31', '2026-12-24', '2028-02-29']) {
    const { asked, window } = launch({ account: 'me', now: new Date(today + 'T00:30:00') })
    // The same days as in src/main.jsx.
    const first = month(today)
    const history = `history?from=${shift(first, -62)}&to=${shift(month(first, 1), 13)}&owner=me`
    assert.deepEqual(asked, [
      ['/api/me', undefined],
      ['/api/people', 'me'],
      ['/api/' + history, 'me'],
    ])
    assert.deepEqual(Object.keys(window.gymdAsked), ['id', 'me', 'people', history])
  }
  const main = readFileSync('src/main.jsx', 'utf8')
  assert.match(main, /const from = shift\(start, -62\),\s+to = shift\(month\(start, 1\), 13\)/)
  assert.deepEqual(launch().asked, [])
  assert.deepEqual(launch({ account: 'me', online: false }).asked, [])
  assert.deepEqual(launch({ account: 'me', signOut: 'me' }).asked, [])
})

test('an early answer is used once and never for another account', async (t) => {
  const { navigator, fetch } = globalThis
  t.after(() => {
    delete globalThis.gymdAsked
    Object.defineProperty(globalThis, 'navigator', { value: navigator, configurable: true })
    globalThis.fetch = fetch
  })
  Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true })
  globalThis.fetch = async (path) => Response.json({ from: 'network', path })
  const early = () => Promise.resolve(Response.json({ from: 'early' }))
  globalThis.gymdAsked = { id: 'me', me: early(), people: early(), 'history?': early() }
  assert.equal((await ask('me')).from, 'early')
  assert.equal((await ask('me')).from, 'network')
  assert.equal((await ask('people', undefined, 'GET', 'other')).from, 'network')
  assert.equal((await ask('people', undefined, 'GET', 'me')).from, 'early')
  // A refused or lost answer is asked for again.
  globalThis.gymdAsked = {
    id: 'me',
    me: Promise.resolve(Response.json({}, { status: 401 })),
    people: Promise.resolve(null),
  }
  assert.equal((await ask('me')).from, 'network')
  assert.equal((await ask('people', undefined, 'GET', 'me')).from, 'network')
})

const source = readFileSync('src/sw.js', 'utf8')
function request(path, fetch, mode = 'navigate') {
  const handlers = {}
  runInNewContext(source, {
    VERSION: 'test',
    FILES: ['/', '/start.js'],
    URL,
    fetch,
    self: { location: { origin: 'https://gymd.test' }, addEventListener: (k, fn) => (handlers[k] = fn) },
    caches: { match: async (key) => 'stored ' + key },
  })
  let response
  handlers.fetch({
    request: { method: 'GET', mode, url: 'https://gymd.test' + path },
    respondWith: (r) => (response = r),
  })
  return response
}
test('an installed diary opens from cache on a temporary HTTP failure', async () => {
  assert.equal(await request('/', async () => new Response('unavailable', { status: 503 })), 'stored /')
})
test('the shell and starter work offline, API requests stay outside the cache', async () => {
  const offline = async () => {
    throw new Error('offline')
  }
  assert.equal(await request('/', offline), 'stored /')
  assert.equal(await request('/start.js', offline, 'cors'), 'stored /start.js')
  assert.equal(request('/api/history', offline), undefined)
})

test('no regular expression looks behind: Safari before 16.4 would show an empty page', () => {
  for (const name of readdirSync(new URL('../src/', import.meta.url)).filter((x) => /\.jsx?$/.test(x)))
    assert.doesNotMatch(
      readFileSync(new URL('../src/' + name, import.meta.url), 'utf8'),
      /\(\?<[!=]/,
      name,
    )
})

// A tab that was opened with one version while another one is live now.
function reopened({
  live = '/assets/index-new.js',
  dialog = false,
  fields = [],
  minutes = 11,
  ok = true,
} = {}) {
  const page = {
    now: Date.parse('2026-12-24T22:25:00+05:00'),
    events: {},
    reloads: 0,
    asked: [],
    dialog,
  }
  const document = {
    hidden: false,
    activeElement: null,
    getElementById: () => null,
    querySelector: (what) =>
      what === 'dialog[open]' ? page.dialog || null : { src: 'https://gymd.test/assets/index-old.js' },
    querySelectorAll: () => fields,
  }
  const navigator = { onLine: true }
  runInNewContext(start, {
    ...{ document, navigator, URL, AbortSignal, window: {}, setTimeout: () => {} },
    Date: { now: () => page.now },
    fetch: async (path, { cache }) => {
      page.asked.push([path, cache])
      if (ok === null) throw new TypeError('offline')
      return { ok, text: async () => `const FILES = ${JSON.stringify(['/', '/start.js', live])}` }
    },
    localStorage: { getItem: () => null },
    location: { reload: () => page.reloads++ },
    sessionStorage: { getItem: () => null, removeItem() {} },
    addEventListener: (name, cb) => (page.events[name] = cb),
  })
  page.back = async (after = minutes) => {
    page.now += after * 60000
    await page.events.visibilitychange()
    return page.reloads
  }
  return Object.assign(page, { document, navigator })
}

test('a tab that stayed open gets the new version when somebody comes back to it', async () => {
  const page = reopened()
  assert.equal(await page.back(), 1)
  assert.deepEqual(page.asked, [['/sw.js', 'no-store']])
  // The same version, a short look away, no connection, a broken answer: nothing happens.
  assert.equal(await reopened({ live: '/assets/index-old.js' }).back(), 0)
  assert.equal(await reopened().back(5), 0)
  assert.equal(await reopened({ ok: false }).back(), 0)
  const lost = reopened({ ok: null })
  assert.equal(await lost.back(), 0)
  assert.equal(await lost.back(), 0)
  assert.equal(lost.asked.length, 2)
  const offline = reopened()
  offline.navigator.onLine = false
  assert.equal(await offline.back(), 0)
  const away = reopened()
  away.document.hidden = true
  assert.equal(await away.back(), 0)
  assert.deepEqual([...offline.asked, ...away.asked], [])
})

test('a new version never takes away an open training or a text', async () => {
  // The training is open. After it was closed the next return brings the new version.
  const training = reopened({ dialog: true })
  assert.equal(await training.back(), 0)
  assert.equal(await training.back(1), 0)
  training.dialog = false
  assert.equal(await training.back(1), 1)
  assert.equal(training.asked.length, 1)

  const text = { type: 'textarea', value: 'Каша 40 г' }
  assert.equal(await reopened({ fields: [text] }).back(), 0)
  assert.equal(await reopened({ fields: [{ ...text, value: '' }] }).back(), 1)
  // A tick and a day have a value although nobody has typed it.
  const chosen = [
    { type: 'checkbox', value: 'on' },
    { type: 'date', value: '2026-12-24' },
  ]
  assert.equal(await reopened({ fields: chosen }).back(), 1)
  const field = { type: 'search', value: '' }
  const typing = reopened({ fields: [field] })
  typing.document.activeElement = field
  assert.equal(await typing.back(), 0)
})
