import { shift } from '../src/day.js'
import { hungry } from '../src/pet.js'
import {
  FRESH,
  MORNING,
  NIGHT,
  anyOn,
  dueNow,
  message,
  petLine,
  petTopic,
  remindersOf,
  wanted,
} from '../src/reminders.js'
import { throttle } from './limits.js'
import { LINES, said } from './petLines.js'
import { pushAddress, pushKeys, sender } from './push.js'
import { json, readBody, requireValue } from './shared.js'

const MOST_DEVICES = 5
// A run of the free plan may make fifty requests. Who is left waits for the next run.
const MOST_MESSAGES = 40
const TWO_HOURS = 2 * 3600
const HOUR = 3600000

export function zoneName(value) {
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
    .prepare(
      `SELECT d.lang,d.state,p.name pet FROM devices d
       LEFT JOIN pet_parents m ON m.owner=d.owner LEFT JOIN pets p ON p.id=m.pet WHERE d.session=?`,
    )
    .bind(session.hash)
    .first()
  const { show = [], line } = row ? JSON.parse(row.state) : {}
  const words = (kind) => {
    if (kind !== 'pet') return message(kind, row.lang)
    return row.pet == null ? null : said(row.lang, row.pet, ...line)
  }
  return json({ lang: row?.lang ?? null, reminders: show.map(words).filter(Boolean) })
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

// The topic and the number of the line that a pet says on this phone now, or null. It is quiet during a
// rest and while it is on a visit.
function petSays(
  { owner, date, state, later, foodless, seen, rests, reminders },
  row,
  goals,
  day,
  lines,
) {
  const resting = JSON.parse(rests).some(([from, until]) => date >= from && date <= until)
  if (resting || !row.awake) return null
  const past = [...lines.get(owner).values()]
  // Once a day, on whatever phone. Only a phone that did not get it is told again.
  if (past.some(([day]) => day === date) && state.pet?.day !== date) return null
  const none = later && (foodless || hungry(goals, JSON.parse(row.eaten), date))
  const topic = petTopic(goals, { ...day, foodless: none }, date, later)
  if (!topic) return null
  const { daily } = remindersOf(reminders).pet
  const line = petLine({ past, topic, count: LINES[topic].ru.length, daily, seen }, date)
  return line == null ? null : [topic, line]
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
         json_extract(u.goals,'$.steps') steps,json_extract(u.goals,'$.week') week,
         json_extract(u.goals,'$.weekSince') weekSince,json_extract(u.goals,'$.foodDays') foodDays,
         json_extract(u.goals,'$.ease') ease,json_extract(u.goals,'$.putOff') putOff,
         json_extract(u.goals,'$.course') course,m.pet,m.foodless,m.seen,p.rests
       FROM devices d JOIN sessions s ON s.hash=d.session JOIN users u ON u.id=d.owner
         LEFT JOIN pet_parents m ON m.owner=d.owner LEFT JOIN pets p ON p.id=m.pet
       WHERE s.expires>? AND json_extract(u.goals,'$.reminders') IS NOT NULL
       ORDER BY d.created`,
    )
    .bind(now)
    .all()
  // What every person has heard lately, on whatever phone.
  const heard = new Map()
  const lines = new Map()
  for (const row of results) {
    const { sent = [], said = [] } = JSON.parse(row.state)
    heard.set(row.owner, [...(heard.get(row.owner) ?? []), ...sent])
    // Two phones get the same line, that is one message.
    if (!lines.has(row.owner)) lines.set(row.owner, new Map())
    for (const one of said) lines.get(row.owner).set(one[0], one)
  }
  const phones = []
  for (const row of results) {
    const reminders = JSON.parse(row.reminders)
    if (!anyOn(reminders)) continue
    const state = JSON.parse(row.state)
    // Two a day and three hours apart is a promise of the pet. Without one that speaks every reminder
    // keeps its own time.
    const speaks = row.pet != null && reminders.pet?.on === true
    const due = dueNow(
      {
        ...{ reminders, zone: row.zone, state, since: row.created },
        heard: speaks ? heard.get(row.owner) : [],
      },
      now,
    )
    if (!speaks) {
      due.kinds = due.kinds.filter((kind) => kind !== 'pet')
      due.left = due.kinds.length
    }
    if (due.kinds.length && due.left > 0)
      phones.push({ ...row, ...due, reminders, before: row.state, state })
  }
  if (!phones.length) return

  // `awake`: whether anybody has written a word for this pet lately. If not, it is on a visit.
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
         (SELECT count FROM steps
          WHERE owner=json_extract(c.value,'$[1]') AND date=json_extract(c.value,'$[2]')) steps,
         (SELECT count(*) FROM steps
          WHERE owner=json_extract(c.value,'$[1]') AND source='device'
            AND date>=date(json_extract(c.value,'$[2]'),'-7 days')
            AND date<json_extract(c.value,'$[2]')) sends,
         (SELECT json_group_array(json_array(date,json_extract(data,'$.kcal'))) FROM entries
          WHERE owner=json_extract(c.value,'$[1]') AND type='meals'
            AND date>=date(json_extract(c.value,'$[2]'),'-9 days')
            AND date<json_extract(c.value,'$[2]')) eaten,
         (SELECT count(*) FROM pet_parents a JOIN pet_parents b ON b.pet=a.pet
          WHERE a.owner=json_extract(c.value,'$[1]') AND (
            EXISTS (SELECT 1 FROM entries WHERE owner=b.owner AND type<>'tasks'
              AND date>=date(json_extract(c.value,'$[2]'),'-3 days'))
            OR EXISTS (SELECT 1 FROM water WHERE owner=b.owner AND ml>0
              AND date>=date(json_extract(c.value,'$[2]'),'-3 days'))
            OR EXISTS (SELECT 1 FROM steps WHERE owner=b.owner AND source='manual'
              AND date>=date(json_extract(c.value,'$[2]'),'-3 days')))) awake,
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
    const foodDays = phone.foodDays ? JSON.parse(phone.foodDays) : {}
    const day = {
      complete: foodDays[date],
      ...{ kcal: row.kcal, meals: row.meals, weighed: row.weighed },
      ...{ steps: row.steps, sends: row.sends },
      workouts: JSON.parse(row.workouts),
    }
    const goals = {
      ...{ kcal: phone.kcal, steps: phone.steps, weekSince: phone.weekSince, foodDays },
      reminders: phone.reminders,
      week: phone.week && JSON.parse(phone.week),
      ease: phone.ease && JSON.parse(phone.ease),
      putOff: phone.putOff && JSON.parse(phone.putOff),
      course: phone.course && JSON.parse(phone.course),
    }
    let show = phone.kinds.filter((kind) => kind !== 'pet' && wanted(kind, goals, day, date))
    show = show.slice(0, phone.left)
    // The pet speaks alone, never together with another reminder.
    const line = !show.length && phone.kinds.includes('pet') && petSays(phone, row, goals, day, lines)
    if (line) show = ['pet']
    if (!show.length) continue
    const recent = (state.sent ?? []).filter(([moment]) => moment > now - 24 * HOUR)
    const next = { ...state, show, sent: [...recent, [now, show.length]] }
    if (line) {
      const past = (state.said ?? []).filter(([day]) => day > shift(date, -FRESH) && day !== date)
      // `line` stays also when sending fails: the phone may ask for it all the same.
      Object.assign(next, { line, said: [...past, [date, ...line, now]] })
    }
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
          // It never arrived, so it takes nobody's turn.
          sent: next.sent.slice(0, -1),
          ...(show.includes('pet') && { said: next.said.slice(0, -1) }),
          ...Object.fromEntries(show.map((kind) => [kind, { ...next[kind], ok: false }])),
        }),
      ]),
    )
}
