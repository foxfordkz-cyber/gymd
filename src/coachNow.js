// What the coach says today. Other parts of the page read it here, so that nothing contradicts the coach.
import { coach, coachWeek } from './coach.js'
import { recall } from './day.js'
import { stays } from './undo.js'

export function answerNow({ items, goals, today, id, hour = new Date().getHours() }) {
  const start = coachWeek(today, hour)
  const fresh = coach(items, goals, start, today)
  const kept = id ? recall('coach-' + id, null) : null
  return stays(kept, fresh, start, goals, today) ? kept : fresh
}
