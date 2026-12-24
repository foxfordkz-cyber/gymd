import React, { useState } from 'react'
import { Pencil } from 'lucide-react'
import { Slide } from './Drag'
import { Dial } from './Scenes'
import WayRoad from './WayRoad'
import { fmt, num, shift } from './day'
import { LAST, between, inWords, namedDates, plan } from './deadline'
import './way.css'

// "1 мая", with the year when it is not the next first of May.
export const dayName = (date, today) =>
  fmt(date, {
    day: 'numeric',
    month: 'long',
    year: between(today, date) > 330 ? 'numeric' : undefined,
  })
export const goalName = (aim, kg, date, today) =>
  aim === 'keep'
    ? `Держать ${num(kg)} кг до ${dayName(date, today)}`
    : `${num(kg)} кг к ${dayName(date, today)}`

export const PaceWords = ({ kg, aim, pace }) => {
  const words = inWords(kg, aim, pace)
  // In an element, because only elements are spelled in the other language.
  return words && <span>{`Около ${num(words.grams)} г в неделю, ${words.mood}`}</span>
}

// The weight of the goal: the dial of the scales, the number and the slider under one finger.
export function WeightAim({ kg, wanted, least, set, number, edit }) {
  const value = wanted > 0 ? wanted : kg
  const lowest = Math.ceil(least * 2) / 2
  // Half kilograms, but the weight of today itself can always be met: that means keeping it.
  const put = (n) => {
    const half = Math.round(n * 2) / 2
    set(Math.abs(half - kg) < 0.25 ? kg : half)
  }
  return (
    <div className="drag drag-weight way-aim">
      <div className="way-now">
        <h3>Сейчас {num(kg)} кг</h3>
        <button type="button" className="icon" aria-label="Изменить данные о себе" onClick={edit}>
          <Pencil />
        </button>
      </div>
      <Dial kg={kg} goal={value} middle={kg} span={15} />
      {number}
      <Slide
        label="Цель на весах"
        says={num(value) + ' кг'}
        value={value}
        min={Math.min(lowest, value)}
        max={Math.max(Math.ceil(kg) + 15, value)}
        step={0.5}
        set={put}
      />
    </div>
  )
}

function Dates({ until, set, today, keep }) {
  const named = namedDates(today)
  const own = until && !named.some(({ date }) => date === until)
  const [first, last] = [shift(today, 7), shift(today, LAST)]
  // What a keyboard has typed so far: the year comes digit by digit.
  const [typed, type] = useState(null)
  const read = (value) => {
    const whole = value >= first && value <= last
    type(whole ? null : value)
    if (whole) set(value)
  }
  return (
    <div className="way-when" role="group" aria-label={keep ? 'До какого числа' : 'К какому числу'}>
      <h4>{keep ? 'До какого числа' : 'К какому числу'}</h4>
      <div>
        {named.map(({ date, by, till }) => (
          <button key={date} type="button" aria-pressed={until === date} onClick={() => set(date)}>
            {keep ? till : by}
          </button>
        ))}
        {/* The calendar of the phone opens with the same tap. */}
        <label className={own ? 'on' : undefined}>
          <span aria-hidden="true">{own ? dayName(until, today) : 'Своя дата'}</span>
          <input
            type="date"
            aria-label="Своя дата"
            min={first}
            max={last}
            value={typed ?? until ?? ''}
            onClick={(e) => {
              try {
                e.currentTarget.showPicker()
              } catch {
                /* An older browser opens it by itself. */
              }
            }}
            onChange={(e) => read(e.target.value)}
            onBlur={() => type(null)}
          />
        </label>
        <button type="button" aria-pressed={!until} onClick={() => set(null)}>
          Без даты
        </button>
      </div>
    </div>
  )
}

// A date that asks too much: what is possible, one tap for each way out.
function TooEarly({ way, wanted, until, today, least, take }) {
  return (
    <div className="way-early" role="status">
      <p>
        {way.low
          ? `К ${dayName(until, today)} норма стала бы ниже ${num(least)} ккал, это слишком мало. Можно так:`
          : `К ${dayName(until, today)} вышло бы слишком быстро. Можно так:`}
      </p>
      {way.date && (
        <button type="button" className="secondary full" onClick={() => take({ until: way.date })}>
          {goalName(way.aim, wanted, way.date, today)}
        </button>
      )}
      {way.weight && (
        <button type="button" className="secondary full" onClick={() => take({ wanted: way.weight })}>
          {goalName(way.aim, way.weight, until, today)}
        </button>
      )}
      {!way.date && !way.weight && (
        <button type="button" className="secondary full" onClick={() => take({ wanted: null })}>
          Пока держать вес
        </button>
      )}
    </div>
  )
}

// By when, and the way that follows from it. `children` stand in its place while there is no date.
export default function GoalDay({ body, wanted, until, today, least, take, children }) {
  const target = wanted > 0 ? wanted : body.kg
  const way = until && plan(body, target, today, until)
  const keep = way ? way.aim === 'keep' : target === body.kg
  // The road leads to the first day that works, the day that was asked for stands on the way.
  const to = way && !way.ok && way.date ? way.date : until
  return (
    <>
      <Dates {...{ until, today, keep }} set={(date) => take({ until: date })} />
      {!way ? (
        children
      ) : (
        <section className="way-card">
          <WayRoad
            from={today}
            to={to}
            far={[to, shift(today, 160)].sort().at(-1)}
            change={target - body.kg}
            early={to === until ? null : until}
          />
          {way.ok ? (
            <div className="way-says" aria-live="polite">
              <strong>{goalName(way.aim, target, until, today)}</strong>
              {!keep && (
                <p>
                  <PaceWords kg={body.kg} aim={way.aim} pace={way.pace} />
                </p>
              )}
            </div>
          ) : (
            <TooEarly {...{ way, until, today, least, take }} wanted={target} />
          )}
        </section>
      )}
    </>
  )
}
