import React, { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { DayPlate, MacroRings } from './Plate'
import { Dial, Glass, Moon, Peak } from './Scenes'
import { litres, waterGoal } from './Shape'
import { stepGoal } from './Steps'
import { days, fmt, month, num, shift } from './day'
import {
  capital,
  covers,
  dayTitle,
  monthDays,
  monthLine,
  monthRange,
  reached,
  sameDay,
  sentence,
  trainingText,
} from './dayState'
import { overlay } from './outbox'
import { dayNames, shortDays, weekday } from './schedule'
import './month.css'

const SWIPE = 48
// Goals are private, so a shared diary shows its records without them.
const hidden = {}
const bars = (goals) => ['kcal', 'protein'].filter((key) => goals[key] > 0)

function Bars({ day, goals }) {
  return (
    <span className="bars">
      {bars(goals).map((key) => (
        <i key={key} style={{ '--share': reached(day, goals, key) }} />
      ))}
    </span>
  )
}

function Square({ day, goals, today, chosen, reachable, known, pick }) {
  const { date, training } = day
  const eaten = day.food && bars(goals).length > 0
  return (
    <div role="gridcell" aria-selected={chosen}>
      <button
        className={'square' + (training ? ' is-' + training : '')}
        tabIndex={reachable ? 0 : -1}
        aria-current={date === today ? 'date' : undefined}
        aria-label={known ? sentence(day, goals, today) : dayTitle(date)}
        onClick={() => pick(date)}
      >
        <b>{Number(date.slice(8))}</b>
        {training === 'missed' && <X />}
        {eaten ? (
          <Bars day={day} goals={goals} />
        ) : (
          day.recorded && training !== 'done' && <span className="noted" />
        )}
      </button>
    </div>
  )
}

function Legend({ goals, types }) {
  const eaten = types.includes('meals') && bars(goals)
  return (
    <p className="month-legend">
      {types.includes('workouts') && (
        <span>
          <i className="square is-done" />
          была
        </span>
      )}
      {goals.week && (
        <>
          <span>
            <i className="square is-ahead" />
            план
          </span>
          <span>
            <i className="square is-missed">
              <X />
            </i>
            пропуск
          </span>
        </>
      )}
      {eaten.length > 0 && (
        <span>
          <span className="bars">
            {eaten.map((key) => (
              <i key={key} style={{ '--share': 0.7 }} />
            ))}
          </span>
          {eaten.map((key) => (key === 'kcal' ? 'ккал' : 'белок')).join(', ')}
        </span>
      )}
      {types.some((type) => type !== 'workouts') && (
        <span>
          <i className="noted" />
          запись
        </span>
      )}
    </p>
  )
}

const listed = (title, names) =>
  names.length > 0 && (
    <p>
      <b>
        {title} {names.length}:
      </b>{' '}
      {names.join(', ')}
    </p>
  )

// The short summary of one day. Only the shared categories of somebody else's diary are named.
function DaySummary({ day, goals, types, today }) {
  const sees = (type) => types.includes(type)
  const facts = [
    ['weight', 'Вес', day.kg != null && num(day.kg) + ' кг', <Dial kg={day.kg} goal={goals.weight} />],
    [
      'sleep',
      'Сон',
      day.hours != null && num(day.hours) + ' ч',
      <span className="night-disc">
        {day.hours != null && <Moon part={day.hours / (goals.sleep || 8)} />}
      </span>,
    ],
    [
      'meals',
      'Вода',
      day.ml != null && litres(day.ml) + ' л',
      <Glass id={day.date} full={(day.ml ?? 0) / waterGoal(goals)} />,
    ],
    [
      'steps',
      'Шаги',
      day.steps != null && num(day.steps),
      <Peak part={(day.steps ?? 0) / stepGoal(goals)} />,
    ],
  ].filter(([type]) => sees(type))
  const left = day.date >= today ? 'В плане' : 'Не сделано'
  return (
    <>
      {sees('workouts') && (
        <div className="day-lifts">
          {day.training !== 'done' && <p>{capital(trainingText(day)) || 'Без тренировки'}</p>}
          {listed('Сделано', day.done)}
          {day.training !== 'moved' && listed(left, day.left)}
        </div>
      )}
      {sees('meals') &&
        (day.food ? (
          <div className="day-food">
            <div className="day-table">
              <DayPlate meals={day.meals} goal={goals.kcal} bare />
              <p>
                <strong>{num(Math.round(day.food.kcal))}</strong>
                {goals.kcal > 0 && ' из ' + num(goals.kcal)} ккал
              </p>
            </div>
            <MacroRings sum={(key) => day.food[key]} goals={goals} />
          </div>
        ) : (
          day.date <= today && <p>Еда не записана</p>
        ))}
      {facts.length > 0 && day.date <= today && (
        <dl className="day-facts">
          {facts.map(([type, name, value, picture]) => (
            <div key={name}>
              {picture}
              <dt>{name}</dt>
              <dd>{value || '—'}</dd>
            </div>
          ))}
        </dl>
      )}
    </>
  )
}

// A month as a grid of squares. `known` are the periods that the page has loaded into `items`, any
// other month is read here. `jump` is set in the sheet of the header, where «Сегодня» picks the day.
export default function Month(props) {
  const { api, owner, own, date, today, items, known, rows, open, jump } = props
  const goals = own ? props.goals : hidden
  const [start, turn] = useState(month(date)),
    [cursor, move] = useState(date),
    [picked, choose] = useState(date),
    [extra, keep] = useState({}),
    [failure, fail] = useState(null),
    [attempt, retry] = useState(0),
    [taps, tap] = useState(0)
  const grid = useRef(null),
    summary = useRef(null),
    held = useRef(false),
    finger = useRef(null)

  const [from, to] = monthRange(start)
  const here = covers(known, from, to)
  const read = here ? null : extra[start]
  useEffect(() => {
    if (here || extra[start]) return
    fail(null)
    api('history?from=' + from + '&to=' + to + '&owner=' + owner).then(
      (found) => keep((old) => ({ ...old, [start]: found })),
      (e) => fail({ start, message: e.message }),
    )
  }, [start, here, attempt])
  const entries = useMemo(
    () => (here ? items : read && overlay(read.entries, rows)),
    [here, items, read, rows],
  )
  const types = read ? read.types : props.types
  const list = useMemo(
    () => entries && monthDays(entries, goals, start, today),
    [entries, goals, start, today],
  )
  const error = !list && failure?.start === start && failure.message
  // The numbers stay while a month is loading, so that the arrow keys do not lose their place.
  const shown =
    list ?? days(start, Number(shift(month(start, 1), -1).slice(8))).map((d) => ({ date: d }))
  const chosen = list?.find((day) => day.date === picked)

  function show(next, focus) {
    held.current = focus
    turn(month(next))
    move(next)
  }
  function flip(delta) {
    const next = month(start, delta)
    show(next === month(today) ? today : next)
  }
  useEffect(() => {
    if (held.current) grid.current.querySelector('[tabindex="0"]').focus()
    held.current = false
  }, [cursor])

  function pick(day) {
    if (finger.current?.moved) return
    choose(day)
    move(day)
    tap(taps + 1)
  }
  // The summary can start below the edge of a small screen.
  useEffect(() => {
    if (taps) summary.current?.scrollIntoView({ block: 'nearest' })
  }, [taps])

  function onKeyDown(e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    const step = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7,
      Home: -weekday(cursor),
      End: 6 - weekday(cursor),
    }[e.key]
    const pages = { PageUp: -1, PageDown: 1 }[e.key]
    if (step === undefined && !pages) return
    e.preventDefault()
    show(pages ? sameDay(cursor, pages) : shift(cursor, step), true)
  }
  // Up and down still scroll the page, see touch-action in month.css.
  // A second finger is not a swipe.
  const onPointerDown = (e) => e.isPrimary && (finger.current = { x: e.clientX, y: e.clientY })
  function onPointerUp(e) {
    if (!e.isPrimary) return
    const { x, y } = finger.current ?? { x: e.clientX, y: e.clientY }
    const [dx, dy] = [e.clientX - x, e.clientY - y]
    if (Math.abs(dx) < SWIPE || Math.abs(dx) < Math.abs(dy) * 1.5) return
    // A mouse sends a click right after this, which must not pick a day.
    finger.current = { moved: true }
    setTimeout(() => (finger.current = null))
    flip(dx < 0 ? 1 : -1)
  }

  const weeks = []
  for (const day of shown) {
    if (!weeks.length || weekday(day.date) === 0) weeks.push([])
    weeks.at(-1).push(day)
  }
  const title = fmt(start, { month: 'long' }) + ' ' + start.slice(0, 4)
  const away = start !== month(today) || picked !== today
  return (
    <div className="calendar">
      <div className="month-head">
        <button aria-label="Предыдущий месяц" className="icon" onClick={() => flip(-1)}>
          <ChevronLeft />
        </button>
        <b aria-live="polite">{title}</b>
        <button aria-label="Следующий месяц" className="icon" onClick={() => flip(1)}>
          <ChevronRight />
        </button>
      </div>
      {error ? (
        <div role="alert" className="error">
          {error}
        </div>
      ) : (
        <p className="month-line" role="status">
          {list ? monthLine(list, goals, types) : 'Загружаю месяц…'}
        </p>
      )}
      <div
        ref={grid}
        className="squares"
        role="grid"
        aria-label={capital(title)}
        aria-busy={!list && !error}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
      >
        <div role="row">
          {shortDays.map((name, i) => (
            <span key={name} role="columnheader" aria-label={dayNames[i]}>
              {name}
            </span>
          ))}
        </div>
        {weeks.map((week, i) => (
          <div role="row" key={week[0].date}>
            {i === 0 && week.length < 7 && (
              <span
                role="gridcell"
                aria-colspan={7 - week.length}
                style={{ gridColumn: 'span ' + (7 - week.length) }}
              />
            )}
            {week.map((day) => (
              <Square
                key={day.date}
                day={day}
                goals={goals}
                today={today}
                chosen={day.date === picked}
                reachable={day.date === cursor}
                known={!!list}
                pick={pick}
              />
            ))}
          </div>
        ))}
      </div>
      {error ? (
        <button className="secondary full" onClick={() => retry(attempt + 1)}>
          Повторить
        </button>
      ) : (
        <Legend goals={goals} types={types} />
      )}
      {chosen && (
        <section className="card day-summary" ref={summary} aria-labelledby="day-summary">
          <h2 id="day-summary">{dayTitle(picked)}</h2>
          <DaySummary day={chosen} goals={goals} types={types} today={today} />
          <button className="primary full" onClick={() => open(picked)}>
            Открыть день
            <ArrowRight />
          </button>
        </section>
      )}
      {!chosen && list && <p className="month-hint">Нажми на день, чтобы увидеть его итог.</p>}
      {(jump || away) && (
        <button
          className="secondary full"
          onClick={() => {
            if (jump) return open(today)
            show(today)
            choose(today)
          }}
        >
          Сегодня
        </button>
      )}
    </div>
  )
}
