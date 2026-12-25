import { remind, signal } from './reminders.js'
import { throttle } from './limits.js'
import { json, readBody, requireValue } from './shared.js'

const QUARTER = 15 * 60000
export const nextQuarter = (now) => (Math.floor(now / QUARTER) + 1) * QUARTER

// The clock of the reminders: a Durable Object that wakes itself every quarter of an hour. A cron
// trigger does the same, but a free Cloudflare account has only five of them for all its Workers.
//
// The same class counts a rest: one object for every session that has asked for it, see `signalIn`.
export class Clock {
  constructor(state, env) {
    this.storage = state.storage
    this.env = env
  }

  async fetch(request) {
    if (request?.method === 'PUT') {
      const { session, seconds } = await request.json()
      const until = Date.now() + seconds * 1000
      if (seconds) {
        await this.storage.put('rest', { session, until })
        await this.storage.setAlarm(until)
      } else await this.forget()
      return new Response(null, { status: 204 })
    }
    if ((await this.storage.getAlarm()) === null) await this.storage.setAlarm(nextQuarter(Date.now()))
    return new Response(null, { status: 204 })
  }

  // The next quarter is set before anything can fail, so one bad run never stops the clock. It rests
  // when no phone is left, and the next phone that says yes winds it up again.
  async alarm() {
    const rest = await this.storage.get('rest')
    if (rest) return this.ring(rest)
    await this.storage.setAlarm(nextQuarter(Date.now()))
    try {
      if (await this.env.DB.prepare('SELECT 1 FROM devices LIMIT 1').first()) await remind(this.env)
      else await this.storage.deleteAlarm()
    } catch (err) {
      console.error('reminders', err)
    }
  }

  async forget() {
    await this.storage.deleteAlarm()
    await this.storage.delete('rest')
  }

  // Once, never a second time: a late signal would only disturb the next set.
  async ring({ session, until }) {
    await this.forget()
    try {
      if (Date.now() - until < 30000) await signal(this.env, session)
    } catch (err) {
      console.error('rest', err)
    }
  }
}

// The page counts by itself while it is seen. When the screen goes dark it sends the seconds that are left, and
// 0 as soon as it is seen again. A phone has one timer, so the last word counts.
const LONGEST = 4 * 3600
export async function signalIn(request, env, session) {
  const { seconds } = await readBody(request)
  requireValue(
    Number.isInteger(seconds) && seconds >= 0 && seconds <= LONGEST,
    'Проверь время до сигнала.',
  )
  requireValue(env.CLOCK, 'Напоминания на этом сайте не настроены.', 503)
  await throttle(env.DB, [[`signal:${session.user.id}`, 240]], 3600000)
  if (seconds) {
    const phone = env.DB.prepare('SELECT 1 FROM devices WHERE session=?').bind(session.hash)
    requireValue(await phone.first(), 'На этом телефоне напоминания выключены.', 409)
  }
  const clock = env.CLOCK.get(env.CLOCK.idFromName('rest ' + session.hash))
  const body = JSON.stringify({ session: session.hash, seconds })
  await clock.fetch(new Request('https://clock/', { method: 'PUT', body }))
  return json({ ok: true })
}

// Called whenever a phone speaks about its reminders. A clock that does not answer spoils no request.
export async function wind(env) {
  try {
    await env.CLOCK?.get(env.CLOCK.idFromName('reminders')).fetch('https://clock/')
  } catch (err) {
    console.error('clock', err)
  }
}
