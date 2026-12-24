import React, { useState } from 'react'
import {
  Check,
  ChevronDown,
  Flame,
  HeartPulse,
  Minus,
  Pause,
  Play,
  Plus,
  Timer,
  Trash2,
  Wind,
} from 'lucide-react'
import NameField from './NameField'
import Moves, { moveOf, onTreadmill } from './Moves'
import { prepareSound, useAwake } from './Rest'
import { ErrorMsg } from './Tools'
import { clock, goesOn } from './day'
import Stretch, { drawingOf } from './Stretch'
import { guideLine, longest, walker } from './guideSteps'
import { sameExercise } from './lifting'
import { makeEntry } from './nutrition'
import { MAX_PARTS, PARTS, addPart, kindOf, partAmount, usualPart, withMinutes } from './parts'
import { usePartTimer } from './usePartTimer'
import './parts.css'

const icons = { warm: Flame, cardio: HeartPulse, cool: Wind }
export function PartThumb({ kind, name, part }) {
  const Icon = icons[kind]
  const stretch = part?.moves?.map(drawingOf).find(Boolean)
  const move = part?.stages ? walker(longest(part.stages)) : moveOf(name, kind)
  return (
    <span className="thumb part-thumb">
      {stretch ? <Stretch id={stretch} still /> : move ? <Moves id={move} still bare /> : <Icon />}
    </span>
  )
}
// "10 мин · 5,5 км/ч · наклон 2–3 %": a line may break between the pieces only.
export const PartFacts = ({ part, ...rest }) => (
  <small {...rest}>
    {guideLine(part).map((piece, i) => (
      <React.Fragment key={piece}>
        {i > 0 && ' · '}
        <span className="part-fact">{piece}</span>
      </React.Fragment>
    ))}
  </small>
)

// A planned warm-up, cardio or cool-down of the day. One tap on the tick writes it down.
export function PartLine({ part, open, mark, busy }) {
  return (
    <div className="session-line planned">
      <button className="go" disabled={!mark} onClick={open}>
        <PartThumb kind={part.part} name={part.name} part={part} />
        <span>
          <b>{part.name}</b>
          <PartFacts part={part} className="part-about" />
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

const CARDIO = ['Бег', 'Ходьба', 'Велотренажёр', 'Эллипс', 'Скакалка']
const comma = (n) => String(n ?? '').replace('.', ',')
const asNumber = (text) => Number(String(text).replace(',', '.'))

// The countdown over the whole screen. The person stops together with the time.
function PartScreen({ name, move, timer, fold, finish, busy, error }) {
  const { over, paused, done } = timer
  return (
    <section
      className={'rest-screen part-screen' + (over ? ' over' : '')}
      aria-label={'Таймер · ' + name}
    >
      <i className="level" style={{ transform: `scaleY(${timer.part})` }} />
      <button type="button" className="rest-fold" onClick={fold}>
        <ChevronDown />
        Свернуть
      </button>
      {move && (
        <div className="part-stage">
          <Moves id={move} still={paused || over} bare />
        </div>
      )}
      <div className="rest-clock" role="timer">
        <span>{over ? 'Готово' : paused ? 'Пауза' : name}</span>
        <strong>{clock(timer.left)}</strong>
      </div>
      <div className="rest-keys">
        <button
          type="button"
          aria-label="Минус минута"
          disabled={timer.left <= 60}
          onClick={() => timer.add(-1)}
        >
          −1
        </button>
        <button
          type="button"
          aria-label={paused ? 'Продолжить' : 'Пауза'}
          className="skip"
          disabled={over}
          onClick={paused ? timer.resume : timer.pause}
        >
          {paused ? <Play /> : <Pause />}
        </button>
        <button type="button" aria-label="Плюс минута" onClick={() => timer.add(1)}>
          +1
        </button>
      </div>
      <ErrorMsg value={error} />
      <button type="button" className="part-done" disabled={busy} onClick={() => finish(done)}>
        <Check />
        Записать {done} мин
      </button>
    </section>
  )
}

// A part has no weight, sets and repetitions: minutes, a timer and one button.
export function PartForm({ part, initial, date, save, drop }) {
  const from = initial ?? part
  const kind = part?.part ?? kindOf(from.name) ?? 'cardio'
  const usual = usualPart(kind).minutes
  const [v, set] = useState({
      name: from.name,
      minutes: comma(from.minutes ?? (initial || partAmount(from) ? '' : usual)),
      note: initial?.note ?? '',
    }),
    [error, err] = useState(''),
    [busy, lock] = useState(false)
  const timer = usePartTimer(from.name, date)
  const [big, grow] = useState(timer.on)
  useAwake(timer.on && !timer.paused && !timer.over)
  const change = (key, value) => {
    set({ ...v, [key]: value })
    err('')
  }
  async function write(minutes) {
    err('')
    lock(true)
    try {
      await save(makeEntry('workouts', date, { ...v, minutes }))
      timer.stop()
    } catch (ex) {
      err(ex.message)
      lock(false)
    }
  }
  const minutes = asNumber(v.minutes)
  const step = (by) => {
    const size = minutes + by < 10 ? 1 : 5
    const next =
      by > 0 ? Math.floor(minutes / size) * size + size : Math.ceil(minutes / size) * size - size
    change('minutes', comma(Math.min(1440, Math.max(1, next || size))))
  }
  function begin() {
    if (!(minutes >= 1 && minutes <= 240)) return err('Для таймера впиши от 1 до 240 минут.')
    err('')
    prepareSound()
    timer.start(minutes)
    grow(true)
  }
  const move = moveOf(v.name, kind)
  // "10 мин" already stands on the dial.
  const amount = part && partAmount(part)
  const about = [amount !== partAmount({ minutes: from.minutes }) && amount, part?.note].filter(Boolean)
  const today = goesOn(date)
  return (
    <>
      <form
        className="stack part-form"
        onSubmit={(e) => {
          e.preventDefault()
          write(v.minutes)
        }}
      >
        {move && (
          <div className="part-scene">
            <Moves id={move} treadmill={onTreadmill(v.name)} />
          </div>
        )}
        {kind === 'cardio' && (
          <div className="chips part-kinds" role="group" aria-label="Вид кардио">
            {CARDIO.map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={sameExercise(name, v.name)}
                onClick={() => change('name', name)}
              >
                {name}
              </button>
            ))}
          </div>
        )}
        {about.length > 0 && <p className="tip">{about.join('. ')}</p>}
        <div className="dial part-dial">
          <button
            type="button"
            aria-label="Меньше минут"
            disabled={minutes <= 1}
            onClick={() => step(-1)}
          >
            <Minus />
          </button>
          <label>
            <input
              aria-label="Минуты"
              inputMode="decimal"
              maxLength={6}
              autoComplete="off"
              placeholder="0"
              value={v.minutes}
              onChange={(e) => change('minutes', e.target.value)}
            />
            <small>мин</small>
          </label>
          <button type="button" aria-label="Больше минут" onClick={() => step(1)}>
            <Plus />
          </button>
        </div>
        <details className="part-more" open={!!initial}>
          <summary>
            Название и заметка
            <ChevronDown />
          </summary>
          <label>
            Название
            <NameField maxLength={120} value={v.name} change={(name) => change('name', name)} />
          </label>
          <label>
            Заметка
            <textarea
              rows={2}
              maxLength={500}
              value={v.note}
              placeholder={kind === 'cardio' ? 'Скорость, наклон, пульс' : 'Что в неё вошло'}
              onChange={(e) => change('note', e.target.value)}
            />
          </label>
        </details>
        {!big && <ErrorMsg value={error} />}
        {!initial && today && (
          <button type="button" className="primary" onClick={timer.on ? () => grow(true) : begin}>
            {timer.on ? <Timer /> : <Play />}
            {timer.on ? 'Таймер · ' + clock(timer.left) : 'Запустить таймер'}
          </button>
        )}
        <button className={!initial && today ? 'secondary' : 'primary'} disabled={busy}>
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
      {timer.on && big && (
        <PartScreen
          name={v.name}
          move={move}
          timer={timer}
          fold={() => grow(false)}
          finish={(done) => write(String(done))}
          busy={busy}
          error={error}
        />
      )}
    </>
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
