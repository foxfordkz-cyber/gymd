// What the coach says today. Other parts of the page read it here, so that nothing contradicts the coach.
import { coach, coachWeek } from './coach.js'
import { recall } from './day.js'
import { undoable } from './undo.js'

// These cannot wait for the next week.
const NOW = ['fast', 'pain', 'tired']
// An answer stays all week after its button was pressed, otherwise a new step would follow every tap.
export const stays = (kept, fresh, start, goals, today) =>
  kept?.start === start &&
  !NOW.includes(fresh.topic) &&
  (undoable(kept.undo, goals, today) || kept.undo?.kind !== 'ease')

export function answerNow({ items, goals, today, id, hour = new Date().getHours() }) {
  const start = coachWeek(today, hour)
  const fresh = coach(items, goals, start, today)
  const kept = id ? recall('coach-' + id, null) : null
  return stays(kept, fresh, start, goals, today) ? kept : fresh
}
