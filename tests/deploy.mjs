// `npm run deploy` without Cloudflare: the order of the steps, and one run with the local database of wrangler.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { Stop, deploy, missing, onlyAdds } from '../tools/deploy.mjs'

const file = (name) => fileURLToPath(new URL('../' + name, import.meta.url))
const schema = readFileSync(file('schema.sql'), 'utf8')
const tables = [...schema.matchAll(/CREATE TABLE IF NOT EXISTS (\w+) \([^;]*\);/g)].map(([sql]) =>
  sql.replace('IF NOT EXISTS ', '').replace(';', ''),
)

// The database answers with `there`, the step that contains `fails` breaks.
function rehearse({ fails = 'nothing', there = tables, sql = schema, local } = {}) {
  const steps = []
  const run = (program, args) => {
    const step = [program.split('/').at(-1), ...args].join(' ')
    steps.push(step)
    if (step.includes(fails)) throw new Stop('Stopped')
    return args.includes('--json') ? JSON.stringify([{ results: there.map((sql) => ({ sql })) }]) : ''
  }
  let error = null
  try {
    deploy({ run, schema: sql, local, say: () => {} })
  } catch (e) {
    error = e
  }
  return { steps, error }
}
const uploads = (steps) => steps.filter((step) => /wrangler\.js deploy/.test(step))

test('first the tables of the live database, then the code', () => {
  const { steps, error } = rehearse()
  assert.equal(error, null)
  assert.deepEqual(steps, [
    'vite.js build',
    'keepLast.mjs',
    'wrangler.js d1 execute gymd-diary --remote --yes --file=schema.sql',
    steps[3],
    'wrangler.js deploy',
  ])
  assert.match(steps[3], /^wrangler\.js d1 execute gymd-diary --remote --json --command SELECT sql FROM/)
})

test('a step that fails stops everything after it', () => {
  for (const [fails, done] of [
    ['vite.js', 1],
    ['--file=schema.sql', 3],
    ['--json', 4],
  ]) {
    const { steps, error } = rehearse({ fails })
    assert.ok(error instanceof Stop)
    assert.equal(steps.length, done, fails)
    assert.deepEqual(uploads(steps), [])
  }
})

test('schema.sql only adds, and a column that did not arrive keeps the code back', () => {
  assert.deepEqual(onlyAdds(schema), [])
  for (const bad of [
    'DROP TABLE users;',
    'DELETE FROM entries;',
    'ALTER TABLE users ADD COLUMN age INTEGER;',
    'CREATE TABLE users (id TEXT);',
    "UPDATE users SET goals='{}';",
  ]) {
    const { steps, error } = rehearse({ sql: schema + '\n' + bad })
    assert.ok(error instanceof Stop, bad)
    assert.deepEqual(steps, [])
  }
  // A new table was not made, and an old one has got a new column in the file only.
  assert.deepEqual(missing(schema, tables.slice(1)), ['users'])
  const sql = schema.replace('  ml INTEGER NOT NULL,', '  ml INTEGER NOT NULL,\n  cups INTEGER,')
  assert.notEqual(sql, schema)
  const { steps, error } = rehearse({ sql })
  assert.match(error.message, /water\.cups/)
  assert.deepEqual(uploads(steps), [])
})

test('--local never names the live database and uploads nothing', () => {
  const { steps } = rehearse({ local: true })
  assert.doesNotMatch(steps.join('\n'), /--remote|keepLast/)
  assert.deepEqual(uploads(steps), ['wrangler.js deploy --dry-run'])
})

test('new tables reach an old local database and its records stay', { timeout: 120000 }, (t) => {
  const state = mkdtempSync(join(tmpdir(), 'gymd-deploy-'))
  t.after(() => rmSync(state, { recursive: true, force: true, maxRetries: 5 }))
  const node = (...args) =>
    spawnSync(process.execPath, args, {
      cwd: file(''),
      encoding: 'utf8',
      env: { ...process.env, WRANGLER_SEND_METRICS: 'false' },
    })
  const config = 'wrangler.example.jsonc'
  const execute = (command) => {
    const args = ['d1', 'execute', 'gymd-diary', '--local', '--json', '--config', config]
    const done = node(
      file('node_modules/wrangler/bin/wrangler.js'),
      ...[...args, '--persist-to', state, '--command', command],
    )
    assert.equal(done.status, 0, done.stdout + done.stderr)
    return JSON.parse(done.stdout.slice(done.stdout.indexOf('['))).at(-1).results
  }
  // A database from the days before water was counted.
  const [users] = tables
  execute(`${users}; INSERT INTO users VALUES ('a','anna','Анна',0,'s','h','{}',1)`)
  const done = node('tools/deploy.mjs', '--local', '--config', config, '--persist-to', state)
  assert.equal(done.status, 0, done.stdout + done.stderr)
  assert.match(done.stdout, /The live site was not touched/)
  const names = execute("SELECT name FROM sqlite_master WHERE type='table'").map(({ name }) => name)
  for (const sql of tables) assert.ok(names.includes(/CREATE TABLE (\w+)/.exec(sql)[1]), sql)
  assert.deepEqual(execute('SELECT id,username FROM users'), [{ id: 'a', username: 'anna' }])
})
