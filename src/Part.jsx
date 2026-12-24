import React from 'react'
import { Check, Flame, HeartPulse, Minus, Plus, Wind } from 'lucide-react'
import Moves, { moveOf } from './Moves'
import { FirstStretch } from './later'
import { guideLine, longest, walker } from './guideSteps'
import { MAX_PARTS, PARTS, addPart, usualPart, withMinutes } from './parts'
import './parts.css'

const icons = { warm: Flame, cardio: HeartPulse, cool: Wind }
export function PartThumb({ kind, name, part }) {
  const Icon = icons[kind]
  const move = part?.stages ? walker(longest(part.stages)) : moveOf(name, kind)
  const usual = move ? <Moves id={move} still bare /> : <Icon />
  return (
    <span className="thumb part-thumb">
      {part?.moves ? <FirstStretch part={part}>{usual}</FirstStretch> : usual}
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
