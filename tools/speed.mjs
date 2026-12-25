// How fast does the site open and answer on a cheap phone with slow mobile internet?
//   node tools/speed.mjs dist                 one build
//   node tools/speed.mjs old=../a new=dist    two builds, their runs take turns
// SPEED_CPU slows the processor (6 times), SPEED_RUNS is the number of runs (5), SPEED_YEARS is the length of
// the diary (1), SPEED_JSON keeps every number. SPEED_BROWSER=webkit takes WebKit, which nobody can slow down
// and which does not tell its long tasks. Every tap has three numbers: milliseconds until the answer is drawn,
// the longest task, and the frames that were left out in the 600 ms after it, when things move. The server below stands in for Cloudflare and for the diary, all records are made up. It needs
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
import { chromium, devices, webkit } from '@playwright/test'
import { goals, today as madeOn, years } from '../e2e/diary.mjs'

const CPU = Number(process.env.SPEED_CPU ?? 6)
const RUNS = Number(process.env.SPEED_RUNS ?? 5)
const YEARS = Number(process.env.SPEED_YEARS ?? 1)
const WEBKIT = process.env.SPEED_BROWSER === 'webkit'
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

// The diary ends today, today's training is still to come.
const pad = (n) => String(n).padStart(2, '0')
const now = new Date()
const today = [now.getFullYear(), pad(now.getMonth() + 1), pad(now.getDate())].join('-')
const later = (date, by) => new Date(Date.parse(date) + by * 86400000).toISOString().slice(0, 10)
const gap = (Date.parse(today) - Date.parse(madeOn)) / 86400000
const entries = years(YEARS)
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
    .split(/\r?\n/)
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
    new Promise((done, fail) => {
      if (test()) return done()
      setTimeout(() => fail(Error('Nothing came in 30 seconds.')), 30000)
      const watch = new MutationObserver(() => {
        if (!test()) return
        watch.disconnect()
        done()
      })
      const all = { childList: true, subtree: true, attributes: true, characterData: true }
      watch.observe(document, all)
    })
  const long = []
  // Frames that the page could not draw while things move, at 60 a second.
  const frames = (time, step = () => {}) =>
    new Promise((done) => {
      let last = performance.now(),
        lost = 0
      const end = last + time
      const next = (now) => {
        lost += Math.max(0, Math.round((now - last) / (1000 / 60)) - 1)
        last = now
        if (now > end) return done(lost)
        step()
        requestAnimationFrame(next)
      }
      requestAnimationFrame(next)
    })
  globalThis.type = (field, text) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(field, text)
    field.dispatchEvent(new Event('input', { bubbles: true }))
  }
  globalThis.tap = async (find, ready) => {
    const from = performance.now()
    find().click()
    await until(ready)
    const ms = (await drawn()) - from
    const lost = await frames(600)
    const tasks = long.filter((e) => e.startTime + e.duration > from).map((e) => e.duration)
    return { ms, longest: Math.max(0, ...tasks), lost }
  }
  // Down the page and back like a finger does it.
  globalThis.scroll = async () => {
    const from = performance.now()
    let way = 40
    const lost = await frames(2000, () => {
      if (scrollY + innerHeight >= document.documentElement.scrollHeight - 1) way = -40
      scrollBy(0, way)
    })
    const tasks = long.filter((e) => e.startTime + e.duration > from).map((e) => e.duration)
    scrollTo(0, 0)
    return { ms: document.documentElement.scrollHeight, longest: Math.max(0, ...tasks), lost }
  }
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
    const { ms } = title()
      ? await tap(() => document.querySelectorAll('nav button')[2], some('.food-keys'))
      : await tap(() => button(/демо|demo/i), title)
    return { text, tap: text + ms, blocked: duration, longest: max, ...bytes }
  })
}

// From the tap until the thing is drawn: what to press and what has to be there.
const nav = (n) => `() => document.querySelectorAll('nav button')[${n}]`
const some = (selector) => `() => document.querySelector(${JSON.stringify(selector)})`
const close = [
  some('dialog .modal-heading > button:last-child'),
  `() => !document.querySelector('dialog')`,
]
// Pages that share a button of the menu are switched at the top of their section.
const inside = (n) => `() => document.querySelectorAll('.page-head .tabs button')[${n}]`
// Not a tap but a letter typed into a field.
const letter = (field, text = 'ку') =>
  `() => ({ click: () => type(document.querySelector('${field}'), '${text}') })`
const taps = [
  ['Тренировки', nav(1), some('.page-plan .card, .page-gym .card')],
  ['Упражнения', inside(1), some('.page-gym .muscles')],
  ['Буква в упражнениях', letter('.library input', 'жим'), some('.library .poses .pose')],
  ['Стереть букву', letter('.library input', ''), some('.library .pose-row')],
  ['Прокрутка упражнений'],
  ['Еда', nav(2), some('.food-keys')],
  ['Прокрутка еды'],
  ['Прогресс', nav(3), some('.page-body .card')],
  [
    'Вес за год',
    some('.shape-weight .tabs button:nth-child(3)'),
    some('.shape-weight .tabs button:nth-child(3)[aria-pressed=true]'),
  ],
  ['Графики', inside(1), some('.page-progress .card')],
  ['Прокрутка графиков'],
  ['День', nav(0), some('.page-day .session')],
  ['Прокрутка дня'],
  ['Календарь', some('button.date'), some('dialog .month-head')],
  ['Закрыть календарь', ...close],
  ['Помощник', some('.actions button:nth-of-type(2)'), some('dialog .helper-tiles')],
  ['Закрыть помощника', ...close],
  ['День: добавить', some('.actions button'), some('dialog .add-menu')],
  ['Поиск еды', some('.add-meal'), some('dialog .shelf-foods button')],
  [
    'Буква в поиске еды',
    letter('dialog .shelf-find input'),
    `() => document.querySelector('dialog .shelf-find input').value === 'ку'`,
  ],
  ['Стереть букву еды', letter('dialog .shelf-find input', ''), some('dialog .shelf-foods button')],
  ['Продукт на тарелку', some('dialog .shelf-foods button'), some('dialog .builder-rows li')],
  ['Сохранить еду', some('dialog button[type=submit]'), `() => !document.querySelector('dialog')`],
  ['Открыть упражнение', some('.session .primary'), some('dialog .lift .done')],
  ['Записать подход', some('.lift .done'), some('.lift .tick[aria-pressed=true]')],
]

async function visit(url, dir, { lang, used } = {}) {
  for (const session of sessions) session.destroy()
  const context = await (WEBKIT ? webkit : chromium).launchPersistentContext(dir, {
    ...devices[WEBKIT ? 'iPhone 13' : 'Pixel 7'],
    ...(!WEBKIT && {
      executablePath: process.env.CHROMIUM_PATH || undefined,
      args: ['--ignore-certificate-errors'],
    }),
    ignoreHTTPSErrors: true,
    locale: 'ru-RU',
  })
  // An open browser would keep its folder.
  try {
    return await look(context, url, lang, used)
  } finally {
    await context.close()
  }
}
async function look(context, url, lang, used) {
  const page = context.pages()[0] ?? (await context.newPage())
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const cdp = WEBKIT ? null : await context.newCDPSession(page)
  await cdp?.send('Emulation.setCPUThrottlingRate', { rate: CPU })
  await cdp?.send('Performance.enable')
  const spent = async (name) =>
    cdp && (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === name).value * 1000
  await page.addInitScript(observe)
  await page.goto(url, { waitUntil: 'commit' })
  const result = await page.evaluate(() => globalThis.opened)
  result.script = await spent('ScriptDuration')
  if (used) {
    // Everything that loads quietly after the first screen has come.
    await page.waitForLoadState('networkidle')
    await sleep(3000)
    for (const [name, find, ready] of taps) {
      const run = find ? `tap(${find}, ${ready})` : 'scroll()'
      const { ms, longest, lost } = await page.evaluate(run).catch((e) => {
        throw Error(name + ': ' + e.message)
      })
      Object.assign(result, { [name]: ms, [name + ', задача']: longest, [name + ', кадры']: lost })
      await sleep(400)
    }
  }
  await page.evaluate(async (lang) => {
    await navigator.serviceWorker.ready
    if (lang) localStorage.setItem('gymd-lang', JSON.stringify(lang))
  }, lang)
  await sleep(500)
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
      note(name, 'Первый вход, свой дневник', await visit(url, dir, { used: true }))
      note(name, 'Второй вход', await visit(url, dir, { used: true, lang: 'kk' }))
      note(name, 'Второй вход, казахский', await visit(url, dir, { lang: 'ru' }))
      turn(1)
      note(name, 'Первый вход после обновления сайта', await visit(url, dir))
      turn(0)
      for (const old of [dir, dir + '-guest']) rmSync(old, { recursive: true, force: true })
      console.error(`run ${run + 1} of ${RUNS}, ${name}`)
    }
  for (const [, { server }] of sites) server.close()
  console.log(
    `${WEBKIT ? 'WebKit' : `processor ${CPU} times slower`}, ${TRIP} ms, 1.6 Mbit/s, diary of ${YEARS} years, ${RUNS} runs: median (least–most)`,
  )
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
  rmSync(work, { recursive: true, force: true, maxRetries: 5 })
}
process.exit()
