// The way back of the diary, with two made-up people. Nothing here can reach the live database: the last
// test runs wrangler with --local in a folder of its own, all others do without wrangler.
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { deleted, makeCopy, refusal, revived, shorten } from '../tools/backup.mjs'
import { diaryOf, people } from './made-up/eightWeeks.mjs'

const file = (path) => fileURLToPath(new URL('../' + path, import.meta.url))
const schema = readFileSync(file('schema.sql'), 'utf8').replaceAll('\r\n', '\n')
// The schema has only ever got new tables. This is how it was before three of them.
const older = schema
  .replace(/CREATE TABLE IF NOT EXISTS (feelings|devices|ai_costs) \([^]*?\n\);\n/g, '')
  .replace(/CREATE INDEX .* ON devices.*\n/, '')

const quote = (value) => (typeof value === 'number' ? value : `'${String(value).replaceAll("'", "''")}'`)
const insert = (table, row) =>
  `INSERT INTO ${table} (${Object.keys(row)}) VALUES (${Object.values(row).map(quote)});`
// Words that break a careless copy. They stand only inside JSON, as in the diary: the export of D1 confuses a
// real line break with a written \\n when both are in one plain text.
const nasty = `Каша "как у мамы"; DROP TABLE users; -- it's 100 % \\n /* 🏋️ */\nқазақша`

function fill(sql = schema) {
  const rows = [sql]
  const add = (table, row) => sql.includes(`EXISTS ${table} `) && rows.push(insert(table, row))
  for (const [n, person] of [people.good, people.losing].entries()) {
    const owner = ['anna', 'bolat'][n]
    const goals = JSON.stringify({ ...person.goals, goal: nasty })
    add('users', {
      id: owner,
      username: owner,
      name: "O'" + owner,
      admin: 1 - n,
      salt: 's',
      password_hash: 'h',
      goals,
      created: 1734567890123,
    })
    add('sessions', { hash: 'session-' + owner, owner, expires: 1 })
    add('devices', {
      id: 'phone-' + owner,
      owner,
      session: 'session-' + owner,
      endpoint: 'https://push.test/' + n,
      site: 'https://gymd.test',
      lang: 'kk',
      zone: 'Asia/Almaty',
      created: 1,
    })
    add('step_keys', {
      id: 'key-' + owner,
      owner,
      hash: 'key-' + owner,
      name: "мой;\n'телефон'",
      created: 1,
    })
    for (const { id, type, date, ...data } of diaryOf(person)) {
      const text = JSON.stringify(data)
      if (type === 'steps')
        add('steps', { owner, date, count: data.count, source: 'manual', updated: 1 })
      else if (type === 'feeling') add('feelings', { owner, date, data: text })
      else add('entries', { id, owner, date, type, data: text, created: 1734567890123 })
      if (type === 'sleep') add('water', { owner, date, ml: 1750 })
      if (type === 'sleep')
        add('ai_costs', { owner, date, asked: 1, input: 2, cached: 0, output: 3, cost: 4 })
    }
    add('entries', {
      id: 'nasty-' + owner,
      owner,
      date: '2026-12-20',
      type: 'tasks',
      data: JSON.stringify({ name: nasty }),
      created: 1,
    })
    add('plans', { owner, request_id: 'r', hash: 'h', attempt: 'nasty-' + owner })
  }
  add('shares', { owner: 'anna', viewer: 'bolat', types: '["meals"]' })
  add('invites', { hash: 'i', expires: 1 })
  add('request_limits', { bucket: 'b', count: 1, expires: 1 })
  add('ai_usage', { bucket: 'b', count: 1, expires: 1 })
  add('settings', { name: 'anthropic_key', value: 'sealed' })
  return rows.join('\n')
}

function load(sql) {
  const db = new DatabaseSync(':memory:')
  db.exec(sql)
  return db
}
// Every row of every table, with the type of every value.
function rowsOf(db) {
  const tables = db
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT GLOB '_cf_*' ORDER BY name")
    .all()
  return Object.fromEntries(
    tables.map(({ name }) => [
      name,
      db
        .prepare(`SELECT * FROM ${name}`)
        .all()
        .map((r) => JSON.stringify(r))
        .sort(),
    ]),
  )
}

const folder = (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'gymd-backup-test-'))
  t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }))
  return dir
}

// Stands for wrangler: `live` is the diary, every other place is an empty database.
function d1(live, dump = live) {
  const places = new Map([['live', load(live)]])
  const calls = []
  const run = (args) => {
    calls.push(args)
    const option = (key) => args[args.indexOf(key) + 1]
    if (args[1] === 'export') return writeFileSync(option('--output'), dump)
    const at = args.includes('--persist-to') ? option('--persist-to') : 'live'
    if (!places.has(at)) places.set(at, load(''))
    const db = places.get(at)
    if (args.includes('--file')) return db.exec(readFileSync(option('--file'), 'utf8'))
    return JSON.stringify(
      option('--command')
        .split(';')
        .map((q) => ({ results: db.prepare(q).all() })),
    )
  }
  return { run, calls }
}

test('a copy never goes into a repository or a cloud', (t) => {
  const dir = folder(t)
  const at = (...path) => {
    mkdirSync(join(dir, ...path), { recursive: true })
    return join(dir, ...path)
  }
  assert.equal(refusal(join(dir, 'gymd-copies', 'new'), {}), null)
  assert.match(refusal(file('copies'), {}), /репозиторий/)
  at('project', '.git')
  assert.match(refusal(join(dir, 'project', 'a', 'b'), {}), /репозиторий/)
  symlinkSync(join(dir, 'project'), join(dir, 'link'), 'junction')
  assert.match(refusal(join(dir, 'link', 'copies'), {}), /репозиторий/)

  for (const cloud of [
    'OneDrive',
    'OneDrive - Work',
    'Google Drive',
    'Мой диск',
    'Dropbox',
    'iCloudDrive',
    'YandexDisk',
  ])
    assert.match(refusal(join(dir, cloud, 'copies'), {}), /облако/, cloud)
  assert.match(refusal(join(at('files'), 'copies'), { OneDrive: join(dir, 'files') }), /облако/)
  assert.equal(refusal(join(dir, 'files-2'), { OneDrive: join(dir, 'files') }), null)
  at('synced', '.stfolder')
  assert.match(refusal(join(dir, 'synced', 'copies'), {}), /облако/)
  assert.throws(() => makeCopy(join(dir, 'Dropbox'), d1(fill())), /Сюда копию класть нельзя/)
  assert.ok(!existsSync(join(dir, 'Dropbox')))
})

test('the live diary is only read', (t) => {
  const live = d1(fill())
  makeCopy(folder(t), { remote: true, run: live.run })
  const remote = live.calls.filter((args) => args.includes('--remote'))
  assert.equal(remote.length, 2)
  assert.equal(remote[0][1], 'export')
  assert.match(remote[1].at(-1), /^SELECT [^;]*; SELECT [^;]*$/)
  for (const args of live.calls) assert.ok(args.includes('--remote') !== args.includes('--local'))
})

test('the last 14 copies stay, and an emptied diary pushes none of them out', (t) => {
  const dir = folder(t)
  for (let n = 10; n < 30; n++) writeFileSync(join(dir, `gymd-2025-01-${n}-120000.sql`), 'old')
  writeFileSync(join(dir, 'notes.sql'), 'not a copy')
  mkdirSync(join(dir, '.check-left'))
  const full = makeCopy(dir, d1(fill()))
  assert.deepEqual([full.gone, full.shrunk], [7, false])
  assert.equal(readdirSync(dir).length, 14 + 1)
  assert.ok(existsSync(join(dir, 'notes.sql')) && existsSync(join(dir, 'gymd-2025-01-17-120000.sql')))

  // The names of the copies carry the second, so the empty one needs a later name than the full one.
  const empty = makeCopy(dir, { ...d1(schema), now: new Date(Date.now() + 5000) })
  assert.deepEqual([empty.gone, empty.shrunk], [0, true])
  const next = makeCopy(dir, { ...d1(schema), now: new Date(Date.now() + 86400000) })
  assert.deepEqual([next.gone, next.shrunk], [0, true])
  assert.ok(existsSync(full.file))
})

test('a copy that is not whole is refused', (t) => {
  const dir = folder(t)
  const sql = fill()
  const refused = (dump, why) => {
    assert.throws(() => makeCopy(dir, d1(sql, dump)), why)
    assert.deepEqual(
      readdirSync(dir).filter((f) => !f.endsWith('.part')),
      [],
    )
  }
  refused(sql.replace(/\nINSERT INTO water .*/, ''), /не совпала с дневником: water/)
  refused(
    sql.replace(/INSERT INTO settings .*/, 'DROP TABLE settings;'),
    /не совпала с дневником: settings/,
  )
  refused(sql.slice(0, sql.lastIndexOf("'")), /повреждён/)
  refused(sql.slice(0, sql.lastIndexOf('INSERT')), /не совпала с дневником: settings/)
  refused('', /ни одной таблицы/)
})

test('a copy of an older schema fits the site of today, one without a column does not', (t) => {
  const { rows } = makeCopy(folder(t), d1(fill(older)))
  assert.ok(rows.entries > 500 && !('feelings' in rows))
  const without = schema.replace("  source TEXT NOT NULL CHECK (source IN ('manual','device')),\n", '')
  assert.notEqual(without, schema)
  assert.throws(() => makeCopy(folder(t), d1(without)), /нет в копии и в schema\.sql: steps\.source/)
})

test('a row longer than a statement of D1 comes back as it was', () => {
  const goals = JSON.stringify({ goal: "It's\n\\n 🏋 қ".repeat(12000) })
  const sql = `${schema}\n${insert('users', { id: 'u', username: 'u', name: 'n', salt: 's', password_hash: 'h', goals, created: 1 })}`
  assert.ok(Buffer.byteLength(goals) > 200_000)
  const short = shorten(sql)
  assert.ok(short.split('\n').every((line) => Buffer.byteLength(line) < 100_000))
  assert.deepEqual(rowsOf(load(short)), rowsOf(load(sql)))
  const usual = fill()
  assert.equal(shorten(usual), usual)
})

test('deleted records come back, newer ones stay', () => {
  const old = fill()
  const db = load(old)
  const day = '2026-12-16'
  const before = rowsOf(db)
  db.exec(`DELETE FROM entries WHERE date='${day}'; DELETE FROM water WHERE date>='${day}';
    DELETE FROM entries WHERE date='2026-12-01';
    ${insert('entries', { id: 'new', owner: 'anna', date: day, type: 'weight', data: '{"kg":70}', created: 2 })}
    ${insert('entries', { id: 'later', owner: 'bolat', date: '2026-12-24', type: 'meals', data: '{}', created: 2 })}
    UPDATE users SET goals='{}' WHERE username='anna'`)
  const dump = (db) => {
    const damaged = Object.entries(rowsOf(db))
      .flatMap(([table, rows]) => rows.map((row) => insert(table, JSON.parse(row))))
      .sort(
        (a, b) =>
          /INTO (users|sessions)/.test(b) - /INTO (users|sessions)/.test(a) ||
          /INTO users/.test(b) - /INTO users/.test(a),
      )
    return [schema, ...damaged].join('\n')
  }
  const now = dump(db)

  const back = deleted(old, now, { day, login: 'anna' })
  assert.equal(back.rows.water, 2)
  assert.equal(back.rows.goals, 1)
  db.exec(back.sql)
  db.exec(back.sql)
  const after = rowsOf(db)
  const of = (rows, date) => rows.entries.filter((row) => JSON.parse(row).date === date)
  // The weight that was written anew wins over the deleted one.
  assert.deepEqual(
    of(after, day).filter((row) => !/"type":"weight"/.test(row)),
    of(before, day).filter((row) => !/"type":"weight"/.test(row)),
  )
  assert.equal(of(after, day).filter((row) => /"owner":"anna".*"weight"/.test(row)).length, 1)
  assert.ok(after.entries.some((row) => row.includes('"later"')))
  assert.equal(of(after, '2026-12-01').length, 0)
  assert.deepEqual(after.users, before.users)

  // An account that was deleted since does not come back with its records.
  db.exec("DELETE FROM users WHERE id='bolat'")
  const without = deleted(old, dump(db))
  assert.ok(without.sql.includes("'anna'") && !without.sql.includes('bolat'))

  assert.equal(deleted(old, old).sql, '')
  assert.throws(() => deleted(old, fill(older)), /нет таблицы ai_costs/)
  assert.throws(() => deleted(old, old, { login: 'nobody' }), /логина нет/)
})

// The tables of the pet and of #98 come without a change of the tool. A made-up schema stands for them.
const later = `${schema}
CREATE TABLE pets (id TEXT PRIMARY KEY, name TEXT NOT NULL);
CREATE TABLE pet_care (pet TEXT NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
  owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, date TEXT NOT NULL, count INTEGER NOT NULL,
  PRIMARY KEY (pet, owner, date));
CREATE TABLE share_asks (owner TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE);`
test('a table that the tool has never heard of is copied, counted and given back', (t) => {
  const care = (pet) => insert('pet_care', { pet, owner: 'anna', date: '2026-12-20', count: 3 })
  const pets = ['one', 'two'].map((id) => insert('pets', { id, name: id }) + '\n' + care(id))
  const old = [fill(later), ...pets, insert('share_asks', { owner: 'bolat' })].join('\n')
  const { rows } = makeCopy(folder(t), d1(old))
  assert.deepEqual([rows.pets, rows.pet_care, rows.share_asks], [2, 2, 1])
  assert.throws(() => makeCopy(folder(t), d1(old, old.replace(care('two'), ''))), /дневником: pet_care/)
  // The second pet is gone with its care, only the first can have it back.
  const now = [fill(later), insert('pets', { id: 'one', name: 'one' })].join('\n')
  const back = deleted(old, now, { day: '2026-12-20' })
  assert.equal(back.rows.pet_care, 1)
  assert.match(back.sql, /INTO "pet_care" .*'one'/)
})

test('an account that was deleted before a restore is found and deleted again', () => {
  const db = load(fill())
  db.exec(`${insert('invites', { hash: 'reset:bolat:x', expires: 1 })}
    ${insert('ai_usage', { bucket: 'day:user:bolat:2026', count: 1, expires: 1 })}`)
  // Before the restore bolat was gone.
  const before = `${schema}\n${insert('users', { id: 'anna', username: 'anna', name: 'a', salt: 's', password_hash: 'h', created: 1 })}`
  const { rows, sql } = revived(fill(), before)
  assert.equal(rows.users, 1)
  assert.doesNotMatch(sql, /anna/)
  db.exec(sql)
  assert.doesNotMatch(JSON.stringify(Object.values(rowsOf(db)).flat()), /bolat/)
  assert.equal(revived(before, before).sql, '')
  // After an accident everybody is missing. That is no reason to delete everybody.
  assert.throws(() => revived(fill(), schema), /нет ни одного человека/)
})

// The same way as in docs/backup.md, with the D1 of wrangler.
test('the whole way back with wrangler', { timeout: 300_000 }, (t) => {
  const dir = folder(t)
  const base = (name) => {
    mkdirSync(join(dir, name))
    const config = join(dir, name, 'wrangler.jsonc')
    const d1_databases = [{ binding: 'DB', database_name: 'gymd-diary', database_id: name }]
    writeFileSync(
      config,
      JSON.stringify({ name: 'made-up', compatibility_date: '2026-12-01', d1_databases }),
    )
    return config
  }
  const node = (...args) => {
    const env = { ...process.env, WRANGLER_SEND_METRICS: 'false' }
    const done = spawnSync(process.execPath, args, { encoding: 'utf8', env, cwd: dir })
    assert.equal(done.status, 0, done.stdout + done.stderr)
    return done.stdout
  }
  const execute = (config, ...args) =>
    node(
      file('node_modules/wrangler/bin/wrangler.js'),
      'd1',
      'execute',
      'gymd-diary',
      '--local',
      '--config',
      config,
      ...args,
    )
  const rows = (name) => {
    const at = join(dir, name, '.wrangler/state/v3/d1/miniflare-D1DatabaseObject')
    const db = new DatabaseSync(
      join(
        at,
        readdirSync(at).find((f) => /^[0-9a-f]+\.sqlite$/.test(f)),
      ),
    )
    const all = rowsOf(db)
    db.close()
    return all
  }

  const site = base('site')
  writeFileSync(join(dir, 'fill.sql'), fill())
  execute(site, '--file', join(dir, 'fill.sql'))
  const before = rows('site')
  const said = node(file('tools/backup.mjs'), join(dir, 'copies'), '--config', site)
  const [copy, ...others] = readdirSync(join(dir, 'copies'))
  assert.deepEqual(others, [])
  assert.match(copy, /^gymd-\d{4}-\d\d-\d\d-\d{6}\.sql$/)
  assert.match(said, new RegExp(`entries ${before.entries.length}\\n`))
  assert.doesNotMatch(said, /anna|bolat|Каша|sealed|Жим/)

  const lost =
    "DELETE FROM entries WHERE date>'2026-12-10'; DROP TABLE steps; DELETE FROM users WHERE id='bolat'"
  execute(site, '--command', lost)
  assert.notDeepEqual(rows('site'), before)
  // What is there is copied before anything is restored. It knows that bolat has left.
  const copies = () => readdirSync(join(dir, 'copies')).filter((f) => f.startsWith('gymd-'))
  assert.match(node(file('tools/backup.mjs'), join(dir, 'copies'), '--config', site), /заметно меньше/)
  const damaged = copies().find((f) => f !== copy)

  const fresh = base('fresh')
  execute(fresh, '--file', join(dir, 'copies', copy))
  execute(fresh, '--file', file('schema.sql'))
  assert.deepEqual(rows('fresh'), before)

  const found = node(
    file('tools/backup.mjs'),
    join(dir, 'copies'),
    '--config',
    fresh,
    '--gone',
    join(dir, 'copies', damaged),
  )
  assert.match(found, /оживил удалённые аккаунты:\n {2}users 1\n/)
  assert.doesNotMatch(found, /anna|bolat/)
  assert.deepEqual(rows('fresh'), before)
  const again = readdirSync(join(dir, 'copies')).find((f) => f.startsWith('gone-'))
  execute(fresh, '--file', join(dir, 'copies', again))
  const left = rows('fresh')
  assert.doesNotMatch(JSON.stringify(left), /bolat/)
  const annas = (all) => all.entries.filter((row) => row.includes('"owner":"anna"'))
  assert.deepEqual(left.entries, annas(before))
})
