// What the conversations cost. The key belongs to the owner, so the owner sees every day in the profile.
import { shift } from '../src/day.js'
import { UserError, json, requireValue } from './shared.js'
import { currentDay } from './weight.js'

// Dollars for a million tokens: input, written to the cache, read from the cache, output.
// https://platform.claude.com/docs/en/about-claude/pricing, read on 24 December 2026.
const PRICES = {
  'claude-sonnet-5-6': [2, 2.5, 0.1, 10],
  'claude-haiku-5-5': [0.1, 0.125, 0.01, 0.5],
}
// Millionths of a dollar that one person may use in a day.
export const DAY_LIMIT = 300_000

export function costOf(model, usage) {
  const [input, write, read, output] = PRICES[model] ?? PRICES['claude-sonnet-5-6']
  return Math.ceil(
    (usage.input_tokens ?? 0) * input +
      (usage.cache_creation_input_tokens ?? 0) * write +
      (usage.cache_read_input_tokens ?? 0) * read +
      (usage.output_tokens ?? 0) * output,
  )
}

// One question may be several requests, they are added up before they are written.
export async function spend(db, owner, model, usages, asked = 1) {
  const list = usages.filter(Boolean)
  if (!list.length) return
  const sum = (key) => list.reduce((all, usage) => all + (usage[key] ?? 0), 0)
  await db
    .prepare(
      `INSERT INTO ai_costs(owner,date,asked,input,cached,output,cost) VALUES (?,?,?,?,?,?,?)
      ON CONFLICT(owner,date) DO UPDATE SET asked=asked+excluded.asked, input=input+excluded.input,
        cached=cached+excluded.cached, output=output+excluded.output, cost=cost+excluded.cost`,
    )
    .bind(
      owner,
      currentDay(),
      asked,
      sum('input_tokens') + sum('cache_creation_input_tokens'),
      sum('cache_read_input_tokens'),
      sum('output_tokens'),
      list.reduce((all, usage) => all + costOf(model, usage), 0),
    )
    .run()
}

export async function withinDay(db, owner) {
  const row = await db
    .prepare('SELECT cost FROM ai_costs WHERE owner=? AND date=?')
    .bind(owner, currentDay())
    .first()
  if ((row?.cost ?? 0) >= DAY_LIMIT)
    throw new UserError(
      'На сегодня вопросы к Claude закончились. Готовые вопросы и «можно ещё» работают и без него.',
      429,
    )
}

// Only sums of a day: who asked what stays with the person.
export async function costs(db, user) {
  requireValue(user.admin, 'Нет доступа.', 403)
  const today = currentDay()
  const { results } = await db
    .prepare(
      `SELECT date, SUM(asked) asked, SUM(cost) cost, COUNT(*) people FROM ai_costs
      WHERE date>=? GROUP BY date ORDER BY date`,
    )
    .bind(shift(today, -29))
    .all()
  return json({
    today,
    limit: DAY_LIMIT / 1e6,
    days: results.map((d) => ({ ...d, cost: d.cost / 1e6 })),
  })
}
