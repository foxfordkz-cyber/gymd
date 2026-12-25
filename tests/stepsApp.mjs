import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { runInNewContext } from 'node:vm'
import { transformSync } from 'rolldown/utils'
import worker from '../server/index.js'
import { STEPS_APP, signedBy } from '../server/steps.js'

registerHooks({
  resolve(spec, ctx, next) {
    if (spec.startsWith('./') && !/\.\w+$/.test(spec))
      spec += existsSync(new URL(spec + '.js', ctx.parentURL)) ? '.js' : '.jsx'
    return next(spec, ctx)
  },
  load(url, ctx, next) {
    if (url.endsWith('.css')) return { shortCircuit: true, format: 'module', source: '' }
    if (!url.endsWith('.jsx')) return next(url, ctx)
    const { code } = transformSync(url, readFileSync(new URL(url), 'utf8'), {
      define: { 'import.meta.env.PROD': 'false' },
    })
    return { shortCircuit: true, format: 'module', source: code }
  },
})
const { appLink } = await import('../src/Steps.jsx')

const site = 'https://gymd.example'
const key = 'gymd_steps_' + '0123456789abcdef'.repeat(4)
const print = Array.from({ length: 32 }, (_, i) => i.toString(16).padStart(2, '0').toUpperCase()).join(
  ':',
)
const ASSETS = { fetch: () => new Response('static', { status: 404 }) }
const ask = (env, path = '/.well-known/assetlinks.json') =>
  worker.fetch(new Request(site + path), { ASSETS, ...env })

test('assetlinks.json names the app and the certificate of this installation', async () => {
  const response = await ask({ STEPS_APP_FINGERPRINT: print })
  assert.equal(response.status, 200)
  // Android takes no other type and follows no redirect.
  assert.match(response.headers.get('Content-Type'), /^application\/json\b/)
  assert.deepEqual(await response.json(), [
    {
      relation: ['delegate_permission/common.handle_all_urls'],
      target: {
        namespace: 'android_app',
        package_name: STEPS_APP,
        sha256_cert_fingerprints: [print],
      },
    },
  ])
})

test('keytool and apksigner write the fingerprint differently, both are understood', () => {
  const plain = print.replaceAll(':', '').toLowerCase()
  for (const written of [print, plain, ` ${plain}\r\n`, '\uFEFF' + print])
    assert.equal(signedBy({ STEPS_APP_FINGERPRINT: written }), print)
})

test('without a whole fingerprint no app is named and the site offers none', async () => {
  for (const broken of [undefined, '', 'AA:BB', print + ':00', 'SHA256: ' + print]) {
    const env = { STEPS_APP_FINGERPRINT: broken }
    assert.equal(signedBy(env), null)
    assert.equal((await ask(env)).status, 404)
  }
  // Everything else still comes from the files of the site.
  assert.equal(await (await ask({ STEPS_APP_FINGERPRINT: print }, '/steps-app')).text(), 'static')
})

// The way android.content.Intent.parseUri reads an address: what stands before the last # is the data.
function android(uri) {
  const cut = uri.lastIndexOf('#')
  assert.ok(uri.startsWith('intent:') && uri.startsWith('#Intent;', cut) && uri.endsWith(';end'))
  const fields = Object.fromEntries(
    uri
      .slice(cut + '#Intent;'.length, -';end'.length)
      .split(';')
      .map((field) => [field.split('=')[0], decodeURIComponent(field.slice(field.indexOf('=') + 1))]),
  )
  return { ...fields, data: fields.scheme + uri.slice('intent'.length, cut) }
}

test('the key goes to one package, and without the app to our own page', () => {
  assert.deepEqual(android(appLink(site, key)), {
    data: `${site}/steps-app#key=${key}`,
    scheme: 'https',
    package: STEPS_APP,
    'S.browser_fallback_url': `${site}/steps-app#key=${key}`,
  })
})

function open({ hash = '', kept = new Map(), language = 'ru-RU', chosen = null } = {}) {
  const events = {}
  const button = { href: '/' }
  const page = { lang: 'ru', dataset: {} }
  const location = { hash, origin: site, pathname: '/steps-app' }
  runInNewContext(readFileSync('public/steps-app.js', 'utf8'), {
    navigator: { language },
    location,
    history: { replaceState: () => (location.hash = '') },
    document: { documentElement: page, getElementById: () => button },
    localStorage: { getItem: () => chosen },
    sessionStorage: { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) },
    addEventListener: (name, run) => (events[name] = run),
  })
  events.DOMContentLoaded?.()
  return { button, page, location, kept, events }
}

test('the page takes the key out of the address and offers the same link as Gymd', () => {
  const first = open({ hash: '#key=' + key })
  assert.equal(first.location.hash, '')
  assert.equal(first.button.href, appLink(site, key))
  // Android may close the page while the app is being installed.
  const again = open({ kept: first.kept })
  assert.equal(again.button.href, appLink(site, key))
  assert.ok(!('missing' in again.page.dataset))
  // The browser found no app and came back with the same address.
  again.location.hash = '#key=' + key
  again.events.hashchange()
  assert.equal(again.location.hash, '')
  assert.ok('missing' in again.page.dataset)
})

test('the page ignores everything that is not a key', () => {
  for (const hash of ['', '#key=', '#key=gymd_steps_12', `#key=${key}0`, `#key=${key};package=evil`]) {
    const { page, button, location } = open({ hash })
    assert.ok(!('key' in page.dataset))
    assert.equal(button.href, '/')
    assert.equal(location.hash, '')
  }
})

test('the page speaks the language that was chosen in Gymd, then the one of the phone', () => {
  assert.equal(open().page.lang, 'ru')
  assert.equal(open({ language: 'kk-KZ' }).page.lang, 'kk')
  assert.equal(open({ language: 'kk-KZ', chosen: '"ru"' }).page.lang, 'ru')
  assert.equal(open({ chosen: '"kk"' }).page.lang, 'kk')
})

test('the site, the page, the Worker and the app use one package name', () => {
  for (const file of ['src/Steps.jsx', 'public/steps-app.js', 'android/app/build.gradle.kts'])
    assert.ok(readFileSync(file, 'utf8').includes(STEPS_APP), file)
})
