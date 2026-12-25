// How a step of the coach is taken back with one tap. What stood there before is remembered on this
// phone, a norm and a lighter week remember it on the server themselves.
import { shift } from './day.js'
import { canUndo } from './weight.js'
import { easeOn } from './wellbeing.js'

const kept = ['name', 'sets', 'reps', 'sec', 'kg', 'volume', 'note', 'part', 'minutes']
const lines = (week) =>
  JSON.stringify(
    (week ?? []).map(
      (day) => day && [day.name, day.lifts.map((l) => kept.map((key) => l[key] ?? null))],
    ),
  )
export const sameWeek = (a, b) => lines(a) === lines(b)

// The last day of a pause that is over: yesterday. The date of its beginning stays, so the same answers
// do not bring the same offer again.
export const endEase = (ease, today) => ({ ...ease, until: shift(today, -1) })

// Is there still something to take back? A plan changed by hand since then stays as it is.
export function undoable(undo, goals, today) {
  if (!undo) return false
  if (undo.kind === 'week') return sameWeek(goals.week, undo.now)
  if (undo.kind === 'norm') return canUndo(goals, today)
  if (undo.kind === 'habit') return (goals.habits ?? []).some((h) => h.id === undo.id)
  return undo.kind === 'ease' && !!easeOn(goals.ease, today)
}

export function takeBack(undo, goals, today, hands) {
  if (undo.kind === 'week') return hands.saveWeek(undo.week, undo.since)
  if (undo.kind === 'norm') return hands.saveGoals({ decision: { undo: true } })
  if (undo.kind === 'habit')
    return hands.saveGoals({ habits: goals.habits.filter((h) => h.id !== undo.id) })
  return hands.saveGoals({ ease: endEase(goals.ease, today) })
}

// An answer of the coach stays all week after its button was pressed, otherwise a new step would follow
// every tap. These topics cannot wait for the next week.
const NOW = ['fast', 'pain', 'tired']
export const stays = (kept, fresh, start, goals, today) =>
  kept?.start === start &&
  !NOW.includes(fresh.topic) &&
  (undoable(kept.undo, goals, today) || kept.undo?.kind !== 'ease')
