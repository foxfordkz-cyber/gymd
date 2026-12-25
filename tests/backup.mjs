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
import { check, deleted, main, makeCopy, outdated, refusal, revived, shorten } from '../tools/backup.mjs'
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

// New tables come without a change of the tool, as those of the pet did. Made-up ones stand for the next.
const later = `${schema}
CREATE TABLE boats (id TEXT PRIMARY KEY, name TEXT NOT NULL);
CREATE TABLE boat_trips (boat TEXT NOT NULL REFERENCES boats(id) ON DELETE CASCADE,
  owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, date TEXT NOT NULL, count INTEGER NOT NULL,
  PRIMARY KEY (boat, owner, date));
CREATE TABLE boat_asks (owner TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE);`
test('a table that the tool has never heard of is copied, counted and given back', (t) => {
  const trip = (boat) => insert('boat_trips', { boat, owner: 'anna', date: '2026-12-20', count: 3 })
  const boats = ['one', 'two'].map((id) => insert('boats', { id, name: id }) + '\n' + trip(id))
  const old = [fill(later), ...boats, insert('boat_asks', { owner: 'bolat' })].join('\n')
  const { rows } = makeCopy(folder(t), d1(old))
  assert.deepEqual([rows.boats, rows.boat_trips, rows.boat_asks], [2, 2, 1])
  assert.throws(
    () => makeCopy(folder(t), d1(old, old.replace(trip('two'), ''))),
    /дневником: boat_trips/,
  )
  // The second boat is gone with its trip, only the first can have it back.
  const now = [fill(later), insert('boats', { id: 'one', name: 'one' })].join('\n')
  const back = deleted(old, now, { day: '2026-12-20' })
  assert.equal(back.rows.boat_trips, 1)
  assert.match(back.sql, /INTO "boat_trips" .*'one'/)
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

// What a review of 25 December 2026 found. `main` gets the made-up wrangler, so the commands themselves are tried.
const days = (n, hour = 12) => new Date(2026, 11, n, hour)
const without = (login) => {
  const db = load(fill())
  db.exec(`DELETE FROM users WHERE id='${login}'`)
  const order = (line) => (/INTO users/.test(line) ? 0 : /INTO sessions/.test(line) ? 1 : 2)
  const lines = Object.entries(rowsOf(db)).flatMap(([t, rows]) =>
    rows.map((r) => insert(t, JSON.parse(r))),
  )
  return [schema, ...lines.sort((a, b) => order(a) - order(b))].join('\n')
}
const listen = (t) => {
  const said = []
  t.mock.method(console, 'log', (line) => said.push(line))
  return () => said.join('\n')
}

test('--back and --gone remove no copy, least of all the one they read', (t) => {
  const said = listen(t)
  for (const option of ['--back', '--gone']) {
    const dir = folder(t)
    for (let n = 1; n <= 14; n++) makeCopy(dir, { ...d1(fill()), now: days(n) })
    const oldest = join(dir, readdirSync(dir).sort()[0])
    const whole = readFileSync(oldest, 'utf8')
    main(
      [dir, '--local', option, oldest, ...(option === '--back' ? ['--day', '2020-01-01'] : [])],
      d1(fill()).run,
    )
    assert.equal(readFileSync(oldest, 'utf8'), whole)
    assert.equal(readdirSync(dir).length, 15)
  }
  assert.match(said(), /С тех пор ничего не удалено/)
  assert.doesNotMatch(said(), /Удалено старых копий/)
})

test('whoever registered after the copy is named apart and never deleted', (t) => {
  const said = listen(t)
  const dir = folder(t)
  const { file: copy } = makeCopy(dir, { ...d1(without('bolat')), now: days(1) })
  const user = (id, created) =>
    insert('users', { id, username: id, name: id, salt: 's', password_hash: 'h', created })
  // The copy knows its own time from the database, whatever the clock of the computer or the name of the file says.
  const vera = user('vera', Date.now() + 3_600_000)
  main([dir, '--local', '--gone', copy], d1(fill() + '\n' + vera).run)
  assert.match(said(), /оживил удалённые аккаунты:\n {2}users 1\n/)
  assert.match(said(), /Пришли после той копии: 1\. Их аккаунты остаются/)
  assert.doesNotMatch(said(), /vera|bolat/)
  const sql = readFileSync(
    join(
      dir,
      readdirSync(dir).find((f) => f.startsWith('gone-')),
    ),
    'utf8',
  )
  assert.match(
    sql,
    /^-- Пришли после той копии, их аккаунты остаются: vera\n-- bolat\nDELETE FROM users WHERE id='bolat';/,
  )
  assert.doesNotMatch(sql, /'vera'/)

  // A copy of the older version has only the time in its name. Without that nothing is offered.
  const plain = join(dir, 'gymd-2026-12-01-120000.sql')
  writeFileSync(plain, without('bolat'))
  const later = d1(`${fill()}\n${user('late', days(2).getTime())}`)
  main([dir, '--local', '--gone', plain], later.run)
  assert.match(said(), /Та копия сделана старой версией/)
  assert.ok(
    readdirSync(dir).every(
      (f) => !/^gone/.test(f) || !readFileSync(join(dir, f), 'utf8').includes("'late'"),
    ),
  )
  writeFileSync(join(dir, 'old.sql'), without('bolat'))
  assert.throws(
    () => main([dir, '--local', '--gone', join(dir, 'old.sql')], later.run),
    /когда она сделана/,
  )
})

test('files of other programs and of a run at the same time stay, what a stopped run left goes', (t) => {
  const dir = folder(t)
  const stopped = spawnSync(process.execPath, ['-e', '']).pid
  const others = ['film.mkv.part', '.check-list', 'gymd-notes.sql.part']
  writeFileSync(join(dir, others[0]), 'x')
  mkdirSync(join(dir, others[1]))
  writeFileSync(join(dir, others[1], 'mine.txt'), 'x')
  writeFileSync(join(dir, others[2]), 'x')
  writeFileSync(join(dir, `gymd-2026-12-01-120000.sql.${stopped}.part`), 'half a diary')
  mkdirSync(join(dir, `.gymd-check-${stopped}-abc`))
  mkdirSync(join(dir, '.check-Ab12Cd'))
  writeFileSync(join(dir, '.check-Ab12Cd', 'wrangler.jsonc'), '{"name":"gymd-check"}')

  // The second run starts while the first one has its export on the disk, and once more while it checks it.
  const first = d1(fill())
  let n = 0
  const run = (args) => {
    const answer = first.run(args)
    if (args[1] === 'export' || args.includes('--persist-to'))
      makeCopy(dir, { ...d1(fill()), now: days(2, n++) })
    return answer
  }
  const { file: copy } = makeCopy(dir, { run, now: days(1) })
  assert.ok(n >= 3 && existsSync(copy))
  assert.deepEqual(
    readdirSync(dir)
      .filter((f) => !/^gymd-[\d-]+\.sql$/.test(f))
      .sort(),
    [...others].sort(),
  )
})

test('a deleted person leaves the copies in 44 days at most, an accident leaves 30 days to notice it', (t) => {
  const dir = folder(t)
  const knows = () =>
    readdirSync(dir).filter((f) => readFileSync(join(dir, f), 'utf8').includes("'bolat'")).length
  for (let n = 1; n <= 14; n++) makeCopy(dir, { ...d1(fill()), now: days(n) })
  // Half of the diary is gone with bolat. It may be an accident, so nothing is pushed out yet.
  const small = without('bolat')
  let last
  for (let n = 15; n < 15 + 30; n++) last = makeCopy(dir, { ...d1(small), now: days(n) })
  assert.deepEqual([knows(), last.shrunk], [14, true])
  last = makeCopy(dir, { ...d1(small), now: days(45) })
  assert.deepEqual([knows(), last.shrunk, readdirSync(dir).length], [0, false, 14])
})

test('the days until a person is gone from the copies, whenever another loss follows', () => {
  // One copy every evening. The person is in the copies up to number 0.
  const gone = (sizes) => {
    let files = []
    for (let n = -20; n < 80; n++) {
      files.push({ n, time: n * 86_400_000 + (n % 3) * 1000, size: sizes(n) })
      const { gone } = outdated(files)
      files = files.filter((file) => !gone.includes(file))
      if (n > 0 && files[0].n > 0) return n
    }
  }
  assert.equal(
    gone(() => 100),
    14,
  )
  assert.equal(
    gone((n) => (n > 0 ? 70 : 100)),
    31,
  )
  for (let loss = 1; loss < 40; loss++) {
    const once = gone((n) => (n >= loss ? 50 : 100))
    const twice = gone((n) => (n >= loss ? 30 : n > 0 ? 70 : 100))
    assert.ok(once <= 44 && twice <= 44, `${loss}: ${once}, ${twice}`)
  }
  // Rare copies: the last good one is older than 30 days when the accident comes, and still stays.
  const rare = [0, 60, 120].map((day) => ({ time: day * 86_400_000, size: day < 120 ? 100 : 1 }))
  assert.deepEqual(outdated(rare), { gone: [], shrunk: true })
})

test('--check sees a file that was cut off between two lines', (t) => {
  const said = listen(t)
  const dir = folder(t)
  const { file: copy, rows } = makeCopy(dir, d1(fill()))
  const { run } = d1(fill())
  assert.deepEqual(check(copy, run), { rows, whole: true })
  const lines = readFileSync(copy, 'utf8').split('\n')
  const cut = join(dir, 'gymd-2026-12-02-120000.sql')
  const entries = lines.findIndex((line) => line.startsWith('INSERT INTO entries'))
  writeFileSync(cut, lines.slice(0, entries + 40).join('\n'))
  assert.throws(() => main(['--check', cut], run), /Копия не целая.*entries/)
  // Half of a copy would make living accounts look deleted.
  assert.throws(() => main([dir, '--local', '--gone', cut], run), /Копия не целая/)
  assert.throws(() => main([dir, '--local', '--back', cut], run), /Копия не целая/)
  assert.doesNotMatch(said(), /Копия цела/)

  // A copy of the older version has no numbers in it, and is not called whole.
  writeFileSync(cut, fill())
  main(['--check', cut], run)
  assert.match(said(), /сделана старой версией, поэтому не видно/)
  assert.doesNotMatch(said(), /Копия цела/)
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
  // Wrangler writes the link to the whole export into its log. The tool must not let it write one.
  const logs = join(dir, 'logs')
  const node = (...args) => {
    const env = { ...process.env, WRANGLER_SEND_METRICS: 'false' }
    if (args[0].endsWith('backup.mjs')) env.WRANGLER_LOG_PATH = logs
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
  assert.ok(!existsSync(logs), 'a log of wrangler is on the disk')
  assert.match(node(file('tools/backup.mjs'), '--check', join(dir, 'copies', copy)), /^Копия цела/)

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
