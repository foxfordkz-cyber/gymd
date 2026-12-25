// What another app shares goes from the service worker to the diary of this phone, once, and leaves nothing behind.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'
import worker from '../server/index.js'

const site = 'https://gymd.test'
// The caches of a browser, as far as this needs them.
function storage() {
  const all = new Map()
  const open = async (name) => {
    if (!all.has(name)) all.set(name, new Map())
    const kept = all.get(name)
    return {
      put: async (key, response) => void kept.set(key, response),
      match: async (key) => kept.get(key)?.clone(),
      delete: async (key) => kept.delete(key),
    }
  }
  return {
    all,
    open,
    has: async (name) => all.has(name),
    keys: async () => [...all.keys()],
    delete: async (name) => all.delete(name),
    match: async (key, { cacheName }) =>
      all.has(cacheName) ? (await open(cacheName)).match(key) : undefined,
  }
}
function phone() {
  const heard = {}
  const caches = storage()
  const asked = []
  const self = {
    addEventListener: (name, fn) => (heard[name] = fn),
    location: { origin: site },
    clients: { claim: async () => {} },
  }
  const source =
    "const VERSION = 'test', FILES = ['/']\n" +
    readFileSync(new URL('../src/sw.js', import.meta.url), 'utf8')
  const fetch = async (request) => {
    asked.push(request.url)
    return new Response('page')
  }
  vm.runInNewContext(source, {
    ...{ self, caches, fetch, URL, Request, Date, Promise, JSON, String },
    // A page in a browser may redirect to its own address, Node wants the whole one.
    Response: class extends Response {
      static redirect(to, status) {
        return new Response(null, { status, headers: { Location: to } })
      }
    },
  })
  const fire = async (name, event) => {
    let work
    const keep = (promise) => (work = promise)
    heard[name]({ ...event, waitUntil: keep, respondWith: keep })
    return work
  }
  const share = (fields, path = '/share') => {
    const body = new FormData()
    for (const [key, value] of Object.entries(fields)) body.set(key, value)
    return fire('fetch', { request: new Request(site + path, { method: 'POST', body }) })
  }
  return { caches, fire, share, asked }
}
async function diary({ caches }) {
  globalThis.caches = caches
  return import('../src/shared.js')
}

test('a shared text waits on the phone, is taken once and nothing stays', async () => {
  const p = phone()
  const { sharedWaits, takeShared } = await diary(p)
  assert.equal(await sharedWaits(), false)
  const answer = await p.share({ title: 'Мой день', text: 'Банан, 107 ккал' })
  assert.deepEqual([answer.status, answer.headers.get('Location')], [303, '/?shared'])
  // The network never sees it.
  assert.deepEqual(p.asked, [])
  assert.equal(await sharedWaits(), true)
  assert.deepEqual(await takeShared(), { text: 'Мой день\nБанан, 107 ккал', photo: null, link: false })
  assert.deepEqual([...p.caches.all.keys()], [])
  assert.equal(await takeShared(), null)
})

test('a photo comes along, any other file does not', async () => {
  const p = phone()
  const { takeShared } = await diary(p)
  await p.share({ photo: new File(['pixels'], 'lunch.jpg', { type: 'image/jpeg' }) })
  const { photo, text } = await takeShared()
  assert.deepEqual([photo.type, await photo.text(), text], ['image/jpeg', 'pixels', ''])
  await p.share({ photo: new File(['<html>'], 'page.html', { type: 'text/html' }) })
  assert.equal(await takeShared(), null)
  assert.deepEqual([...p.caches.all.keys()], [])
})

test('the last thing counts, an old one is thrown away, a bare link is named', async () => {
  const p = phone()
  const { takeShared, forgetShared } = await diary(p)
  await p.share({ text: 'первое', photo: new File(['a'], 'a.png', { type: 'image/png' }) })
  await p.share({ text: 'второе' })
  assert.deepEqual(await takeShared(), { text: 'второе', photo: null, link: false })
  await p.share({ text: 'вчерашнее' })
  assert.equal(await takeShared(Date.now() + 25 * 60 * 60 * 1000), null)
  assert.deepEqual([...p.caches.all.keys()], [])
  await p.share({ title: 'Gemini', url: 'https://example.com/share/abc' })
  assert.deepEqual(await takeShared(), { text: '', photo: null, link: true })
  await p.share({ text: 'перед выходом' })
  await forgetShared()
  assert.equal(await takeShared(), null)
})

test('a new version of the site keeps what waits, other forms go their own way', async () => {
  const p = phone()
  await p.caches.open('gymd-old')
  await p.share({ text: 'ждёт' })
  await p.fire('activate', {})
  assert.deepEqual([...p.caches.all.keys()], ['gymd-shared'])
  assert.equal(await p.share({ text: 'нет' }, '/api/entries'), undefined)
})

test('without a service worker the server reads nothing and says that it was lost', async () => {
  const env = { ASSETS: { fetch: () => new Response('static') } }
  const answer = await worker.fetch(new Request(site + '/share', { method: 'POST', body: 'x' }), env)
  assert.deepEqual([answer.status, answer.headers.get('Location')], [303, '/?shared=lost'])
})
