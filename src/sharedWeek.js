// Two people, one road: the trainings of this week, nothing about food or weight.
import { plural, trainingDays } from './gym.js'
import { days, monday } from './day.js'

export const COATS = ['#d9303c', '#2f62b5', '#e09a12', '#6b7280']

// `items` are the records of one person. A day counts once.
export function weekOf(items, today) {
  const all = trainingDays(items)
  const week = days(monday(today), 7).map((date) => ({
    date,
    done: date <= today && all.has(date),
    today: date === today,
  }))
  return { week, count: week.filter((day) => day.done).length, now: all.has(today) }
}

// The flag stands at the plan of the week, further away when somebody trains more.
export const flagAt = (goal, counts) => Math.max(goal || 3, ...counts)

// One sentence, never about who is behind.
export function news(mine, friends, planned) {
  const active = friends.filter((friend) => friend.now)
  const all = [mine, ...friends].reduce((sum, { count }) => sum + count, 0)
  if (mine.now && active.length)
    return active.length === 1 && friends.length === 1
      ? 'Сегодня тренировка есть у обоих.'
      : 'Сегодня тренировка есть и у тебя, и у других.'
  if (active.length) {
    const who = active.map(({ name }) => name).join(', ')
    return `${who}: тренировка сегодня есть.${planned ? ' Твоя впереди.' : ''}`
  }
  if (!all) return 'Неделя только началась, дорога открыта.'
  return `${friends.length > 1 ? 'Все вместе' : 'Вдвоём'} ${all} ${plural(all, 'тренировка', 'тренировки', 'тренировок')} за неделю.`
}
