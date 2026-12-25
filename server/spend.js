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

// A question is paid before it is asked, so several at once cannot pass the limit together: the whole input as if
// nothing was in the cache, and the longest answer. `close` puts the real sum in its place. What is never closed,
// because the server stopped, stays counted in full.
export function purse(db, owner, model) {
  const date = currentDay()
  const done = []
  let booked = 0
  const paid = () => done.reduce((all, usage) => all + costOf(model, usage), 0)
  // One statement reads and writes, nothing can come between.
  const add = (more) =>
    db
      .prepare(
        `INSERT INTO ai_costs(owner,date,asked,input,cached,output,cost) SELECT ?1,?2,0,0,0,0,?3 WHERE ?3<=?4
        ON CONFLICT(owner,date) DO UPDATE SET cost=cost+excluded.cost WHERE cost+excluded.cost<=?4
        RETURNING cost`,
      )
      .bind(owner, date, more, DAY_LIMIT)
      .first()
  return {
    // How long the next answer may be: the first of `sizes` that today still pays for.
    async book(input, sizes) {
      for (const output of sizes) {
        const next = costOf(model, { cache_creation_input_tokens: input, output_tokens: output })
        const more = paid() + next - booked
        if (more <= 0 || (await add(more))) {
          booked += Math.max(0, more)
          return output
        }
      }
      // Is it the day that is used up, or only the answers that are still on their way? Those are booked in full.
      const row = await db
        .prepare('SELECT input,cached,output FROM ai_costs WHERE owner=? AND date=?')
        .bind(owner, date)
        .first()
      const written = costOf(model, {
        cache_creation_input_tokens: (row?.input ?? 0) + input,
        cache_read_input_tokens: row?.cached ?? 0,
        output_tokens: (row?.output ?? 0) + sizes.at(-1),
      })
      if (row && written + paid() <= DAY_LIMIT)
        throw new UserError('Прошлые ответы ещё пишутся. Дождись их и спроси ещё раз.', 429)
      throw new UserError(
        'На сегодня вопросы к Claude закончились. Готовые вопросы и «можно ещё» работают и без него.',
        429,
      )
    },
    count(usage) {
      if (usage) done.push(usage)
    },
    async close() {
      const sum = (key) => done.reduce((all, usage) => all + (usage[key] ?? 0), 0)
      await db
        .prepare(
          `UPDATE ai_costs SET asked=asked+?, input=input+?, cached=cached+?, output=output+?, cost=MAX(0,cost+?)
          WHERE owner=? AND date=?`,
        )
        .bind(
          done.length ? 1 : 0,
          sum('input_tokens') + sum('cache_creation_input_tokens'),
          sum('cache_read_input_tokens'),
          sum('output_tokens'),
          paid() - booked,
          owner,
          date,
        )
        .run()
    },
  }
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
