import React, { useEffect, useRef, useState } from 'react'
import { Bell, BellOff, ChevronDown, SkipForward, Timer } from 'lucide-react'
import { clock, recall, remember } from './day'
import { RestSignal } from './later'
import { REST, TIME, away, back, reaches } from './signal'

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

// The time now, as long as there is a moment to wait for. The rest, a set in seconds and a warm-up all
// ask here. It counts by the clock of the phone: performance.now() may stand still while an Android phone
// sleeps, and a phone stops the ticks behind a locked screen. So the clock is read again with every
// drawing and as soon as the page is seen. After the clock was set back the wait would be longer than
// `total`, then `restart` gets the new time. `words` stand in the notification if the page is not seen.
export function useUntil(until, total = Infinity, restart, words = TIME) {
  const [, tick] = useState(0)
  const rung = useRef(0)
  useEffect(() => {
    if (!until) return
    const step = () => {
      const now = Date.now()
      tick(now)
      if (until - now > total) return restart(now)
      if (now < until || rung.current === until) return
      rung.current = until
      // Coming back to the app long after the end should stay silent.
      if (now - until < 3000) ring()
    }
    const seen = () => {
      if (document.hidden) return away(until, words)
      back()
      step()
    }
    step()
    const id = setInterval(step, 250)
    document.addEventListener('visibilitychange', seen)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', seen)
    }
  }, [until])
  return Date.now()
}

// The timer belongs to the whole app: it keeps going while the next exercise is chosen.
export function useRest() {
  const [state, set] = useState(null),
    [big, grow] = useState(false)
  const until = state?.until
  const again = (now) => set((s) => s && { ...s, until: now + s.total })
  const now = useUntil(until, state?.total, again, REST)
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

// `children` ask how the set was that has just ended.
export function RestScreen({ rest, children }) {
  const over = rest.left === 0
  const [asking, ask] = useState(false)
  const heard = reaches()
  return (
    <section
      className={'rest-screen' + (over ? ' over' : '') + (children ? ' asks' : '')}
      aria-label="Отдых"
    >
      <i className="level" style={{ transform: `scaleY(${rest.part})` }} />
      <button className="rest-fold" onClick={() => rest.resize(false)}>
        <ChevronDown />К подходам
      </button>
      <button className="rest-signal" aria-expanded={asking} onClick={() => ask(!asking)}>
        {heard ? <Bell /> : <BellOff />}
        {heard ? 'Придёт сигнал' : 'Не гаси экран'}
      </button>
      {asking && <RestSignal close={() => ask(false)} />}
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
      {children}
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
