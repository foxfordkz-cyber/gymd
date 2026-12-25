import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { keepLast } from '../tools/keepLast.mjs'

test('the files of the last three deploys stay beside the new ones', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'gymd-deploy-'))
  t.after(() => rmSync(root, { recursive: true }))
  const [dist, store] = [join(root, 'dist'), join(root, 'store')]
  const build = (name) => {
    rmSync(dist, { recursive: true, force: true })
    mkdirSync(join(dist, 'assets'), { recursive: true })
    for (const file of [`index-${name}.js`, `food-${name}.js`, `index-${name}.css`, 'onest.woff2'])
      writeFileSync(join(dist, 'assets', file), name)
    keepLast(dist, store)
    return readdirSync(join(dist, 'assets')).filter((file) => file.endsWith('.css'))
  }
  assert.deepEqual(build('a'), ['index-a.css'])
  assert.deepEqual(build('b'), ['index-a.css', 'index-b.css'])
  assert.deepEqual(build('b'), ['index-a.css', 'index-b.css'])
  assert.deepEqual(build('c'), ['index-a.css', 'index-b.css', 'index-c.css'])
  assert.deepEqual(build('d'), ['index-a.css', 'index-b.css', 'index-c.css', 'index-d.css'])
  assert.deepEqual(build('e'), ['index-b.css', 'index-c.css', 'index-d.css', 'index-e.css'])
  assert.equal(readFileSync(join(dist, 'assets', 'index-b.js'), 'utf8'), 'b')
  // The screens that an open page asks for later.
  assert.equal(readFileSync(join(dist, 'assets', 'food-b.js'), 'utf8'), 'b')
})
