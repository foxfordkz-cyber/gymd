// What an account has to be told, and its end.
import { throttle } from './limits.js'
import { provenPassword } from './password.js'
import { DAY, json, readBody, requireValue } from './shared.js'

// How long a reset of the password is shown to whoever signs in.
const TOLD = 90 * DAY

// A phone remembers what it has shown, the server only says what has happened. So nobody who came in with a
// code can take the message away from the owner of the diary.
export async function standing(db, id) {
  try {
    const resets = await db
      .prepare('SELECT at FROM password_resets WHERE owner=? AND at>? ORDER BY at')
      .bind(id, Date.now() - TOLD)
      .all()
    return { resets: resets.results.map(({ at }) => at) }
  } catch {
    // The table comes with the next schema.sql, the diary opens all the same.
    return {}
  }
}

// Every table of a person names users(id) with ON DELETE CASCADE, so one row takes all of them along. The
// tables without such a column are cleaned here by hand. tests/leaving.mjs walks through schema.sql and fails
// for a table that keeps something.
export async function deleteAccount(request, db, user, headers) {
  const { password } = await readBody(request)
  const { id } = user
  await throttle(db, [[`password:${id}`, 12]], 15 * 60000)
  const hash = await provenPassword(db, id, password, 'Пароль не подошёл.')
  const gone = 'NOT EXISTS (SELECT 1 FROM users WHERE id=?)'
  const empty = 'NOT EXISTS (SELECT 1 FROM users)'
  const [deleted] = await db.batch([
    // Without an administrator nobody could invite, reset a password or change the key of Claude.
    db
      .prepare(
        `DELETE FROM users WHERE id=? AND password_hash=?
         AND (admin=0 OR NOT EXISTS (SELECT 1 FROM users WHERE id<>?)) RETURNING id`,
      )
      .bind(id, hash, id),
    db
      .prepare(`DELETE FROM invites WHERE (hash LIKE ? AND ${gone}) OR ${empty}`)
      .bind(`reset:${id}:%`, id),
    db.prepare(`DELETE FROM ai_usage WHERE bucket LIKE ? AND ${gone}`).bind(`%user:${id}:%`, id),
    // The last one takes the key of Claude along. The code of the owner opens the empty installation again.
    db.prepare(`DELETE FROM settings WHERE ${empty}`).bind(),
  ])
  requireValue(
    deleted.results.length,
    user.admin
      ? 'Ты администратор. Пока на сайте есть другие люди, ему нельзя остаться без администратора.'
      : 'Пароль уже изменился. Войдите заново.',
    409,
  )
  return json({ ok: true }, 200, headers)
}
