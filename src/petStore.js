import { useEffect, useRef, useSyncExternalStore } from 'react'
import { recall, remember } from './day'
import { findOf } from './petWords'

// The pet as the server knows it, shared by the card on the day and by its own screen.
let state = { owner: null, data: null, error: null }
const listeners = new Set()
function set(next) {
  state = { ...state, ...next }
  listeners.forEach((tell) => tell())
}
const listen = (tell) => {
  listeners.add(tell)
  return () => listeners.delete(tell)
}
export const usePet = (owner) => {
  const now = useSyncExternalStore(listen, () => state)
  return now.owner === owner ? now : { owner, data: null, error: null }
}

const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone
// Only the newest answer counts, whatever comes in which order.
let latest = 0
async function ask(owner, question) {
  if (state.owner !== owner) set({ owner, data: null, error: null })
  const turn = ++latest
  try {
    const data = await question()
    if (turn === latest) {
      set({ data, error: null })
      // Enough to keep its place on the day before the next answer comes.
      remember('pet-' + owner, data.pet && { kind: data.pet.kind, stage: data.pet.stage })
    }
    return data
  } catch (error) {
    if (turn === latest) set({ error })
    throw error
  }
}
export const load = (api, owner, date) =>
  ask(owner, () => api(`pet?date=${date}&zone=${encodeURIComponent(zone())}`)).catch(() => {})
export const send = (api, owner, path, body, method = 'POST') =>
  ask(owner, () => api(path, { ...body, zone: zone() }, method))

// Asks again after every entry of the diary (`changed`) and when the phone comes back to the site.
export function useFresh(api, owner, date, changed) {
  const first = useRef(true)
  useEffect(() => {
    // Several entries in a row are one question.
    const timer = setTimeout(() => load(api, owner, date), first.current ? 0 : 500)
    first.current = false
    return () => clearTimeout(timer)
  }, [owner, date, changed])
  useEffect(() => {
    const back = () => document.hidden || load(api, owner, date)
    document.addEventListener('visibilitychange', back)
    return () => document.removeEventListener('visibilitychange', back)
  }, [owner, date])
}

export const known = (owner) => recall('pet-' + owner, null)

// What happened since this phone looked the last time: it has grown, there is a new thing or a habit.
export function newsOf(pet, all) {
  const seen = recall('pet-seen-' + pet.id, null)
  // Another phone, or the first look at it: nothing is news.
  if (!seen) return null
  const fresh = all.filter(({ at }) => at > seen.days && at <= pet.days)
  return pet.stage > seen.stage || fresh.length ? { from: seen.stage, fresh } : null
}
export const seeNews = (pet) => remember('pet-seen-' + pet.id, { stage: pet.stage, days: pet.days })

// Finds of the walks stay on this phone, the newest last.
export function findsOf(pet, date) {
  const old = recall('pet-finds-' + pet.id, [])
  const find = findOf(pet, date)
  if (!find || old.at(-1) === find) return old
  const next = [...old.filter((id) => id !== find), find]
  remember('pet-finds-' + pet.id, next)
  return next
}
