import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { build } from 'vite'

const { output } = await build({
  root: fileURLToPath(new URL('..', import.meta.url)),
  logLevel: 'silent',
  build: { write: false },
})
const scripts = new Map(output.filter((f) => f.type === 'chunk').map((f) => [f.fileName, f]))

// Everything the page needs before it can draw: the entry and whatever it imports.
const first = new Set()
function need(name) {
  if (first.has(name)) return
  first.add(name)
  scripts.get(name).imports.forEach(need)
}
need([...scripts.values()].find((f) => f.isEntry).fileName)
const weigh = (names) =>
  [...names].reduce((sum, name) => sum + gzipSync(scripts.get(name).code).length, 0) / 1024

// With slow mobile internet (1.6 Mbit/s) every 20 KB are a tenth of a second of an empty page. 220 KB take
// 1.1 s, and with the connection and the start of the app a slow phone shows the login after two and a
// half seconds and the diary after three, `node tools/speed.mjs dist` measures it. The whole site in one
// file was 323 KB, after the split 210 KB were left, 66 of them React. The rest up to the limit is room
// for the next features. A drawing or a rare screen goes through src/later.jsx instead.
const LIMIT = 220
test('the first part of the site stays small', (t) => {
  const size = weigh(first)
  t.diagnostic(`${size.toFixed(1)} KB of ${LIMIT}`)
  assert.ok(size < LIMIT, `${size.toFixed(1)} KB of ${LIMIT}. Rare screens belong into src/later.jsx`)
})

const { source } = output.find((f) => f.fileName === 'sw.js')
const [stored, later] = ['FILES', 'LATER'].map((name) =>
  JSON.parse(new RegExp(`^const ${name} = (.*)$`, 'm').exec(source)[1]),
)
test('the worker stores every script and every style, so all screens open offline', () => {
  for (const { fileName } of output)
    if (/\.(js|css)$/.test(fileName) && fileName !== 'sw.js' && !later.includes('/' + fileName))
      assert.ok(stored.includes('/' + fileName), fileName)
  assert.ok(scripts.size > first.size)
  // The styles are one file: a screen that comes later must not change what is already drawn.
  assert.equal(output.filter((f) => f.fileName.endsWith('.css')).length, 1)
})

test('only the coaching cards wait for the first person who needs them', (t) => {
  const cards = [...scripts.values()].filter((f) => f.moduleIds.some((id) => /[\\/]cards[\\/]/.test(id)))
  assert.deepEqual(later.toSorted(), cards.map(({ fileName }) => '/' + fileName).toSorted())
  // Nothing else is in these files: a screen in them would not open without a network.
  for (const { moduleIds, fileName } of cards) {
    assert.ok(!first.has(fileName) && !stored.includes('/' + fileName), fileName)
    for (const id of moduleIds)
      assert.match(id, /[\\/]src[\\/](cards[\\/][^\\/]+\.json|cardFiles\.js)|rolldown/)
  }
  const names = cards.map(({ fileName }) => fileName)
  t.diagnostic(`the cards: ${weigh(names).toFixed(1)} KB`)
  t.diagnostic(
    `all other scripts: ${weigh([...scripts.keys()].filter((n) => !names.includes(n))).toFixed(1)} KB`,
  )
  // What the authors keep about a source stays in the repository.
  for (const name of names) assert.doesNotMatch(scripts.get(name).code, /"?opened"?:/)
})
