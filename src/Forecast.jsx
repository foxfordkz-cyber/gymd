import React from 'react'
import { fmt, num, shift } from './day'
import { daysTo, paces, weekly } from './norms'
import { PaceWords, goalName } from './GoalDay'

export const percent = (n) => String(n).replace('.', ',') + '%'
// Tens of grams: nobody can weigh more exactly.
export const grams = (rate) => {
  const g = Math.round(rate * 100) * 10
  return (g > 0 ? '+' : g < 0 ? '−' : '') + num(Math.abs(g)) + ' г/нед.'
}

const shortDate = (date) => fmt(date, { day: '2-digit', month: '2-digit', year: '2-digit' })

export default function Forecast({ kg, weight, aim, pace, today, review, until }) {
  if (!kg || !(weight > 0) || !pace || !Number.isFinite(weight)) return null
  const rate = weekly(kg, aim, pace)
  if ((weight - kg) * rate <= 0) return <small>Вес у цели. Проверь темп.</small>
  if (review?.checkFood || review?.limited) {
    if (!review.eta) return <small>Без устойчивого снижения срок пока неясен.</small>
    return (
      <div className="forecast">
        <b>При этой норме около {grams(review.feasible)}</b>
        <small>Если темп сохранится, цель примерно к {shortDate(review.eta)}.</small>
      </div>
    )
  }
  // The date was chosen, so there is nothing to guess.
  if (until > today)
    return (
      <div className="forecast">
        <b>{goalName(aim, weight, until, today)}</b>
        <small>
          <PaceWords kg={kg} aim={aim} pace={pace} />
        </small>
      </div>
    )
  const [low, , high] = paces[aim]
  const dateAt = (speed) => shortDate(shift(today, daysTo(kg, weight, aim, speed)))
  return (
    <div className="forecast">
      <b>
        По плану {grams(rate)} · {percent(pace)}
      </b>
      <small>
        Примерно {dateAt(Math.min(high, pace * 1.2))} – {dateAt(Math.max(low, pace * 0.8))}
      </small>
    </div>
  )
}
