// A goal with a date: 63 kg by the first of May. The pace follows from the date, and the limits of
// norms.js decide whether the date can stand. Nothing here is a new limit.
import { fmt, num, shift } from './day.js'
import { daysTo, energyPerWeekKg, minimumWeight, norm, paces, weekly } from './norms.js'

// `goals.until` is the day, `goals.pace` the steady share of the body weight a week that leads there.
export const LAST = 3 * 366
export const between = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5)
export const wayOf = (kg, weight) => (!weight || weight === kg ? 'keep' : weight < kg ? 'lose' : 'gain')
// "1 мая", with the year when it is not the next first of May. Every screen names the day with this.
export const dayName = (date, today) =>
  between(today, date) > 330
    ? fmt(date, { day: 'numeric', month: 'long', year: 'numeric' }).replace(/\s*г\.$/, '')
    : fmt(date)
const exact = (n) => Math.round(n * 1e4) / 1e4

export const paceFor = (kg, weight, days) => exact(100 * Math.abs((weight / kg) ** (7 / days) - 1))

// The weight of the plan on a day. It is counted back from the goal, so it always ends there, and no
// single weigh-in moves it.
export function planOn({ weight, until, pace, about }, date) {
  const left = Math.max(0, between(date, until))
  return weight / (1 + weekly(1, about?.aim ?? 'keep', pace || 0)) ** (left / 7)
}

// The fastest pace that the limits allow on the whole way. The energy at rest falls with the weight, so
// the norm is looked at on both ends: what fits there fits between them as well. Ten kcal are kept
// free, otherwise the weight of the next morning would already ask for less than the lowest norm.
export function fastest(body, weight) {
  const aim = wayOf(body.kg, weight)
  const top = paces[aim].at(-1)
  if (aim !== 'lose') return top
  const allowed = [body.kg, weight].map((kg) => {
    const n = norm({ ...body, kg, aim, pace: top })
    if (n.reason || n.thin) return 0
    const room = n.keep - Math.ceil(n.least / 10) * 10 - 10
    return (100 * room) / energyPerWeekKg / kg
  })
  return Math.max(0, Math.floor(Math.min(top, ...allowed) * 1e4) / 1e4)
}

// The first day on which the goal can be reached. Under 50 g a week no day is named, as in daysAt.
export function soonest(body, weight, today) {
  const top = fastest(body, weight)
  if ((top * body.kg) / 100 < 0.05) return null
  const days = daysTo(body.kg, weight, wayOf(body.kg, weight), top)
  return days > LAST ? null : shift(today, days)
}

const fits = (body, weight, days) => paceFor(body.kg, weight, days) <= fastest(body, weight)

// What a weight and a date mean together: `ok`, or the two ways out, `date` and `weight`.
export function plan(body, weight, today, until) {
  const { kg } = body
  const aim = wayOf(kg, weight)
  const days = between(today, until)
  if (aim === 'keep') return { aim, days, pace: 0, ok: true }
  const pace = paceFor(kg, weight, days)
  if (fits(body, weight, days)) return { aim, days, pace, ok: true }
  // Half kilograms, from the goal back to the weight of today.
  const down = aim === 'lose'
  let half = down ? Math.ceil(weight * 2) : Math.floor(weight * 2)
  const on = () => (down ? half / 2 < kg : half / 2 > kg)
  while (on() && !fits(body, half / 2, days)) half += down ? 1 : -1
  return {
    ...{ aim, days, pace, ok: false },
    // The norm stands in the way, not the pace.
    low: pace <= paces[aim].at(-1),
    date: soonest(body, weight, today),
    // Who weighs too little and gains is not offered a goal that is still too low.
    weight: on() && half / 2 >= minimumWeight(body.height) ? half / 2 : null,
  }
}

// Three dates that people name, not nearer than four weeks.
const NAMED = [
  ['01-01', 'К Новому году', 'До Нового года'],
  ['03-01', 'К марту', 'До марта'],
  ['05-01', 'К маю', 'До мая'],
  ['06-01', 'К лету', 'До лета'],
  ['09-01', 'К осени', 'До осени'],
]
export function namedDates(today) {
  const year = Number(today.slice(0, 4))
  return [year, year + 1]
    .flatMap((y) => NAMED.map(([day, by, till]) => ({ date: `${y}-${day}`, by, till })))
    .filter(({ date }) => between(today, date) >= 28)
    .slice(0, 3)
}

// "около 400 г в неделю, спокойно". Nobody can weigh fifty grams more exactly.
export function inWords(kg, aim, pace) {
  if (aim === 'keep' || !(pace > 0)) return null
  const grams = 1000 * Math.abs(weekly(kg, aim, pace))
  const step = grams < 100 ? 10 : 50
  const part = pace / paces[aim].at(-1)
  return {
    grams: Math.round(grams / step) * step,
    mood: part <= 0.5 ? 'очень спокойно' : part <= 6 / 7 ? 'спокойно' : 'быстрый темп',
  }
}

// "63 кг к 1 мая", the goal in one line.
export const goalName = (aim, kg, date, today) =>
  aim === 'keep'
    ? `Держать ${num(kg)} кг до ${dayName(date, today)}`
    : `${num(kg)} кг к ${dayName(date, today)}`
