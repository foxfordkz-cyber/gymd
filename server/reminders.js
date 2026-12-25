import { MORNING, NIGHT, anyOn, dueNow, message, wanted } from '../src/reminders.js'
import { throttle } from './limits.js'
import { pushAddress, pushKeys, sender } from './push.js'
import { json, readBody, requireValue } from './shared.js'

const MOST_DEVICES = 5
// A run of the free plan may make fifty requests. Who is left waits for the next run.
const MOST_MESSAGES = 40
const TWO_HOURS = 2 * 3600
const HOUR = 3600000

function zoneName(value) {
  let known = typeof value === 'string' && /^[A-Za-z0-9_+/-]{1,64}$/.test(value)
  try {
    if (known) new Intl.DateTimeFormat('en-GB', { timeZone: value })
  } catch {
    known = false
  }
  requireValue(known, 'Проверь часовой пояс телефона.')
  return value
}

// One phone belongs to one session: signing out, a new password and a reset take it away as well.
export async function device(request, env, session, site) {
  const db = env.DB
  const owner = session.user.id
  if (request.method === 'GET') {
    const row = await db.prepare('SELECT 1 FROM devices WHERE session=?').bind(session.hash).first()
    return json({ on: Boolean(row) })
  }
  if (request.method === 'DELETE') {
    await db.prepare('DELETE FROM devices WHERE session=?').bind(session.hash).run()
    return json({ on: false })
  }
  requireValue(await pushKeys(env), 'Напоминания на этом сайте не настроены.', 503)
  await throttle(db, [[`device:${owner}`, 30]], HOUR)
  const body = await readBody(request)
  const endpoint = pushAddress(body.endpoint)
  requireValue(endpoint, 'Этот браузер присылает уведомления через незнакомый сервис.')
  requireValue(['ru', 'kk'].includes(body.lang), 'Проверь язык.')
  const zone = zoneName(body.zone)
  const [, saved] = await db.batch([
    // The browser belongs to whoever is signed in now.
    db.prepare('DELETE FROM devices WHERE endpoint=? AND session<>?').bind(endpoint, session.hash),
    db
      .prepare(
        `INSERT INTO devices(id,owner,session,endpoint,site,lang,zone,created)
         SELECT ?,?,?,?,?,?,?,?
         WHERE (SELECT count(*) FROM devices WHERE owner=? AND session<>?) < ?
         ON CONFLICT(session) DO UPDATE
         SET endpoint=excluded.endpoint,site=excluded.site,lang=excluded.lang,zone=excluded.zone
         RETURNING id`,
      )
      .bind(
        ...[crypto.randomUUID(), owner, session.hash, endpoint, site, body.lang, zone, Date.now()],
        ...[owner, session.hash, MOST_DEVICES],
      ),
  ])
  requireValue(
    saved.results.length,
    'Напоминания уже включены на пяти устройствах. Сначала выключи их на одном.',
    409,
  )
  return json({ on: true })
}

// What the phone shows after it was woken. The words are not in the push message itself.
export async function current(db, session) {
  const row = await db
    .prepare('SELECT lang,state FROM devices WHERE session=?')
    .bind(session.hash)
    .first()
  const kinds = row ? (JSON.parse(row.state).show ?? []) : []
  return json({ lang: row?.lang ?? null, reminders: kinds.map((kind) => message(kind, row.lang)) })
}

export async function trial(env, session) {
  const db = env.DB
  await throttle(db, [[`trial:${session.user.id}`, 10]], HOUR)
  const row = await db
    .prepare(
      `UPDATE devices SET state=json_set(state,'$.show',json('["trial"]'))
       WHERE session=? RETURNING id,endpoint,site`,
    )
    .bind(session.hash)
    .first()
  requireValue(row, 'На этом телефоне напоминания выключены.', 409)
  const keys = await pushKeys(env)
  requireValue(keys, 'Напоминания на этом сайте не настроены.', 503)
  const result = await sender(keys, Date.now())(row, 600)
  if (result === 'gone') await db.prepare('DELETE FROM devices WHERE id=?').bind(row.id).run()
  requireValue(
    result !== 'gone',
    'Телефон больше не принимает уведомления. Включи их здесь ещё раз.',
    409,
  )
  requireValue(result === 'sent', 'Сервис уведомлений не ответил. Попробуй позже.', 502)
  return json({ ok: true })
}

// The end of a rest behind a locked screen, called by the clock of this session. After a minute it is of no
// use any more. The phone knows itself what to show, see src/signal.js.
export async function signal(env, session, now = Date.now()) {
  const db = env.DB
  const keys = await pushKeys(env)
  const row = await db
    .prepare(
      `SELECT d.id,d.endpoint,d.site FROM devices d JOIN sessions s ON s.hash=d.session
       WHERE d.session=? AND s.expires>?`,
    )
    .bind(session, now)
    .first()
  if (!keys || !row) return
  const result = await sender(keys, now)(row, 60, { urgency: 'high', topic: 'rest' })
  if (result === 'gone') await db.prepare('DELETE FROM devices WHERE id=?').bind(row.id).run()
}

// Runs every quarter of an hour. Two reads and two writes, however many phones there are.
export async function remind(env, now = Date.now()) {
  const db = env.DB
  const keys = await pushKeys(env)
  if (!keys) return
  const { results } = await db
    .prepare(
      `SELECT d.id,d.owner,d.endpoint,d.site,d.zone,d.created,d.state,
         json_extract(u.goals,'$.reminders') reminders,json_extract(u.goals,'$.kcal') kcal,
         json_extract(u.goals,'$.week') week,json_extract(u.goals,'$.weekSince') weekSince,
         json_extract(u.goals,'$.foodDays') foodDays,json_extract(u.goals,'$.ease') ease
       FROM devices d JOIN sessions s ON s.hash=d.session JOIN users u ON u.id=d.owner
       WHERE s.expires>? AND json_extract(u.goals,'$.reminders') IS NOT NULL
       ORDER BY d.created`,
    )
    .bind(now)
    .all()
  const phones = []
  for (const row of results) {
    const reminders = JSON.parse(row.reminders)
    if (!anyOn(reminders)) continue
    const state = JSON.parse(row.state)
    const due = dueNow({ reminders, zone: row.zone, state, since: row.created }, now)
    if (due.kinds.length) phones.push({ ...row, ...due, before: row.state, state })
  }
  if (!phones.length) return

  const days = await db
    .prepare(
      `SELECT json_extract(c.value,'$[0]') id,
         (SELECT json_group_array(json(data)) FROM entries
          WHERE owner=json_extract(c.value,'$[1]') AND date=json_extract(c.value,'$[2]')
            AND type='workouts') workouts,
         (SELECT total(json_extract(data,'$.kcal')) FROM entries
          WHERE owner=json_extract(c.value,'$[1]') AND date=json_extract(c.value,'$[2]')
            AND type='meals') kcal,
         (SELECT count(*) FROM entries
          WHERE owner=json_extract(c.value,'$[1]') AND date=json_extract(c.value,'$[2]')
            AND type='meals') meals,
         (SELECT max(date) FROM entries
          WHERE owner=json_extract(c.value,'$[1]') AND date<=json_extract(c.value,'$[2]')
            AND type='weight' AND json_extract(data,'$.kg') IS NOT NULL) weighed
       FROM json_each(?) c`,
    )
    .bind(JSON.stringify(phones.map(({ id, owner, date }) => [id, owner, date])))
    .all()
  const diary = new Map(days.results.map((row) => [row.id, row]))

  const ready = []
  for (const phone of phones) {
    const { date, state } = phone
    const row = diary.get(phone.id)
    const day = {
      ...{ kcal: row.kcal, meals: row.meals, weighed: row.weighed },
      workouts: JSON.parse(row.workouts),
      complete: phone.foodDays ? JSON.parse(phone.foodDays)[date] : undefined,
    }
    const goals = {
      ...{ kcal: phone.kcal, weekSince: phone.weekSince },
      week: phone.week && JSON.parse(phone.week),
      ease: phone.ease && JSON.parse(phone.ease),
    }
    const show = phone.kinds.filter((kind) => wanted(kind, goals, day, date))
    if (!show.length) continue
    const next = { ...state, show }
    for (const kind of show)
      next[kind] = {
        day: date,
        ok: true,
        tries: (state[kind]?.day === date ? state[kind].tries : 0) + 1,
      }
    ready.push({ ...phone, show, next, after: JSON.stringify(next) })
  }
  if (!ready.length) return
  const chosen = ready.slice(0, MOST_MESSAGES)
  // The mark is made before the message leaves. A run that breaks off loses one, it never sends two,
  // and of two runs at the same time only one gets the phone.
  const mark = (rows) =>
    db
      .prepare(
        `UPDATE devices SET state=json_extract(c.value,'$[2]') FROM json_each(?) c
         WHERE devices.id=json_extract(c.value,'$[0]') AND devices.state=json_extract(c.value,'$[1]')
         RETURNING devices.id`,
      )
      .bind(JSON.stringify(rows))
      .all()
  const claimed = new Set(
    (await mark(chosen.map((p) => [p.id, p.before, p.after]))).results.map((row) => row.id),
  )
  const send = sender(keys, now)
  const outcome = await Promise.all(
    chosen
      .filter((phone) => claimed.has(phone.id))
      .map(async (phone) => {
        // A phone without a network must not be woken by it at night.
        const ttl = Math.min(TWO_HOURS, (NIGHT - Math.max(phone.minute, MORNING)) * 60)
        return [phone, await send(phone, ttl)]
      }),
  )
  const gone = outcome.filter(([, result]) => result === 'gone').map(([phone]) => phone.id)
  if (gone.length)
    await db
      .prepare('DELETE FROM devices WHERE id IN (SELECT value FROM json_each(?))')
      .bind(JSON.stringify(gone))
      .run()
  const failed = outcome.filter(([, result]) => result === 'failed')
  if (failed.length)
    await mark(
      failed.map(([{ id, after, next, show }]) => [
        id,
        after,
        JSON.stringify({
          ...next,
          ...Object.fromEntries(show.map((kind) => [kind, { ...next[kind], ok: false }])),
        }),
      ]),
    )
}
