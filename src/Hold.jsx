import React, { useEffect, useRef } from 'react'
import { Check, ChevronDown, RotateCcw, Square } from 'lucide-react'
import { useUntil } from './Rest'
import { clock, lasting } from './day'

// How long the set has really lasted. Only the two moments count, never the number of ticks.
export const heldFor = ({ from, total }, now) =>
  Math.min(total, Math.max(0, Math.floor((now - from) / 1000)))

// Counts one timed set down from its target. `hold` is { from, total } and gets `held` at the end.
export default function Hold({ hold, label, end, save, again, close }) {
  const until = hold.held == null ? hold.from + hold.total * 1000 : null
  const now = Math.max(useUntil(until), hold.from)
  const running = until !== null
  const left = running ? Math.max(0, Math.ceil((until - now) / 1000)) : 0
  const key = useRef(null)
  useEffect(() => {
    if (running && now >= until) end(hold.total)
  }, [running, now, until])
  // The key under the thumb changes, the keyboard and the screen reader stay with it.
  useEffect(() => key.current?.focus({ preventScroll: true }), [running])
  return (
    <section className="rest-screen hold-screen" aria-label="Засечь время">
      <i
        className="level"
        style={{ transform: `scaleY(${running ? Math.min(1, (until - now) / 1000 / hold.total) : 0})` }}
      />
      {running ? (
        <span className="hold-aim">Цель {lasting(hold.total)}</span>
      ) : (
        <button className="rest-fold" onClick={close}>
          <ChevronDown />К подходам
        </button>
      )}
      <div className="rest-clock" role="timer">
        <span>{running ? label : hold.held < hold.total ? 'Твоё время' : 'Время вышло'}</span>
        <strong className={(running ? left : hold.held) >= 600 ? 'long' : ''}>
          {clock(running ? left : hold.held)}
        </strong>
      </div>
      {running ? (
        <button ref={key} className="rest-next hold-key" onClick={() => end(heldFor(hold, Date.now()))}>
          <Square />
          Стоп
        </button>
      ) : (
        <div className="hold-keys">
          <button className="hold-key" onClick={again}>
            <RotateCcw />
            Ещё раз
          </button>
          <button ref={key} className="rest-next hold-key" onClick={save}>
            <Check />
            Записать подход
          </button>
        </div>
      )}
    </section>
  )
}
