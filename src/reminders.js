// What a phone may remind of. The page shows these, the Worker sends them, both check with the same rules.
import { trainingDays } from './gym.js'
import { shift } from './day.js'
import { plannedOn } from './schedule.js'

// The words stand on a locked screen for everybody to see, so they never hold a number of the diary.
// The Kazakh ones are also in src/kk.js, tests/reminders.mjs compares them.
export const REMINDERS = {
  training: {
    at: '18:00',
    ru: ['Сегодня тренировка', 'Она стоит в плане и ещё не отмечена.'],
    kk: ['Бүгін жаттығу бар', 'Ол жоспарда тұр, әлі белгіленбеген.'],
  },
  food: {
    at: '20:00',
    ru: ['Дневник еды', 'Сегодня записано не всё. Дописать?'],
    kk: ['Тамақ күнделігі', 'Бүгін бәрі жазылмаған. Толықтырасың ба?'],
  },
  weight: {
    at: '08:00',
    ru: ['Взвешивание', 'Несколько дней без записи. Запишешь сегодня?'],
    kk: ['Салмақ өлшеу', 'Бірнеше күннен бері жазба жоқ. Бүгін жазасың ба?'],
  },
}
export const KINDS = Object.keys(REMINDERS)
export const TRIAL = {
  ru: ['Пробное напоминание', 'Всё работает, остальные придут так же.'],
  kk: ['Сынақ еске салуы', 'Бәрі істеп тұр, қалғандары да осылай келеді.'],
}
export const message = (kind, lang) => {
  const [title, text] = (REMINDERS[kind] ?? TRIAL)[lang]
  return { kind, title, text }
}

const clock = (minutes) =>
  String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0')
export const minutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3))
// Nothing is sent between ten in the evening and seven in the morning.
export const MORNING = 7 * 60
export const NIGHT = 22 * 60
export const TIMES = Array.from({ length: (NIGHT - MORNING) / 30 }, (_, i) => clock(MORNING + i * 30))

// All three with their times, whatever is stored.
export const remindersOf = (saved) =>
  Object.fromEntries(
    KINDS.map((kind) => [
      kind,
      { on: saved?.[kind]?.on === true, at: saved?.[kind]?.at ?? REMINDERS[kind].at },
    ]),
  )
export const anyOn = (saved) => KINDS.some((kind) => saved?.[kind]?.on === true)

// A run of the Worker may come late, and a message that failed is tried again on the next one.
const LATE = 45
export const TRIES = 3

// Date and minute of the day in the zone of a phone.
const formats = new Map()
export function localTime(now, zone) {
  if (!formats.has(zone))
    formats.set(
      zone,
      new Intl.DateTimeFormat('en-GB', {
        timeZone: zone,
        ...{ year: 'numeric', month: '2-digit', day: '2-digit' },
        ...{ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' },
      }),
    )
  const part = Object.fromEntries(
    formats
      .get(zone)
      .formatToParts(now)
      .map(({ type, value }) => [type, value]),
  )
  return {
    date: `${part.year}-${part.month}-${part.day}`,
    minute: Number(part.hour) * 60 + Number(part.minute),
  }
}

// The kinds whose time has just come on this phone. `state` holds the last day and the attempts of
// each kind, `since` is the moment the phone said yes: it starts with the next reminder, not with a
// late one.
export function dueNow({ reminders, zone, state = {}, since = 0 }, now) {
  const { date, minute } = localTime(now, zone)
  if (minute < MORNING || minute >= NIGHT) return { date, minute, kinds: [] }
  const born = localTime(since, zone)
  const kinds = KINDS.filter((kind) => {
    const { on, at } = remindersOf(reminders)[kind]
    const time = minutes(at)
    if (!on || minute < time || minute >= time + LATE) return false
    if (born.date === date && born.minute > time) return false
    const last = state[kind]
    return last?.day !== date || (!last.ok && last.tries < TRIES)
  })
  return { date, minute, kinds }
}

// Whether there is still something to remind of. `day` is what the diary holds on that date.
export function wanted(kind, goals, day, date) {
  if (kind === 'training')
    return (
      !!plannedOn(goals, date) &&
      !trainingDays(day.workouts.map((data) => ({ ...data, type: 'workouts', date }))).has(date)
    )
  if (kind === 'food')
    return day.complete !== true && (goals.kcal > 0 ? day.kcal < goals.kcal * 0.6 : day.meals === 0)
  return !day.weighed || day.weighed <= shift(date, -3)
}
