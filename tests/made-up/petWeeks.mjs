// Made-up parents with eight weeks of diary and the pet that lives from them.
// `node tests/made-up/petWeeks.mjs` prints the course of every pair.
import { pathToFileURL } from 'node:url'
import { days as daysFrom, shift } from '../../src/day.js'
import { daysTogether, petOf } from '../../src/pet.js'
import { plannedOn } from '../../src/schedule.js'
import { gains, loses } from './eightWeeks.mjs'

export const born = '2026-10-26' // a Monday
export const DAYS = 56
export const last = shift(born, DAYS - 1)
export const he = { ...gains, weekSince: born, steps: 8000 }
export const she = { ...loses, weekSince: born }

// One day by the book, `more` changes what this person does differently. Null is a day without a diary.
export const dayOf = (goals, date, more = {}) => ({
  meals: 4,
  kcal: goals.kcal * (more.kcal ?? 1),
  protein: goals.protein * (more.protein ?? 1),
  fat: goals.fat * (more.fat ?? 1),
  trained: !!plannedOn(goals, date) && more.train !== false,
  steps: (goals.steps ?? 8000) * (more.steps ?? 1),
  sleep: more.sleep ?? 7.5,
  water: more.water ?? 2000,
})
// `how(n, date)` tells what is different on the n-th day.
export function parent(id, goals, how = () => ({}), more = {}) {
  const days = {}
  daysFrom(born, DAYS).forEach((date, n) => {
    const change = how(n, date)
    if (change) days[date] = dayOf(goals, date, change)
  })
  return { id, name: id, goals, days, ...more }
}
// What the diary holds at that moment: nothing of tomorrow, and at seven in the evening 60 % of today.
const soFar = (day) => ({
  ...day,
  ...Object.fromEntries(
    ['kcal', 'protein', 'fat', 'steps', 'water'].map((key) => [key, day[key] * 0.6]),
  ),
})
export const until = (parents, date, hour) =>
  parents.map((p) => {
    const today = p.date ?? date
    const past = Object.entries(p.days).filter(([day]) => day <= today)
    const cut = ([day, all]) => [day, day === today && (p.hour ?? hour) < 21 ? soFar(all) : all]
    return { ...p, days: Object.fromEntries(past.map(cut)) }
  })
export const see = (parents, date, { me = parents[0].id, hour = 22, ...more } = {}) =>
  petOf({
    ...{ kind: 'cat', name: 'Мося', born, date, hour, ...more },
    parents: until(parents, date, hour).map((p) => ({ ...p, me: p.id === me })),
  })

const low = { protein: 0.3, train: false, steps: 0.1, sleep: 4 }
const between = (n, from, to) => n >= from && n < to
const off = (from, to) => (n) => (between(n, from, to) ? null : {})
export const pairs = {
  good: { who: 'Оба по норме', parents: [parent('he', he), parent('she', she)] },
  silent: {
    who: 'Одна половина по норме, вторая не пишет никогда',
    parents: [parent('he', he), parent('she', she, () => null)],
    more: [2, 3],
  },
  stops: {
    who: 'Одна половина перестаёт писать на третьей неделе и возвращается на пятой',
    parents: [parent('he', he), parent('she', she, off(14, 28))],
    more: [14, 16, 17, 28],
  },
  little: {
    who: 'Одна половина ест 60 % нормы',
    parents: [parent('he', he), parent('she', she, () => ({ kcal: 0.6, protein: 0.6, fat: 0.6 }))],
  },
  hungry: {
    who: 'Одна половина десять дней ест 10 % нормы, дальше по норме',
    parents: [
      parent('he', he),
      parent('she', she, (n) => (between(n, 14, 24) ? { kcal: 0.1, protein: 0.1, fat: 0.1 } : {})),
    ],
    more: [14, 15, 16, 17, 23, 30, 31],
  },
  fat: {
    who: 'Одна половина две недели ест 180 % жиров и 120 % калорий, дальше по норме',
    parents: [
      parent('he', he, (n) => (between(n, 14, 28) ? { fat: 1.8, kcal: 1.2 } : {})),
      parent('she', she),
    ],
    more: [14, 15, 28, 29],
  },
  still: {
    who: 'Никто не ходит: 25 % цели по шагам',
    parents: [parent('he', he, () => ({ steps: 0.25 })), parent('she', she, () => ({ steps: 0.25 }))],
  },
  late: {
    who: 'Второй человек приходит через четыре недели',
    parents: [parent('he', he), parent('she', she, undefined, { since: shift(born, 28) })],
    more: [28, 29],
  },
  leaves: {
    who: 'Одна половина пишет через день и уходит через четыре недели',
    parents: [
      parent('he', he),
      parent('she', she, (n) => (n % 2 ? null : {}), { left: shift(born, 28) }),
    ],
    more: [28, 29],
  },
  zones: {
    who: 'Алматы и Нью-Йорк, у одной половины уже утро следующего дня',
    parents: [parent('he', he), parent('she', she, undefined, { behind: 1, hour: 20 })],
    hour: 6,
  },
  rest: {
    who: 'Отдых десять дней, никто не пишет, потом снова по норме',
    parents: [parent('he', he, off(14, 24)), parent('she', she, off(14, 24))],
    rests: [[shift(born, 14), shift(born, 23)]],
    more: [14, 23, 24, 25],
  },
  away: {
    who: 'Оба молчат неделю без отдыха, потом снова по норме',
    parents: [parent('he', he, off(14, 21)), parent('she', she, off(14, 21))],
    more: [16, 17, 20, 21, 22],
  },
  alone: { who: 'Один человек', parents: [parent('he', he)] },
  tired: {
    who: 'Один человек две недели мало спит, не ходит и не тренируется, дальше по норме',
    parents: [parent('he', he, (n) => (between(n, 14, 28) ? low : {}))],
    more: [14, 15, 16, 17, 18, 19, 28, 29],
  },
}

// Every day of the eight weeks the way the Worker counts it: days together are kept as soon as both
// have written, and they are counted anew when somebody comes or leaves.
const courses = {}
export const course = (key) => (courses[key] ??= follow(key))
function follow(key) {
  const { parents, hour, rests } = pairs[key]
  const kept = new Set()
  let counted = born
  let before = 1
  return daysFrom(born, DAYS).map((date) => {
    const here = parents
      .filter((p) => !(p.since > date) && !(p.left <= date))
      .map((p) => (p.behind ? { ...p, date: shift(date, -p.behind) } : p))
    if (here.length !== before && date > born) counted = date
    before = here.length
    const state = { parents: until(here, date, hour ?? 22), date, hour: hour ?? 22, born, rests }
    daysTogether(state, counted).forEach((day) => kept.add(day))
    const look = (me, at) => see(here, date, { me, hour: hour ?? at, days: kept.size, rests })
    return { date, pets: here.map((p) => look(p.id, 22)), at19: here.map((p) => look(p.id, 19)) }
  })
}
const cell = (n) => String(n ?? '–')
const wish = ({ kind }) => (kind === 'none' ? '–' : kind)
const state = ({ rest, visit }) => (rest ? 'отдых' : (visit ?? ''))
export function table(key) {
  const { who, more = [] } = pairs[key]
  const all = course(key)
  const shown = [...new Set([0, 6, 13, 27, 34, 55, ...more])].sort((a, b) => a - b)
  return [
    who,
    'день | еда лёгк сила бодр | мышцы | лицо в 19:00 | лицо в 22:00 | стадия, дней | просит в 19:00',
    ...shown.map((n) => {
      const { pets, at19 } = all[n]
      const row = [
        String(n + 1).padStart(4),
        Object.values(pets[0].needs).map(cell).join('   '),
        pets[0].strong.toFixed(2),
        at19
          .map(({ mood }) => mood)
          .join(' / ')
          .padEnd(15),
        pets
          .map(({ mood }) => mood)
          .join(' / ')
          .padEnd(15),
        `${pets[0].stage}, ${pets[0].days}`.padEnd(6),
        at19.map((pet) => wish(pet.wish)).join(' / '),
        state(pets[0]),
      ]
      return row.join(' | ')
    }),
  ].join('\n')
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href)
  console.log(Object.keys(pairs).map(table).join('\n\n'))
