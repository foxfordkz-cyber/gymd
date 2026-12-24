import React, { useState } from 'react'
import { CalendarCheck, Check, ChevronLeft, Minus, Plus } from 'lucide-react'
import CourseWay from './CourseWay'
import { PartThumb } from './Part'
import Thumb from './Thumb'
import { ErrorMsg } from './Tools'
import { DayKeys } from './WeekPlan'
import { findExercise } from './catalog'
import { MAX_WEEKS, clashes, linesIn, putCourse, suggestDays } from './course'
import { newsOf, stepsLine } from './courseTalk'
import { fmt, monday, shift } from './day'
import { plural } from './gym'
import { guideLine } from './guideSteps'
import { exercises } from './parts'
import { amount } from './schedule'

const inWeeks = (n) => n + ' ' + plural(n, 'неделя', 'недели', 'недель')
const dayName = (date) => fmt(date, { day: 'numeric', month: 'long' })
// Until which Sunday a number of weeks lasts, and how many weeks a date gives.
const lastDay = (today, weeks) => shift(monday(today), weeks * 7 - 1)
const weeksTo = (today, date) =>
  Math.min(
    MAX_WEEKS,
    Math.max(1, Math.ceil((Date.parse(date) - Date.parse(monday(today)) + 864e5) / 6048e5)),
  )
// The same three names as for a goal with a date.
const NAMED = [
  ['01-01', 'До Нового года'],
  ['03-01', 'До марта'],
  ['05-01', 'До мая'],
  ['06-01', 'До лета'],
  ['09-01', 'До осени'],
]
const namedEnds = (today) => {
  const year = Number(today.slice(0, 4))
  return [year, year + 1]
    .flatMap((y) => NAMED.map(([day, till]) => ({ date: `${y}-${day}`, till })))
    .filter(({ date }) => Date.parse(date) - Date.parse(today) >= 28 * 864e5)
    .slice(0, 2)
}

// The calendar of the phone opens with the same tap.
function OwnDay({ value, on, today, set }) {
  const [first, last] = [shift(today, 6), shift(today, MAX_WEEKS * 7 - 7)]
  // What a keyboard has typed so far: the year comes digit by digit.
  const [typed, type] = useState(null)
  return (
    <label className={on ? 'on' : undefined}>
      <span aria-hidden="true">{on ? dayName(value) : 'Своя дата'}</span>
      <input
        type="date"
        aria-label="Своя дата"
        min={first}
        max={last}
        value={typed ?? value ?? ''}
        onClick={(e) => {
          try {
            e.currentTarget.showPicker()
          } catch {
            /* An older browser opens it by itself. */
          }
        }}
        onChange={(e) => {
          const day = e.target.value
          const whole = day >= first && day <= last
          type(whole ? null : day)
          if (whole) set(day)
        }}
        onBlur={() => type(null)}
      />
    </label>
  )
}

// The lines of a kind of day: what comes before the exercises, the exercises and what comes after.
export function CourseLines({ lifts, children }) {
  return (
    <ul className="course-lines">
      {lifts.map((lift) => (
        <li key={lift.name} className={children ? 'cut' : ''}>
          {lift.part ? (
            <PartThumb kind={lift.part} name={lift.name} />
          ) : (
            <Thumb item={findExercise(lift.name)} name={lift.name} />
          )}
          <span>
            <b>{lift.name}</b>
            <small>{lift.part ? guideLine(lift).join(' · ') : amount(lift)}</small>
          </span>
          {children?.(lift)}
        </li>
      ))}
    </ul>
  )
}

// A plan by weeks after the paste: the way, its days and its end. Everything has an answer already, so one
// tap is enough.
export default function CourseSetup({ goals, found, today, save, back, children }) {
  const [days, setDays] = useState(() => suggestDays(found, goals)),
    [end, setEnd] = useState(found.until),
    [count, setCount] = useState(found.weeks),
    [replace, setReplace] = useState(true),
    [error, err] = useState(''),
    [busy, lock] = useState(false)
  const { kinds } = found
  const weeks = end ? weeksTo(today, end) : count
  // The last week of the text goes on until the chosen end.
  const { course } = putCourse(goals, found, { days, weeks }, today)
  // One weekday holds one kind of day.
  const move = (i, chosen) =>
    setDays(days.map((list, j) => (i === j ? chosen : list.filter((d) => !chosen.includes(d)))))
  const old = [...new Set(clashes(goals, found, days).map((l) => l.name))]
  const used = days.flat().length
  const news = weeks > 1 ? newsOf(course, 2) : []
  const named = namedEnds(today)
  const own = end && !named.some(({ date }) => date === end)
  const strong = days.flat().some((d) => exercises(goals.week?.[d]?.lifts ?? []).length)
  const empty = kinds.some((_, i) => !days[i].length)
  const last = (n) => {
    setCount(n)
    setEnd(null)
  }
  async function submit() {
    lock(true)
    err('')
    try {
      await save(
        putCourse(goals, found, { days, weeks, until: end, replace: replace && old.length > 0 }, today),
      )
    } catch (e) {
      err(e.message)
      lock(false)
    }
  }
  return (
    <div className="stack week-import">
      <button type="button" className="back" onClick={back}>
        <ChevronLeft />
        Другой текст
      </button>
      <section className="card course-card">
        <h3>
          План на {weeks} {plural(weeks, 'неделю', 'недели', 'недель')}
        </h3>
        <CourseWay course={course} />
        {news.length > 0 && (
          <p className="course-next">
            <small>Вторая неделя</small>
            {news.map((line) => (
              <b key={line}>{line}</b>
            ))}
          </p>
        )}
        {stepsLine(course, 1) && <p>На первой неделе {stepsLine(course, 1)}.</p>}
      </section>
      {kinds.map((kind, i) => (
        <section className="card course-kind" key={i}>
          <h3>
            {[kind.name && kinds.length > 1 && kind.name, kind.title].filter(Boolean).join(' · ') ||
              'Тренировка'}
          </h3>
          <DayKeys
            label={'Дни · ' + (kind.title || kind.name || 'Тренировка')}
            chosen={days[i]}
            change={(chosen) => move(i, chosen)}
          />
          <CourseLines lifts={linesIn(course.kinds[i], 1)} />
        </section>
      ))}
      <section className="card course-ends">
        <h3>До какого числа</h3>
        {found.guess && <p>В тексте не сказано, сколько недель. Пока стоит {found.weeks}.</p>}
        <div className="course-count">
          <button
            type="button"
            className="icon"
            aria-label="На неделю меньше"
            disabled={weeks <= 1}
            onClick={() => last(weeks - 1)}
          >
            <Minus />
          </button>
          <b>{inWeeks(weeks)}</b>
          <button
            type="button"
            className="icon"
            aria-label="На неделю больше"
            disabled={weeks >= MAX_WEEKS}
            onClick={() => last(weeks + 1)}
          >
            <Plus />
          </button>
        </div>
        <div role="group" aria-label="До какого числа">
          {named.map(({ date, till }) => (
            <button
              key={date}
              type="button"
              aria-pressed={end === date}
              onClick={() => setEnd(end === date ? null : date)}
            >
              {till}
            </button>
          ))}
          <OwnDay value={end} on={own} today={today} set={setEnd} />
        </div>
        <p>Последний день: {dayName(end ?? lastDay(today, weeks))}</p>
        {weeks > found.weeks && <p>После недели {found.weeks} нагрузка остаётся такой же.</p>}
        {weeks < found.weeks && (
          <p>
            План закончится на неделе {weeks} из {found.weeks}.
          </p>
        )}
      </section>
      {old.length > 0 && (
        <section className="card options">
          <button
            type="button"
            className="option"
            role="checkbox"
            aria-checked={replace}
            onClick={() => setReplace(!replace)}
          >
            <span>{replace && <Check />}</span>
            <div>
              Убрать старое из этих дней
              <small>{old.join(', ')}</small>
            </div>
          </button>
        </section>
      )}
      {strong && <p>Упражнения этих дней остаются на месте.</p>}
      {children}
      <ErrorMsg value={error} />
      <div className="lift-save">
        <button type="button" className="primary" disabled={busy || empty} onClick={submit}>
          <CalendarCheck />
          {empty ? 'Выбери дни' : used ? 'Поставить в план' : 'Начать'}
        </button>
      </div>
    </div>
  )
}
