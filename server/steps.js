import { dateKey, json, readBody, requireValue, text } from './shared.js'
import { digest, random, throttle } from './limits.js'

// The Android app from android/. Its certificate is no secret, but every installation signs its own app,
// so the fingerprint is a setting. Without it the site offers only the manual way.
export const STEPS_APP = 'io.github.foxfordkz_cyber.gymd'
export function signedBy(env) {
  const hex = String(env.STEPS_APP_FINGERPRINT ?? '').replace(/[^0-9a-f]/gi, '')
  return hex.length === 64 ? hex.toUpperCase().match(/../g).join(':') : null
}
// Android reads this file once when the app is installed, and only then opens our links in it.
export function assetLinks(env) {
  const print = signedBy(env)
  if (!print) return null
  const target = {
    namespace: 'android_app',
    package_name: STEPS_APP,
    sha256_cert_fingerprints: [print],
  }
  const response = json([{ relation: ['delegate_permission/common.handle_all_urls'], target }])
  response.headers.set('X-Content-Type-Options', 'nosniff')
  return response
}

export const stepEntry = ({ date, count, source }) => ({
  id: 'steps-' + date,
  type: 'steps',
  date,
  count,
  ...(source && { source }),
})

export function stepHistory(db, owner, viewer, from, to) {
  return db
    .prepare(
      `SELECT date,count,CASE WHEN owner=? THEN source END AS source FROM steps
       WHERE owner=? AND date BETWEEN ? AND ? AND (owner=? OR EXISTS (
         SELECT 1 FROM shares s, json_each(s.types) j
         WHERE s.owner=? AND s.viewer=? AND j.value='steps'
       )) ORDER BY date`,
    )
    .bind(viewer, owner, from, to, viewer, owner, viewer)
}

export async function stepKeys(db, owner, request) {
  if (request.method === 'GET') {
    const { results } = await db
      .prepare('SELECT id,name,created FROM step_keys WHERE owner=? ORDER BY created DESC')
      .bind(owner)
      .all()
    return json({ keys: results })
  }
  const body = await readBody(request)
  if (request.method === 'DELETE') {
    const deleted = await db
      .prepare('DELETE FROM step_keys WHERE owner=? AND id=? RETURNING id')
      .bind(owner, text(body.id, 36))
      .first()
    requireValue(deleted, 'Ключ не найден.', 404)
    return json({ ok: true })
  }

  await throttle(db, [[`step-keys:${owner}`, 12]], 3600000)
  const name = text(body.name, 40, false) || 'Телефон'
  const key = 'gymd_steps_' + random()
  // Check capacity within the write, including when two tabs create keys together.
  const device = await db
    .prepare(
      `INSERT INTO step_keys(id,owner,hash,name,created)
       SELECT ?,?,?,?,? WHERE (SELECT count(*) FROM step_keys WHERE owner=?) < 5
       RETURNING id,name,created`,
    )
    .bind(crypto.randomUUID(), owner, await digest(key), name, Date.now(), owner)
    .first()
  requireValue(device, 'Уже есть пять ключей. Сначала отзови один.', 409)
  return json({ device, key })
}

// An account has no time zone and people travel, so a date is in the future only when that day has not
// begun even in the far east (UTC+13).
const today = () => new Date(Date.now() + 13 * 3600000).toISOString().slice(0, 10)

function reading(row, last) {
  const date = dateKey(row?.date)
  requireValue(date >= '0001-01-01' && date <= last, 'Проверь дату. Будущие дни недоступны.')
  const count = row.count
  requireValue(Number.isInteger(count) && count >= 0 && count <= 200000, 'Введи от 0 до 200 000 шагов.')
  return { date, count }
}

export async function saveSteps(db, owner, body) {
  const { date, count } = reading(body, today())
  await db
    .prepare(
      `INSERT INTO steps(owner,date,count,source,updated) VALUES (?,?,?,'manual',?)
       ON CONFLICT(owner,date) DO UPDATE SET count=excluded.count,source='manual',updated=excluded.updated`,
    )
    .bind(owner, date, count, Date.now())
    .run()
  return json({ entry: stepEntry({ date, count, source: 'manual' }) })
}

function deviceDays(body) {
  // Life Dashboard also sends intervals. Only use Health Connect's deduplicated daily totals.
  const android = body.source === 'health_connect'
  requireValue(
    !(android && body.days !== undefined) &&
      !((android || body.days !== undefined) && (body.date !== undefined || body.count !== undefined)),
    'Передай один итог или список дней.',
  )
  const rows = android ? body.daily_totals : body.days === undefined ? [body] : body.days
  requireValue(Array.isArray(rows) && rows.length >= 1 && rows.length <= 31, 'Передай от 1 до 31 дня.')
  const last = today()
  const days = rows.map((row) => {
    requireValue(row && row.owner === undefined, 'Проверь поля записи.')
    return reading(android ? { date: row.date, count: row.steps } : row, last)
  })
  requireValue(new Set(days.map((d) => d.date)).size === days.length, 'Даты не должны повторяться.')
  return days
}

export async function deviceSteps(db, request) {
  const key = /^Bearer (gymd_steps_[a-f0-9]{64})$/i.exec(request.headers.get('Authorization'))?.[1]
  const denied = 'Ключ недействителен.'
  requireValue(key, denied, 401)
  const hash = await digest(key)
  const device = await db.prepare('SELECT id FROM step_keys WHERE hash=?').bind(hash).first()
  requireValue(device, denied, 401)
  await throttle(db, [[`steps:${device.id}`, 30]], 15 * 60000)
  const body = await readBody(request, 256 * 1024)
  requireValue(body.owner === undefined && !new URL(request.url).search, 'Проверь адрес и поля запроса.')
  // A webhook connectivity test contains no records.
  if (
    body.test === true &&
    typeof body.message === 'string' &&
    ['date', 'count', 'days', 'daily_totals', 'steps'].every((field) => !(field in body))
  )
    return json({ ok: true })
  const days = deviceDays(body)

  // Resolve the owner again inside the write: revocation during upload must stop the entire batch.
  // Never reveal whether a row existed or was protected by a manual correction.
  const [active] = await db.batch([
    db.prepare('SELECT 1 FROM step_keys WHERE hash=?').bind(hash),
    db
      .prepare(
        `INSERT INTO steps(owner,date,count,source,updated)
       SELECT k.owner,json_extract(d.value,'$.date'),json_extract(d.value,'$.count'),'device',?
       FROM step_keys k, json_each(?) d WHERE k.hash=?
       ON CONFLICT(owner,date) DO UPDATE SET count=excluded.count,updated=excluded.updated
       WHERE steps.source='device' AND steps.count<>excluded.count`,
      )
      .bind(Date.now(), JSON.stringify(days), hash),
  ])
  requireValue(active.results.length, denied, 401)
  return json({ ok: true })
}
