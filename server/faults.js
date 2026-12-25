// Faults of the site and what people write about it. The administrator reads both.
import { shift } from '../src/day.js'
import { BROWSER, ERRORS, REQUEST, SCREEN, VERSION } from '../src/faultWords.js'
import { throttle } from './limits.js'
import { DAY, UserError, json, readBody, requireValue, text } from './shared.js'
import { currentDay } from './weight.js'

// How many days each is kept.
const FAULTS = 30
const PROBLEMS = 90
const LONGEST = 600
const SHOWN = 100

const word = (value, form) => {
  requireValue(typeof value === 'string' && form.test(value), 'Проверьте сообщение о неполадке.')
  return value
}
const place = ({ version, browser }) => [word(version, VERSION), word(browser, BROWSER)]

// Runs once a day for everybody who opens the site, and before the administrator reads the lists.
export async function tidy(db) {
  try {
    await db.batch([
      db.prepare('DELETE FROM faults WHERE date<=?').bind(shift(currentDay(), -FAULTS)),
      db.prepare('DELETE FROM problems WHERE at<=?').bind(Date.now() - PROBLEMS * DAY),
    ])
  } catch {
    // The tables come with the next schema.sql.
  }
}

// One row for a day, however many phones have the same fault. Who sent it is only known to the limit, as a digest.
export async function saveFault(request, db, user) {
  const { kind, screen, ...rest } = await readBody(request, 1000)
  requireValue(ERRORS.includes(kind) || REQUEST.test(kind), 'Проверьте сообщение о неполадке.')
  const row = [currentDay(), kind, word(screen, SCREEN), ...place(rest)]
  await throttle(db, [[`fault:${user.id}`, 20]], DAY)
  await db
    .prepare(
      `INSERT INTO faults(date,kind,screen,version,browser,count) VALUES (?,?,?,?,?,1)
        ON CONFLICT(date,kind,screen,version,browser) DO UPDATE SET count=count+1`,
    )
    .bind(...row)
    .run()
  return json({ ok: true })
}

export async function saveProblem(request, db, user) {
  const body = await readBody(request, 10_000)
  const words = text(body.words, LONGEST)
  const where = place(body)
  await throttle(db, [[`problem:${user.id}`, 5]], DAY)
  await db
    .prepare('INSERT INTO problems(id,owner,at,words,version,browser) VALUES (?,?,?,?,?,?)')
    .bind(crypto.randomUUID(), user.id, Date.now(), words, ...where)
    .run()
  return json({ ok: true })
}

export async function listFaults(db, user) {
  requireValue(user.admin, 'Нет доступа.', 403)
  await tidy(db)
  const [problems, faults] = await db.batch([
    db
      .prepare(
        `SELECT p.id,u.name,p.at,p.words,p.version,p.browser FROM problems p JOIN users u ON u.id=p.owner
        ORDER BY p.at DESC LIMIT ?`,
      )
      .bind(SHOWN),
    db
      .prepare(
        `SELECT date,kind,screen,version,browser,count FROM faults
        ORDER BY date DESC,count DESC,kind,screen LIMIT ?`,
      )
      .bind(SHOWN),
  ])
  return json({ problems: problems.results, faults: faults.results })
}

export async function dropProblem(request, db, user) {
  requireValue(user.admin, 'Нет доступа.', 403)
  const { id } = await readBody(request)
  const gone = await db
    .prepare('DELETE FROM problems WHERE id=? RETURNING id')
    .bind(text(id, 60))
    .first()
  if (!gone) throw new UserError('Сообщение уже удалено.', 404)
  return json({ ok: true })
}
