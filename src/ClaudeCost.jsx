import { useEffect, useState } from 'react'
import { PiggyBank } from 'lucide-react'
import { days, num, shift } from './day'
import { plural } from './gym'
import './claudeCost.css'

const SHOWN = 7
// The fullest day is a pile of at most eight coins, one coin is the same money in every pile.
export function piles(spent, today) {
  const cost = new Map(spent.map((d) => [d.date, d.cost]))
  const list = days(shift(today, 1 - SHOWN), SHOWN).map((date) => ({ date, cost: cost.get(date) ?? 0 }))
  const most = Math.max(...list.map((d) => d.cost))
  const coin = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5].find((size) => most / size <= 8) ?? most / 8
  return list.map((d) => ({ ...d, coins: Math.max(0, Math.ceil(d.cost / coin - 1e-9)) }))
}
const dollars = (n) => (n > 0 && n < 0.01 ? 'меньше 0,01\u00a0$' : num(n) + '\u00a0$')

// Only the owner of the key sees what the answers of Claude cost.
export default function ClaudeCost({ api, open }) {
  const [is, set] = useState(null)
  useEffect(() => {
    let here = true
    // Without a connection the profile simply has no such card.
    api('ai-cost').then(
      (answer) => here && set(answer),
      () => {},
    )
    return () => {
      here = false
    }
  }, [api])
  if (!is) return null
  const now = is.days.find((d) => d.date === is.today)
  const list = piles(is.days, is.today)
  return (
    <section className="claude-cost" aria-label="Расходы на Claude">
      <p>
        <small>Claude сегодня</small>
        <strong>{dollars(now?.cost ?? 0)}</strong>
        <small>
          {now
            ? `${now.asked} ${plural(now.asked, 'вопрос', 'вопроса', 'вопросов')}`
            : 'Вопросов не было'}
        </small>
      </p>
      <svg viewBox="0 0 196 84" width="196" aria-hidden="true">
        <path d="M0 65h196" stroke="#c5cad1" strokeWidth="2" />
        {list.map(({ date, coins }, i) => (
          <g key={date} transform={`translate(${14 + i * 28} 60)`}>
            {Array.from({ length: coins }, (_, n) => (
              <g key={n} transform={`translate(0 ${-n * 6})`}>
                <path d="M-11 0v4a11 4 0 0 0 22 0V0z" fill="#b98512" />
                <ellipse rx="11" ry="4" fill="#edb51c" />
              </g>
            ))}
            <text y="21" textAnchor="middle" fontSize="12" fill="currentColor">
              {date.slice(8).replace(/^0/, '')}
            </text>
          </g>
        ))}
      </svg>
      <small>
        С начала месяца {dollars(is.month.all)} из {dollars(is.limits.all)}. На одного человека не больше{' '}
        {dollars(is.limits.person)} в месяц и {dollars(is.limit)} в день.
      </small>
      <button type="button" className="secondary" onClick={() => open('limits')}>
        <PiggyBank />
        Изменить лимиты
      </button>
    </section>
  )
}
