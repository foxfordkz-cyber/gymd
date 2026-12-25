import { fmt, shift } from './day.js'

// One sentence can hold several meals: «утром каша, в обед суп». `day` of a row is how many days ago it was
// eaten, `meal` the name of its meal. Both are missing when the sentence does not say it.
const dayOf = ({ day }, { date, today }) => (day ? shift(today, -day) : date)

// The day that a sentence names when the diary is open on another one. The person says which of them is meant.
export const otherDay = (rows, page) =>
  rows.map((row) => dayOf(row, page)).find((on) => on !== page.date) ?? null

// The rows meal by meal, in the order in which they were told. `there` is false when the day of the page is
// meant after all.
export function mealsOf(rows, { date, today, meal, there = true }) {
  const groups = new Map()
  for (const row of rows) {
    const group = { date: there ? dayOf(row, { date, today }) : date, meal: row.meal ?? meal }
    const key = group.date + ' ' + group.meal
    if (!groups.has(key)) groups.set(key, { key, ...group, rows: [] })
    groups.get(key).rows.push(row)
  }
  return [...groups.values()]
}

export function dayName(date, today) {
  if (date === today) return 'Сегодня, ' + fmt(date)
  if (date === shift(today, -1)) return 'Вчера, ' + fmt(date)
  return fmt(date)
}
