import React, { useState } from 'react'
import { ErrorMsg } from './Tools'
import { iso, shift } from './day'
import { HEALTH, choicesFor } from './health.js'
import { LONGEST_FAST, fasts, ramadanAt } from './ramadan.js'
import './health.css'

const toggled = (list, key) => (list.includes(key) ? list.filter((x) => x !== key) : [...list, key])

const Choices = ({ of, chosen, busy, choose }) => (
  <div className="health-choices" role="group" aria-label="Здоровье">
    {of.map((key) => (
      <button
        key={key}
        type="button"
        disabled={busy}
        aria-pressed={chosen.includes(key)}
        onClick={() => choose(toggled(chosen, key))}
      >
        {HEALTH[key]}
      </button>
    ))}
  </div>
)

// Asked once: with a goal of the weight, or when a card is taken that is not for everybody. Every answer is
// one, also «I do not want to».
export function HealthAsk({ about, busy, answer }) {
  const [chosen, choose] = useState([])
  return (
    <div className="health-ask">
      <h4>Есть что-то из этого?</h4>
      <p>Некоторые советы тогда не подходят. Спрошу один раз, ответ видишь только ты.</p>
      <Choices of={choicesFor(about)} {...{ chosen, busy, choose }} />
      <div className="task-buttons">
        <button
          type="button"
          className="primary"
          disabled={busy}
          onClick={() => answer({ has: chosen })}
        >
          {chosen.length ? 'Готово' : 'Ничего из этого'}
        </button>
        <button
          type="button"
          className="secondary"
          disabled={busy}
          onClick={() => answer({ skip: true })}
        >
          Не хочу отвечать
        </button>
      </div>
    </div>
  )
}

// Under «Мои цели» and in the menu: change the answer, delete it, and the switch of Ramadan.
export default function HealthSheet({ goals, today = iso(), save }) {
  const [busy, lock] = useState(false),
    [error, err] = useState('')
  const { health, fasting, about } = goals
  const has = health?.has ?? []
  const on = fasts(goals, today) || (!!fasting && !fasting.off && fasting.since > today)
  const month = ramadanAt(today)
  async function put(patch) {
    lock(true)
    err('')
    try {
      await save(patch)
    } catch (e) {
      err(e.message)
    } finally {
      lock(false)
    }
  }
  const turn = () => {
    if (!on) return put({ fasting: month ?? { since: today, until: shift(today, 29) } })
    // In Ramadan «off» is kept, otherwise the day would ask again.
    return put({ fasting: month && { ...month, off: true } })
  }
  // What was marked once stays to be seen, also after the sex was changed.
  const shown = Object.keys(HEALTH).filter((key) => choicesFor(about).includes(key) || has.includes(key))
  return (
    <div className="stack health">
      <h3>Есть что-то из этого?</h3>
      <Choices
        of={shown}
        chosen={has}
        busy={busy}
        choose={(next) => put({ health: { has: next, date: today } })}
      />
      <p>
        Ответ видишь только ты. Он убирает советы, которые не подходят. В Claude он уходит только с твоим
        вопросом, в план недели не попадает.
      </p>
      {health?.has && (
        <button
          type="button"
          className="secondary"
          disabled={busy}
          onClick={() => put({ health: { skip: true, date: today } })}
        >
          Удалить ответ
        </button>
      )}
      <label className="remind-line">
        <span>
          <b id="fasting">Держу Оразу</b>
          <small>Без советов про еду, воду и кофе днём</small>
        </span>
        <input
          type="checkbox"
          role="switch"
          aria-labelledby="fasting"
          checked={on}
          disabled={busy}
          onChange={turn}
        />
      </label>
      {on && (
        <label>
          Последний день
          <input
            type="date"
            min={today}
            max={shift(fasting.since, LONGEST_FAST)}
            value={fasting.until}
            disabled={busy}
            onChange={({ target }) =>
              target.value &&
              target.checkValidity() &&
              put({ fasting: { since: fasting.since, until: target.value } })
            }
          />
        </label>
      )}
      <ErrorMsg value={error} />
    </div>
  )
}
