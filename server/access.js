// Who may read a diary. Only its owner opens it, signed in on an own phone. The administrator can close an
// access and ask for one, the question waits in share_asks until the owner answers.
import { throttle } from './limits.js'
import { DAY, TYPES, json, readBody, requireValue, text } from './shared.js'

export const profile = (row) => ({
  id: row.id,
  username: row.username,
  name: row.name,
  admin: Boolean(row.admin),
})
const withTypes = (row) => ({ ...row, types: JSON.parse(row.types) })

// Others decide by this name whom they let read. A line break, an invisible sign or one that turns the text
// around could make it look like somebody else's.
export const shownName = (value) =>
  text(typeof value === 'string' ? value.replace(/\s+/g, ' ').replace(/\p{C}/gu, '') : value, 48, false)

// The questions to this person, for the administrator also those that wait for others. The diary opens
// without them while the table is not there yet.
async function questions(db, user) {
  try {
    const { results } = await db
      .prepare(
        `SELECT a.owner,a.viewer,a.types,u.name,u.username,u.admin
         FROM share_asks a JOIN users u ON u.id=a.viewer
         WHERE a.owner=? OR ?=1 ORDER BY a.created,a.viewer`,
      )
      .bind(user.id, +user.admin)
      .all()
    return results.map((row) => ({ ...withTypes(row), admin: Boolean(row.admin) }))
  } catch {
    return []
  }
}

export async function people(db, user) {
  const rows = await db
    .prepare(
      `SELECT u.id,u.username,u.name,u.admin,s.types FROM users u
    LEFT JOIN shares s ON s.owner=u.id AND s.viewer=?
    WHERE u.id=? OR ?=1 OR s.types IS NOT NULL
    ORDER BY u.id=? DESC, u.created, u.id`,
    )
    .bind(user.id, user.id, +user.admin, user.id)
    .all()
  const people = rows.results.map((row) => ({
    ...profile(row),
    types: row.id === user.id ? TYPES : JSON.parse(row.types || '[]'),
  }))
  // The administrator sees every access, everybody else who may read the own diary.
  const { results: permissions } = user.admin
    ? await db.prepare('SELECT owner,viewer,types FROM shares').all()
    : await db
        .prepare(
          `SELECT s.owner,s.viewer,s.types,u.name,u.username FROM shares s JOIN users u ON u.id=s.viewer
           WHERE s.owner=? ORDER BY u.created,u.id`,
        )
        .bind(user.id)
        .all()
  return json({ people, shares: permissions.map(withTypes), asks: await questions(db, user) })
}

export async function share(request, db, user) {
  const body = await readBody(request)
  const owner = text(body.owner, 36)
  const viewer = text(body.viewer, 36)
  const own = owner === user.id
  requireValue(own || user.admin, 'Нет доступа.', 403)
  requireValue(
    Array.isArray(body.types) && body.types.every((t) => TYPES.includes(t)) && owner !== viewer,
    'Проверьте участников и категории доступа.',
  )
  const types = JSON.stringify([...new Set(body.types)])
  // An answer to a question only adds to what is open now. The page that answers may be hours old, and what was
  // closed on another phone since then stays closed.
  const adds = own && body.add === true
  const answered = db.prepare('DELETE FROM share_asks WHERE owner=? AND viewer=?').bind(owner, viewer)
  if (adds && !body.types.length) {
    await answered.run()
    return json({ ok: true })
  }
  // A member can only name people who are known already, so nobody can look for others here.
  const known = await db
    .prepare(
      `SELECT count(*) n FROM users u WHERE (u.id=?1 AND ?3=1) OR (u.id=?2 AND (?3=1 OR u.admin=1
         OR EXISTS (SELECT 1 FROM share_asks WHERE owner=?1 AND viewer=?2)
         OR EXISTS (SELECT 1 FROM shares WHERE (owner=?1 AND viewer=?2) OR (owner=?2 AND viewer=?1))))`,
    )
    .bind(owner, viewer, +user.admin)
    .first()
  requireValue(known.n === (user.admin ? 2 : 1), 'Участник не найден.', 404)

  const empty = db
    .prepare('DELETE FROM shares WHERE owner=? AND viewer=? AND json_array_length(types)=0')
    .bind(owner, viewer)
  if (own) {
    await db.batch([
      db
        .prepare(
          `INSERT INTO shares(owner,viewer,types) VALUES (?,?,?)
           ON CONFLICT(owner,viewer) DO UPDATE SET types=${
             adds
               ? `(SELECT json_group_array(value) FROM (SELECT value FROM json_each(shares.types)
                    UNION SELECT value FROM json_each(excluded.types)))`
               : 'excluded.types'
           }`,
        )
        .bind(owner, viewer, types),
      empty,
      answered,
    ])
    return json({ ok: true })
  }
  // A no is an answer: the same question cannot come again and again. Closing everything is never held up.
  if (body.types.length) await throttle(db, [[`ask:${owner}:${viewer}`, 5]], DAY)
  // What somebody else takes out is closed at once. What somebody else adds is only a question.
  const [, , , asked] = await db.batch([
    db
      .prepare(
        `UPDATE shares SET types=(SELECT json_group_array(j.value) FROM json_each(shares.types) j
           WHERE j.value IN (SELECT value FROM json_each(?))) WHERE owner=? AND viewer=?`,
      )
      .bind(types, owner, viewer),
    empty,
    answered,
    db
      .prepare(
        `INSERT INTO share_asks(owner,viewer,types,created)
         SELECT ?1,?2,more,?4 FROM (SELECT json_group_array(w.value) more FROM json_each(?3) w
           WHERE NOT EXISTS (SELECT 1 FROM shares s, json_each(s.types) j
             WHERE s.owner=?1 AND s.viewer=?2 AND j.value=w.value))
         WHERE json_array_length(more)>0 RETURNING types`,
      )
      .bind(owner, viewer, types, Date.now()),
  ])
  return json({ ok: true, asked: JSON.parse(asked.results[0]?.types ?? '[]') })
}
