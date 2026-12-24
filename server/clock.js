import { remind } from './reminders.js'

const QUARTER = 15 * 60000
export const nextQuarter = (now) => (Math.floor(now / QUARTER) + 1) * QUARTER

// The clock of the reminders: a Durable Object that wakes itself every quarter of an hour. A cron
// trigger does the same, but a free Cloudflare account has only five of them for all its Workers.
export class Clock {
  constructor(state, env) {
    this.storage = state.storage
    this.env = env
  }

  async fetch() {
    if ((await this.storage.getAlarm()) === null) await this.storage.setAlarm(nextQuarter(Date.now()))
    return new Response(null, { status: 204 })
  }

  // The next quarter is set before anything can fail, so one bad run never stops the clock. It rests
  // when no phone is left, and the next phone that says yes winds it up again.
  async alarm() {
    await this.storage.setAlarm(nextQuarter(Date.now()))
    try {
      if (await this.env.DB.prepare('SELECT 1 FROM devices LIMIT 1').first()) await remind(this.env)
      else await this.storage.deleteAlarm()
    } catch (err) {
      console.error('reminders', err)
    }
  }
}

// Called whenever a phone speaks about its reminders. A clock that does not answer spoils no request.
export async function wind(env) {
  try {
    await env.CLOCK?.get(env.CLOCK.idFromName('reminders')).fetch('https://clock/')
  } catch (err) {
    console.error('clock', err)
  }
}
