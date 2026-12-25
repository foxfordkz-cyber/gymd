// npm run deploy: builds the site, brings the tables up to date and only then uploads the code. The first step
// that fails stops the rest, so new code never meets an old database.
//   npm run deploy               the live site
//   npm run deploy -- --local    the same steps with the database of `wrangler dev`, and nothing is uploaded
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'

const root = fileURLToPath(new URL('..', import.meta.url))
const DATABASE = 'gymd-diary'

export class Stop extends Error {}

// Every statement of schema.sql may only add something that is not there yet. Anything else could touch records.
export function onlyAdds(sql) {
  const rows = sql.replace(/--[^\n]*/g, '').split(';')
  return rows
    .map((row) => row.trim().replace(/\s+/g, ' '))
    .filter((row) => row && !/^CREATE (?:TABLE|(?:UNIQUE )?INDEX) IF NOT EXISTS \w+/i.test(row))
}

const columnsOf = (statements) => {
  const db = new DatabaseSync(':memory:')
  for (const sql of statements) db.exec(sql)
  const names = db.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all()
  const all = names.map(({ name }) => [
    name,
    db
      .prepare('SELECT name FROM pragma_table_info(?)')
      .all(name)
      .map((column) => column.name),
  ])
  db.close()
  return new Map(all)
}

// `IF NOT EXISTS` skips a table that is there, so a column that was added to an old table in schema.sql would
// be missing without a word. `tables` are the statements that have made the tables of the database.
export function missing(schema, tables) {
  const there = columnsOf(tables)
  return [...columnsOf([schema])].flatMap(([table, columns]) =>
    there.has(table)
      ? columns.filter((name) => !there.get(table).includes(name)).map((name) => `${table}.${name}`)
      : [table],
  )
}

// `run(program, args)` returns what the program has written and throws when it fails.
export function deploy({ run, schema, local = false, say = console.log, more = [] }) {
  const wrong = onlyAdds(schema)
  if (wrong.length)
    throw new Stop(
      'schema.sql must only add tables and indexes. This would change something:\n' + wrong[0],
    )
  const wrangler = (...args) => run('node_modules/wrangler/bin/wrangler.js', [...args, ...more])
  const place = local ? '--local' : '--remote'

  say('1. Building the site')
  run('node_modules/vite/bin/vite.js', ['build'])
  if (!local) run('tools/keepLast.mjs', [])

  say(`2. Adding new tables to the ${local ? 'local' : 'live'} database`)
  wrangler('d1', 'execute', DATABASE, place, '--yes', '--file=schema.sql')
  const command = "SELECT sql FROM sqlite_master WHERE type='table' AND sql LIKE 'CREATE TABLE%'"
  const answer = wrangler('d1', 'execute', DATABASE, place, '--json', '--command', command)
  const tables = JSON.parse(answer.slice(answer.indexOf('[')))[0].results.map((row) => row.sql)
  const lost = missing(
    schema,
    tables.filter((sql) => !/^CREATE TABLE "?(?:_cf_|sqlite_|d1_)/i.test(sql)),
  )
  if (lost.length)
    throw new Stop(
      'The code is not uploaded. The database has no ' +
        lost.join(', ') +
        '. schema.sql adds tables and indexes, a column of an old table has to be added by hand.',
    )

  say(local ? '3. Checking the code, nothing is uploaded' : '3. Uploading the code')
  wrangler('deploy', ...(local ? ['--dry-run'] : []))
  say(local ? 'Done. The live site was not touched.' : 'Done.')
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { values } = parseArgs({
    options: {
      local: { type: 'boolean', default: false },
      config: { type: 'string' },
      'persist-to': { type: 'string' },
    },
  })
  const run = (program, args) => {
    const quiet = args.includes('--json')
    const more = values['persist-to'] && args[0] === 'd1' ? ['--persist-to', values['persist-to']] : []
    const done = spawnSync(process.execPath, [root + program, ...args, ...more], {
      cwd: root,
      encoding: 'utf8',
      maxBuffer: 1 << 26,
      stdio: ['inherit', quiet ? 'pipe' : 'inherit', 'inherit'],
    })
    if (done.status !== 0)
      throw new Stop(`Stopped: ${program} ${args.slice(0, 2).join(' ')} has failed.`)
    return done.stdout ?? ''
  }
  try {
    deploy({
      run,
      schema: readFileSync(root + 'schema.sql', 'utf8'),
      local: values.local,
      more: values.config ? ['--config', values.config] : [],
    })
  } catch (error) {
    if (!(error instanceof Stop)) throw error
    console.error(error.message)
    process.exitCode = 1
  }
}
