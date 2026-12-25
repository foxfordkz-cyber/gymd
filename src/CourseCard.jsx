import React, { useState } from 'react'
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardPaste,
  Flag,
  Repeat,
  Trash2,
  TrendingUp,
} from 'lucide-react'
import CourseWay from './CourseWay'
import { ErrorMsg } from './Tools'
import { canGrow, endOn, goalDay, growOn, lastAgain, ownWeek, stateOf, toWeek } from './coursePlan'
import { REASONS, newsOf, stepsLine } from './courseTalk'
import { fmt } from './day'

const dayName = (date) => fmt(date, { day: 'numeric', month: 'long' }).replace(' ', '\u00a0')
const Advice = ({ text }) => (
  <ul>
    {text.split('. ').map((line) => (
      <li key={line}>{line}</li>
    ))}
  </ul>
)

// Where the person is on the way, and what the next week brings. Two arrows move the plan by one week.
export default function CourseCard({ goals, items, today, change, bring }) {
  const [error, err] = useState(''),
    [busy, lock] = useState(false),
    [sure, ask] = useState(false)
  const { course } = goals
  const { week, weeks, why, stays, over, end } = stateOf(goals, items, today)
  const goal = goalDay(goals, today)
  const put = (next, own) => async () => {
    lock(true)
    err('')
    try {
      await change(next, own)
    } catch (e) {
      err(e.message)
    } finally {
      lock(false)
    }
  }
  const news = week < weeks && !stays ? newsOf(course, week + 1) : []
  const own = ownWeek(goals.week)
  const brought = JSON.stringify(own) !== JSON.stringify(goals.week ?? null)
  const reason = REASONS[stays ?? why]
  return (
    <section className="card course-card">
      <div className="course-head">
        <button
          className="icon"
          aria-label="На неделю назад"
          disabled={busy || week <= 1}
          onClick={put(toWeek(course, week - 1, today))}
        >
          <ChevronLeft />
        </button>
        <div>
          <h2>{over ? 'План пройден' : `Неделя ${week} из ${weeks}`}</h2>
          {!over && (
            <p>
              {end === goal ? (
                <>Последний день: {dayName(end)}, как у цели</>
              ) : (
                <>Последний день: {dayName(end)}</>
              )}
            </p>
          )}
        </div>
        <button
          className="icon"
          aria-label="На неделю вперёд"
          disabled={busy || week >= weeks}
          onClick={put(toWeek(course, week + 1, today))}
        >
          <ChevronRight />
        </button>
      </div>
      <CourseWay course={course} at={week} over={over} />
      {reason && !over && <p>{reason}.</p>}
      {stepsLine(course, week) && !over && <p>{stepsLine(course, week)}</p>}
      {!over && (
        <p className="course-next">
          <small>{week < weeks || stays ? 'Следующая неделя' : 'Последняя неделя'}</small>
          {news.map((line) => (
            <b key={line}>{line}</b>
          ))}
          {!news.length && (
            <b>{week < weeks || stays ? 'Такая же, как эта' : 'Дальше выберешь, как продолжить'}</b>
          )}
        </p>
      )}
      {over && (
        <div className="course-over">
          {goal ? (
            <button
              className="primary full"
              disabled={busy}
              onClick={put(endOn(lastAgain(course, today), goal, today))}
            >
              <Flag />
              Повторять до дня цели, {dayName(goal)}
            </button>
          ) : (
            <button className="primary full" disabled={busy} onClick={put(lastAgain(course, today))}>
              <Repeat />
              Повторить последнюю неделю
            </button>
          )}
          {canGrow(course) && (
            <button className="secondary full" disabled={busy} onClick={put(growOn(course, today))}>
              <TrendingUp />
              Добавить неделю чуть труднее
            </button>
          )}
          <button className="secondary full" disabled={busy} onClick={bring}>
            <ClipboardPaste />
            Вставить новый план
          </button>
        </div>
      )}
      <details className="course-more" onToggle={() => ask(false)}>
        <summary>
          {course.note ? 'Советы из плана' : 'Ещё'}
          <ChevronDown />
        </summary>
        {course.note && <Advice text={course.note} />}
        {goal && !over && end !== goal && (
          <button className="secondary full" disabled={busy} onClick={put(endOn(course, goal, today))}>
            <Flag />
            Закончить вместе с целью, {dayName(goal)}
          </button>
        )}
        {sure && brought && <p>Упражнения из этого плана тоже уйдут из недели, свои останутся.</p>}
        <button
          className="danger"
          disabled={busy}
          onClick={sure ? put(null, brought ? own : undefined) : () => ask(true)}
        >
          <Trash2 />
          {sure ? 'Подтвердить удаление' : 'Убрать план по неделям'}
        </button>
      </details>
      <ErrorMsg value={error} />
    </section>
  )
}
