// An empty database with the schema of the site and the interface of D1.
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'

export function base(t) {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  db.exec('PRAGMA foreign_keys = ON')
  db.exec(readFileSync(new URL('../../schema.sql', import.meta.url), 'utf8'))
  const bound = (sql, args) => {
    const statement = db.prepare(sql)
    const all = () =>
      /^\s*SELECT/i.test(sql) || /RETURNING/.test(sql)
        ? { results: statement.all(...args) }
        : { meta: statement.run(...args) }
    return {
      all: async () => all(),
      run: async () => all(),
      first: async () => statement.get(...args) ?? null,
      now: all,
    }
  }
  const DB = {
    prepare: (sql) => ({ bind: (...args) => bound(sql, args), ...{ all: () => bound(sql, []).all() } }),
    async batch(queries) {
      db.exec('BEGIN')
      try {
        const result = queries.map((query) => query.now())
        db.exec('COMMIT')
        return result
      } catch (error) {
        db.exec('ROLLBACK')
        throw error
      }
    },
  }
  function person(id, { goals = {}, items = [], admin = 0 } = {}) {
    db.prepare(
      'INSERT INTO users(id,username,name,admin,salt,password_hash,goals,created) VALUES(?,?,?,?,?,?,?,0)',
    ).run(id, id, id, admin, 'unused', 'unused', JSON.stringify(goals))
    items.forEach(({ id: number, type, date, ...data }, i) => {
      if (type === 'water') db.prepare('INSERT INTO water VALUES (?,?,?)').run(id, date, data.ml)
      else if (type === 'steps')
        db.prepare('INSERT INTO steps VALUES (?,?,?,?,0)').run(id, date, data.count, 'manual')
      else if (type === 'feeling')
        db.prepare('INSERT INTO feelings VALUES (?,?,?)').run(id, date, JSON.stringify(data))
      else
        db.prepare('INSERT INTO entries VALUES (?,?,?,?,?,?)').run(
          `${id}-${number}`,
          id,
          date,
          type,
          JSON.stringify(data),
          Date.parse(date + 'T04:00:00Z') + i,
        )
    })
  }
  return { db, DB, person }
}
