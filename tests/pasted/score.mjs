// How many rows of the made-up days are read right: name, weight, calories, protein, fat, carbohydrates, meal.
import { fromHtml, readPasted } from '../../src/pastedDay.js'
import { placed } from '../../src/pastedMeals.js'

const near = (a, b) => (a === null || b === null ? a === b : Math.abs(a - b) < 0.06)
export function score({ text, html, hour = 12, rows, sum = null, goal = null, date }, today) {
  const read = readPasted(text ?? fromHtml(html), { today, hour })
  const got = read ? placed(read.rows, { hour, past: read.date !== today }) : []
  const wrong = []
  let right = 0
  rows.forEach(([name, grams, kcal, protein, fat, carbs, meal], i) => {
    const row = got[i]
    const ok =
      row?.name === name &&
      [row.grams, row.kcal, row.protein, row.fat, row.carbs].every((n, at) =>
        near(n, [grams, kcal, protein, fat, carbs][at]),
      ) &&
      row.meal === meal
    if (ok) right++
    else wrong.push([name, row ? JSON.stringify({ ...row }) : 'missing'])
  })
  for (const row of got.slice(rows.length)) wrong.push(['no such row', JSON.stringify(row)])
  if ((read?.sum ?? null) !== sum) wrong.push(['sum', `${read?.sum} instead of ${sum}`])
  if (String(read?.goal ?? null) !== String(goal))
    wrong.push(['goal', `${read?.goal} instead of ${goal}`])
  if (read && read.date !== (date ?? today)) wrong.push(['date', read.date])
  return { right, all: rows.length, wrong }
}
