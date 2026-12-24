import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const start = readFileSync('public/start.js', 'utf8')
function launch({ online = true, storage = new Map() } = {}) {
  const events = {},
    status = {},
    timers = []
  let reloads = 0
  class Element {
    matches(selector) {
      return selector.includes('script')
    }
  }
  const fire = (name) => events[name]?.({ target: new Element() })
  const navigator = { onLine: online }
  runInNewContext(start, {
    navigator,
    Element,
    document: { getElementById: () => status },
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

const source = readFileSync('src/sw.js', 'utf8')
function request(path, fetch, mode = 'navigate') {
  const handlers = {}
  runInNewContext(source, {
    VERSION: 'test',
    FILES: ['/', '/start.js'],
    LATER: [],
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
