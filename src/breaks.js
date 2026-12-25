// Weeks that went off the plan for a reason: an illness, a trip, a pause. What the diary knows about them
// is not held against anybody. What it does not know, the coach asks once. The rules: docs/coach.md.
import { days, fmt, monday, shift } from './day.js'
import { EASY_DAYS } from './easier.js'
import { trainingDays } from './gym.js'
import { exercises } from './parts.js'
import { owed, plannedOn, weekday } from './schedule.js'
import { easeOn } from './wellbeing.js'

// The answers to «Что помешало?». One of them stands as `missed` in the answers about the wellbeing on the
// first day of that week, so it is as private as they are.
export const REASONS = { ill: 'Болезнь', trip: 'Поездка', busy: 'Дела' }
// Mornings without strength, and days without one record for somebody who usually writes.
const WEAK = 2
const SILENT = 4
const WRITES = 10

const within = (items, from, to) => items.filter((e) => e.date >= from && e.date <= to)

// Why the week from `start` was not a usual one: ill, trip, busy, ease, weak, silent or null.
export function breakOf(items, { ease }, start) {
  const end = shift(start, 6)
  const week = within(items, start, end)
  const said = week.findLast((e) => e.type === 'feeling' && REASONS[e.missed])
  if (said) return said.missed
  if (ease && ease.since <= end && ease.until >= start) return 'ease'
  if (week.filter((e) => e.type === 'feeling' && e.morning === 'empty').length >= WEAK) return 'weak'
  const written = new Set(week.map((e) => e.date))
  let still = 0
  const longest = Math.max(...days(start, 7).map((date) => (still = written.has(date) ? 0 : still + 1)))
  const before = new Set(within(items, shift(start, -14), shift(start, -1)).map((e) => e.date))
  return longest >= SILENT && before.size >= WRITES ? 'silent' : null
}
// Things to do are a reason too, but one that comes back: fewer days may be the answer to it.
const excused = (reason) => !!reason && reason !== 'busy'

const plannedIn = (goals, trained, week) => {
  const due = week.filter((date) => plannedOn(goals, date))
  const { left } = owed(goals, trained, week)
  return { due: due.length, made: due.length - left.length, left }
}

// The trainings of the last four weeks without such a break. With fewer weeks than that nobody is told
// to train on fewer days.
export function fairTraining(long, { items, goals, end, today }) {
  const starts = Array.from({ length: 8 }, (_, n) => shift(end, -6 - 7 * n))
  if (!long || !starts.slice(0, 4).some((start) => excused(breakOf(items, goals, start)))) return long
  const trained = trainingDays(items)
  const first = monday([...trained].sort()[0])
  const fair = starts.filter((start) => start >= first && !excused(breakOf(items, goals, start)))
  const training = { planned: 0, made: 0, missed: Array(7).fill(0) }
  if (fair.length > 3)
    for (const start of fair.slice(0, 4)) {
      const { due, made, left } = plannedIn(
        goals,
        trained,
        days(start, 7).filter((date) => date < today || trained.has(date)),
      )
      training.planned += due
      training.made += made
      for (const date of left) training.missed[weekday(date)]++
    }
  return { ...long, training }
}

function lighter({ goals, items, today }) {
  if (easeOn(goals.ease, today)) return null
  const since = trainingDays(items).has(today) ? shift(today, 1) : today
  const ease = { since, until: shift(since, EASY_DAYS - 1), light: true }
  const sets = (now) =>
    days(since, EASY_DAYS)
      .flatMap((date) => exercises(plannedOn({ ...goals, ease: now }, date)?.lifts ?? []))
      .reduce((sum, lift) => sum + lift.sets, 0)
  const [from, to] = [sets(null), sets(ease)]
  return (
    from > to && {
      kind: 'ease',
      ease,
      text: `До ${fmt(ease.until)} вдвое меньше подходов, упражнения и веса те же.`,
      button: 'Сделать неделю легче',
      turn: { of: 'sets', from, to },
    }
  )
}

const WORDS = {
  ill: 'После болезни догонять ничего не нужно, возвращайся вполсилы.',
  trip: 'После поездки догонять ничего не нужно, просто продолжай по плану.',
  busy: 'Дел бывает много, догонять ничего не нужно: просто продолжай по плану.',
  weak: 'Сил на неделе было мало, догонять ничего не нужно.',
  silent: 'После паузы догонять ничего не нужно, просто продолжай по плану.',
}
WORDS.ease = WORDS.silent

// Half of the week or more was missed. The answer without a reproach, or the question. Null when the week
// before was missed as well and nobody answered: the question comes once.
export function afterBreak(facts, train) {
  const { items, goals, start, training } = facts
  const { made, planned } = training
  const reason = breakOf(items, goals, start)
  if (reason) {
    const step = (reason === 'ill' && lighter(facts)) || train
    return step && { topic: 'break', verdict: WORDS[reason], step }
  }
  const trained = trainingDays(items)
  const past = plannedIn(goals, trained, days(shift(start, -7), 7))
  const old = breakOf(items, goals, shift(start, -7))
  const again = past.due > 0 && past.made <= past.due / 2
  if (again && !old) return null
  return {
    topic: 'break',
    verdict: `Тренировок за неделю ${made} из ${planned}. Что помешало?`,
    step: {
      kind: 'ask',
      date: start,
      answers: REASONS,
      text: 'Ответ видишь только ты, по нему выберем следующий шаг.',
    },
  }
}
