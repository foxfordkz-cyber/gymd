import { handleAI } from './ai.js'
import { handleChat } from './chat.js'
import { costs } from './spend.js'
import { lookup } from './lookup.js'
import { validCode, putPack } from '../src/barcode.js'
import { wind } from './clock.js'
import { claudeKey, handleKey } from './key.js'
import {
  DAY,
  TYPES,
  UserError,
  requireValue,
  json,
  text,
  dateKey,
  waterData,
  checkedPacks,
  entryData,
  feelingData,
  readBody,
} from './shared.js'
import { digest, network, random, throttle, toHex } from './limits.js'
import { pushKeys } from './push.js'
import { current, device as phone, remind, trial } from './reminders.js'
import { deviceSteps, saveSteps, stepHistory, stepEntry, stepKeys } from './steps.js'
import { wasInReps } from '../src/catalog.js'
import { withMarks } from '../src/feel.js'
import { exportData } from './export.js'
import { checkedGoals, safeAccountGoals } from './weight.js'
import { stale } from '../src/goalLists.js'

const encoder = new TextEncoder()
const SESSION_MS = 14 * DAY
const invalidInvite = 'Приглашение недействительно или истекло.'
const notFound = 'Запись не найдена.'
const denied = 'Нет доступа.'
const profile = (row) => ({
  id: row.id,
  username: row.username,
  name: row.name,
  admin: Boolean(row.admin),
})
// `inReps` is not stored. It tells the screens that an old record of an exercise that is counted in
// seconds now still holds repetitions. A record with `sec` says itself what it holds.
function entry(row) {
  const data = JSON.parse(row.data)
  const old =
    row.type === 'workouts' &&
    data.sec === undefined &&
    (data.setsData || data.reps) &&
    wasInReps(data.name, row.created)
  return { id: row.id, type: row.type, date: row.date, ...data, ...(old && { inReps: true }) }
}

async function passwordHash(password, salt) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, [
    'deriveBits',
  ])
  const hash = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      hash: 'SHA-256',
      salt: encoder.encode(salt),
      iterations: 100000,
    },
    key,
    256,
  )
  return toHex(hash)
}

function equalHash(left, right) {
  return (
    typeof right === 'string' &&
    /^[a-f0-9]{64}$/.test(right) &&
    crypto.subtle.timingSafeEqual(encoder.encode(left), encoder.encode(right))
  )
}

function sessionCookie(token) {
  return `__Host-gymd=${token}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=${token ? SESSION_MS / 1000 : 0}`
}

async function currentSession(request, db) {
  const cookie = request.headers.get('Cookie') || ''
  const token = /(?:^|;\s*)__Host-gymd=([a-f0-9]{64})(?:;|$)/.exec(cookie)?.[1]
  if (!token) return null
  const hash = await digest(token)
  const row = await db
    .prepare(
      `SELECT u.id, u.username, u.name, u.admin, u.goals, s.expires
    FROM sessions s JOIN users u ON u.id=s.owner WHERE s.hash=? AND s.expires>?`,
    )
    .bind(hash, Date.now())
    .first()
  return row && { token, hash, expires: row.expires, user: profile(row), goals: JSON.parse(row.goals) }
}

// People who keep using the diary stay signed in. At most one write a day per device.
async function extendSession(db, session, headers) {
  const now = Date.now()
  if (session.expires - now > SESSION_MS - DAY) return
  await db
    .prepare('UPDATE sessions SET expires=? WHERE hash=?')
    .bind(now + SESSION_MS, session.hash)
    .run()
  headers.set('Set-Cookie', sessionCookie(session.token))
}

async function accountResponse(env, user, accountGoals, headers) {
  accountGoals = await safeAccountGoals(env.DB, user.id, accountGoals)
  const pushKey = (await pushKeys(env))?.open ?? null
  return json(
    { user, goals: accountGoals, aiConfigured: Boolean(await claudeKey(env)), pushKey },
    200,
    headers,
  )
}

async function auth(request, env, register) {
  const db = env.DB
  const body = await readBody(request)
  const username = text(body.username, 32).toLowerCase()
  requireValue(
    /^[a-z0-9_.-]{3,32}$/.test(username),
    'Логин от 3 до 32 знаков. Используйте латиницу, цифры, точку, дефис или подчёркивание.',
  )
  const password = newPassword(body.password)

  // Few attempts from one network, more from all of them together: whoever knows a user name must
  // not be able to keep its owner out with wrong passwords.
  const from = network(request)
  const limits = [[`auth-ip:${from}`, 35]]
  if (!register) limits.push([`login:${username} ${from}`, 12])
  await throttle(db, limits, 15 * 60000)
  // Counted apart: what the line above has turned away must not use up the attempts of the others.
  if (!register) await throttle(db, [[`login:${username}`, 100]], 15 * 60000)

  let account
  if (register) {
    const name = text(body.name, 48, false) || username
    const inviteHash = await digest(text(body.invite, 256))
    const admin = equalHash(inviteHash, env.OWNER_INVITE_HASH)
    if (!admin) {
      const valid = await db
        .prepare('SELECT 1 FROM invites WHERE hash=? AND expires>?')
        .bind(inviteHash, Date.now())
        .first()
      requireValue(valid, invalidInvite, 403)
    }
    const salt = random()
    const hash = await passwordHash(password, salt)
    const id = crypto.randomUUID()
    const now = Date.now()
    // D1 batch is transactional. Recheck eligibility inside the INSERT. Consume a
    // regular invite only when this exact new account ID was assigned.
    const [created] = await db.batch([
      db
        .prepare(
          `INSERT INTO users (id,username,name,admin,salt,password_hash,created)
        SELECT ?,?,?,?,?,?,?
        WHERE (?=1 AND NOT EXISTS (SELECT 1 FROM users))
           OR (?=0 AND EXISTS (SELECT 1 FROM invites WHERE hash=? AND expires>?))
        ON CONFLICT(username) DO NOTHING RETURNING id`,
        )
        .bind(id, username, name, +admin, salt, hash, now, +admin, +admin, inviteHash, now),
      db
        .prepare('DELETE FROM invites WHERE hash=? AND EXISTS (SELECT 1 FROM users WHERE id=?)')
        .bind(inviteHash, id),
    ])
    requireValue(created.results.length, 'Проверьте приглашение или выберите другой логин.', 409)
    account = { id, username, name, admin, goals: '{}', password_hash: hash }
  } else {
    account = await db
      .prepare('SELECT id,username,name,admin,salt,password_hash,goals FROM users WHERE username=?')
      .bind(username)
      .first()
    // Always run the password derivation, even for an unknown username.
    const candidate = await passwordHash(password, account?.salt || random())
    const matches = equalHash(candidate, account?.password_hash || random())
    requireValue(matches && account, 'Неверный логин или пароль.', 401)
  }

  const token = random()
  const now = Date.now()
  // A reset that lands after the password check above must not leave this login alive.
  const [, opened] = await db.batch([
    db.prepare('DELETE FROM sessions WHERE expires<=?').bind(now),
    db
      .prepare(
        `INSERT INTO sessions (hash, owner, expires)
         SELECT ?,id,? FROM users WHERE id=? AND password_hash=? RETURNING hash`,
      )
      .bind(await digest(token), now + SESSION_MS, account.id, account.password_hash),
  ])
  requireValue(opened.results.length, 'Неверный логин или пароль.', 401)
  return accountResponse(env, profile(account), JSON.parse(account.goals), {
    'Set-Cookie': sessionCookie(token),
  })
}

function newPassword(value) {
  requireValue(
    typeof value === 'string' && value.length >= 10 && value.length <= 128,
    'Длина пароля от 10 до 128 символов.',
  )
  return value
}

// Keep the current session, sign out every other device.
async function changePassword(request, db, session) {
  const body = await readBody(request)
  const password = newPassword(body.password)
  const { id } = session.user
  await throttle(db, [[`password:${id}`, 12]], 15 * 60000)
  const row = await db.prepare('SELECT salt,password_hash FROM users WHERE id=?').bind(id).first()
  const current = typeof body.current === 'string' ? body.current.slice(0, 128) : ''
  requireValue(
    equalHash(await passwordHash(current, row.salt), row.password_hash),
    'Текущий пароль не подошёл.',
    403,
  )
  const salt = random()
  const hash = await passwordHash(password, salt)
  // Every step checks the stored password, so a reset that finished first wins.
  const changed = 'EXISTS (SELECT 1 FROM users WHERE id=? AND password_hash=?)'
  const [updated] = await db.batch([
    db
      .prepare('UPDATE users SET salt=?,password_hash=? WHERE id=? AND password_hash=? RETURNING id')
      .bind(salt, hash, id, row.password_hash),
    db
      .prepare(`DELETE FROM sessions WHERE owner=? AND hash<>? AND ${changed}`)
      .bind(id, session.hash, id, hash),
    db.prepare(`DELETE FROM invites WHERE hash LIKE ? AND ${changed}`).bind(`reset:${id}:%`, id, hash),
  ])
  requireValue(updated.results.length, 'Пароль уже изменился. Войдите заново.', 409)
  return json({ ok: true })
}

// Reset codes share the invites table. The prefix keeps them apart: an invite is
// looked up by a bare digest, so a reset code can never register a new account.
const resetKey = async (id, code) => `reset:${id}:${await digest(code)}`

async function createReset(request, db, user) {
  requireValue(user.admin, denied, 403)
  const id = text((await readBody(request)).user, 36)
  requireValue(id !== user.id, 'Свой пароль смените в профиле.')
  await throttle(db, [[`resets:${user.id}`, 30]], 3600000)
  const member = await db.prepare('SELECT id FROM users WHERE id=?').bind(id).first()
  requireValue(member, 'Участник не найден.', 404)
  const code = random()
  const expiry = Date.now() + DAY
  await db.batch([
    db.prepare('DELETE FROM invites WHERE hash LIKE ?').bind(`reset:${id}:%`),
    db.prepare('INSERT INTO invites(hash,expires) VALUES (?,?)').bind(await resetKey(id, code), expiry),
  ])
  return json({ code, expiresAt: new Date(expiry).toISOString() })
}

async function resetPassword(request, env) {
  const db = env.DB
  const body = await readBody(request)
  const username = text(body.username, 32).toLowerCase()
  const code = text(body.code, 256)
  const password = newPassword(body.password)
  const from = network(request)
  const limits = [
    [`auth-ip:${from}`, 35],
    [`reset:${username} ${from}`, 12],
  ]
  await throttle(db, limits, 15 * 60000)
  const member = await db.prepare('SELECT id FROM users WHERE username=?').bind(username).first()
  const id = member?.id ?? 'unknown'
  const key = await resetKey(id, code)
  const salt = random()
  const hash = await passwordHash(password, salt)
  const now = Date.now()
  // One transaction: a code changes the password once and signs out every device.
  const [changed] = await db.batch([
    db
      .prepare(
        `UPDATE users SET salt=?,password_hash=?
         WHERE id=? AND EXISTS (SELECT 1 FROM invites WHERE hash=? AND expires>?) RETURNING id`,
      )
      .bind(salt, hash, id, key, now),
    db
      .prepare(
        `DELETE FROM sessions WHERE owner=? AND EXISTS
         (SELECT 1 FROM invites WHERE hash=? AND expires>?)`,
      )
      .bind(id, key, now),
    db.prepare('DELETE FROM invites WHERE hash=?').bind(key),
  ])
  requireValue(changed.results.length, 'Код или логин не подошёл, либо код истёк.', 403)
  return json({ ok: true })
}

async function people(db, user) {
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
  // The administrator arranges the access, everybody else sees who may read the own diary.
  const { results: permissions } = user.admin
    ? await db.prepare('SELECT owner,viewer,types FROM shares').all()
    : await db
        .prepare(
          `SELECT s.owner,s.viewer,s.types,u.name FROM shares s JOIN users u ON u.id=s.viewer
           WHERE s.owner=? ORDER BY u.created,u.id`,
        )
        .bind(user.id)
        .all()
  return json({ people, shares: permissions.map((s) => ({ ...s, types: JSON.parse(s.types) })) })
}

async function administrator(path, request, db, user) {
  requireValue(user.admin, denied, 403)
  const body = await readBody(request)
  if (path === 'invites') {
    await throttle(db, [[`invites:${user.id}`, 30]], 3600000)
    const invite = random()
    const now = Date.now()
    const expiry = now + DAY
    await db.batch([
      db.prepare('DELETE FROM invites WHERE expires<=?').bind(now),
      db.prepare('INSERT INTO invites(hash, expires) VALUES (?, ?)').bind(await digest(invite), expiry),
    ])
    return json({ invite, expiresAt: new Date(expiry).toISOString() })
  }
  const owner = text(body.owner, 36)
  const viewer = text(body.viewer, 36)
  const types = body.types
  requireValue(
    Array.isArray(types) && types.every((t) => TYPES.includes(t)) && owner !== viewer,
    'Проверьте участников и категории доступа.',
  )
  const users = await db.prepare('SELECT id FROM users WHERE id IN (?,?)').bind(owner, viewer).all()
  requireValue(users.results.length === 2, 'Участник не найден.', 404)
  if (types.length) {
    await db
      .prepare(
        `INSERT INTO shares(owner,viewer,types) VALUES (?,?,?)
      ON CONFLICT(owner,viewer) DO UPDATE SET types=excluded.types`,
      )
      .bind(owner, viewer, JSON.stringify([...new Set(types)]))
      .run()
  } else {
    await db.prepare('DELETE FROM shares WHERE owner=? AND viewer=?').bind(owner, viewer).run()
  }
  return json({ ok: true })
}

async function history(db, user, path, query) {
  const owner = query.get('owner') || user.id
  const from = dateKey(query.get(path === 'day' ? 'date' : 'from'))
  const to = path === 'day' ? from : dateKey(query.get('to'))
  requireValue(
    to >= from && Date.parse(to) - Date.parse(from) <= 365 * DAY,
    'Укажите период до 366 дней.',
  )

  // Fetch permissions and data in one snapshot. Even admins only read shared categories.
  const [permissions, records, drinks, steps, felt] = await db.batch([
    db.prepare('SELECT types FROM shares WHERE owner=? AND viewer=?').bind(owner, user.id),
    db
      .prepare(
        `SELECT id,date,type,data,created FROM entries
      WHERE owner=? AND date BETWEEN ? AND ?
        AND (owner=? OR (type<>'tasks' AND type IN (
          SELECT j.value FROM shares s, json_each(s.types) j WHERE s.owner=? AND s.viewer=?
        )))
      ORDER BY date,created,id`,
      )
      .bind(owner, from, to, user.id, owner, user.id),
    // Water belongs to the food category.
    db
      .prepare(
        `SELECT date,ml FROM water WHERE owner=? AND date BETWEEN ? AND ? AND ml>0
        AND (owner=? OR EXISTS (
          SELECT 1 FROM shares s, json_each(s.types) j WHERE s.owner=? AND s.viewer=? AND j.value='meals'
        ))
      ORDER BY date`,
      )
      .bind(owner, from, to, user.id, owner, user.id),
    stepHistory(db, owner, user.id, from, to),
    // Private like the goals. No category opens it, not even for the administrator.
    db
      .prepare('SELECT date,data FROM feelings WHERE owner=? AND owner=? AND date BETWEEN ? AND ?')
      .bind(owner, user.id, from, to),
  ])
  const types = owner === user.id ? TYPES : JSON.parse(permissions.results[0]?.types || '[]')
  requireValue(types.length, denied, 403)
  const entries = records.results.map(entry)
  // What a meal cost stays private, like the goals and the budget. So does the note of a training, people
  // write there what hurts, and how hard a set was, like the other answers about well-being.
  if (owner !== user.id)
    for (const item of entries) {
      delete item.price
      if (item.note) item.note = ''
      for (const set of item.setsData ?? []) {
        delete set.feel
        delete set.aim
      }
    }
  return json({
    types,
    entries: [...entries, ...drinks.results.map(waterEntry), ...steps.results.map(stepEntry)],
    // Apart from the entries: a page from before does not know this type.
    ...(owner === user.id && { feelings: felt.results.map(feelingEntry) }),
  })
}

// Reuse the per-owner receipt table with a separate namespace from checklist UUIDs.
const repeated = ['meals', 'tasks', 'workouts']

// Only the winning attempt inserts. Retain the receipt even if the entry is deleted.
async function createOnce(db, owner, clientId, type, date, data) {
  requireValue(
    typeof clientId === 'string' &&
      /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(clientId),
    'Проверьте идентификатор записи.',
  )
  const key = (type === 'workouts' ? 'workout' : type) + ':' + clientId.toLowerCase()
  const id = crypto.randomUUID()
  const hash = await digest(JSON.stringify([date, data]))
  const [, , saved] = await db.batch([
    db
      .prepare('INSERT OR IGNORE INTO plans(owner,request_id,hash,attempt) VALUES (?,?,?,?)')
      .bind(owner, key, hash, id),
    db
      .prepare(
        `INSERT INTO entries (id,owner,date,type,data,created)
         SELECT attempt,owner,?,?,?,? FROM plans
         WHERE owner=? AND request_id=? AND attempt=?`,
      )
      .bind(date, type, data, Date.now(), owner, key, id),
    db
      .prepare(
        `SELECT e.id,e.type,e.date,e.data,e.created FROM plans p
         JOIN entries e ON e.owner=p.owner AND e.id=p.attempt
         WHERE p.owner=? AND p.request_id=? AND p.hash=?
           AND e.type=? AND e.date=? AND e.data=?`,
      )
      .bind(owner, key, hash, type, date, data),
  ])
  const row = saved.results[0]
  requireValue(row, 'Эта запись уже сохранялась. Обновите дневник перед повтором.', 409)
  return row
}

const LIST_GOALS = new Set(['foods', 'habits', 'week', 'packs'])
function sameValue(a, b) {
  if (a === b) return true
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false
  if (Array.isArray(a) !== Array.isArray(b)) return false
  if (Array.isArray(a)) return a.length === b.length && a.every((item, i) => sameValue(item, b[i]))
  const keys = Object.keys(a)
  return (
    keys.length === Object.keys(b).length &&
    keys.every((key) => Object.hasOwn(b, key) && sameValue(a[key], b[key]))
  )
}
const sameGoal = (name, left, right) => {
  if (LIST_GOALS.has(name)) return sameValue(left?.length ? left : null, right?.length ? right : null)
  if (name === 'goal') return (left || null) === (right || null)
  return sameValue(left ?? null, right ?? null)
}
const staleGoals = (previous, stored, next) =>
  stale(previous, stored, next) ||
  Object.keys(previous).some(
    (name) => !sameGoal(name, stored[name], previous[name]) && !sameGoal(name, stored[name], next[name]),
  )

// Only the given fields change, so a phone with old data cannot wipe a plan made on a computer.
async function saveGoals(db, user, body) {
  requireValue(body && typeof body === 'object' && !Array.isArray(body), 'Проверьте цели.')
  const { previous, ...patch } = body
  requireValue(
    previous == null || (typeof previous === 'object' && !Array.isArray(previous)),
    'Проверьте цели.',
  )
  const updated = await updateGoals(db, user, async (old) => {
    const next = await checkedGoals(db, user.id, old, patch)
    if (previous && staleGoals(previous, old, next))
      throw new UserError(
        'Список уже изменился на другом устройстве. Здесь он обновлён, проверь и сохрани ещё раз.',
        409,
      )
    return next
  })
  return json({ goals: await safeAccountGoals(db, user.id, updated) })
}

async function updateGoals(db, user, change, conflict = 409) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const { goals: stored } = await db
      .prepare('SELECT goals FROM users WHERE id=?')
      .bind(user.id)
      .first()
    const updated = await change(JSON.parse(stored))
    const saved = await db
      .prepare('UPDATE users SET goals=? WHERE id=? AND goals=? RETURNING id')
      .bind(JSON.stringify(updated), user.id, stored)
      .first()
    if (saved) return updated
  }
  throw new UserError('Цели сейчас меняются на другом устройстве. Повтори ещё раз.', conflict)
}

const waterEntry = ({ date, ml }) => ({ id: 'water-' + date, type: 'water', date, ml })

// The day's total, not a step, so a repeated request changes nothing.
async function saveWater(db, user, body) {
  const { date, ml } = waterData(body)
  await db
    .prepare(
      `INSERT INTO water(owner,date,ml) VALUES (?,?,?)
       ON CONFLICT(owner,date) DO UPDATE SET ml=excluded.ml`,
    )
    .bind(user.id, date, ml)
    .run()
  return json({ entry: waterEntry({ date, ml }) })
}

const feelingEntry = ({ date, data }) => ({
  id: 'feeling-' + date,
  type: 'feeling',
  date,
  ...JSON.parse(data),
})

// One row a day. The evening adds to what the morning said.
async function saveFeeling(db, user, body) {
  const { date, data } = feelingData(body)
  const row = await db
    .prepare(
      `INSERT INTO feelings(owner,date,data) VALUES (?,?,json_patch('{}',?))
       ON CONFLICT(owner,date) DO UPDATE SET data=json_patch(data,?) RETURNING date,data`,
    )
    // `excluded` has already lost the answers that were taken back.
    .bind(user.id, date, JSON.stringify(data), JSON.stringify(data))
    .first()
  return json({ entry: feelingEntry(row) })
}

// What json_patch needs to turn one record into the other: null takes a value out.
function changed(old, next) {
  const patch = {}
  for (const key of new Set([...Object.keys(old), ...Object.keys(next)]))
    if (JSON.stringify(old[key]) !== JSON.stringify(next[key])) patch[key] = next[key] ?? null
  return patch
}

async function saveEntry(db, user, request, id) {
  const body = await readBody(request)
  const { type } = body
  const date = dateKey(body.date)
  // An open page from before the marks must not delete them with its next set.
  if (
    id &&
    type === 'workouts' &&
    Array.isArray(body.setsData) &&
    Array.isArray(body.previous?.setsData)
  )
    body.setsData = withMarks(body.setsData, body.previous.setsData)
  const data = JSON.stringify(entryData(body))
  const pack = type === 'meals' && body.pack != null ? checkedPacks(body.pack) : null
  let row
  if (id) {
    const prev = body.previous
    const hasPrev = prev !== undefined
    if (hasPrev) {
      requireValue(
        prev &&
          typeof prev === 'object' &&
          !Array.isArray(prev) &&
          (prev.id === undefined || prev.id === id) &&
          (prev.type === undefined || prev.type === type),
        'Проверьте исходную запись.',
      )
    }
    const compare = type !== 'weight' && hasPrev
    // The weight and the measurements of a day are one record. Only what was changed here is written,
    // so a phone with an old copy keeps disjoint measurements added on another device while rejecting
    // conflicting edits to the same fields or date.
    const merge = type === 'weight' && hasPrev
    const prevData = merge ? entryData({ ...prev, type }) : null
    const nextData = merge ? JSON.parse(data) : null
    const diff = merge ? changed(prevData, nextData) : null
    const next = merge ? JSON.stringify(diff) : data
    const diffKeys = merge ? Object.keys(diff) : []
    const matchFields = () =>
      diffKeys.length
        ? ` AND ${diffKeys.map((key) => `json_extract(data,'$.${key}') IS ?`).join(' AND ')}`
        : ''
    // A retry after a lost answer finds its own data already stored and succeeds.
    const original = compare
      ? [dateKey(prev.date), JSON.stringify(entryData({ ...prev, type })), date, data]
      : merge
        ? [
            dateKey(prev.date),
            ...diffKeys.map((key) => prevData[key] ?? null),
            date,
            ...diffKeys.map((key) => nextData[key] ?? null),
            next,
          ]
        : []
    row = await db
      .prepare(
        `UPDATE OR IGNORE entries SET date=?,data=${merge ? 'json_patch(data,?)' : '?'}
      WHERE id=? AND owner=? AND type=? ${
        compare
          ? 'AND ((date=? AND data=?) OR (date=? AND data=?))'
          : merge
            ? `AND ((date=?${matchFields()}) OR (date=?${matchFields()})) AND json_patch(data,?)<>'{}'`
            : ''
      } RETURNING id,type,date,data,created`,
      )
      .bind(date, next, id, user.id, type, ...original)
      .first()
    if (!row) {
      const existing = await db
        .prepare('SELECT id,date FROM entries WHERE id=? AND owner=? AND type=?')
        .bind(id, user.id, type)
        .first()
      requireValue(existing, notFound, 404)
      const occupied =
        existing.date !== date &&
        ['sleep', 'weight'].includes(type) &&
        (await db
          .prepare('SELECT id FROM entries WHERE owner=? AND date=? AND type=?')
          .bind(user.id, date, type)
          .first())
      if (occupied)
        throw new UserError('На эту дату уже записано значение. Измените его в дневнике.', 409)
      if (compare || merge)
        throw new UserError('Запись изменилась. Обновите дневник и повторите действие.', 409)
      throw new UserError('На эту дату уже записано значение. Измените его в дневнике.', 409)
    }
  } else if (repeated.includes(type) && body.clientId !== undefined) {
    row = await createOnce(db, user.id, body.clientId, type, date, data)
  } else {
    row = await db
      .prepare(
        `INSERT INTO entries (id,owner,date,type,data,created)
      VALUES (?,?,?,?,?,?)
      ON CONFLICT(owner,date,type) WHERE type IN ('sleep','weight')
      DO UPDATE SET data=json_patch(data,excluded.data) RETURNING id,type,date,data,created`,
      )
      .bind(crypto.randomUUID(), user.id, date, type, data, Date.now())
      .first()
  }
  // Only merge a label after the meal was accepted. A busy profile is retryable
  // with the same clientId or previous entry, just like a lost acknowledgement.
  if (pack) {
    await updateGoals(db, user, (old) => ({ ...old, packs: putPack(old.packs, pack) }), 503)
  }
  return json({ entry: entry(row) })
}

// An atomic, retriable checklist. A replay can't resurrect moved or deleted tasks.
async function applyPlan(db, user, request) {
  const { requestId, tasks } = await readBody(request)
  requireValue(
    typeof requestId === 'string' && /^[a-f0-9-]{36}$/.test(requestId),
    'Создайте новый план.',
  )
  requireValue(
    Array.isArray(tasks) && tasks.length > 0 && tasks.length <= 14,
    'Допускается от 1 до 14 пунктов.',
  )
  const rows = tasks.map((t) => {
    requireValue(t && typeof t === 'object', 'Проверьте пункт плана.')
    return { date: dateKey(t.date), name: text(t.name, 240) }
  })
  const hash = await digest(JSON.stringify(rows))
  const attempt = crypto.randomUUID()
  const now = Date.now()
  const [receipt, stored] = await db.batch([
    db
      .prepare('INSERT OR IGNORE INTO plans(owner,request_id,hash,attempt) VALUES (?,?,?,?)')
      .bind(user.id, requestId, hash, attempt),
    db.prepare('SELECT hash FROM plans WHERE owner=? AND request_id=?').bind(user.id, requestId),
    ...rows.map((t, i) =>
      db
        .prepare(
          `INSERT INTO entries (id,owner,date,type,data,created)
        SELECT ?,?,?,'tasks',?,? WHERE EXISTS
        (SELECT 1 FROM plans WHERE owner=? AND request_id=? AND attempt=?)`,
        )
        .bind(
          crypto.randomUUID(),
          user.id,
          t.date,
          JSON.stringify({ name: t.name, done: false }),
          now + i,
          user.id,
          requestId,
          attempt,
        ),
    ),
  ])
  requireValue(
    stored.results[0]?.hash === hash,
    'Эта версия плана уже сохранена. Обновите дневник и проверьте список.',
    409,
  )
  return json({ ok: true, created: receipt.meta?.changes === 1 })
}

async function route(request, env, url, headers, ctx) {
  const { method } = request
  const path = url.pathname.slice('/api/'.length)
  const routeKey = `${method} ${path}`
  const db = env.DB

  const device = routeKey === 'POST steps/device'
  // A bearer request must never fall back to a browser session, even with a valid cookie.
  requireValue(device || !request.headers.has('Authorization'), 'Нет доступа.', 401)
  if (method !== 'GET') {
    const origin = request.headers.get('Origin')
    requireValue(
      origin === url.origin || (device && origin === null),
      'Недопустимый источник запроса.',
      403,
    )
    const mime = request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()
    requireValue(mime === 'application/json', 'Ожидается JSON.', 415)
  }

  if (device) return deviceSteps(db, request)
  if (routeKey === 'POST login' || routeKey === 'POST register') {
    return auth(request, env, path === 'register')
  }
  if (routeKey === 'POST reset') return resetPassword(request, env)
  const session = await currentSession(request, db)
  // The cookie is shared by tabs. Never replay another account's pending writes.
  const expected = request.headers.get('X-Gymd-Account')
  if (expected !== null && session?.user.id !== expected)
    throw new UserError('Войди в свой аккаунт ещё раз.', 401)
  // A reminder is asked for by the phone and not by a person, so it keeps nobody signed in.
  if (session && !['POST logout', 'GET reminder'].includes(routeKey))
    await extendSession(db, session, headers)
  if (routeKey === 'GET me') {
    return session ? accountResponse(env, session.user, session.goals) : json({ user: null })
  }
  if (routeKey === 'POST logout') {
    if (session) await db.prepare('DELETE FROM sessions WHERE hash=?').bind(session.hash).run()
    return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie('') })
  }

  requireValue(session, 'Войдите в аккаунт.', 401)
  const user = session.user
  switch (routeKey) {
    case 'GET barcode': {
      const codes = url.searchParams.getAll('code')
      requireValue(codes.length === 1 && validCode(codes[0]), 'Проверь цифры штрихкода.')
      await throttle(db, [[`barcode:${user.id}`, 60]], 15 * 60000)
      return lookup(codes[0])
    }
    case 'POST plan':
      return applyPlan(db, user, request)
    case 'POST ai':
      return handleAI(request, env, user, () => claudeKey(env))
    case 'POST chat':
      return handleChat(request, env, session, () => claudeKey(env), ctx)
    case 'GET ai-cost':
      return costs(db, user)
    case 'GET ai-key':
    case 'PUT ai-key':
    case 'DELETE ai-key':
      requireValue(user.admin, denied, 403)
      if (method === 'PUT') await throttle(db, [[`ai-key:${user.id}`, 12]], 15 * 60000)
      return handleKey(request, env)
    case 'GET people':
      return people(db, user)
    case 'POST resets':
      return createReset(request, db, user)
    case 'PUT password':
      return changePassword(request, db, session)
    case 'POST invites':
    case 'POST shares':
      return administrator(path, request, db, user)
    case 'GET history':
    case 'GET day':
      return history(db, user, path, url.searchParams)
    case 'GET export':
      return exportData(db, user)
    case 'PUT goals':
      return saveGoals(db, user, await readBody(request, 200_000))
    case 'PUT steps':
      return saveSteps(db, user.id, await readBody(request))
    case 'GET steps/keys':
    case 'POST steps/keys':
    case 'DELETE steps/keys':
      return stepKeys(db, user.id, request)
    case 'GET device':
    case 'PUT device':
    case 'DELETE device': {
      const answer = await phone(request, env, session, url.origin)
      if (method !== 'DELETE') await wind(env)
      return answer
    }
    case 'GET reminder':
      return current(db, session)
    case 'POST device/test':
      return trial(env, session)
    case 'PUT water':
      return saveWater(db, user, await readBody(request))
    case 'PUT feeling':
      return saveFeeling(db, user, await readBody(request))
    case 'POST entries':
      return saveEntry(db, user, request)
  }

  const id = /^entries\/([a-f0-9-]{36})$/.exec(path)?.[1]
  if (method === 'PUT' && id) return saveEntry(db, user, request, id)
  if (method === 'DELETE' && id) {
    const { previous } = await readBody(request)
    const compare = previous !== undefined
    if (compare) {
      requireValue(
        previous &&
          typeof previous === 'object' &&
          !Array.isArray(previous) &&
          (previous.id === undefined || previous.id === id),
        'Проверьте исходную запись.',
      )
    }
    const original = compare
      ? [previous.type, dateKey(previous.date), JSON.stringify(entryData(previous))]
      : []
    const deleted = await db
      .prepare(
        `DELETE FROM entries WHERE id=? AND owner=?
        ${compare ? 'AND type=? AND date=? AND data=?' : ''} RETURNING id`,
      )
      .bind(id, user.id, ...original)
      .first()
    if (
      !deleted &&
      compare &&
      (await db.prepare('SELECT id FROM entries WHERE id=? AND owner=?').bind(id, user.id).first())
    )
      throw new UserError('Запись изменилась. Проверь её перед удалением.', 409)
    requireValue(deleted, notFound, 404)
    return json({ ok: true })
  }
  throw new UserError('Неизвестный запрос.', 404)
}

export { Clock } from './clock.js'

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url)
    if (!url.pathname.startsWith('/api/')) {
      const file = await env.ASSETS.fetch(request)
      if (file.status !== 404) return file
      // public/_headers lets phones keep the files of a build for a year. For some seconds after a deploy
      // one can be missing, and that must not be kept.
      const missing = new Response(file.body, file)
      missing.headers.set('Cache-Control', 'no-store')
      return missing
    }
    let response
    const extra = new Headers()
    try {
      response = await route(request, env, url, extra, ctx)
    } catch (err) {
      response =
        err instanceof UserError
          ? json({ error: err.message }, err.status)
          : json({ error: 'Не удалось выполнить запрос. Попробуйте ещё раз.' }, 500)
    }
    const result = new Response(response.body, response)
    for (const [name, value] of extra) result.headers.set(name, value)
    result.headers.set('Cache-Control', 'private, no-store')
    result.headers.set('X-Content-Type-Options', 'nosniff')
    result.headers.set('Cross-Origin-Resource-Policy', 'same-origin')
    return result
  },
  // For an installation with a cron trigger. The time of the clock counts and not the planned one: a late
  // run must not wake anybody at night.
  async scheduled(event, env) {
    await remind(env)
  },
}
