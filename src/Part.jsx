import React, { useState } from 'react'
import { Check, Flame, HeartPulse, Minus, Plus, Trash2, Wind } from 'lucide-react'
import { ErrorMsg } from './Tools'
import { makeEntry } from './nutrition'
import { MAX_PARTS, PARTS, addPart, partAmount, usualPart, withMinutes } from './parts'
import './parts.css'

const icons = { warm: Flame, cardio: HeartPulse, cool: Wind }
export function PartThumb({ kind }) {
  const Icon = icons[kind]
  return (
    <span className="thumb part-thumb">
      <Icon />
    </span>
  )
}

// A planned warm-up, cardio or cool-down of the day. One tap on the tick writes it down.
export function PartLine({ part, open, mark, busy }) {
  return (
    <div className="session-line planned">
      <button className="go" disabled={!mark} onClick={open}>
        <PartThumb kind={part.part} />
        <span>
          <b>{part.name}</b>
          <small className="part-about">
            {[partAmount(part), part.note].filter(Boolean).join(' · ')}
          </small>
        </span>
      </button>
      {mark && (
        <button className="tick" aria-label={'Сделано · ' + part.name} disabled={busy} onClick={mark}>
          <Check />
        </button>
      )}
    </div>
  )
}

// The short form of a part: no weight, sets and repetitions.
export function PartForm({ part, initial, date, save, drop }) {
  const from = initial ?? part
  const [v, set] = useState({
      name: from.name,
      minutes: String(from.minutes ?? '').replace('.', ','),
      note: initial?.note ?? '',
    }),
    [error, err] = useState(''),
    [busy, lock] = useState(false)
  const change = (key) => (e) => {
    set({ ...v, [key]: e.target.value })
    err('')
  }
  async function submit(e) {
    e.preventDefault()
    err('')
    lock(true)
    try {
      await save(makeEntry('workouts', date, v))
    } catch (ex) {
      err(ex.message)
      lock(false)
    }
  }
  const about = part && [partAmount(part), part.note]
  return (
    <form className="stack part-form" onSubmit={submit}>
      {about?.some(Boolean) && (
        <p className="tip lift-plan">
          {about[0] && <b>{about[0]}</b>}
          {about[1]}
        </p>
      )}
      <label>
        Название
        <input maxLength={120} autoComplete="off" value={v.name} onChange={change('name')} />
      </label>
      <label>
        Минуты
        <input
          inputMode="decimal"
          maxLength={6}
          autoComplete="off"
          value={v.minutes}
          onChange={change('minutes')}
        />
      </label>
      <label>
        Заметка
        <textarea
          rows={2}
          maxLength={500}
          value={v.note}
          placeholder="Скорость, наклон, пульс"
          onChange={change('note')}
        />
      </label>
      <ErrorMsg value={error} />
      <button className="primary" disabled={busy}>
        <Check />
        {initial ? 'Сохранить' : 'Сделано'}
      </button>
      {drop && (
        <button type="button" className="danger" disabled={busy} onClick={drop}>
          <Trash2 />
          Убрать из тренировки
        </button>
      )}
    </form>
  )
}

const STEP = 5
export function MinuteStepper({ part, change }) {
  const { name, minutes = 0 } = part
  // From 7 minutes the keys lead to 5 and 10.
  const go = (n) => change(withMinutes(part, n))
  return (
    <span className="steppers one">
      <span className="stepper">
        <button
          type="button"
          aria-label={'Меньше · минуты · ' + name}
          disabled={minutes <= STEP}
          onClick={() => go((Math.ceil(minutes / STEP) - 1) * STEP)}
        >
          <Minus />
        </button>
        <span>
          <b>{minutes ? String(minutes).replace('.', ',') : '–'}</b>
          <small>мин</small>
        </span>
        <button
          type="button"
          aria-label={'Больше · минуты · ' + name}
          disabled={minutes >= 240}
          onClick={() => go((Math.floor(minutes / STEP) + 1) * STEP)}
        >
          <Plus />
        </button>
      </span>
    </span>
  )
}

// Three keys under the exercises of a planned day.
export function PartKeys({ lifts, change }) {
  const parts = lifts.filter((l) => l.part)
  return (
    <div className="part-keys" role="group" aria-label="Добавить в тренировку">
      {Object.entries(PARTS).map(([kind, name]) => {
        const Icon = icons[kind]
        return (
          <button
            key={kind}
            type="button"
            className="secondary"
            disabled={
              parts.length >= MAX_PARTS || (kind !== 'cardio' && parts.some((l) => l.part === kind))
            }
            onClick={() => change(addPart(lifts, usualPart(kind)))}
          >
            <Icon />
            {name}
          </button>
        )
      })}
    </div>
  )
}
