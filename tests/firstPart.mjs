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

test('the worker stores every script and every style, so all screens open offline', () => {
  const { source } = output.find((f) => f.fileName === 'sw.js')
  const stored = JSON.parse(/^const FILES = (.*)$/m.exec(source)[1])
  for (const { fileName } of output)
    if (/\.(js|css)$/.test(fileName) && fileName !== 'sw.js')
      assert.ok(stored.includes('/' + fileName), fileName)
  assert.ok(scripts.size > first.size)
  // The styles are one file: a screen that comes later must not change what is already drawn.
  assert.equal(output.filter((f) => f.fileName.endsWith('.css')).length, 1)
})
