import React from 'react'
import { Minus, Plus } from 'lucide-react'
import { fmt, num } from './day'
import { hours as spell } from './Shape'
import { Dial, Moon, Road } from './Scenes'
import './drag.css'

// Forms of one number: the drawing follows the thumb, the exact number can still be typed below.

// "7 ч 30 мин" that is never broken between a number and its unit.
const hours = (value) => spell(value).trim().replaceAll(' ', '\u00a0')

// "7,5" and "7.5", anything unfinished counts as nothing.
export const read = (value) => {
  const text = String(value ?? '')
    .trim()
    .replace(',', '.')
  if (!/^(?:\d+\.?\d*|\.\d+)$/.test(text)) return null
  const n = Number(text)
  return Number.isFinite(n) ? n : null
}
const between = (n, min, max) => Math.min(max, Math.max(min, n))

export function Slide({ label, says, value, min, max, step, jump = step, set }) {
  const put = (n) => set(between(n, min, max))
  const thumb = between(min + Math.round((value - min) / step) * step, min, max)
  return (
    <div className="drag-slide">
      <button type="button" aria-label={label + ': меньше'} onClick={() => put(value - jump)}>
        <Minus />
      </button>
      <input
        type="range"
        aria-label={label}
        aria-valuetext={says}
        min={min}
        max={max}
        step={step}
        value={thumb}
        style={{ '--at': (thumb - min) / (max - min) }}
        onChange={(e) => put(Number(e.target.value))}
      />
      <button type="button" aria-label={label + ': больше'} onClick={() => put(value + jump)}>
        <Plus />
      </button>
    </div>
  )
}

// The usual night: the middle one of the last seven, from three nights on.
export function usualNight(nights) {
  const last = nights
    .slice(0, 7)
    .map((night) => Math.round(night.hours * 60))
    .sort((a, b) => a - b)
  return last.length < 3 ? null : last[Math.floor(last.length / 2)]
}

export function SleepDrag({ h, m, goal = 8, usual, set }) {
  const known = read(h) != null || read(m) != null
  const minutes = Math.round((read(h) ?? 0) * 60 + (read(m) ?? 0))
  const aim = Math.round(goal * 60)
  const put = (all) => set({ h: Math.floor(all / 60), m: all % 60 })
  const left = aim - minutes
  const value = known ? minutes : (usual ?? aim)
  return (
    <div className="drag drag-sleep">
      <Moon part={minutes / aim} />
      <strong>{known ? hours(minutes / 60) : 'Сколько сна?'}</strong>
      <p>
        {!known
          ? 'Луна станет полной, когда наберётся ' + hours(goal)
          : left > 0
            ? 'До цели не хватает ' + (left < 60 ? left + '\u00a0мин' : hours(left / 60))
            : 'Цель ' + hours(goal) + ' набрана'}
      </p>
      <Slide
        label="Длина ночи"
        says={hours(value / 60)}
        value={value}
        min={0}
        max={value > 14 * 60 ? 24 * 60 : 14 * 60}
        step={5}
        jump={15}
        set={put}
      />
      {!known && usual && (
        <button type="button" className="drag-usual" onClick={() => put(usual)}>
          Как обычно, {hours(usual / 60)}
        </button>
      )}
    </div>
  )
}

// `last` is the weight before this record. Without it there is nothing to start the slider from.
export function WeightDrag({ kg, last, goal, set }) {
  const now = read(kg)
  const base = last?.kg
  const value = Math.round((now ?? base) * 10)
  const diff = now && base ? Math.round((now - base) * 10) / 10 : 0
  return (
    <div className="drag drag-weight">
      <Dial kg={now ?? base} goal={goal} middle={base} span={5} />
      <strong>{now ? num(now) + '\u00a0кг' : 'Вес сейчас?'}</strong>
      <p>
        {!base
          ? 'Впиши вес, стрелка покажет его'
          : !now
            ? `${fmt(last.date)} было ${num(base)}\u00a0кг`
            : diff
              ? `На ${num(Math.abs(diff))}\u00a0кг ${diff > 0 ? 'больше' : 'меньше'}, чем ${fmt(last.date)}`
              : 'Столько же, сколько ' + fmt(last.date)}
      </p>
      {base && (
        <Slide
          label="Стрелка весов"
          says={num(now ?? base) + ' кг'}
          value={value}
          min={between(Math.min(Math.round(base * 10) - 50, value - 1), 1, 9999)}
          max={between(Math.max(Math.round(base * 10) + 50, value + 1), 2, 10000)}
          step={1}
          set={(n) => set(n / 10)}
        />
      )}
    </div>
  )
}

export function StepsDrag({ count, goal = 8000, set }) {
  const now = read(count)
  const left = goal - (now ?? 0)
  return (
    <div className="drag drag-steps">
      <Road part={(now ?? 0) / goal} />
      <strong>{now == null ? 'Сколько шагов?' : num(now)}</strong>
      <p>{left > 0 ? `До флага ${num(left)}` : 'Флаг взят, цель дня пройдена'}</p>
      <Slide
        label="Путь за день"
        says={num(now ?? 0)}
        value={now ?? 0}
        min={0}
        max={Math.min(200000, Math.ceil(Math.max(20000, goal * 1.5, now + 500) / 100) * 100)}
        step={100}
        jump={500}
        set={set}
      />
    </div>
  )
}
