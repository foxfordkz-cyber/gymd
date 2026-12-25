// How a training felt, how the next morning is and what hurts. The answers are private like the goals:
// no share ever opens them. One day is one entry of the type `feeling`: { date, after, morning, pain,
// painLevel }.
import { shift } from './day.js'
import { guessAfter } from './feel.js'
import { remembered } from './lifting.js'

export const AFTER = { easy: 'Легко', right: 'В самый раз', hard: 'Тяжело' }
export const MORNING = { strong: 'Есть силы', soso: 'Так себе', empty: 'Сил нет' }
// The person does not want to answer today. Another phone must not ask again.
export const SKIP = 'skip'

// Places of pain. `on` is the word for "exercises on ...".
export const PLACES = {
  neck: { name: 'Шея', on: 'на шею' },
  shoulder: { name: 'Плечо', on: 'на плечо' },
  elbow: { name: 'Локоть', on: 'на локоть' },
  wrist: { name: 'Кисть', on: 'на кисть' },
  back: { name: 'Поясница', on: 'на поясницу' },
  hip: { name: 'Бедро', on: 'на бедро' },
  knee: { name: 'Колено', on: 'на колено' },
  ankle: { name: 'Стопа', on: 'на стопу' },
  shin: { name: 'Голень', on: 'на голень' },
  chest: { name: 'В груди', on: 'на грудь' },
}
// How strong the pain is, one tap from 0 to 10. From seven on it belongs to a doctor today.
export const STRONG_PAIN = 7
export const LEVELS = Array.from({ length: 11 }, (_, i) => i)
// Nobody has to answer. Then this stands instead of a task.
export const CAREFUL =
  'Пока ответа нет, это место не нагружай. Большой отёк, онемение или нельзя опереться: к врачу сегодня.'

// Answers in a row that ask for rest. A hard training is a normal one, so at least two of them have to
// be mornings without strength. Old answers say nothing about today.
export const IN_A_ROW = 3
const MORNINGS = 2
const FRESH = 10
// Pain is asked about after trainings, so it counts until a week has passed without it.
export const ACHES = 7
// Pain in the same place on a second day within this time is a repeated one.
export const REPEATS = 28
// NHS: a doctor is needed when it does not get better after two weeks.
export const DOCTOR = 14

const between = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 864e5)

// The marks of the sets answer for a training when the person did not. What is said goes before them.
const byMarks = remembered((items) => {
  const days = new Map()
  for (const e of items) if (e.type === 'workouts') days.set(e.date, [...(days.get(e.date) ?? []), e])
  return [...days].map(([date, rows]) => ({ date, after: guessAfter(rows) })).filter((e) => e.after)
})
const felt = (items, today) => {
  const said = new Map(items.filter((e) => e.type === 'feeling').map((e) => [e.date, e]))
  for (const { date, after } of byMarks(items))
    if (!said.get(date)?.after) said.set(date, { ...said.get(date), date, after })
  return [...said.values()].filter((e) => e.date <= today).sort((a, b) => a.date.localeCompare(b.date))
}

export const feelingOn = (items, date) =>
  items.find((e) => e.type === 'feeling' && e.date === date) ?? null

// A pause or a lighter week that is on now. It may begin tomorrow, when today is already trained.
export const easeOn = (ease, today) => (ease && today <= ease.until ? ease : null)

// Zero is an answer as well: it does not hurt any more.
export const hurts = (e) => !!e.pain && e.painLevel !== 0

// What hurts now: { place, level, date, days, long, again }. An answer from before the pause for this place
// is settled by it, also when the pause was taken back.
export function painNow(items, ease, today) {
  const said = felt(items, today).filter((e) => e.pain && PLACES[e.pain])
  if (said.length && !hurts(said.at(-1))) return null
  const rows = said.filter(hurts)
  const last = rows.at(-1)
  if (!last || between(last.date, today) >= ACHES) return null
  if (ease?.places?.includes(last.pain) && last.date <= ease.since) return null
  const same = rows.filter((e) => e.pain === last.pain && between(e.date, last.date) < REPEATS)
  return {
    place: last.pain,
    ...(Number.isInteger(last.painLevel) && { level: last.painLevel }),
    date: last.date,
    days: same.length,
    long: between(same[0].date, last.date),
    // The pause did not help.
    again: !!ease?.places?.includes(last.pain),
  }
}

// Every place that hurt in the last four weeks. Nothing new is put on it.
export const soreNow = (items, today) => [
  ...new Set(
    felt(items, today)
      .filter((e) => e.pain && PLACES[e.pain] && between(e.date, today) < REPEATS)
      .map((e) => e.pain),
  ),
]

// The last answers one after the other, the morning of a day before its evening.
export function tiredNow(items, ease, today) {
  const rows = felt(items, today).filter(
    (e) =>
      (e.morning || e.after) && e.date > shift(today, -FRESH) && !(ease?.light && e.date <= ease.since),
  )
  const answers = rows
    .flatMap(({ morning, after }) => [morning, after])
    .filter((answer) => answer && answer !== SKIP)
  const tired = []
  for (const answer of answers.reverse()) {
    if (answer !== 'empty' && answer !== 'hard') break
    tired.push(answer)
  }
  return tired.length >= IN_A_ROW &&
    tired.slice(0, IN_A_ROW).filter((answer) => answer === 'empty').length >= MORNINGS
    ? { times: tired.length, date: rows.at(-1).date }
    : null
}

// Nothing may get heavier while the body asks for rest, and for four weeks after a pain in the chest: whether
// a doctor has seen it nobody knows here.
export const mustRest = (items, ease, today) =>
  !!(easeOn(ease, today) || painNow(items, ease, today) || tiredNow(items, ease, today)) ||
  soreNow(items, today).includes('chest')

// The last three trainings were easy.
export const allEasy = (items, today) => {
  const after = felt(items, today)
    .map((e) => e.after)
    .filter((answer) => answer && answer !== SKIP)
    .slice(-IN_A_ROW)
  return after.length === IN_A_ROW && after.every((answer) => answer === 'easy')
}
