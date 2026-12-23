import { useEffect, useRef, useState } from 'react'
import { recall, remember } from './day'
import { ring } from './Rest'

const MINUTE = 60000
const KEY = 'part-timer'

// The countdown of a warm-up or cardio. It is kept on the phone, so another app or a closed page does not
// stop it: { name, date, total, until } while it runs, { name, date, total, left } while it waits.
export const kept = (name, date) => {
  const state = recall(KEY, null)
  return state?.name === name && state.date === date && state.total > 0 ? state : null
}
export function usePartTimer(name, date) {
  const [state, set] = useState(() => kept(name, date)),
    [now, tick] = useState(Date.now)
  const rung = useRef(0)
  const until = state?.until
  const put = (next) => {
    remember(KEY, next)
    tick(Date.now())
    set(next)
  }
  useEffect(() => {
    if (!until) return
    const step = () => {
      const now = Date.now()
      tick(now)
      if (now < until || rung.current === until) return
      rung.current = until
      // Coming back long after the end should stay silent.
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
  const total = state?.total ?? 0
  // A clock that was set back never makes the rest of the time longer than the whole.
  const left = state ? Math.min(total, Math.max(0, until ? until - now : state.left)) : 0
  return {
    on: !!state,
    paused: !!state && !until,
    over: !!state && left === 0,
    left: Math.ceil(left / 1000),
    part: total ? left / total : 0,
    total: total / MINUTE,
    // Whole minutes for the diary, a short try counts as one.
    done: Math.max(1, Math.round((total - left) / MINUTE)),
    start: (minutes) =>
      put({ name, date, total: minutes * MINUTE, until: Date.now() + minutes * MINUTE }),
    pause: () => put({ name, date, total, left }),
    resume: () => put({ name, date, total, until: Date.now() + left }),
    add(minutes) {
      const more = Math.max(-left + 1000, minutes * MINUTE)
      const next = { name, date, total: Math.max(MINUTE, total + more) }
      put(until ? { ...next, until: Date.now() + left + more } : { ...next, left: left + more })
    },
    stop: () => put(null),
  }
}
