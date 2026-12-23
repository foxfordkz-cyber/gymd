import React, { useEffect, useRef, useState } from 'react'
import { ChevronDown, SkipForward, Timer } from 'lucide-react'
import { recall, remember } from './day'

let sound = null
// Browsers allow sound only after a tap, so the tap on a set prepares it.
export function prepareSound() {
  try {
    sound ??= new AudioContext()
    sound.resume()
  } catch {
    /* The timer works without sound. */
  }
}
export function ring() {
  try {
    navigator.vibrate?.([180, 90, 180])
    const start = sound.currentTime
    for (const [at, tone] of [
      [0, 740],
      [0.2, 988],
    ]) {
      const wave = sound.createOscillator(),
        volume = sound.createGain()
      wave.frequency.value = tone
      volume.gain.setValueAtTime(0.0001, start + at)
      volume.gain.exponentialRampToValueAtTime(0.25, start + at + 0.02)
      volume.gain.exponentialRampToValueAtTime(0.0001, start + at + 0.18)
      wave.connect(volume).connect(sound.destination)
      wave.start(start + at)
      wave.stop(start + at + 0.2)
    }
  } catch {
    /* No sound or vibration on this device. */
  }
}

// Keeps the screen on while a set screen is open.
export function useAwake(active) {
  useEffect(() => {
    if (!active) return
    let lock = null,
      gone = false
    const hold = () => {
      if (document.hidden) return
      navigator.wakeLock
        ?.request('screen')
        .then((next) => (gone ? next.release() : (lock = next)))
        .catch(() => {})
    }
    hold()
    document.addEventListener('visibilitychange', hold)
    return () => {
      gone = true
      document.removeEventListener('visibilitychange', hold)
      lock?.release().catch(() => {})
    }
  }, [active])
}

// The timer belongs to the whole app: it keeps going while the next exercise is chosen.
// It counts by the clock of the phone: performance.now() may stand still while an Android phone sleeps.
export function useRest() {
  const [state, set] = useState(null),
    [now, tick] = useState(Date.now),
    [big, grow] = useState(false)
  const rung = useRef(0)
  const until = state?.until
  useEffect(() => {
    if (!until) return
    const step = () => {
      const now = Date.now()
      tick(now)
      // The clock was set back: a rest never gets longer than it was.
      if (until - now > state.total) return set((s) => s && { ...s, until: now + s.total })
      if (now < until || rung.current === until) return
      rung.current = until
      // Coming back to the app long after the rest is over should stay silent.
      if (now - until < 3000) ring()
    }
    step()
    const id = setInterval(step, 250)
    document.addEventListener('visibilitychange', step)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', step)
    }
  }, [until])
  const seconds = recall('rest', 90)
  return {
    active: !!state,
    next: state?.next,
    left: state ? Math.max(0, Math.ceil((until - now) / 1000)) : 0,
    part: state ? Math.max(0, Math.min(1, (until - now) / state.total)) : 0,
    seconds,
    big,
    start(next, length = seconds) {
      set({ until: Date.now() + length * 1000, total: length * 1000, next })
      grow(recall('rest-big', true))
    },
    // Changing the time also changes how long the next rests will be.
    add(delta) {
      set((s) => {
        if (!s) return s
        const total = Math.max(15000, Math.min(600000, s.total + delta * 1000))
        remember('rest', total / 1000)
        return { ...s, total, until: Math.max(Date.now(), s.until + delta * 1000) }
      })
    },
    stop() {
      set(null)
    },
    resize(next) {
      grow(next)
      remember('rest-big', next)
    },
  }
}

export const clock = (left) => Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0')

export function RestScreen({ rest }) {
  const over = rest.left === 0
  return (
    <section className={'rest-screen' + (over ? ' over' : '')} aria-label="Отдых">
      <i className="level" style={{ transform: `scaleY(${rest.part})` }} />
      <button className="rest-fold" onClick={() => rest.resize(false)}>
        <ChevronDown />К подходам
      </button>
      <div className="rest-clock" role="timer">
        <span>{over ? 'Пора' : 'Отдых'}</span>
        <strong>{clock(rest.left)}</strong>
      </div>
      <div className="rest-keys">
        <button onClick={() => rest.add(-15)} disabled={over}>
          −15
        </button>
        <button aria-label="Закончить отдых" className="skip" onClick={rest.stop}>
          <SkipForward />
        </button>
        <button onClick={() => rest.add(15)}>+15</button>
      </div>
      {rest.next && (
        <button className="rest-next" onClick={rest.stop}>
          <small>{rest.next.label}</small>
          <b>{rest.next.text}</b>
          {rest.next.was && <small>{rest.next.was}</small>}
        </button>
      )}
    </section>
  )
}

export function RestBar({ rest, open }) {
  return (
    <div className={'rest-bar' + (rest.left ? '' : ' over')}>
      <i className="level" style={{ transform: `scaleX(${rest.part})` }} />
      <button className="rest-open" onClick={open} aria-label="Открыть таймер отдыха">
        <Timer />
        {rest.left ? 'Отдых' : 'Пора'}
        <strong role="timer">{clock(rest.left)}</strong>
      </button>
      <button onClick={() => rest.add(15)}>+15</button>
      <button aria-label="Закончить отдых" onClick={rest.stop}>
        <SkipForward />
      </button>
    </div>
  )
}
