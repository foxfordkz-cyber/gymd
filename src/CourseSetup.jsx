import React, { useLayoutEffect, useRef, useState } from 'react'
import { CalendarCheck, Check, ChevronLeft, Minus, Plus } from 'lucide-react'
import CourseWay from './CourseWay'
import { PartFacts, PartThumb } from './Part'
import Stretch, { drawingOf } from './Stretch'
import Thumb from './Thumb'
import { ErrorMsg } from './Tools'
import { DayKeys } from './WeekPlan'
import { findExercise } from './catalog'
import { MAX_WEEKS, linesIn } from './course'
import { clashes, goalDay, ownWeek, putCourse, suggestDays } from './coursePlan'
import { everyWeek, newsOf, stepsLine } from './courseTalk'
import { namedDates } from './deadline'
import { fmt, monday, shift } from './day'
import { plural } from './gym'
import { exercises } from './parts'
import { amount } from './schedule'

const inWeeks = (n) => n + ' ' + plural(n, 'неделя', 'недели', 'недель')
const dayName = (date) => fmt(date, { day: 'numeric', month: 'long' }).replace(' ', '\u00a0')
// Until which Sunday a number of weeks lasts, and how many weeks a date gives.
const lastDay = (today, weeks) => shift(monday(today), weeks * 7 - 1)
const weeksTo = (today, date) =>
  Math.min(
    MAX_WEEKS,
    Math.max(1, Math.ceil((Date.parse(date) - Date.parse(monday(today)) + 864e5) / 6048e5)),
  )
// Two days to choose from, named as for a goal with a date. The day of the goal is one of them, so that both
// can end together.
const namedEnds = (today, goal) => {
  const all = namedDates(today)
  if (!goal) return all.slice(0, 2)
  const same = all.find(({ date }) => date === goal) ?? { date: goal, till: 'До дня цели' }
  return [same, ...all.filter(({ date }) => date !== goal).slice(0, 1)].sort((a, b) =>
    a.date.localeCompare(b.date),
  )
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
            <PartThumb kind={lift.part} name={lift.name} part={lift} />
          ) : (
            <Thumb item={findExercise(lift.name)} name={lift.name} />
          )}
          <span>
            <b>{lift.name}</b>
            {lift.part ? <PartFacts part={lift} /> : <small>{amount(lift)}</small>}
            {!lift.part && lift.note && <small>{lift.note}</small>}
          </span>
          {children?.(lift)}
        </li>
      ))}
    </ul>
  )
}

const titleOf = (kind, several) =>
  [several && kind.name, kind.title].filter(Boolean).join(' · ') || 'Тренировка'
// Stretches and joints as a row of drawn people, everything else as a line.
function OwnLines({ lifts }) {
  const drawn = lifts.filter((l) => l.moves?.some(drawingOf))
  return (
    <>
      {drawn.map((lift) => (
        <div className="course-moves" key={lift.name}>
          <b>{lift.name}</b>
          <PartFacts part={lift} />
          <div>
            {lift.moves.map(
              (move) =>
                drawingOf(move) && (
                  <span className="thumb part-thumb" key={move.name}>
                    <Stretch id={drawingOf(move)} still />
                  </span>
                ),
            )}
          </div>
          <small>{lift.moves.map((move) => move.name).join(' · ')}</small>
        </div>
      ))}
      <CourseLines lifts={lifts.filter((l) => !drawn.includes(l))} />
    </>
  )
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

// A plan by weeks after the paste: the way, its days and its end. Everything has an answer already, so one
// tap is enough.
export default function CourseSetup({ goals, found, today, save, back, children }) {
  const root = useRef(null)
  // The long text was scrolled to its end, the way of the weeks stands at the beginning.
  useLayoutEffect(() => {
    const box = root.current.closest('.inner')
    if (box) box.scrollTop = 0
  }, [])
  const goal = goalDay(goals, today)
  // A text that names no end takes the day of the goal.
  const [days, setDays] = useState(() => suggestDays(found, goals)),
    [end, setEnd] = useState(found.until ?? (found.guess ? goal : null)),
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
  const named = namedEnds(today, goal)
  const free = end && !named.some(({ date }) => date === end)
  const before = ownWeek(goals.week)
  const strong = days.flat().some((d) => exercises(before?.[d]?.lifts ?? []).length)
  // The whole way in words. The second week alone is told above.
  const all = everyWeek(course)
  const more = all.some(({ week }) => week > 2) || all[0]?.lines.length > 2
  const empty = kinds.some((_, i) => !days[i].length)
  // What every training of the week has is told once.
  const several = kinds.length > 1
  const week = course.kinds.map((kind) => linesIn(kind, 1))
  const shared = several ? week[0].filter((l) => week.every((list) => list.some((x) => same(x, l)))) : []
  const own = week.map((list) => list.filter((l) => !shared.some((x) => same(x, l))))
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
    <div className="stack week-import" ref={root}>
      <button type="button" className="back" onClick={back}>
        <ChevronLeft />
        Другой текст
      </button>
      <section className="card course-card">
        <h2>
          План на {weeks} {plural(weeks, 'неделю', 'недели', 'недель')}
        </h2>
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
        {/* An unusual text may be read wrongly, and only the person knows what it said. */}
        <p>Сверь недели со своим текстом, прежде чем ставить план.</p>
        {more && (
          <details className="fold course-all">
            <summary>Все недели</summary>
            {all.map(({ week, lines }) => (
              <div key={week}>
                <h3>Неделя {week}</h3>
                <ul>
                  {lines.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
            ))}
          </details>
        )}
      </section>
      {kinds.length > 0 && (
        <section className="card course-kind">
          {kinds.map((kind, i) => (
            <div key={i}>
              <h3>{titleOf(kind, several)}</h3>
              <DayKeys
                label={'Дни · ' + (kind.title || kind.name || 'Тренировка')}
                chosen={days[i]}
                change={(chosen) => move(i, chosen)}
              />
            </div>
          ))}
        </section>
      )}
      {shared.length > 0 && (
        <section className="card course-kind">
          <h3>В каждой тренировке</h3>
          <OwnLines lifts={shared} />
        </section>
      )}
      {own.some((list) => list.length) && (
        <section className="card course-kind">
          {kinds.map(
            (kind, i) =>
              own[i].length > 0 && (
                <div key={i}>
                  <h3>{titleOf(kind, several)}</h3>
                  <OwnLines lifts={own[i]} />
                </div>
              ),
          )}
        </section>
      )}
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
          <OwnDay value={end} on={free} today={today} set={setEnd} />
        </div>
        {end && end === goal ? (
          <p>Последний день: {dayName(end)}, как у цели</p>
        ) : (
          <p>Последний день: {dayName(end ?? lastDay(today, weeks))}</p>
        )}
        {goal && end !== goal && <p>Цель по весу стоит на {dayName(goal)}.</p>}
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
      {goals.course && <p>Прошлый план по неделям уйдёт вместе со своими упражнениями.</p>}
      {strong && <p>Упражнения этих дней остаются на месте.</p>}
      {found.note && (
        <section className="card">
          <details className="fold course-all">
            <summary>Советы из плана</summary>
            <ul>
              {found.note.split('. ').map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </details>
        </section>
      )}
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
