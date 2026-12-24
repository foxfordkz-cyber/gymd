// How fast does the site open and answer on a cheap phone with slow mobile internet?
//   node tools/speed.mjs dist                 one build
//   node tools/speed.mjs old=../a new=dist    two builds, their runs take turns
// SPEED_CPU slows the processor (6 times), SPEED_RUNS is the number of runs (5), SPEED_JSON keeps every
// number. The server below stands in for Cloudflare and for the diary, all records are made up. It needs
// openssl for a certificate, because browsers speak HTTP/2 and start a service worker only over https.
import { execFileSync } from 'node:child_process'
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { createSecureServer } from 'node:http2'
import { tmpdir } from 'node:os'
import { extname, join, relative } from 'node:path'
import { constants, brotliCompressSync } from 'node:zlib'
import { chromium, devices } from '@playwright/test'
import { full, goals, today as madeOn } from '../e2e/diary.mjs'

const CPU = Number(process.env.SPEED_CPU ?? 6)
const RUNS = Number(process.env.SPEED_RUNS ?? 5)
// «Slow 4G» of Lighthouse: 150 ms there and back, 1.6 Mbit/s.
const TRIP = 150
const BYTES_PER_MS = 1600 / 8
// What the Worker and its database need for an answer.
const THINK = 60

const builds = process.argv
  .slice(2)
  .map((arg) => arg.split('='))
  .map(([a, b]) => [b ? a : 'dist', b ?? a])
const work = mkdtempSync(join(tmpdir(), 'gymd-speed-'))
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

// The diary ends today: 120 days with five meals a day and a training every second day.
const pad = (n) => String(n).padStart(2, '0')
const now = new Date()
const today = [now.getFullYear(), pad(now.getMonth() + 1), pad(now.getDate())].join('-')
const later = (date, by) => new Date(Date.parse(date) + by * 86400000).toISOString().slice(0, 10)
const gap = (Date.parse(today) - Date.parse(madeOn)) / 86400000
const entries = full()
  .filter((e) => e.date > later(madeOn, -120))
  .map((e) => ({ ...e, date: later(e.date, gap) }))
  .filter((e) => e.date !== today || e.type !== 'workouts')
const legs = {
  name: 'Ноги',
  lifts: ['Приседания', 'Румынская тяга', 'Скручивания'].map((name) => ({ name, sets: 3, reps: 8 })),
}
const own = { ...goals, week: Array(7).fill(legs), weekSince: later(today, -60) }
const user = { id: 'me', name: 'Саша', username: 'sasha', admin: false }
const types = ['meals', 'workouts', 'weight', 'sleep', 'steps']
let known = true
function answer(path, query, body) {
  if (path === 'me') return known ? { user, goals: own, aiConfigured: false, pushKey: null } : {}
  if (path === 'people') return { people: [{ ...user, types }], shares: [] }
  if (path === 'history') {
    const [from, to] = [query.get('from'), query.get('to')]
    return { types, entries: entries.filter((e) => e.date >= from && e.date <= to), feelings: [] }
  }
  const { clientId, previous, ...entry } = body ?? {}
  return { entry: { ...entry, id: previous?.id ?? 'saved-' + clientId } }
}

// One line to the phone. Everything that is loaded at the same time shares it.
let free = 0
async function carry(stream, bytes) {
  for (let at = 0; at < bytes.length; at += 4096) {
    const piece = bytes.subarray(at, at + 4096)
    free = Math.max(free, performance.now()) + piece.length / BYTES_PER_MS
    await sleep(free - performance.now())
    if (stream.destroyed) return
    stream.write(piece)
  }
  stream.end()
}

const kinds = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
}
const pack = (bytes) => brotliCompressSync(bytes, { params: { [constants.BROTLI_PARAM_QUALITY]: 4 } })
// public/_headers: a line with a path, then its headers.
function rules(dist) {
  const list = []
  for (const line of readFileSync(join(dist, '_headers'), 'utf8')
    .split('\n')
    .filter((l) => l.trim()))
    if (/^\S/.test(line)) list.push([line.trim(), {}])
    else {
      const [, name, value] = /^\s*(!?[^:\s]+)(?::\s*(.*))?$/.exec(line)
      list.at(-1)[1][name.toLowerCase()] = value
    }
  return (path) =>
    list
      .filter(([rule]) => (rule.endsWith('*') ? path.startsWith(rule.slice(0, -1)) : rule === path))
      .reduce((all, [, headers]) => ({ ...all, ...headers }), {})
}
// `next` is the version after this one: every script of the site itself has another name.
function site(dist, next = false) {
  const files = new Map()
  const changed = next
    ? readdirSync(join(dist, 'assets')).filter((name) => /\.js$/.test(name) && !/^react-/.test(name))
    : []
  const renamed = (text) =>
    changed.reduce(
      (all, name) => all.replaceAll(name, name.replace(/\.js$/, 'x.js')),
      next ? text.replace(/^const VERSION = '/, '$&next-') : text,
    )
  const headersOf = rules(dist)
  for (const name of readdirSync(dist, { recursive: true })) {
    const file = join(dist, name)
    if (!statSync(file).isFile()) continue
    const path = renamed('/' + relative(dist, file).replaceAll('\\', '/'))
    const packed = /\.(js|css|svg|html|webmanifest)$/.test(path)
    const raw = packed ? Buffer.from(renamed(readFileSync(file, 'utf8'))) : readFileSync(file)
    const page = path === '/index.html' ? '/' : path
    files.set(page, {
      body: packed ? pack(raw) : raw,
      headers: {
        'content-type': kinds[extname(path)] ?? 'text/plain',
        'cache-control': 'public, max-age=0, must-revalidate',
        etag: `"${raw.length}-${Buffer.from(path).toString('hex').slice(-24)}"`,
        ...(packed && { 'content-encoding': 'br' }),
        ...headersOf(page),
      },
    })
  }
  return files
}
execFileSync('openssl', [
  ...['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=localhost'],
  ...['-keyout', join(work, 'key.pem'), '-out', join(work, 'cert.pem')],
])
const sessions = new Set()
async function serve(dist) {
  const versions = [site(dist), site(dist, true)]
  let files = versions[0]
  const server = createSecureServer({
    key: readFileSync(join(work, 'key.pem')),
    cert: readFileSync(join(work, 'cert.pem')),
  })
  server.on('session', (session) => {
    session.fresh = true
    session.on('error', () => {})
    sessions.add(session)
    session.on('close', () => sessions.delete(session))
  })
  server.on('stream', async (stream, headers) => {
    stream.on('error', () => {})
    const url = new URL(headers[':path'], 'https://localhost')
    let sent = ''
    if (!['GET', 'HEAD'].includes(headers[':method'])) for await (const part of stream) sent += part
    // A new connection costs two more trips.
    const trips = stream.session?.fresh ? 3 : 1
    if (stream.session) stream.session.fresh = false
    const api = url.pathname.startsWith('/api/')
    await sleep(TRIP * trips + (api ? THINK : 0))
    if (stream.destroyed) return
    if (api) {
      const body = answer(url.pathname.slice(5), url.searchParams, sent && JSON.parse(sent))
      stream.respond({
        ':status': 200,
        ...{ 'content-type': 'application/json', 'cache-control': 'no-store', 'content-encoding': 'br' },
      })
      return carry(stream, pack(Buffer.from(JSON.stringify(body))))
    }
    const file = files.get(url.pathname)
    if (!file) return stream.respond({ ':status': 404 }, { endStream: true })
    if (headers['if-none-match'] === file.headers.etag)
      return stream.respond({ ':status': 304, ...file.headers }, { endStream: true })
    stream.respond({ ':status': 200, ...file.headers })
    await carry(stream, file.body)
  })
  await new Promise((done) => server.listen(0, done))
  const turn = (version) => (files = versions[version])
  return { server, url: `https://localhost:${server.address().port}/`, turn }
}

// Runs in the page before the site does. A thing counts as drawn one frame after it is there.
function observe() {
  const drawn = () =>
    new Promise((done) =>
      requestAnimationFrame(() => {
        const { port1, port2 } = new MessageChannel()
        port1.onmessage = () => done(performance.now())
        port2.postMessage(0)
      }),
    )
  const until = (test) =>
    new Promise((done) => {
      if (test()) return done()
      const watch = new MutationObserver(() => {
        if (!test()) return
        watch.disconnect()
        done()
      })
      const all = { childList: true, subtree: true, attributes: true, characterData: true }
      watch.observe(document, all)
    })
  globalThis.tap = async (find, ready) => {
    const from = performance.now()
    find().click()
    await until(ready)
    return (await drawn()) - from
  }
  const long = []
  new PerformanceObserver((list) => long.push(...list.getEntries())).observe({
    type: 'longtask',
    buffered: true,
  })
  const some = (selector) => () => document.querySelector(selector)?.textContent.trim()
  const title = some('.page-day .hero h1'),
    door = some('.auth .sign h2'),
    button = (text) => [...document.querySelectorAll('button')].find((b) => text.test(b.textContent))
  globalThis.opened = until(() => title() || door()).then(async () => {
    const text = await drawn()
    const { duration, max } = long.reduce(
      (sum, { duration }) => ({
        duration: sum.duration + duration - 50,
        max: Math.max(sum.max, duration),
      }),
      { duration: 0, max: 0 },
    )
    const files = performance.getEntriesByType('resource').filter((e) => e.responseEnd <= text)
    const weigh = (test) =>
      files.filter(({ name }) => test.test(name)).reduce((all, e) => all + e.encodedBodySize, 0)
    const bytes = { js: weigh(/\.js$/), css: weigh(/\.css$/), fonts: weigh(/\.woff2$/) }
    // A tap in the very moment when there is something to read.
    if (title()) await tap(() => document.querySelectorAll('nav button')[2], some('.food-keys'))
    else await tap(() => button(/демо|demo/i), title)
    return { text, tap: performance.now(), blocked: duration, longest: max, ...bytes }
  })
}

// From the tap until the thing is drawn: what to press and what has to be there.
const nav = (n) => `() => document.querySelectorAll('nav button')[${n}]`
const some = (selector) => `() => document.querySelector(${JSON.stringify(selector)})`
const taps = [
  ['Тренировки', nav(1), some('.page-plan .card, .page-gym .card')],
  ['Еда', nav(2), some('.food-keys')],
  ['Прогресс', nav(3), some('.page-body .card')],
  ['День', nav(0), some('.page-day .session')],
  ['День: добавить', some('.actions button'), some('dialog .add-menu')],
  ['Поиск еды', some('.add-meal'), some('dialog .shelf-foods button')],
  [
    'Закрыть',
    some('dialog .modal-heading > button:last-child'),
    `() => !document.querySelector('dialog')`,
  ],
  ['Открыть упражнение', some('.session .primary'), some('dialog .lift .done')],
  ['Записать подход', some('.lift .done'), some('.lift .tick[aria-pressed=true]')],
]

async function visit(url, dir, lang) {
  for (const session of sessions) session.destroy()
  const context = await chromium.launchPersistentContext(dir, {
    ...devices['Pixel 7'],
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--ignore-certificate-errors'],
    ignoreHTTPSErrors: true,
    locale: 'ru-RU',
  })
  const page = context.pages()[0] ?? (await context.newPage())
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const cdp = await context.newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU })
  await cdp.send('Performance.enable')
  await page.addInitScript(observe)
  await page.goto(url, { waitUntil: 'commit' })
  const result = await page.evaluate(() => globalThis.opened)
  const { metrics } = await cdp.send('Performance.getMetrics')
  result.script = metrics.find((m) => m.name === 'ScriptDuration').value * 1000
  if (known) {
    // Everything that loads quietly after the first screen has come.
    await page.waitForLoadState('networkidle')
    await sleep(3000)
    for (const [name, find, ready] of taps) {
      result[name] = await page.evaluate(`tap(${find}, ${ready})`).catch((e) => {
        throw Error(name + ': ' + e.message)
      })
      await sleep(700)
    }
  }
  await page.evaluate(async (lang) => {
    await navigator.serviceWorker.ready
    if (lang) localStorage.setItem('gymd-lang', JSON.stringify(lang))
  }, lang)
  await sleep(500)
  await context.close()
  if (errors.length) throw Error(errors.join('\n'))
  return result
}

const middle = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)]
const results = {}
try {
  const sites = []
  for (const [name, dist] of builds) {
    if (!existsSync(join(dist, 'index.html'))) throw Error('No build in ' + dist)
    sites.push([name, await serve(dist)])
  }
  const note = (name, kind, values) => {
    for (const key in values) (((results[kind] ??= {})[key] ??= {})[name] ??= []).push(values[key])
  }
  for (let run = 0; run < RUNS; run++)
    // Old, new, new, old: whatever else the computer does falls on both.
    for (const [name, { url, turn }] of run % 2 ? [...sites].reverse() : sites) {
      const dir = join(work, name + run)
      known = false
      note(name, 'Первый вход, без аккаунта', await visit(url, dir + '-guest'))
      known = true
      note(name, 'Первый вход, свой дневник', await visit(url, dir))
      note(name, 'Второй вход', await visit(url, dir, 'kk'))
      note(name, 'Второй вход, казахский', await visit(url, dir, 'ru'))
      turn(1)
      note(name, 'Первый вход после обновления сайта', await visit(url, dir))
      turn(0)
      for (const old of [dir, dir + '-guest']) rmSync(old, { recursive: true, force: true })
      console.error(`run ${run + 1} of ${RUNS}, ${name}`)
    }
  for (const [, { server }] of sites) server.close()
  console.log(`processor ${CPU} times slower, ${TRIP} ms, 1.6 Mbit/s, ${RUNS} runs: median (least–most)`)
  for (const kind in results) {
    console.log('\n| ' + [kind, ...builds.map(([name]) => name)].join(' | ') + ' |')
    console.log('|' + '---|'.repeat(builds.length + 1))
    for (const key in results[kind])
      console.log(
        `| ${key} | ` +
          builds
            .map(([name]) => {
              const list = results[kind][key][name].map(Math.round)
              return `${middle(list)} (${Math.min(...list)}–${Math.max(...list)})`
            })
            .join(' | ') +
          ' |',
      )
  }
  if (process.env.SPEED_JSON) writeFileSync(process.env.SPEED_JSON, JSON.stringify(results, null, 1))
} finally {
  for (const session of sessions) session.destroy()
  rmSync(work, { recursive: true, force: true })
}
process.exit()
