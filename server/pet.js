import { shift } from '../src/day.js'
import { LEAST, formula, visibleGoals } from '../src/norms.js'
import { LOOK, MOST_REST, PETS, SLOW, clothesOf, daysTogether, petOf } from '../src/pet.js'
import { localTime } from '../src/reminders.js'
import { throttle } from './limits.js'
import { zoneName } from './reminders.js'
import { DAY, dateKey, json, readBody, requireValue, text } from './shared.js'

// The rules are in src/pet.js, docs/pet.md explains them. This file reads both diaries, and the numbers
// of the other parent end here: the answer holds what petOf() returns and nothing else.

// Where nothing is known about the phone. The rest of the Worker counts its weeks there too.
const HOME = 'Asia/Almaty'
const MOST_CARE = 50
// Requests of one person in an hour. Each reads about a thousand rows, and the whole site has five million
// in a day.
const HOURLY = { 'GET pet': 120, 'POST pet/care': 80 }
// So long a removed pet can be brought back.
const BACK = 30 * DAY
const noPet = 'Питомца нет.'
const noInvite = 'Приглашения больше нет.'

const utc = (now, days = 0) => new Date(now + days * DAY).toISOString().slice(0, 10)

// The day and the hour of a person. `date` is the day that the phone shows.
function clock(zone, now, date) {
  const local = localTime(now, zone)
  if (date && date !== local.date) return { date, hour: date < local.date ? 24 : 0 }
  return { date: local.date, hour: Math.floor(local.minute / 60) }
}

// What a request tells about the time of its phone.
function phoneTime(request, { date, zone }, now) {
  if (date != null) {
    // A day that has begun somewhere on earth and is not over everywhere.
    const day = dateKey(date)
    const [first, last] = [-12, 14].map((hours) => utc(now + hours * 3600000))
    requireValue(day >= first && day <= last, 'Проверь дату.')
  }
  const asked = zone == null ? null : zoneName(zone)
  let guess = null
  try {
    guess = request.cf?.timezone ? zoneName(request.cf.timezone) : null
  } catch {
    // Cloudflare does not know the place.
  }
  return { date, zone: asked ?? guess, here: true }
}

// The norm that the screens show. Where they hide a saved one because it is too low to be safe, the
// pet takes the one of the formula: a full bowl must never praise eating too little.
export function safeGoals(goals, kg, date) {
  const shown = goals.about ? visibleGoals(goals, kg, date) : goals
  if (goals.kcal && !shown.kcal) {
    const { kcal, protein, fat } = formula(goals, kg, date)
    if (kcal) return { ...shown, kcal, protein, fat }
  }
  return shown.kcal < LEAST.f && shown.kcal > 0 ? { ...shown, kcal: LEAST.f } : shown
}

// Everything about the pet of a person in one round trip. `first` are writes that come before.
async function read(db, owner, now, first = []) {
  const from = utc(now, -LOOK - 2),
    to = utc(now, 1)
  const us =
    'WITH us AS (SELECT * FROM pet_parents WHERE pet=(SELECT pet FROM pet_parents WHERE owner=?))'
  const all = (sql, ...values) => db.prepare(sql).bind(...values)
  const rows = await db.batch([
    ...first,
    all(
      `SELECT p.id,p.kind,p.name,p.wears,p.born,p.counted,
         (SELECT count(*) FROM pet_days WHERE pet=p.id) grown,
         (SELECT json_group_array(date) FROM pet_days WHERE pet=p.id AND date>=?) recent,
         p.rests,(SELECT u.name FROM pet_invites i JOIN users u ON u.id=i.guest WHERE i.pet=p.id) waiting
       FROM pet_parents m JOIN pets p ON p.id=m.pet WHERE m.owner=?`,
      ...[from, owner],
    ),
    // The weight decides only whether the saved norm is safe, exactly as on the other screens.
    all(
      `${us} SELECT us.owner,us.since,us.zone,us.foodless,us.seen,u.name,u.goals,
         (SELECT max(json_extract(state,'$.said[#-1][3]')) FROM devices WHERE owner=us.owner) said,
         (SELECT json_extract(data,'$.kg') FROM entries WHERE owner=us.owner AND type='weight'
            AND date<=? AND json_extract(data,'$.kg') IS NOT NULL ORDER BY date DESC LIMIT 1) kg,
         (SELECT types FROM shares WHERE owner=us.owner AND viewer=?) types
       FROM us JOIN users u ON u.id=us.owner ORDER BY us.place`,
      ...[owner, to, owner],
    ),
    // The same day as daysOf() of src/pet.js. A saved plan without a finished set is no training.
    all(
      `${us} SELECT e.owner,e.date,sum(e.type='meals') meals,
         total(CASE WHEN e.type='meals' THEN json_extract(e.data,'$.kcal') END) kcal,
         total(CASE WHEN e.type='meals' THEN json_extract(e.data,'$.protein') END) protein,
         total(CASE WHEN e.type='meals' THEN json_extract(e.data,'$.fat') END) fat,
         max(CASE WHEN e.type='sleep' THEN json_extract(e.data,'$.hours') END) sleep,
         max(e.type='weight') weighed,
         max(e.type='workouts' AND (json_type(e.data,'$.setsData') IS NOT 'array'
           OR json_extract(e.data,'$.sets')>0)) trained
       FROM us JOIN entries e ON e.owner=us.owner
       WHERE e.date BETWEEN ? AND ? AND e.type IN ('meals','workouts','sleep','weight')
       GROUP BY e.owner,e.date`,
      ...[owner, from, to],
    ),
    all(
      `${us} SELECT w.owner,w.date,w.ml water FROM us JOIN water w ON w.owner=us.owner
       WHERE w.date BETWEEN ? AND ? AND w.ml>0`,
      ...[owner, from, to],
    ),
    all(
      `${us} SELECT s.owner,s.date,s.count steps,s.source='manual' typed
       FROM us JOIN steps s ON s.owner=us.owner WHERE s.date BETWEEN ? AND ?`,
      ...[owner, from, to],
    ),
    all(
      `${us} SELECT e.id,e.owner,e.date,json_extract(e.data,'$.name') name,
         json_extract(e.data,'$.parts') parts,json_extract(e.data,'$.kcal') kcal,
         json_extract(e.data,'$.fat') fat
       FROM us JOIN entries e ON e.owner=us.owner
       WHERE e.date BETWEEN ? AND ? AND e.type='meals' ORDER BY e.created,e.id`,
      ...[owner, utc(now, -1), to],
    ),
    all(
      `${us} SELECT c.owner,c.date,c.kind,c.meal,c.count
       FROM us JOIN pet_care c ON c.pet=us.pet AND c.owner=us.owner WHERE c.date>=?`,
      ...[owner, utc(now, -1)],
    ),
    all(
      `SELECT i.pet id,p.name,p.kind,u.id sender,u.name senderName FROM pet_invites i
       JOIN pets p ON p.id=i.pet JOIN pet_parents m ON m.pet=i.pet JOIN users u ON u.id=m.owner
       WHERE i.guest=? ORDER BY i.created`,
      owner,
    ),
    all(
      'SELECT id,name,kind FROM pets WHERE keeper=? AND removed>? ORDER BY removed DESC,rowid DESC LIMIT 1',
      ...[owner, now - BACK],
    ),
  ])
  const [pets, parents, sums, water, steps, meals, care, invites, gone] = rows
    .slice(first.length)
    .map(({ results }) => results)
  return {
    ...{ pet: pets[0] ?? null, parents, days: [...sums, ...water, ...steps], meals, care },
    invites: invites.map(({ id, name, kind, sender, senderName }) => ({
      ...{ id, name, kind },
      from: { id: sender, name: senderName },
    })),
    gone: gone[0] ?? null,
    first: rows.slice(0, first.length),
  }
}

// The rows of read() as the rules want them, looked at by `owner`.
function stateOf({ pet, parents, days, meals, care }, owner, time, now) {
  const people = parents.map((row) => {
    const me = row.owner === owner
    const moment = clock((me && time.zone) || row.zone, now, me ? time.date : null)
    const own = {}
    for (const { owner: who, date, ...day } of days)
      if (who === row.owner) own[date] = { ...own[date], ...day }
    const fed = new Set(care.filter(({ kind }) => kind === 'feed').map(({ meal }) => meal))
    return {
      ...{ id: row.owner, name: row.name, me, since: row.since, ...moment, days: own },
      foodless: !!row.foodless,
      goals: safeGoals(JSON.parse(row.goals), row.kg, moment.date),
      sees: JSON.parse(row.types ?? '[]'),
      bowls: meals
        .filter((meal) => meal.owner === row.owner && meal.date === moment.date)
        .map(({ id, name, parts, kcal, fat }) => ({
          ...{ id, name, kcal, fat, fed: fed.has(id) },
          parts: parts && JSON.parse(parts),
        })),
    }
  })
  // Everybody cares on their own today. That the other one has fed it would tell that there was a meal.
  const total = { stroke: 0, play: 0, feed: 0 }
  for (const row of care)
    if (people.some((p) => p.id === row.owner && p.date === row.date))
      if (row.kind !== 'feed' || row.owner === owner) total[row.kind] += row.count
  const { id, kind, name, wears, born } = pet
  const waiting = pet.waiting == null ? null : { name: pet.waiting }
  const rests = JSON.parse(pet.rests)
  const state = { id, kind, name, wears, born, rests, parents: people, care: total, waiting }
  const today = people.map((p) => p.date).sort()[0]
  const start = shift(today, -SLOW)
  const recent = JSON.parse(pet.recent)
  const fresh = daysTogether(state, pet.counted > start ? pet.counted : start).filter(
    (day) => !recent.includes(day),
  )
  return { ...state, days: pet.grown + fresh.length, fresh, today }
}

// Days together are kept as soon as somebody looks, a changed diary cannot take them back.
const keep = (db, { id, fresh }) =>
  db
    .prepare(
      `INSERT OR IGNORE INTO pet_days(pet,date) SELECT p.id,d.value FROM pets p, json_each(?) d WHERE p.id=?`,
    )
    .bind(JSON.stringify(fresh), id)

async function show(db, owner, time, now, first) {
  const rows = await read(db, owner, now, first)
  if (!rows.pet) return { rows, body: { pet: null, invites: rows.invites, gone: rows.gone } }
  const state = stateOf(rows, owner, time, now)
  const writes = state.fresh.length ? [keep(db, state)] : []
  // The other parent needs to know when the day of this one is over. A phone that is already in the
  // next day of its zone sits somewhere else, for example behind a VPN.
  const row = rows.parents.find((parent) => parent.owner === owner)
  if (time.zone && time.zone !== row.zone && (time.date ?? '') <= localTime(now, time.zone).date)
    writes.push(db.prepare('UPDATE pet_parents SET zone=? WHERE owner=?').bind(time.zone, owner))
  // Whoever looks at the pet has opened Gymd, its messages were not in vain.
  if (time.here && row.said > row.seen)
    writes.push(db.prepare('UPDATE pet_parents SET seen=? WHERE owner=?').bind(now, owner))
  if (writes.length) await db.batch(writes)
  return { rows, state, body: { pet: petOf(state), invites: rows.invites } }
}

function petName(value) {
  const name = text(value, 100).replace(/\s+/g, ' ')
  // It stands on locked screens of two people, so no line breaks and no signs that turn the text.
  const fits = [...name].length <= 24 && /\p{L}/u.test(name) && !/[\p{Cc}\p{Cf}]/u.test(name)
  requireValue(fits, 'Имя питомца: от 1 до 24 символов, хотя бы одна буква.')
  return name
}
function petKind(value) {
  requireValue(PETS.includes(value), 'Выбери котёнка или капибару.')
  return value
}

// Only somebody who already shares a diary with this person, in either direction. The administrator
// sees the names of all members anyway. Nobody else learns whether an account exists.
async function guestOf(db, user, id) {
  const guest = text(id, 36)
  const known = await db
    .prepare(
      `SELECT 1 FROM users u WHERE u.id=? AND u.id<>? AND (?=1 OR EXISTS (
         SELECT 1 FROM shares WHERE (owner=u.id AND viewer=?) OR (owner=? AND viewer=u.id)))`,
    )
    .bind(guest, user.id, +user.admin, user.id, user.id)
    .first()
  requireValue(known, 'Участник не найден.', 404)
  return guest
}
const PARENTS = '(SELECT count(*) FROM pet_parents WHERE pet=p.id)'
// One open invitation for a pet, a new one takes the place of the old one.
const invite = (db, pet, guest, now) =>
  db
    .prepare(
      `INSERT INTO pet_invites(pet,guest,created) SELECT p.id,?,? FROM pets p
       WHERE p.id=? AND ${PARENTS}=1
       ON CONFLICT(pet) DO UPDATE SET guest=excluded.guest,created=excluded.created`,
    )
    .bind(guest, now, pet)

const taken = 'У тебя уже есть питомец.'
async function start(db, user, body, time, now) {
  const zone = time.zone ?? HOME
  const { date } = clock(zone, now, time.date)
  if (body.back != null) return bring(db, user, text(body.back, 36), date, zone, now)
  const name = petName(body.name)
  const kind = petKind(body.kind)
  const guest = body.invite == null ? null : await guestOf(db, user, body.invite)
  const id = crypto.randomUUID()
  const [, , parent] = await db.batch([
    // Left behind by deleted accounts, and those whose thirty days are over.
    db
      .prepare(
        `DELETE FROM pets WHERE removed<=? OR (removed IS NULL AND id NOT IN (SELECT pet FROM pet_parents))`,
      )
      .bind(now - BACK),
    db
      .prepare(
        `INSERT INTO pets(id,kind,name,born,counted,created) SELECT ?,?,?,?,?,?
         WHERE NOT EXISTS (SELECT 1 FROM pet_parents WHERE owner=?)`,
      )
      .bind(id, kind, name, date, date, now, user.id),
    db
      .prepare(
        `INSERT INTO pet_parents(owner,pet,place,since,zone) SELECT ?,id,1,?,? FROM pets WHERE id=?
         ON CONFLICT DO NOTHING RETURNING owner`,
      )
      .bind(user.id, date, zone, id),
    ...(guest ? [invite(db, id, guest, now)] : []),
  ])
  requireValue(parent.results.length, taken, 409)
}

// A pet that was removed comes back as it was.
async function bring(db, user, id, date, zone, now) {
  const [kept, parent] = await db.batch([
    db.prepare('SELECT 1 FROM pets WHERE id=? AND keeper=? AND removed>?').bind(id, user.id, now - BACK),
    db
      .prepare(
        `INSERT INTO pet_parents(owner,pet,place,since,zone,foodless)
         SELECT keeper,id,1,?,?,foodless FROM pets WHERE id=? AND keeper=? AND removed>?
         ON CONFLICT DO NOTHING RETURNING owner`,
      )
      .bind(date, zone, id, user.id, now - BACK),
    db
      .prepare(
        `UPDATE pets SET removed=NULL,keeper=NULL,counted=? WHERE id=? AND keeper=?
         AND EXISTS (SELECT 1 FROM pet_parents WHERE pet=pets.id)`,
      )
      .bind(date, id, user.id),
  ])
  requireValue(kept.results.length, 'Этого питомца уже не вернуть.', 404)
  requireValue(parent.results.length, taken, 409)
}

// The rests of the pet with a new one of so many days from today on, or without the rest of today.
function restsWith(rests, days, today) {
  const now = rests.find(([from, until]) => today >= from && today <= until)
  const others = rests.filter((rest) => rest !== now && rest[1] >= shift(today, -LOOK))
  const from = now?.[0] ?? today
  const until = shift(today, days - 1)
  return until >= from ? [...others, [from, until]] : others
}

async function change(db, user, body, time, now) {
  const { state } = await show(db, user.id, time, now)
  requireValue(state, noPet, 404)
  const { id } = state
  const name = body.name === undefined ? null : petName(body.name)
  const kind = body.kind === undefined ? null : petKind(body.kind)
  const { wears, rest, foodless } = body
  requireValue(wears == null || clothesOf(state.days).includes(wears), 'Этой вещи ещё нет.')
  const restful = rest === undefined || (Number.isInteger(rest) && rest >= 0 && rest <= MOST_REST)
  requireValue(restful, 'Отдых: от 1 до 14 дней.')
  requireValue(foodless === undefined || typeof foodless === 'boolean', 'Ответь да или нет.')
  requireValue(body.invite == null || state.parents.length === 1, 'У питомца уже двое.', 409)
  const writes = [
    db
      .prepare(
        'UPDATE pets SET name=coalesce(?,name),kind=coalesce(?,kind),wears=coalesce(?,wears) WHERE id=?',
      )
      .bind(name, kind, wears === undefined ? null : (wears ?? 'none'), id),
  ]
  if (rest !== undefined) {
    const { date } = state.parents.find((parent) => parent.me)
    const rests = JSON.stringify(restsWith(state.rests, rest, date))
    writes.push(db.prepare('UPDATE pets SET rests=? WHERE id=?').bind(rests, id))
  }
  // Only for this person, and nobody is told.
  if (foodless !== undefined)
    writes.push(db.prepare('UPDATE pet_parents SET foodless=? WHERE owner=?').bind(+foodless, user.id))
  if (body.invite === null) writes.push(db.prepare('DELETE FROM pet_invites WHERE pet=?').bind(id))
  if (body.invite != null) writes.push(invite(db, id, await guestOf(db, user, body.invite), now))
  await db.batch(writes)
}

async function answer(db, user, body, time, now) {
  const id = text(body.id, 36)
  requireValue(typeof body.yes === 'boolean', 'Ответь да или нет.')
  if (!body.yes) {
    const gone = await db
      .prepare('DELETE FROM pet_invites WHERE pet=? AND guest=? RETURNING pet')
      .bind(id, user.id)
      .first()
    return requireValue(gone, noInvite, 404)
  }
  const [invited, own] = await db.batch([
    db
      .prepare(
        `SELECT m.owner FROM pet_invites i JOIN pet_parents m ON m.pet=i.pet WHERE i.pet=? AND i.guest=?`,
      )
      .bind(id, user.id),
    db.prepare('SELECT 1 FROM pet_parents WHERE owner=?').bind(user.id),
  ])
  requireValue(invited.results.length, noInvite, 404)
  requireValue(!own.results.length, 'У тебя уже есть питомец. Сначала попрощайся с ним.', 409)
  // The days until now belong to the first parent alone.
  const { owner } = invited.results[0]
  const { state } = await show(db, owner, {}, now)
  requireValue(state?.id === id, noInvite, 404)
  const zone = time.zone ?? HOME
  const { date } = clock(zone, now, time.date)
  const [joined] = await db.batch([
    db
      .prepare(
        `INSERT INTO pet_parents(owner,pet,place,since,zone)
         SELECT i.guest,p.id,CASE WHEN EXISTS (SELECT 1 FROM pet_parents WHERE pet=p.id AND place=1)
           THEN 2 ELSE 1 END,?,?
         FROM pet_invites i JOIN pets p ON p.id=i.pet WHERE i.pet=? AND i.guest=? AND ${PARENTS}=1
         ON CONFLICT DO NOTHING RETURNING owner`,
      )
      .bind(date, zone, id, user.id),
    db
      .prepare(
        'UPDATE pets SET counted=? WHERE id=? AND EXISTS (SELECT 1 FROM pet_parents WHERE pet=? AND owner=?)',
      )
      .bind(date, id, id, user.id),
    // Whoever has a pet now cannot say yes to another one.
    db
      .prepare(
        'DELETE FROM pet_invites WHERE guest=? AND EXISTS (SELECT 1 FROM pet_parents WHERE owner=?)',
      )
      .bind(user.id, user.id),
  ])
  requireValue(joined.results.length, noInvite, 409)
}

// Nobody needs the consent of the other one. From here on each has an own pet with all its days, and
// nothing of the other diary. A pet of one person is put away and can be brought back for a while.
async function leave(db, user, body, time, now) {
  const { state } = await show(db, user.id, time, now)
  requireValue(state, noPet, 404)
  const { id } = state
  // A second tap must not remove the copy that the first one has made.
  requireValue(body.id == null || body.id === id, noPet, 404)
  if (state.parents.length > 1) {
    const copy = crypto.randomUUID()
    const made = 'EXISTS (SELECT 1 FROM pets WHERE id=?)'
    return db.batch([
      db
        .prepare(
          `INSERT INTO pets(id,kind,name,wears,born,counted,created,rests)
           SELECT ?,kind,name,wears,born,?,?,rests FROM pets p WHERE id=? AND ${PARENTS}=2
             AND EXISTS (SELECT 1 FROM pet_parents WHERE owner=? AND pet=p.id)`,
        )
        .bind(copy, state.today, now, id, user.id),
      db
        .prepare(`INSERT INTO pet_days(pet,date) SELECT ?,date FROM pet_days WHERE pet=? AND ${made}`)
        .bind(copy, id, copy),
      db
        .prepare(`UPDATE pet_care SET pet=? WHERE pet=? AND owner=? AND ${made}`)
        .bind(copy, id, user.id, copy),
      db
        .prepare(`UPDATE pet_parents SET pet=?,place=1 WHERE owner=? AND pet=? AND ${made}`)
        .bind(copy, user.id, id, copy),
      db.prepare('UPDATE pets SET counted=? WHERE id=?').bind(state.today, id),
    ])
  }
  // Somebody may say yes in this moment. Then there is a pet of two people, and nothing happens.
  const single = 'EXISTS (SELECT 1 FROM pets WHERE id=? AND keeper=?)'
  await db.batch([
    db
      .prepare(
        `UPDATE pets AS p SET removed=?,keeper=?,
           foodless=(SELECT foodless FROM pet_parents WHERE owner=?)
         WHERE id=? AND ${PARENTS}=1 AND EXISTS (SELECT 1 FROM pet_parents WHERE owner=? AND pet=p.id)`,
      )
      .bind(now, user.id, user.id, id, user.id),
    db.prepare(`DELETE FROM pet_invites WHERE pet=? AND ${single}`).bind(id, id, user.id),
    db.prepare(`DELETE FROM pet_care WHERE pet=? AND ${single}`).bind(id, id, user.id),
    db
      .prepare(`DELETE FROM pet_parents WHERE owner=? AND pet=? AND ${single}`)
      .bind(user.id, id, id, user.id),
  ])
}

// A stroke, a game or a bowl of today that is put in front of the pet: an own one, or one of the other
// diary when its meals are open to this person.
async function care(db, user, body, time, now) {
  const { kind } = body
  requireValue(['feed', 'stroke', 'play'].includes(kind), 'Проверь, что сделать с питомцем.')
  const meal = kind === 'feed' ? text(body.meal, 36) : ''
  const row = await db.prepare('SELECT zone FROM pet_parents WHERE owner=?').bind(user.id).first()
  requireValue(row, noPet, 404)
  const { date } = clock(time.zone ?? row.zone, now, time.date)
  const add = db
    .prepare(
      `INSERT INTO pet_care(pet,owner,date,kind,meal,count) SELECT m.pet,m.owner,?,?,?,1
       FROM pet_parents m WHERE m.owner=? AND (?='' OR EXISTS (
         SELECT 1 FROM entries e JOIN pet_parents o ON o.owner=e.owner
         WHERE e.id=? AND e.type='meals' AND e.date BETWEEN ? AND ? AND o.pet=m.pet
           AND (e.owner=m.owner OR EXISTS (
             SELECT 1 FROM shares s, json_each(s.types) t
             WHERE s.owner=e.owner AND s.viewer=m.owner AND t.value='meals'))))
       ON CONFLICT DO UPDATE SET count=min(${MOST_CARE},count+(kind<>'feed')) RETURNING kind`,
    )
    .bind(date, kind, meal, user.id, meal, meal, utc(now, -1), utc(now, 1))
  const old = db.prepare('DELETE FROM pet_care WHERE owner=? AND date<?').bind(user.id, shift(date, -7))
  const { rows, body: shown } = await show(db, user.id, time, now, [old, add])
  requireValue(rows.first[1].results.length, 'Этой миски сегодня нет.', 404)
  return shown
}

export async function petRoute(route, request, db, user, query) {
  const now = Date.now()
  const reads = route === 'GET pet'
  const body = reads ? { date: query.get('date'), zone: query.get('zone') } : await readBody(request)
  const time = phoneTime(request, body, now)
  const own = HOURLY[route]
  await throttle(db, [[`${own ? route : 'pet'}:${user.id}`, own ?? 40]], 3600000)
  if (route === 'POST pet/care') return json(await care(db, user, body, time, now))
  if (route === 'POST pet') await start(db, user, body, time, now)
  if (route === 'PUT pet') await change(db, user, body, time, now)
  if (route === 'POST pet/answer') await answer(db, user, body, time, now)
  if (route === 'DELETE pet') await leave(db, user, body, time, now)
  return json((await show(db, user.id, time, now)).body)
}
