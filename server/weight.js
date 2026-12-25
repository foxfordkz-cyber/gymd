import { shift } from '../src/day.js'
import { changeGoals } from '../src/goalChanges.js'
import { visibleGoals } from '../src/norms.js'
import { dateKey, goals, UserError, requireValue } from './shared.js'

export const currentDay = () => new Date(Date.now() + 5 * 3600000).toISOString().slice(0, 10)

export async function weightDiary(db, owner, today) {
  const [users, rows] = await db.batch([
    db.prepare('SELECT goals FROM users WHERE id = ?').bind(owner),
    db
      .prepare(
        `SELECT date,type,data FROM entries WHERE owner=? AND date BETWEEN ? AND ?
      AND type IN ('weight','meals','workouts') ORDER BY date`,
      )
      .bind(owner, shift(today, -62), today),
  ])
  requireValue(users.results[0], 'Войди снова.', 401)
  return {
    goals: JSON.parse(users.results[0].goals),
    items: rows.results.map(({ date, type, data }) => ({ ...JSON.parse(data), date, type })),
  }
}

async function latest(db, owner, today) {
  return db
    .prepare(
      `SELECT date,json_extract(data,'$.kg') kg FROM entries
      WHERE owner=? AND type='weight' AND date<=? AND json_extract(data,'$.kg') IS NOT NULL
      ORDER BY date DESC LIMIT 1`,
    )
    .bind(owner, today)
    .first()
}

export async function safeAccountGoals(db, owner, saved) {
  if (!saved.about) return saved
  const date = currentDay()
  const row = await latest(db, owner, date)
  return visibleGoals(saved, row?.kg, date)
}

export async function checkedGoals(db, owner, old, patch) {
  const today = currentDay()
  // A page from before the pet would otherwise switch its messages off by not knowing them.
  const pet = patch.reminders && !patch.reminders.pet && old.reminders?.pet
  const next = goals({
    ...old,
    ...patch,
    ...(pet && { reminders: { ...patch.reminders, pet } }),
  })
  // Keep the opt-in inside the private profile, excluded from assistant summaries.
  // Older clients replace about without knowing this field.
  const cycle = patch.about?.cycle
  requireValue(cycle === undefined || typeof cycle === 'boolean', 'Проверь настройку цикла.')
  if (next.about && (cycle ?? old.about?.cycle) === true) next.about.cycle = true
  // Toggling the checkbox alone does not resubmit yesterday's calorie target.
  if (
    cycle !== undefined &&
    Object.keys(patch).length === 1 &&
    ['sex', 'height', 'born', 'aim'].every((key) => old.about?.[key] === next.about[key])
  )
    return { ...old, about: next.about }
  if ('foodDay' in patch) dateKey(patch.foodDay?.date)
  let items = []
  if (patch.decision) {
    items = (await weightDiary(db, owner, today)).items
  } else if (patch.about || ['weight', 'kcal', 'pace', 'until'].some((key) => key in patch)) {
    const row = await latest(db, owner, today)
    if (row) items.push({ ...row, type: 'weight' })
  }
  try {
    return changeGoals(old, next, patch, items, today)
  } catch (error) {
    throw new UserError(error.message, patch.decision ? 409 : 400)
  }
}
