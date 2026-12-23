import React, { useMemo, useState } from 'react'
import { ChartLine, CircleHelp, Pencil, Scale, Target, Utensils } from 'lucide-react'
import { ErrorMsg } from './Tools'
import { fmt, num, shift } from './day'
import { assessment, foodDay } from './weight'
import { doctor, normFacts, readyAnswer, strengthNote } from './normFacts'
import Forecast, { grams } from './Forecast'
import WeightCharts from './WeightCharts'
import './weight.css'

export function FoodMark({ date, goals, meals, save, rest }) {
  const [busy, lock] = useState(false)
  const [error, err] = useState('')
  const mark = goals.foodDays?.[date] ?? null
  if (!meals.length && mark == null) return null
  const counted = foodDay(meals, mark, rest ?? Infinity) != null
  async function markDay(complete) {
    lock(true)
    err('')
    try {
      await save({ foodDay: { date, complete } })
    } catch (e) {
      err(e.message)
    } finally {
      lock(false)
    }
  }
  return (
    <section className="card food-mark">
      <small>
        <Utensils />
        Еда за {fmt(date)} записана
      </small>
      <div className="tabs" role="group" aria-label="Полнота дневника">
        {[
          [null, 'Авто'],
          [true, 'Всё'],
          [false, 'Часть'],
        ].map(([value, title]) => (
          <button
            key={title}
            disabled={busy || (value === true && !meals.length)}
            aria-pressed={mark === value}
            onClick={() => markDay(value)}
          >
            {title}
          </button>
        ))}
      </div>
      <small>{counted ? 'Полный день войдёт в расчёт.' : 'День не войдёт в расчёт.'}</small>
      {mark == null && <small>Если записал всё, выбери «Всё».</small>}
      <ErrorMsg value={error} />
    </section>
  )
}

function Explain({ goals, a, api, today, claude }) {
  const [answer, set] = useState('')
  const [busy, lock] = useState(false)
  const [error, err] = useState('')
  async function ask() {
    lock(true)
    err('')
    try {
      set((await api('ai', { mode: 'norm', date: today })).answer)
    } catch (e) {
      err(e.message)
    } finally {
      lock(false)
    }
  }
  return (
    <details className="fold explain">
      <summary>
        <CircleHelp />
        Откуда норма и БЖУ
      </summary>
      {(answer || readyAnswer(normFacts(goals, a))).split('\n').map((line) => (
        <p key={line}>{line}</p>
      ))}
      {claude && (
        <button className="secondary full" disabled={busy} onClick={ask}>
          {busy ? 'Жду ответ…' : 'Объяснить с Claude'}
        </button>
      )}
      <ErrorMsg value={error} />
    </details>
  )
}

function Review({ goals, a, save, today }) {
  const [busy, lock] = useState(false)
  const [error, err] = useState('')
  const { end, proposal, spend, confidence, rate, needFood, needWeight } = a
  const review = goals.review?.date === end ? goals.review : null
  async function choose(accept) {
    lock(true)
    err('')
    try {
      await save({ decision: { accept, end, kcal: proposal.kcal } })
    } catch (e) {
      err(e.message)
    } finally {
      lock(false)
    }
  }
  const waiting = goals.weightSince && today < shift(goals.weightSince, 14)
  return (
    <>
      <div className="weekly-spend">
        <small>
          <ChartLine />
          Расход ≈ {num(spend)} ккал/день
        </small>
        <span className="meter">
          <i style={{ transform: `scaleX(${a.trust ?? 0})` }} />
        </span>
        <small>
          Уверенность {confidence}
          {a.trust > 0 && ` · ${Math.round(a.trust * 100)}% по записям`}
        </small>
        {rate != null && <small>Вес на деле · {grams(rate)}</small>}
      </div>
      {rate == null && (
        <div className="tip">
          <b>Пока мало данных</b>
          <p>За неделю нужны 5 дней еды и 3 взвешивания.</p>
          <p>За две недели не хватает</p>
          {needFood > 0 && <p>Полных дней питания · {needFood}</p>}
          {needWeight > 0 && <p>Взвешиваний · {needWeight}</p>}
        </div>
      )}
      {strengthNote(a) && <p className="tip">{strengthNote(a)}</p>}
      {proposal ? (
        <div className="proposal">
          <p>{proposal.reason}</p>
          <button className="primary full" disabled={busy} onClick={() => choose(true)}>
            Поменять на {num(proposal.kcal)} ккал
          </button>
          <button className="secondary full" disabled={busy} onClick={() => choose(false)}>
            Оставить норму
          </button>
          <ErrorMsg value={error} />
        </div>
      ) : review ? (
        <small role="status">
          {review.accepted ? 'Новая норма · ' + num(review.to) + ' ккал' : 'Норма без изменений'}
        </small>
      ) : (
        goals.pace > 0 &&
        rate != null && (
          <small>
            {waiting ? 'Сверим новую цель' : 'Следующая сверка'} ·{' '}
            {fmt(shift(waiting ? goals.weightSince : end, waiting ? 14 : 7))}
          </small>
        )
      )}
    </>
  )
}

export default function WeightGoal({ items, goals, today, save, edit, api, claude }) {
  const a = useMemo(() => assessment(items, goals, today), [items, goals, today])
  const { last, n } = a
  if (n.reason === 'young') return a.rapid ? <p className="card">{doctor}</p> : null
  const kg = last?.kg
  return (
    <>
      <section className="card eaten weight-goal">
        <div className="card-head">
          <h2>Цель по весу</h2>
          <button className="text-btn" onClick={edit}>
            <Pencil />
            {goals.weight ? 'Изменить цель' : 'Задать цель'}
          </button>
        </div>
        <div className="two">
          <div className="measure">
            <span>
              <Scale />
              Сейчас
            </span>
            <strong>{kg ? num(kg) + ' кг' : '—'}</strong>
          </div>
          <div className="measure">
            <span>
              <Target />
              Хочу
            </span>
            <strong>{goals.weight ? num(goals.weight) + ' кг' : '—'}</strong>
          </div>
        </div>
        {last && last.date !== today && <small>Последний вес · {fmt(last.date)}</small>}
        {a.rapid ? (
          <p className="tip">{doctor}</p>
        ) : n.reason ? (
          <small>Заполни данные для расчёта нормы.</small>
        ) : (
          <>
            {n.thin && <p>При таком весе дефицит не предлагаю.</p>}
            <Forecast kg={kg} weight={goals.weight} pace={goals.pace} aim={n.aim} today={today} />
            <Review a={a} goals={goals} save={save} today={today} />
          </>
        )}
      </section>
      {!n.reason && !a.rapid && goals.kcal > 0 && (
        <Explain key={JSON.stringify(normFacts(goals, a))} {...{ goals, a, api, today, claude }} />
      )}
      {last && <WeightCharts weeks={a.weeks} goal={goals.weight} />}
    </>
  )
}
