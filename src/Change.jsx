import React, { useMemo, useState } from 'react'
import { ArrowRight, HeartPulse, Undo2 } from 'lucide-react'
import { PlaceMap } from './PlaceMap'
import { FoodPic } from './Plate'
import { Moon } from './Scenes'
import Thumb from './Thumb'
import { ErrorMsg } from './Tools'
import { findExercise } from './catalog'
import { display } from './Lift'
import { fmt, num, recall, remember } from './day'
import { restAnswer } from './offers'
import { hoursOf } from './planSteps'
import { plural } from './gym'
import { shortDays } from './schedule'
import { endEase } from './undo'
import { PLACES, easeOn } from './wellbeing'
import './feeling.css'

// A column is a set, its height are the repetitions. More weight makes the columns darker.
const Columns = ({ sets, reps, most, heavy }) => (
  <svg className={'turn-columns' + (heavy ? ' heavy' : '')} viewBox="0 0 72 40" aria-hidden="true">
    {Array.from({ length: Math.min(sets, 6) }, (_, i) => {
      const high = Math.max(6, (36 * reps) / most)
      return (
        <rect
          key={i}
          x={36 - Math.min(sets, 6) * 6 + i * 12 + 1}
          y={38 - high}
          width="9"
          height={high}
          rx="2.5"
        />
      )
    })}
    <path d="M0 39h72" />
  </svg>
)
const Part = ({ part }) => (
  <span className="turn-bar" aria-hidden="true">
    <i style={{ width: Math.max(4, part * 100) + '%' }} />
  </span>
)
const Ring = ({ part, children }) => (
  <span className="coach-ring">
    <svg viewBox="0 0 80 80" aria-hidden="true">
      <circle cx="40" cy="40" r="37" />
      <circle
        cx="40"
        cy="40"
        r="37"
        pathLength="100"
        strokeDasharray={`${Math.min(1, part) * 100} 100`}
      />
    </svg>
    {children}
  </span>
)

// One side of the change: what stands there now or after the tap.
function Side({ turn, side, then }) {
  const { of, from, to, goal } = turn
  if (of === 'lift') {
    const most = Math.max(from.reps, to.reps)
    return (
      <>
        {from.name !== to.name && (
          <>
            <Thumb item={findExercise(side.name)} name={side.name} />
            <small>{side.name}</small>
          </>
        )}
        <Columns sets={side.sets} reps={side.reps} most={most} heavy={then && to.kg > (from.kg ?? 0)} />
        <b>{side.value}</b>
        {side.kg > 0 && <small>{display(side.kg)} кг</small>}
      </>
    )
  }
  if (of === 'sleep')
    return (
      <>
        <span className="night-disc">
          <Moon part={side / 8} />
        </span>
        <b>{hoursOf(side)}</b>
        <small>сна за ночь</small>
      </>
    )
  if (of === 'sets' || of === 'pause')
    return (
      <>
        <Part part={side / from} />
        <b>{side}</b>
        {of === 'sets' && <small>{plural(side, 'подход', 'подхода', 'подходов')}</small>}
      </>
    )
  return (
    <>
      <Ring part={side / (goal ?? to)}>
        <FoodPic name={of === 'protein' ? 'курица' : (turn.food ?? 'гречка')} />
      </Ring>
      <b>{num(side)}</b>
      <small>{of === 'protein' ? 'г белка' : 'ккал в день'}</small>
    </>
  )
}

const Days = ({ list, then }) => (
  <span className="turn-days">
    <small>{then ? 'Станет' : 'Сейчас'}</small>
    {shortDays.map((name, i) => (
      <i key={name} className={list.includes(i) ? 'on' : ''}>
        {name}
      </i>
    ))}
  </span>
)

// Before and after, drawn next to each other.
export function Turn({ turn }) {
  if (turn.of === 'days')
    return (
      <div className="turn-week">
        <Days list={turn.from} />
        <Days list={turn.to} then />
      </div>
    )
  return (
    <div className={'turn turn-' + turn.of}>
      {turn.place && <PlaceMap place={turn.place} />}
      <div>
        <small>Сейчас</small>
        <Side turn={turn} side={turn.from} />
      </div>
      <ArrowRight />
      <div>
        <small>Станет</small>
        <Side turn={turn} side={turn.to} then />
      </div>
      {turn.of === 'pause' && <small>Упражнения за неделю</small>}
    </div>
  )
}

function useTap(act) {
  const [busy, lock] = useState(false)
  const [error, err] = useState('')
  async function tap() {
    lock(true)
    err('')
    try {
      await act()
    } catch (e) {
      err(e.message)
    } finally {
      lock(false)
    }
  }
  return { busy, error, tap }
}

// The way back, one tap.
export function Back({ act }) {
  const { busy, error, tap } = useTap(act)
  return (
    <>
      <button className="text-btn" disabled={busy} onClick={tap}>
        <Undo2 />
        Вернуть
      </button>
      <ErrorMsg value={error} />
    </>
  )
}

// What the body asked for: a pause for a place or a lighter week. `hide` puts it away until the next
// answer.
function RestOffer({ answer, accept, hide }) {
  const { busy, error, tap } = useTap(accept)
  const { verdict, note, urgent, step } = answer
  return (
    <section className="card rest-offer" aria-label="Отдых">
      <h2 className="coach-verdict">{verdict}</h2>
      {urgent && (
        <p className="doctor">
          <HeartPulse />
          <span>
            {note}
            {note && <br />}
            {urgent}
          </span>
        </p>
      )}
      <div className="coach-step">
        <p>{step.text}</p>
        {step.turn && <Turn turn={step.turn} />}
        {step.button && (
          <button className="primary full" disabled={busy} onClick={tap}>
            {step.button}
          </button>
        )}
        <button className="text-btn" disabled={busy} onClick={hide}>
          {step.button ? 'Оставить как есть' : 'Понятно'}
        </button>
        <ErrorMsg value={error} />
      </div>
    </section>
  )
}

// While the pause or the lighter week lasts: until when, and the way back.
export function EaseLine({ goals, today, save }) {
  const ease = easeOn(goals.ease, today)
  if (!ease) return null
  const places = (ease.places ?? []).map((id) => PLACES[id].on)
  const until = fmt(ease.until).replace(' ', '\u00a0')
  return (
    <section className="card ease-line" aria-label="Отдых">
      <span>
        <b>{ease.light ? 'Лёгкая неделя' : 'Пауза'}</b>
        {!places.length ? (
          <small>Вдвое меньше подходов до {until}</small>
        ) : ease.light ? (
          <small>
            До {until} вдвое меньше подходов и без упражнений {places.join(', ')}
          </small>
        ) : (
          <small>
            До {until} без упражнений {places.join(', ')}
          </small>
        )}
      </span>
      <Back act={() => save({ ease: endEase(ease, today) })} />
    </section>
  )
}

// What the body asks for, on the page of the day and under a finished training. An offer that was put
// away comes back only with a new answer.
export function Relief({ items, goals, today, id, save }) {
  const [last, put] = useState(() => (id ? recall('relief-' + id, null) : null))
  const answer = useMemo(() => restAnswer({ items, goals, today }), [items, goals, today])
  // Stronger pain is a new answer.
  const key =
    answer &&
    [answer.topic, answer.place, answer.date, answer.strong && 'strong'].filter(Boolean).join(' ')
  if (answer && key !== last)
    return (
      <RestOffer
        answer={answer}
        accept={() => save({ ease: answer.step.ease })}
        hide={() => {
          put(key)
          if (id) remember('relief-' + id, key)
        }}
      />
    )
  return <EaseLine goals={goals} today={today} save={save} />
}

// Under a step that was done with one tap.
export function UndoLine({ undo }) {
  return (
    <section className="card ease-line" aria-label="Изменение плана">
      <span>
        <b>План изменён</b>
        <small>Можно вернуть как было</small>
      </span>
      <Back act={undo} />
    </section>
  )
}
