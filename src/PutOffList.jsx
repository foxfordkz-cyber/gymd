import React from 'react'
import Thumb from './Thumb'
import { findExercise } from './catalog'
import { days, shift } from './day'
import { capital } from './dayState'
import { namesOf } from './parts'
import { among } from './putOff.js'
import { onDay, plannedOn } from './schedule'

// What this training went without. One tap does it now, leaves it for today or moves it to one of the next
// two trainings of the plan. Without a tap it comes back on no other day.
export default function PutOffList({ put, todo, goals, now, aside, moveTo, start }) {
  const waiting = todo.filter((name) => among(put.later, name))
  const names = [...waiting, ...(put.off ?? [])]
  if (!names.length) return null
  const ahead = days(shift(now, 1), 7).filter((date) => plannedOn(goals, date))
  return (
    <section className="put-off" aria-labelledby="put-off-title">
      <h4 id="put-off-title">Отложено</h4>
      <ul>
        {names.map((name) => {
          const isOn = (date) => among(goals.putOff?.[date]?.more, name)
          // Where it stands anyway nobody has to put it.
          const free = ahead.filter(
            (date) => isOn(date) || !among(namesOf(plannedOn(goals, date)), name),
          )
          const moved = ahead.find(isOn)
          return (
            <li key={name}>
              <Thumb item={findExercise(name)} name={name} />
              <span>
                <b>{name}</b>
                <small>
                  {moved
                    ? `Теперь ${onDay(moved, now)}`
                    : waiting.includes(name)
                      ? 'Позже'
                      : 'Не сегодня'}
                </small>
              </span>
              <div>
                <button
                  className="secondary"
                  onClick={() => {
                    aside(name, null)
                    start(name)
                  }}
                >
                  Сделать сейчас
                </button>
                {waiting.includes(name) ? (
                  <button className="secondary" onClick={() => aside(name, 'off')}>
                    Не сегодня
                  </button>
                ) : (
                  free.slice(0, 2).map((date) => (
                    <button
                      key={date}
                      className="secondary"
                      aria-pressed={isOn(date)}
                      onClick={() => {
                        if (moved && moved !== date) moveTo(name, moved)
                        moveTo(name, date)
                      }}
                    >
                      {capital(onDay(date, now))}
                    </button>
                  ))
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
