// Copies the diary into a file, proves that the file can be loaded again and keeps the last 14 copies.
// Only names of tables and numbers of rows are ever shown. docs/backup.md says how to use a copy.
//   node tools/backup.mjs <folder> --remote            the live diary
//   node tools/backup.mjs <folder> --local             the local one of `wrangler dev`, also without a flag
//   node tools/backup.mjs --check <copy.sql>           an old copy once more
//   node tools/backup.mjs <folder> --remote --back <copy.sql> [--day 2026-12-24] [--goals <login>]
//                                                      writes what was deleted since into a file
//   node tools/backup.mjs <folder> --remote --gone <copy from before a restore>
//                                                      finds the accounts that the restore has revived
import { spawnSync } from 'node:child_process'
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  renameSync,
  rmSync,
  rmdirSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { basename, dirname, join, resolve, sep } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'

const root = fileURLToPath(new URL('..', import.meta.url))
const wranglerPath = join(root, 'node_modules/wrangler/bin/wrangler.js')
const schema = () => readFileSync(join(root, 'schema.sql'), 'utf8')
const DATABASE = 'gymd-diary'
const KEEP = 14
const DAY = 86_400_000
// Thirty daily copies. Half a day less, because no run starts at the same second as the one before.
const HOLD = 29.5 * DAY
const COPY = /^gymd-(\d{4}-\d\d-\d\d)-(\d\d)(\d\d)(\d\d)\.sql$/
// What a run leaves behind when it is stopped, with the number of its process.
const PART = /^gymd-\d{4}-\d\d-\d\d-\d{6}\.sql(?:\.(\d+))?\.part$/
const CHECK = /^\.gymd-check-(\d+)-/
// D1 refuses a longer statement. The export writes one for every row, whatever its length.
const LONGEST = 100_000

const CLOUD =
  /^(onedrive.*|dropbox.*|google ?drive.*|my drive|shared drives|мой диск|общие диски|icloud.*|yandex\.?disk.*|яндекс\.?диск.*|mega|megasync|pcloud.*|nextcloud|owncloud|box|box sync)$/i
const CLOUD_MARKS = ['.dropbox', '.dropbox.cache', '.stfolder', '.owncloudsync.log']

class Refused extends Error {}

const name = (id) => '"' + id.replaceAll('"', '""') + '"'

// Why a folder is no place for a diary, or null.
export function refusal(folder, env = process.env) {
  // A link may lead into the repository or the cloud, so the real place counts.
  let there = resolve(folder)
  const missing = []
  while (!existsSync(there) && dirname(there) !== there) {
    missing.unshift(basename(there))
    there = dirname(there)
  }
  if (!existsSync(there)) return 'такого диска нет'
  const real = join(realpathSync.native(there), ...missing)
  const inside = (parent) => (real + sep).toLowerCase().startsWith(resolve(parent).toLowerCase() + sep)
  for (const key of ['OneDrive', 'OneDriveConsumer', 'OneDriveCommercial'])
    if (env[key] && inside(env[key])) return 'это облако, файлы оттуда уходят в интернет'
  if (real.split(sep).some((part) => CLOUD.test(part)))
    return 'это облако, файлы оттуда уходят в интернет'
  for (let dir = real; ; dir = dirname(dir)) {
    if (existsSync(join(dir, '.git'))) return 'это репозиторий, копия может попасть на GitHub'
    if (CLOUD_MARKS.some((mark) => existsSync(join(dir, mark))))
      return 'это облако, файлы оттуда уходят в интернет'
    if (dirname(dir) === dir) return null
  }
}

function place(folder) {
  const why = refusal(folder)
  if (why)
    throw new Refused(
      `Сюда копию класть нельзя: ${why}.\nВыбери обычную папку, например gymd-copies в папке пользователя.`,
    )
}

// The output stays here: while the live diary is exported, it holds a link that opens the whole copy for an hour.
// Wrangler would write the same link into its log file on the disk, so it writes none.
function wrangler(args, cwd = root) {
  const done = spawnSync(process.execPath, [wranglerPath, ...args], {
    cwd,
    encoding: 'utf8',
    maxBuffer: 1 << 28,
    windowsHide: true,
    env: { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_WRITE_LOGS: 'false', NO_COLOR: '1' },
  })
  if (done.status === 0) return done.stdout
  const said = `${done.stdout}\n${done.stderr}`
    .split('\n')
    .filter((line) => /error/i.test(line))
    .join('\n')
    .replace(/https?:\S+/g, '<ссылка>')
    .slice(0, 600)
  throw new Refused(`Cloudflare не выполнил команду ${args.slice(0, 2).join(' ')}.\n${said}`)
}

const TABLES = `SELECT name FROM sqlite_master
  WHERE type='table' AND name NOT GLOB 'sqlite_*' AND name NOT GLOB '_cf_*' ORDER BY name`
// The same with the time of the database, in milliseconds as in `users.created`.
const TABLES_NOW = TABLES.replace('SELECT name', 'SELECT name, unixepoch() * 1000 now')
const COLUMNS = `SELECT m.name || '.' || p.name name FROM sqlite_master m JOIN pragma_table_info(m.name) p
  WHERE m.type='table'`

// Counts the rows of these tables, { users: 2, entries: 1630 }, and answers the other questions.
function count(run, at, tables, ...questions) {
  const each = tables.map((t) => `(SELECT count(*) FROM ${name(t)}) ${name(t)}`)
  const sql = [`SELECT ${each}`, ...questions].join('; ')
  const said = JSON.parse(run(['d1', 'execute', DATABASE, ...at, '--json', '--command', sql]))
  const [[rows], ...answers] = said.map((r) => r.results)
  return [rows, ...answers]
}

// A row that is too long for one statement is loaded in pieces. The plan, products and labels of a person
// are one row, and the site accepts up to 200 KB of them.
export function shorten(sql) {
  const pieces = []
  const lines = sql.split('\n').map((line) => {
    if (Buffer.byteLength(line) <= LONGEST || !/^(INSERT|UPDATE) /.test(line)) return line
    return line.replace(/'(?:[^']|'')*'/g, (quoted) => {
      if (Buffer.byteLength(quoted) <= LONGEST / 10) return quoted
      const id = pieces.length
      pieces.push(
        [
          ...quoted
            .slice(1, -1)
            .replaceAll("''", "'")
            .matchAll(/[^]{1,12000}/gu),
        ].map(([part], n) => `INSERT INTO _long VALUES(${id},${n},'${part.replaceAll("'", "''")}');`),
      )
      return `(SELECT group_concat(part,'') FROM (SELECT part FROM _long WHERE id=${id} ORDER BY n))`
    })
  })
  if (!pieces.length) return sql
  return [
    'CREATE TABLE _long(id INTEGER, n INTEGER, part TEXT, PRIMARY KEY(id,n));',
    ...pieces.flat(),
    ...lines,
    'DROP TABLE _long;',
  ].join('\n')
}

function open(sql) {
  const db = new DatabaseSync(':memory:')
  try {
    db.exec(`BEGIN;\n${sql}\n;COMMIT;`)
  } catch {
    // The reason would show a piece of the diary.
    db.close()
    throw new Refused('Файл повреждён или записан не до конца.')
  }
  return db
}

// The first line of a copy says when it was made and how many rows belong in every table. A file that was cut off
// between two lines still loads without an error, only the numbers show it.
const HEAD = /^-- gymd (\{.*\})\r?\n/
const withHead = (sql, made, rows) => `-- gymd ${JSON.stringify({ made, rows })}\n${sql}`
const headOf = (sql) => {
  const found = HEAD.exec(sql)
  return found && JSON.parse(found[1])
}
function complete(sql, rows) {
  const head = headOf(sql)
  if (!head) return false
  const short = Object.keys(head.rows).filter((table) => rows[table] !== head.rows[table])
  if (short.length)
    throw new Refused(`Копия не целая, записей не столько, сколько было: ${short.join(', ')}.`)
  return true
}

function read(sql, query) {
  const db = open(sql)
  const names = db.prepare(query).all()
  db.close()
  return names.map((row) => row.name)
}

// Walks the whole way back: an empty database, the copy, then schema.sql of today.
function prove(file, run = wrangler) {
  const sql = readFileSync(file, 'utf8')
  const tables = read(sql, TABLES)
  if (!tables.length) throw new Refused('В копии нет ни одной таблицы.')
  const dir = mkdtempSync(join(dirname(file), `.gymd-check-${process.pid}-`))
  try {
    const config = join(dir, 'wrangler.jsonc')
    const d1 = [{ binding: 'DB', database_name: DATABASE, database_id: 'check' }]
    writeFileSync(
      config,
      JSON.stringify({ name: 'gymd-check', compatibility_date: '2026-12-01', d1_databases: d1 }),
    )
    const both = join(dir, 'both.sql')
    writeFileSync(both, `${sql}\n${schema()}`, { mode: 0o600 })
    const at = ['--config', config, '--local', '--persist-to', join(dir, 'state')]
    run(['d1', 'execute', DATABASE, ...at, '--file', both])
    const [rows, lost, columns] = count(run, at, tables, 'PRAGMA foreign_key_check', COLUMNS)
    if (lost.length) throw new Refused(`В копии есть записи без хозяина: ${lost.length}.`)
    const has = new Set(columns.map((c) => c.name))
    const lacks = read(schema(), COLUMNS).filter((column) => !has.has(column))
    if (lacks.length)
      throw new Refused(`Сайт ждёт колонки, которых нет в копии и в schema.sql: ${lacks.join(', ')}.`)
    return rows
  } finally {
    rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
  }
}

// Loads a copy once more. `whole` is false for a copy of an older version of this tool: it has no numbers to compare.
export function check(file, run = wrangler) {
  const rows = prove(file, run)
  return { rows, whole: complete(readFileSync(file, 'utf8'), rows) }
}

// The older copy that --back and --gone compare with. Half of a copy would make living accounts look deleted.
export function olderCopy(file) {
  const sql = readFileSync(file, 'utf8')
  const db = open(sql)
  const rows = {}
  for (const { name: table } of db.prepare(TABLES).all())
    rows[table] = db.prepare(`SELECT count(*) n FROM ${name(table)}`).get().n
  db.close()
  const whole = complete(sql, rows)
  return { sql, whole, made: headOf(sql)?.made ?? timeOf(basename(file)) }
}

const stamp = (at) => {
  const [date, time] = new Date(at - at.getTimezoneOffset() * 60000).toISOString().split('T')
  return `${date}-${time.slice(0, 8).replaceAll(':', '')}`
}
// When a copy was made, read from its name, or undefined.
function timeOf(file) {
  const [, day, ...time] = COPY.exec(file) ?? []
  return day && new Date(`${day}T${time.join(':')}`).getTime()
}
const copies = (folder) =>
  readdirSync(folder)
    .filter((f) => COPY.test(f))
    .sort()

// Which copies may go. The last 14 stay. When the diary shrinks by more than a fifth, it may be an accident: the 14
// copies from before it stay for 30 days, and the first small one with them, because it says when that was. After that
// they go too, or a person who was deleted would stay in them for ever.
export function outdated(files) {
  const stay = new Set(files.slice(-KEEP))
  const last = files.at(-1)?.time
  let most = 0
  let shrunk = false
  for (const [i, { size, time }] of files.entries()) {
    if (size >= 0.8 * most) {
      most = Math.max(most, size)
      continue
    }
    most = size
    if (last - time >= HOLD) continue
    shrunk = true
    for (const file of files.slice(Math.max(0, i - KEEP), i + 1)) stay.add(file)
  }
  return { gone: files.filter((file) => !stay.has(file)), shrunk }
}

const running = (pid) => {
  try {
    return process.kill(pid, 0)
  } catch (error) {
    return error.code === 'EPERM'
  }
}
// What a stopped run left behind is private too. Files of other programs and of a run that still works are not touched.
function tidy(folder) {
  for (const f of readdirSync(folder)) {
    const path = join(folder, f)
    const [mine, pid] = PART.exec(f) ?? CHECK.exec(f) ?? []
    const found = statSync(path, { throwIfNoEntry: false })
    if (!found) continue
    if (mine) {
      const age = Date.now() - found.mtimeMs
      // Without a number it is from an older version. A number may belong to another program by now.
      if (pid ? !running(Number(pid)) || age > DAY : age > DAY / 24)
        rmSync(path, { recursive: true, force: true })
    } else if (f.startsWith('.check-') && found.isDirectory()) {
      // The older version called its folder so. It is known by what is in it.
      const config = join(path, 'wrangler.jsonc')
      if (!readdirSync(path).length) rmdirSync(path)
      else if (existsSync(config) && readFileSync(config, 'utf8').includes('"gymd-check"'))
        rmSync(path, { recursive: true, force: true })
    }
  }
}

// With `keep` no old copy is removed: --back and --gone still need one of them.
export function makeCopy(
  folder,
  { remote = false, config, run = wrangler, now = new Date(), keep = false } = {},
) {
  place(folder)
  mkdirSync(folder, { recursive: true, mode: 0o700 })
  tidy(folder)
  const at = [...(config ? ['--config', resolve(config)] : []), remote ? '--remote' : '--local']
  const file = join(resolve(folder), `gymd-${stamp(now)}.sql`)
  const part = `${file}.${process.pid}.part`

  // Somebody may write into the diary between the export and the count. Then it is done once more.
  let rows, wrong
  for (let attempt = 0; attempt < 3; attempt++) {
    run(['d1', 'export', DATABASE, ...at, '--skip-confirmation', '--output', part])
    const sql = shorten(readFileSync(part, 'utf8'))
    chmodSync(part, 0o600)
    const tables = read(sql, TABLES)
    if (!tables.length) throw new Refused('В базе нет ни одной таблицы, копировать нечего.')
    const [live, names] = count(run, at, tables, TABLES_NOW)
    writeFileSync(part, withHead(sql, names[0].now, live))
    rows = prove(part, run)
    // A table that the export left out is wrong too.
    wrong = names.map((t) => t.name).filter((t) => !tables.includes(t) || rows[t] !== live[t])
    if (!wrong.length) break
  }
  if (wrong.length)
    throw new Refused(`Копия не совпала с дневником: ${wrong.join(', ')}. Запусти ещё раз.`)

  renameSync(part, file)
  const { gone, shrunk } = outdated(
    copies(folder).map((f) => ({
      path: join(folder, f),
      time: timeOf(f),
      size: statSync(join(folder, f)).size,
    })),
  )
  if (keep) return { file, rows, gone: 0, shrunk }
  for (const { path } of gone) rmSync(path, { force: true })
  return { file, rows, gone: gone.length, shrunk }
}

// Statements that put back what the newer copy no longer has. What is there now is never changed. A table with
// a date holds records of people. A record comes back only while everything it belongs to is still there, so
// an account that was deleted stays deleted.
export function deleted(oldSql, newSql, { day, login } = {}) {
  const then = open(oldSql)
  const now = open(newSql)
  const rows = {}
  const sql = []
  const kept = (table, keys) =>
    now.prepare(`SELECT 1 FROM ${name(table)} WHERE ${keys.map((k) => name(k) + '=?').join(' AND ')}`)
  try {
    const there = new Set(
      now
        .prepare(TABLES)
        .all()
        .map((t) => t.name),
    )
    for (const { name: table } of then.prepare(TABLES).all()) {
      const columns = then.prepare(`PRAGMA table_info(${name(table)})`).all()
      if (!columns.some((c) => c.name === 'date')) continue
      if (!there.has(table)) throw new Refused(`В дневнике нет таблицы ${table}. Сначала schema.sql.`)
      const keys = columns.filter((c) => c.pk).map((c) => c.name)
      const same = kept(table, keys)
      const parents = then
        .prepare(`PRAGMA foreign_key_list(${name(table)})`)
        .all()
        .map((key) => ({ from: key.from, found: kept(key.table, [key.to ?? 'id']) }))
      const quoted = columns.map((c) => `quote(${name(c.name)})`).join("||','||")
      for (const { line, ...row } of then
        .prepare(`SELECT *, ${quoted} line FROM ${name(table)} ORDER BY date`)
        .all()) {
        if ((day && row.date !== day) || same.get(...keys.map((k) => row[k]))) continue
        if (!parents.every(({ from, found }) => found.get(row[from]))) continue
        rows[table] = (rows[table] ?? 0) + 1
        const into = columns.map((c) => name(c.name)).join(',')
        sql.push(`INSERT OR IGNORE INTO ${name(table)} (${into}) VALUES(${line});`)
      }
    }
    if (login) {
      const get = 'SELECT quote(goals) goals, quote(id) id FROM users WHERE username=?'
      const [was, is] = [then, now].map((db) => db.prepare(get).get(login))
      if (!was || was.id !== is?.id) throw new Refused('Такого логина нет в копии или в дневнике.')
      if (was.goals !== is.goals) {
        rows.goals = 1
        sql.push(`UPDATE users SET goals=${was.goals} WHERE id=${was.id};`)
      }
    }
  } finally {
    then.close()
    now.close()
  }
  return { rows, sql: shorten(sql.join('\n')) }
}

// Accounts that a restore has brought back: people of the diary of today who were already gone in the copy
// from before the restore. The statements are those of the site when somebody deletes an account.
// Whoever registered after that copy is missing in it too and has deleted nothing: `made` tells them apart.
export function revived(nowSql, beforeSql, made = headOf(beforeSql)?.made ?? Infinity) {
  const [now, before] = [nowSql, beforeSql].map((sql) => {
    const db = open(sql)
    const users = db.prepare('SELECT id, username, created, quote(id) quoted FROM users').all()
    db.close()
    return users
  })
  if (!before.length)
    throw new Refused('В той копии нет ни одного человека. По ней не понять, кто удалил свой дневник.')
  const stayed = new Set(before.map((u) => u.id))
  const missing = now.filter((u) => !stayed.has(u.id))
  const people = missing.filter((u) => u.created <= made)
  const newer = missing.filter((u) => u.created > made)
  const sql = people.flatMap(({ username, quoted }) => [
    `-- ${username}`,
    `DELETE FROM users WHERE id=${quoted};`,
    `DELETE FROM invites WHERE hash LIKE 'reset:' || ${quoted} || ':%';`,
    `DELETE FROM ai_usage WHERE bucket LIKE '%user:' || ${quoted} || ':%';`,
  ])
  if (sql.length && newer.length)
    sql.unshift(
      `-- Пришли после той копии, их аккаунты остаются: ${newer.map((u) => u.username).join(', ')}`,
    )
  return { rows: { users: people.length }, newer: newer.length, sql: sql.join('\n') }
}

const list = (rows) =>
  Object.entries(rows)
    .map(([table, n]) => `  ${table} ${n}`)
    .join('\n')

export function main(args = process.argv.slice(2), run = wrangler) {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      remote: { type: 'boolean' },
      local: { type: 'boolean' },
      config: { type: 'string' },
      check: { type: 'string' },
      back: { type: 'string' },
      day: { type: 'string' },
      goals: { type: 'string' },
      gone: { type: 'string' },
    },
  })
  const { remote, config, back, gone, day } = values
  if (values.check) {
    place(dirname(resolve(values.check)))
    const { rows, whole } = check(resolve(values.check), run)
    const said = whole
      ? 'Копия цела, её можно загрузить. Записей'
      : 'Копию можно загрузить. Она сделана старой версией, поэтому не видно, все ли записи в ней. Записей'
    console.log(`${said}:\n${list(rows)}`)
    return
  }
  if (remote && values.local)
    throw new Refused('Выбери одно: --remote это живой дневник, --local локальный.')
  const [folder] = positionals
  if (!folder || positionals.length > 1)
    throw new Refused('Скажи папку для копий: node tools/backup.mjs <папка> --remote')
  if (day && !/^\d{4}-\d\d-\d\d$/.test(day)) throw new Refused('День пишется так: --day 2026-12-24')
  if (back && gone) throw new Refused('Выбери одно: --back или --gone.')
  const old = (back || gone) && olderCopy(resolve(back || gone))
  if (gone && !old.made)
    throw new Refused(
      'По этой копии не видно, когда она сделана. Верни файлу прежнее имя: gymd-дата-время.sql',
    )
  console.log('Копирую и проверяю. Это займёт минуту или две.')
  const copy = makeCopy(folder, { remote, config, run, keep: !!old })
  console.log(`Копия готова и проверена: ${copy.file}\n${list(copy.rows)}`)
  if (copy.gone) console.log(`Удалено старых копий: ${copy.gone}. Остаются последние ${KEEP}.`)
  if (copy.shrunk)
    console.log(
      `Дневник стал заметно меньше прежних копий. Проверь его. ${KEEP} копий до этого хранятся ещё 30 дней.`,
    )
  console.log('В файле вес, еда, сон и самочувствие людей. Не отправляй его и не клади в облако.')
  if (!old) return

  const now = readFileSync(copy.file, 'utf8')
  if (!old.whole)
    console.log('Та копия сделана старой версией, не видно, все ли записи в ней. Проверь числа.')
  const { rows, sql, newer } = back
    ? deleted(old.sql, now, { day, login: values.goals })
    : revived(now, old.sql, old.made)
  if (newer) console.log(`Пришли после той копии: ${newer}. Их аккаунты остаются.`)
  if (!sql)
    return console.log(back ? '\nС тех пор ничего не удалено.' : '\nУдалённых аккаунтов здесь нет.')
  const file = join(resolve(folder), `${back ? 'back' : 'gone'}-${stamp(new Date())}.sql`)
  writeFileSync(file, sql + '\n', { mode: 0o600 })
  console.log(
    `\n${back ? 'Можно вернуть' : 'Возврат оживил удалённые аккаунты'}:\n${list(rows)}\n` +
      (back ? '' : 'Логины стоят в файле. Проверь, что все они и правда удаляли дневник.\n') +
      `В дневнике пока ничего не изменилось. ${back ? 'Вернуть' : 'Удалить снова'}:\n` +
      `  npx wrangler d1 execute ${DATABASE} ${remote ? '--remote' : '--local'} --file "${file}"\n` +
      'Потом удали этот файл.',
  )
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try {
    main()
  } catch (error) {
    if (!(error instanceof Refused) && !['ENOENT', 'ERR_PARSE_ARGS_UNKNOWN_OPTION'].includes(error.code))
      throw error
    console.error(error.message)
    process.exitCode = 1
  }
}
