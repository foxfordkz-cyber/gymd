// Ramadan is a switch with a last day: goals.fasting = { since, until }, or with `off` when somebody said that
// they do not fast. While it is on, no card speaks of meals, water or coffee by day (BY_DAY in pickCard.js).
import { days } from './day.js'

export const LONGEST_FAST = 40
export const fasts = ({ fasting } = {}, today) =>
  !!fasting && !fasting.off && fasting.since <= today && today <= fasting.until

// The month by the calendar of the phone. The day that is announced may be one earlier or later, so the
// last day can be changed.
let calendar
function monthOf(date) {
  try {
    calendar ??= new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', {
      month: 'numeric',
      timeZone: 'UTC',
    })
    if (!calendar.resolvedOptions().calendar.startsWith('islamic')) return null
    return Number(calendar.format(new Date(date + 'T12:00:00Z')).match(/\d+/)?.[0])
  } catch {
    // An old phone without this calendar is not asked, the switch is still there.
    return null
  }
}
const SOON = 2
// { since, until } of the Ramadan that is on or begins within two days, else null.
export function ramadanAt(today) {
  const near = days(today, SOON + 1).find((date) => monthOf(date) === 9)
  if (!near) return null
  const all = days(near, 31).filter((date) => monthOf(date) === 9)
  return { since: near, until: all.at(-1) }
}
export const asksFasting = ({ fasting } = {}, today) => {
  const month = ramadanAt(today)
  return month && !(fasting && fasting.until >= month.since) ? month : null
}
