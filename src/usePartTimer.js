import { useState } from 'react'
import { recall, remember } from './day'
import { useUntil } from './Rest'

const MINUTE = 60000
const KEY = 'part-timer'

// The countdown of a warm-up or cardio. It is kept on the phone, so another app or a closed page does not
// stop it: { name, date, total, until } while it runs, { name, date, total, left } while it waits.
export const kept = (name, date) => {
  const state = recall(KEY, null)
  return state?.name === name && state.date === date && state.total > 0 ? state : null
}
export function usePartTimer(name, date) {
  const [state, set] = useState(() => kept(name, date))
  const until = state?.until
  const now = useUntil(until)
  const put = (next) => {
    remember(KEY, next)
    set(next)
  }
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
