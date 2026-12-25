// What the conversations cost. The key belongs to the owner, so the owner sees every day in the profile.
import { shift } from '../src/day.js'
import { UserError, json, readBody, requireValue } from './shared.js'
import { currentDay } from './weight.js'

// Dollars for a million tokens: input, written to the cache, read from the cache, output.
// https://platform.claude.com/docs/en/about-claude/pricing, read on 24 December 2026.
const PRICES = {
  'claude-sonnet-5-6': [2, 2.5, 0.1, 10],
  'claude-haiku-5-5': [0.1, 0.125, 0.01, 0.5],
}
// Millionths of a dollar that one person may use in a day.
export const DAY_LIMIT = 300_000
// Dollars that one person and everybody together may use in a calendar month, until the administrator writes
// other numbers. One person alone can never use up what is there for all.
export const MONTH = { person: 3, all: 15 }
const LIMITS = 'claude_limits'

// A token is at least two characters of Russian, usually more. The picture of a phone has fewer than 5000.
export const tokensOf = (value) => Math.ceil(value.length / 2)
export const PICTURE = 5000

export function costOf(model, usage) {
  const [input, write, read, output] = PRICES[model] ?? PRICES['claude-sonnet-5-6']
  return Math.ceil(
    (usage.input_tokens ?? 0) * input +
      (usage.cache_creation_input_tokens ?? 0) * write +
      (usage.cache_read_input_tokens ?? 0) * read +
      (usage.output_tokens ?? 0) * output,
  )
}

export async function limitsOf(db) {
  const row = await db.prepare('SELECT value FROM settings WHERE name=?').bind(LIMITS).first()
  return row ? JSON.parse(row.value) : MONTH
}

export async function setLimits(request, db, user) {
  requireValue(user.admin, 'Нет доступа.', 403)
  const body = await readBody(request)
  const [person, all] = [body.person, body.all].map((value) => {
    requireValue(
      typeof value === 'number' && value >= 0 && value <= 1000,
      'Лимит должен быть от 0 до 1000 долларов.',
    )
    return Math.round(value * 100) / 100
  })
  requireValue(person <= all, 'Лимит одного человека не может быть больше общего.')
  await db
    .prepare(
      'INSERT INTO settings(name,value) VALUES (?,?) ON CONFLICT(name) DO UPDATE SET value=excluded.value',
    )
    .bind(LIMITS, JSON.stringify({ person, all }))
    .run()
  return costs(db, user)
}

// A question is paid before it is asked, so several at once cannot pass the limit together: the whole input as if
// nothing was in the cache, and the longest answer. `close` puts the real sum in its place. What is never closed,
// because the server stopped, stays counted in full.
export function purse(db, owner, model) {
  const date = currentDay()
  const since = date.slice(0, 7) + '-01'
  const done = []
  let booked = 0
  const paid = () => done.reduce((all, usage) => all + costOf(model, usage), 0)
  let month
  // One statement reads and writes, nothing can come between: the day of the person, the month of the person
  // and the month of everybody.
  const add = async (more) => {
    month ??= await limitsOf(db)
    return db
      .prepare(
        `INSERT INTO ai_costs(owner,date,asked,input,cached,output,cost) SELECT ?1,?2,0,0,0,0,?3 WHERE ?3<=?4
          AND ?3+(SELECT COALESCE(SUM(cost),0) FROM ai_costs WHERE owner=?1 AND date>=?5)<=?6
          AND ?3+(SELECT COALESCE(SUM(cost),0) FROM ai_costs WHERE date>=?5)<=?7
        ON CONFLICT(owner,date) DO UPDATE SET cost=cost+excluded.cost WHERE cost+excluded.cost<=?4
        RETURNING cost`,
      )
      .bind(owner, date, more, DAY_LIMIT, since, month.person * 1e6, month.all * 1e6)
      .first()
  }
  // Which limit is reached, or are only the answers still on their way? Those are booked in full, so of today
  // only what Claude has written counts here.
  async function refusal(least) {
    const { results } = await db
      .prepare(
        `SELECT owner=?1 mine, date=?2 today, SUM(input) input, SUM(cached) cached, SUM(output) output,
          SUM(cost) cost FROM ai_costs WHERE date>=?3 GROUP BY 1,2`,
      )
      .bind(owner, date, since)
      .all()
    const written = (rows) =>
      rows.reduce(
        (all, row) =>
          all +
          (row.today
            ? costOf(model, {
                cache_creation_input_tokens: row.input,
                cache_read_input_tokens: row.cached,
                output_tokens: row.output,
              })
            : row.cost),
        least,
      )
    const mine = results.filter((row) => row.mine)
    if (written(mine) > month.person * 1e6)
      return 'Твой лимит Claude на этот месяц закончился, новый начнётся первого числа. Раньше изменить его может администратор. Готовые вопросы и «можно ещё» работают без Claude.'
    if (written(results) > month.all * 1e6)
      return 'Общий лимит Claude на этот месяц закончился, новый начнётся первого числа. Раньше изменить его может администратор. Готовые вопросы и «можно ещё» работают без Claude.'
    if (written(mine.filter((row) => row.today)) > DAY_LIMIT)
      return 'На сегодня лимит Claude закончился, завтра начнётся новый. Готовые вопросы и «можно ещё» работают и без него.'
    return 'Прошлые ответы ещё пишутся. Дождись их и спроси ещё раз.'
  }
  return {
    // Before the first request. Without the table nobody would know what the answers cost, so then there are none.
    open(input, sizes) {
      return this.book(input, sizes).catch((error) => {
        if (error instanceof UserError) throw error
        throw new UserError(
          'Claude пока отключён: администратору нужно обновить базу. Готовые вопросы работают и без него.',
          503,
        )
      })
    },
    // How long the next answer may be: the first of `sizes` that there is still money for.
    async book(input, sizes) {
      for (const output of sizes) {
        const next = costOf(model, { cache_creation_input_tokens: input, output_tokens: output })
        const more = paid() + next - booked
        if (more <= 0 || (await add(more))) {
          booked += Math.max(0, more)
          return output
        }
      }
      const least = costOf(model, {
        cache_creation_input_tokens: input,
        output_tokens: sizes.at(-1),
      })
      throw new UserError(await refusal(paid() + least), 429)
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

// Only sums: who asked what, and who asked at all, stays with the people.
export async function costs(db, user) {
  requireValue(user.admin, 'Нет доступа.', 403)
  const today = currentDay()
  const [{ results: days }, { results: people }, limits] = await Promise.all([
    db
      .prepare(
        `SELECT date, SUM(asked) asked, SUM(cost) cost, COUNT(*) people FROM ai_costs
        WHERE date>=? GROUP BY date ORDER BY date`,
      )
      .bind(shift(today, -29))
      .all(),
    db
      .prepare('SELECT SUM(cost) cost FROM ai_costs WHERE date>=? GROUP BY owner')
      .bind(today.slice(0, 7) + '-01')
      .all(),
    limitsOf(db),
  ])
  const spent = people.map(({ cost }) => cost / 1e6)
  return json({
    today,
    limit: DAY_LIMIT / 1e6,
    days: days.map((d) => ({ ...d, cost: d.cost / 1e6 })),
    // The month of everybody, and of whoever has used most.
    month: { all: spent.reduce((sum, cost) => sum + cost, 0), person: Math.max(0, ...spent) },
    limits,
  })
}
