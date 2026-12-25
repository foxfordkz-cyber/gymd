// What a phone may remind of. The page shows these, the Worker sends them, both check with the same rules.
import { trainingDays } from './gym.js'
import { shift } from './day.js'
import { restsLegs } from './easier.js'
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
  // An example. What the pet really says is in server/petLines.js, with its name.
  pet: {
    at: '18:00',
    ru: ['Питомец сидит у двери', 'Пройдёмся немного?'],
    kk: ['Үй жануары есік жанында отыр', 'Аздап серуендеп келейік пе?'],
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

// All of them with their times, whatever is stored.
export const remindersOf = (saved) =>
  Object.fromEntries(
    KINDS.map((kind) => [
      kind,
      {
        ...{ on: saved?.[kind]?.on === true, at: saved?.[kind]?.at ?? REMINDERS[kind].at },
        ...(kind === 'pet' && { daily: saved?.pet?.daily === true }),
      },
    ]),
  )
export const anyOn = (saved) => KINDS.some((kind) => saved?.[kind]?.on === true)

// A run of the Worker may come late, and a message that failed is tried again on the next one.
const LATE = 45
export const TRIES = 3
// Whoever hears from a pet hears from Gymd twice a day at most, at least three hours apart. For others
// server/reminders.js leaves the messages of the day out. What comes too early
// after the last message waits its turn, but not longer than an hour and a half: by then it is late.
export const MOST = 2
const APART = 3 * 60
const WAIT = 90
// The pet speaks once a day: of a training or a walk at its time, of the meals two hours later.
const LATER = 2 * 60
const timesOf = (kind, at) =>
  kind === 'pet'
    ? [minutes(at), Math.max(minutes(at), Math.min(minutes(at) + LATER, NIGHT - 60))]
    : [minutes(at)]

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
// late one. `heard` are the messages of this person on all phones, [moment, how many], and `left` is
// how many more there may be today. `later` says that the pet has come to its second time.
export function dueNow({ reminders, zone, state = {}, since = 0, heard = [] }, now) {
  const { date, minute } = localTime(now, zone)
  if (minute < MORNING || minute >= NIGHT) return { date, minute, kinds: [], later: false, left: 0 }
  const born = localTime(since, zone)
  // Two phones, or a phone that was tried again, are still one message.
  const today = []
  for (const [moment, many] of [...heard].sort((a, b) => a[0] - b[0])) {
    const then = localTime(moment, zone)
    const last = today.at(-1)
    if (then.date !== date) continue
    if (last && then.minute - last.minute < LATE) last.many = Math.max(last.many, many)
    else today.push({ minute: then.minute, many })
  }
  let later = false
  const kinds = KINDS.filter((kind) => {
    const { on, at } = remindersOf(reminders)[kind]
    if (!on) return false
    const mine = state[kind]
    const again = mine?.day === date && !mine.ok && mine.tries < TRIES
    if (mine?.day === date && !again) return false
    const before = today.filter((m) => !(again && minute - m.minute < LATE))
    const now = timesOf(kind, at).findLastIndex((time) => {
      if (born.date === date && born.minute > time) return false
      const start = before.length ? Math.max(time, before.at(-1).minute + APART) : time
      return start <= time + WAIT && minute >= start && minute < start + LATE
    })
    if (now > 0) later = true
    return now >= 0
  })
  const over = today.filter((m) => minute - m.minute >= LATE)
  return { date, minute, kinds, later, left: MOST - over.reduce((sum, m) => sum + m.many, 0) }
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

// THE MESSAGES OF THE PET

// What it could speak of now: the training of the plan, else a walk, else two hours later the meals.
// Nothing that another reminder of this person tells anyway.
export function petTopic(goals, day, date, later) {
  const { training, food } = remindersOf(goals.reminders)
  if (later) return !food.on && !day.foodless && wanted('food', goals, day, date) ? 'food' : null
  if (!training.on && wanted('training', goals, day, date)) return 'training'
  // `sends` is how many of the last seven days a phone has brought. Steps that nobody has ever
  // written about are nothing to speak of, and nobody is sent out on a leg that hurts.
  const known = day.steps != null || day.sends >= 4
  const little = (day.steps ?? 0) < (goals.steps || 8000) / 2
  return known && little && !restsLegs(goals.ease, date) ? 'walk' : null
}

const WEEK = 7
const A_WEEK = 4
const IGNORED = 3
export const FRESH = 15
// Which of its lines the pet says today, or null when it had better be quiet. `past` are its messages
// of the last days, [date, topic, line, moment], `seen` is when this person last looked at it.
export function petLine({ past, topic, count, daily, seen = 0 }, date) {
  const before = past.filter(([day]) => day < date).sort((a, b) => a[3] - b[3])
  if (!daily && before.filter(([day]) => day > shift(date, -WEEK)).length >= A_WEEK) return null
  // Three in a row without a look: a week of silence, and then it starts anew.
  let ignored = 0
  let next = null
  for (const [day, , , moment] of [...before].reverse()) {
    if (moment <= seen || (next && next > shift(day, WEEK))) break
    ignored++
    next = day
  }
  if (ignored >= IGNORED && date <= shift(before.at(-1)[0], WEEK)) return null
  const used = before.filter(([, about]) => about === topic)
  const recent = used.filter(([day]) => day > shift(date, -FRESH)).map(([, , line]) => line)
  const first = (used.at(-1)?.[2] ?? -1) + 1
  const lines = Array.from({ length: count }, (_, i) => (first + i) % count)
  return lines.find((line) => !recent.includes(line)) ?? null
}
