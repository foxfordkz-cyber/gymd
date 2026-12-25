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
const COPY = /^gymd-\d{4}-\d\d-\d\d-\d{6}\.sql$/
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

// The output stays here: while the live diary is exported, it holds a link that opens the whole copy.
function wrangler(args, cwd = root) {
  const done = spawnSync(process.execPath, [wranglerPath, ...args], {
    cwd,
    encoding: 'utf8',
    maxBuffer: 1 << 28,
    windowsHide: true,
    env: { ...process.env, WRANGLER_SEND_METRICS: 'false', NO_COLOR: '1' },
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
  const dir = mkdtempSync(join(dirname(file), '.check-'))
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

const stamp = (at) => {
  const [date, time] = new Date(at - at.getTimezoneOffset() * 60000).toISOString().split('T')
  return `${date}-${time.slice(0, 8).replaceAll(':', '')}`
}
const copies = (folder) =>
  readdirSync(folder)
    .filter((f) => COPY.test(f))
    .sort()

export function makeCopy(folder, { remote = false, config, run = wrangler, now = new Date() } = {}) {
  place(folder)
  mkdirSync(folder, { recursive: true, mode: 0o700 })
  // What a stopped run left behind is private too.
  for (const f of readdirSync(folder))
    if (f.startsWith('.check-') || f.endsWith('.part'))
      rmSync(join(folder, f), { recursive: true, force: true })
  const at = [...(config ? ['--config', resolve(config)] : []), remote ? '--remote' : '--local']
  const file = join(resolve(folder), `gymd-${stamp(now)}.sql`)
  const part = file + '.part'

  // Somebody may write into the diary between the export and the count. Then it is done once more.
  let rows, wrong
  for (let attempt = 0; attempt < 3; attempt++) {
    run(['d1', 'export', DATABASE, ...at, '--skip-confirmation', '--output', part])
    const sql = shorten(readFileSync(part, 'utf8'))
    writeFileSync(part, sql)
    chmodSync(part, 0o600)
    const tables = read(sql, TABLES)
    if (!tables.length) throw new Refused('В базе нет ни одной таблицы, копировать нечего.')
    const [live, names] = count(run, at, tables, TABLES)
    rows = prove(part, run)
    // A table that the export left out is wrong too.
    wrong = names.map((t) => t.name).filter((t) => !tables.includes(t) || rows[t] !== live[t])
    if (!wrong.length) break
  }
  if (wrong.length)
    throw new Refused(`Копия не совпала с дневником: ${wrong.join(', ')}. Запусти ещё раз.`)

  const old = copies(folder)
  renameSync(part, file)
  // An emptied diary must not push out the copies from before the accident, however many days pass.
  const size = (f) => statSync(join(folder, f)).size
  const shrunk = statSync(file).size < 0.8 * Math.max(0, ...old.map(size))
  const gone = shrunk ? [] : copies(folder).slice(0, -KEEP)
  for (const f of gone) rmSync(join(folder, f))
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
export function revived(nowSql, beforeSql) {
  const [now, before] = [nowSql, beforeSql].map((sql) => {
    const db = open(sql)
    const users = db.prepare('SELECT id, username, quote(id) quoted FROM users').all()
    db.close()
    return users
  })
  if (!before.length)
    throw new Refused('В той копии нет ни одного человека. По ней не понять, кто удалил свой дневник.')
  const stayed = new Set(before.map((u) => u.id))
  const people = now.filter((u) => !stayed.has(u.id))
  const sql = people.flatMap(({ username, quoted }) => [
    `-- ${username}`,
    `DELETE FROM users WHERE id=${quoted};`,
    `DELETE FROM invites WHERE hash LIKE 'reset:' || ${quoted} || ':%';`,
    `DELETE FROM ai_usage WHERE bucket LIKE '%user:' || ${quoted} || ':%';`,
  ])
  return { rows: { users: people.length }, sql: sql.join('\n') }
}

const list = (rows) =>
  Object.entries(rows)
    .map(([table, n]) => `  ${table} ${n}`)
    .join('\n')

function main() {
  const { values, positionals } = parseArgs({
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
  const { remote, config, check, back, gone, day } = values
  if (check) {
    place(dirname(resolve(check)))
    console.log(`Копия цела, её можно загрузить. Записей:\n${list(prove(resolve(check)))}`)
    return
  }
  if (remote && values.local)
    throw new Refused('Выбери одно: --remote это живой дневник, --local локальный.')
  const [folder] = positionals
  if (!folder || positionals.length > 1)
    throw new Refused('Скажи папку для копий: node tools/backup.mjs <папка> --remote')
  if (day && !/^\d{4}-\d\d-\d\d$/.test(day)) throw new Refused('День пишется так: --day 2026-12-24')
  // Read first: the new copy may push the old one out of the folder.
  if (back && gone) throw new Refused('Выбери одно: --back или --gone.')
  const old = (back || gone) && readFileSync(back || gone, 'utf8')
  console.log('Копирую и проверяю. Это займёт минуту или две.')
  const copy = makeCopy(folder, { remote, config })
  console.log(`Копия готова и проверена: ${copy.file}\n${list(copy.rows)}`)
  if (copy.gone) console.log(`Удалено старых копий: ${copy.gone}. Остаются последние ${KEEP}.`)
  if (copy.shrunk)
    console.log(
      'Она заметно меньше прежних. Проверь дневник. Старые копии остаются, пока ты не удалишь их вручную.',
    )
  console.log('В файле вес, еда, сон и самочувствие людей. Не отправляй его и не клади в облако.')
  if (!old) return

  const now = readFileSync(copy.file, 'utf8')
  const { rows, sql } = back ? deleted(old, now, { day, login: values.goals }) : revived(now, old)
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
