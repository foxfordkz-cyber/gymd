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

// BUDGET
test('the first part of the site stays small', () => {
  const size = weigh(first)
  assert.ok(size < 195, `${size.toFixed(1)} KB. Load what is rarely used from src/later.jsx`)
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
