// "Do this now": a treadmill with stages or a list of stretches as steps that follow each other. The state
// is only the step and a moment of the clock, so it is right again after a locked screen or a closed page.
//
//   { at, spent, since, until }   the step runs until a moment
//   { at, spent, since }          repetitions, the step waits for a tap
//   { at, spent, left }           paused
//   { at, spent, over: true }     nothing is left
//
// `spent` counts the milliseconds before `since`: a skipped stretch does not come into the diary.
import { partAmount } from './parts.js'

// Seconds to lie down or to change the side before a stretch begins.
export const READY = 5
const LONG_WAIT = 120000

export const hasGuide = (part) => !!(part?.stages?.length || part?.moves?.length)
export const stepsOf = ({ stages, moves }) =>
  stages ??
  (moves ?? []).flatMap(({ sides, ...move }) =>
    sides === 2 ? ['left', 'right'].map((side) => ({ ...move, side })) : [move],
  )
export const lengthOf = (step) => (step.sec ? (step.sec + (step.name ? READY : 0)) * 1000 : 0)

function enter(steps, at, spent, now) {
  if (at >= steps.length) return { at, spent, over: true }
  const length = lengthOf(steps[at])
  return { at, spent, since: now, ...(length && { until: now + length }) }
}
const used = (state, now) => {
  if (state.since == null) return 0
  const time = Math.max(0, now - state.since)
  // The phone was put away in front of "10 раз".
  return state.until ? time : Math.min(time, LONG_WAIT)
}
export const beginSteps = (steps, now) => enter(steps, 0, 0, now)
// Goes over all steps whose time has passed meanwhile.
export function settle(steps, state, now) {
  let next = state
  while (next.until && next.until <= now)
    next = enter(steps, next.at + 1, next.spent + next.until - next.since, next.until)
  // The clock was set back: the wait is never longer than the step.
  const most = next.until ? lengthOf(steps[next.at]) : 0
  return next.until - now > most ? { ...next, since: now, until: now + most } : next
}
export const jump = (steps, state, by, now) =>
  enter(steps, Math.max(0, state.at + by), state.spent + used(state, now), now)
// «Сделано» under repetitions. The second half of a double tap must not end the step after them as well.
const TWICE = 600
export const done = (steps, state, now) =>
  now - state.since < TWICE ? state : jump(steps, state, 1, now)
export const pause = (state, now) =>
  state.until ? { at: state.at, spent: state.spent + used(state, now), left: state.until - now } : state
export const resume = ({ at, spent, left }, now) => ({ at, spent, since: now, until: now + left })

// What the screen shows: the seconds of the step, and before a stretch those of getting ready.
export function viewOf(steps, state, now) {
  if (state.over) return { over: true, left: 0, share: 0, minutes: minutesOf(state.spent) }
  const step = steps[state.at]
  const rest = state.until ? state.until - now : (state.left ?? 0)
  const hold = (step.sec ?? 0) * 1000
  const ready = rest > hold
  return {
    step,
    next: steps[state.at + 1] ?? null,
    paused: state.left != null,
    waits: !step.sec,
    ready,
    left: Math.ceil((ready ? rest - hold : rest) / 1000),
    share: step.sec ? Math.min(1, rest / hold) : 1,
    // The next moment that sounds: the start or the end of a stretch, the change on a treadmill.
    rings: state.until && (ready ? state.until - hold : state.until),
    minutes: minutesOf(state.spent + used(state, now)),
  }
}
const minutesOf = (ms) => Math.max(1, Math.round(ms / 60000))

const comma = (n) => String(n).replace('.', ',')
export const span = (list) => list.map(comma).join('–')
export const longest = (stages) => stages.reduce((a, b) => (b.sec > a.sec ? b : a))
// "5,5–6 км/ч, наклон 8 %"
const paceOf = ({ kmh, up, way }) =>
  [
    way && !kmh && (way === 'run' ? 'Бег' : 'Шаг'),
    kmh && span(kmh) + ' км/ч',
    up && 'наклон ' + span(up) + ' %',
  ].filter(Boolean)
export const paceLine = (stage) => paceOf(stage).join(', ')
// Nobody runs at the pace of a quick walk.
export const walker = ({ way, kmh }) => (way === 'run' || kmh?.at(-1) > 7.5 ? 'run' : 'walk')
export const lengthLine = (sec) =>
  sec % 60 ? (sec > 60 ? Math.floor(sec / 60) + ' мин ' : '') + (sec % 60) + ' сек' : sec / 60 + ' мин'
// "По 30 секунд" and "10 раз" of one stretch or joint.
export const moveLine = ({ sec, reps, sides }) =>
  [sec ? lengthLine(sec) : reps && reps + ' раз', sides === 2 && 'на каждую сторону']
    .filter(Boolean)
    .join(' ')
// For the list of the day: how long, how fast, how steep and the advice, each a piece of its own.
export const guideLine = (part) =>
  [
    partAmount(part),
    ...(part.stages ? paceOf(longest(part.stages)) : []),
    ...(part.note?.split('. ') ?? []),
  ].filter(Boolean)
