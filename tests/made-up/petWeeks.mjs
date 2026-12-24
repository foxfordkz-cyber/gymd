// Made-up parents with eight weeks of diary and the pet that lives from them.
// `node tests/made-up/petWeeks.mjs` prints the course of every pair.
import { pathToFileURL } from 'node:url'
import { days as daysFrom, shift } from '../../src/day.js'
import { goodDays, petOf } from '../../src/pet.js'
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

const nobody = () => null
const low = { kcal: 0.5, protein: 0.4, fat: 0.5, train: false, steps: 0.1, sleep: 4 }
const between = (n, from, to) => n >= from && n < to
export const pairs = {
  good: { who: 'Оба по норме', parents: [parent('he', he), parent('she', she)] },
  silent: {
    who: 'Одна половина по норме, вторая не пишет',
    parents: [parent('he', he), parent('she', she, nobody)],
  },
  little: {
    who: 'Одна половина ест 60 % нормы',
    parents: [parent('he', he), parent('she', she, () => ({ kcal: 0.6, protein: 0.6, fat: 0.6 }))],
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
  alone: { who: 'Один человек', parents: [parent('he', he)] },
  tired: {
    who: 'Один человек, две недели почти без еды, сна и движения, дальше по норме',
    parents: [parent('he', he, (n) => (between(n, 14, 28) ? low : {}))],
    more: [14, 15, 28, 29],
  },
}

// Every day of the eight weeks the way the Worker counts it: good days are kept once they are over,
// and they start anew when somebody comes or leaves.
const courses = {}
export const course = (key) => (courses[key] ??= follow(key))
function follow(key) {
  const { parents, hour } = pairs[key]
  const kept = new Set()
  let counted = born
  let before = 1
  return daysFrom(born, DAYS).map((date) => {
    const here = parents
      .filter((p) => !(p.since > date) && !(p.left <= date))
      .map((p) => (p.behind ? { ...p, date: shift(date, -p.behind) } : p))
    if (here.length !== before && date > born) counted = date
    before = here.length
    const state = { parents: until(here, date, hour ?? 22), date, hour: hour ?? 22, born }
    goodDays(state, counted).forEach((day) => kept.add(day))
    const look = (me, at) => see(here, date, { me, hour: hour ?? at, good: kept.size })
    return { date, pet: look(here[0].id, 22), wishes: here.map((p) => look(p.id, 19).wish) }
  })
}
const cell = (n) => n.toFixed(1).replace('.', ',')
const wish = ({ kind, mine }) => (mine ? kind : '—')
export function table(key) {
  const { who, more = [] } = pairs[key]
  const all = course(key)
  const shown = [...new Set([0, 6, 13, 27, 34, 55, ...more])].sort((a, b) => a - b)
  return [
    who,
    'день | еда лёгк сила бодр | живот мышцы | настроение | стадия, дней | просит в 19:00',
    ...shown.map((n) => {
      const { pet, wishes } = all[n]
      const row = [
        String(n + 1).padStart(4),
        Object.values(pet.needs).map(cell).join('  '),
        [pet.body.round, pet.body.strong].map(cell).join('   '),
        pet.mood.padEnd(10),
        `${pet.stage}, ${pet.good}`.padEnd(6),
        wishes.map(wish).join(' / '),
      ]
      return row.join(' | ')
    }),
  ].join('\n')
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href)
  console.log(Object.keys(pairs).map(table).join('\n\n'))
