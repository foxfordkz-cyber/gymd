// «Утром овсянка, в обед борщ и хлеб, на ужин творог»: a day told in words on the page of food. Every meal gets
// its foods and the calories of the table, then it is the same card as a day from another chat.
import { foodSaid, numbersOf, ownFood, titleOf } from './foodSaid.js'
import { t } from './lang.js'
import { dayOf, mealsNamed } from './pastedDay.js'

const round = (n) => Math.round(n * 10) / 10

// «Позавтракала овсянкой» names the meal as well.
const VERBS = [
  [/позавтрака[а-яё]+/gi, 'на завтрак'],
  [/пообеда[а-яё]+/gi, 'на обед'],
  [/поужина[а-яё]+/gi, 'на ужин'],
  [/перекуси[а-яё]+/gi, 'на перекус'],
]

export function toldDay(me, { goals, items, today, hour }) {
  const text = VERBS.reduce((all, [verb, meal]) => all.replace(verb, meal), me)
  const named = mealsNamed(text)
  if (text.includes('?') || new Set(named.map(({ meal }) => meal)).size < 2) return null
  const mine = ownFood(goals, items, today)
  // «Овсянка утром, борщ в обед»: with foods before the first meal its name stands behind them.
  const after = foodSaid(text.slice(0, named[0].from), mine).rows.length > 0
  const rows = []
  const lost = []
  named.forEach(({ meal, from, to }, i) => {
    const end = i === named.length - 1 ? text.length : named[i + 1].from
    const last = after && i === named.length - 1 ? ' ' + text.slice(to) : ''
    const words = after ? text.slice(i ? named[i - 1].to : 0, from) + last : text.slice(to, end)
    const said = foodSaid(words.replace(/^[\s:,.–—-]+/, ''), mine)
    lost.push(...said.rest.map(({ text }) => text))
    for (const row of said.rows)
      rows.push({
        ...{ meal, by: 'word', name: titleOf(row), grams: round(row.grams) },
        ...Object.fromEntries(Object.entries(numbersOf(row)).map(([key, n]) => [key, round(n)])),
        portion: row.usual || row.guess ? t('обычная порция') : '',
      })
  })
  if (!rows.length) return null
  const { date, said } = dayOf(text, { today, hour })
  return {
    ...{ date, said, told: true, ahead: date > today, rows, sum: null, goal: null, water: 0 },
    ...{ lost: lost.filter((words) => words.length > 2).slice(0, 5), clocks: {} },
  }
}
