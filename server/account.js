// What an account has to be told, and its end.
import { CONSENT } from '../src/consent.js'
import { throttle } from './limits.js'
import { provenPassword } from './password.js'
import { DAY, json, readBody, requireValue } from './shared.js'

// How long every reset of the password is shown to whoever signs in. The last one is shown for good: somebody
// may come back only after months.
const TOLD = 90 * DAY

// Both ticks and the text that is valid now. The age and the consent are asked apart from each other.
export function checkConsent({ adult, agree, consent, lang }) {
  requireValue(
    adult === true && agree === true,
    'Нужны две отметки: возраст от 18 лет и согласие с правилами. Если их не видно, обнови страницу.',
  )
  requireValue(
    consent === CONSENT && ['ru', 'kk'].includes(lang),
    'Текст правил обновился. Обнови страницу и прочитай его ещё раз.',
    409,
  )
}

export const consentOf = (db, id, lang) =>
  db
    .prepare(
      'INSERT OR IGNORE INTO consents(owner,version,lang,adult,at) SELECT id,?,?,1,? FROM users WHERE id=?',
    )
    .bind(CONSENT, lang, Date.now(), id)

export async function saveConsent(request, db, id) {
  const body = await readBody(request)
  checkConsent(body)
  await consentOf(db, id, body.lang).run()
  return json({ ok: true })
}

// What the page has to say at the sign-in. `agreed` is null for whoever has not answered the text of today.
// A phone remembers which resets it has shown, the server only says what has happened: so nobody who came in
// with a code can take the message away from the owner of the diary.
export async function standing(db, { id, admin }) {
  try {
    const [resets, answers, problems] = await db.batch([
      db
        .prepare(
          `SELECT at FROM password_resets WHERE owner=?1
           AND (at>?2 OR at=(SELECT MAX(at) FROM password_resets WHERE owner=?1)) ORDER BY at`,
        )
        .bind(id, Date.now() - TOLD),
      db.prepare('SELECT at FROM consents WHERE owner=? AND version=?').bind(id, CONSENT),
      ...(admin ? [db.prepare('SELECT COUNT(*) n FROM problems')] : []),
    ])
    return {
      resets: resets.results.map(({ at }) => at),
      rules: CONSENT,
      agreed: answers.results[0]?.at ?? null,
      // How many messages about problems wait for the administrator.
      ...(admin && { problems: problems.results[0].n }),
    }
  } catch {
    // The tables come with the next schema.sql, the diary opens all the same.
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
    // A pet of two stays with the other parent, a pet of one goes with its name and its days.
    db
      .prepare('DELETE FROM pets WHERE keeper IS NULL AND id NOT IN (SELECT pet FROM pet_parents)')
      .bind(),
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
