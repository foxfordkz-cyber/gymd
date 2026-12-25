// What a person puts off on a day. It lies in the private goals by its date, so the plan, the coach, the
// reminders and the pet all know it: { later, off, more, all }. `later` are exercises that wait behind the
// others, `off` those that this day goes without, `more` those that were moved here from another day, and
// `all` says that the whole training was put off before its first set.
import { shift } from './day.js'
import { passed } from './feel.js'
import { completedSets, sameExercise } from './lifting.js'

export const among = (names, name) => !!names?.some((n) => sameExercise(n, name))
const but = (names, name) => (names ?? []).filter((n) => !sameExercise(n, name))
// What waits comes last, in the order of the taps.
const inOrder = (names, later = []) => {
  const at = (name) => later.findIndex((n) => sameExercise(n, name))
  return [...names].sort((a, b) => at(a) - at(b))
}

// The exercises of a day in the order in which they are offered.
export const lineUp = (names, { later, off, all }) =>
  all
    ? []
    : inOrder(
        names.filter((name) => !among(off, name)),
        later,
      )

// What is still open on a day: `left` of the plan, `todo` with the exercises in the middle of their sets,
// the `next` one of them and its record, if it has one.
export function openWork(entries, queue, { later, off } = {}) {
  const left = queue.filter((name) => !among(names(entries), name))
  const begun = entries.filter((e) => e.setsData?.some((s) => !passed(s)) && !among(off, e.name))
  const todo = inOrder([...names(begun), ...left], later)
  const started = entries.some((e) => !e.setsData || completedSets(e).length > 0)
  return { left, todo, open: begun.find((e) => e.name === todo[0]), next: todo[0], started }
}
const names = (entries) => entries.map((e) => e.name)

// The day after a tap. `where` is 'later', 'off' or null for back again. Without a name it is the whole
// training. Sets that are done stay done. `day` holds the exercises and the records of this day.
export function setAside(put, name, where, day) {
  const { more = [], later, off = [] } = put
  const work = (next) => openWork(day.entries, lineUp(day.names, next), next)
  const next = name
    ? { more, later: but(later, name), off: but(off, name) }
    : { more, off: where ? [...off, ...work(put).todo] : [] }
  if (name && where) next[where].push(name)
  const { started, todo } = work(next)
  return where === 'off' && !started && !todo.length ? { ...next, all: true } : next
}

// The days with one that has changed. The lists of a day matter for two weeks. That a training was put
// off is kept for a year, otherwise the calendar would call it missed one day.
export const withDay = (days, date, day, today) =>
  Object.fromEntries(
    Object.entries({ ...days, [date]: day }).filter(
      ([on, { all }]) => on > shift(today, all ? -366 : -14),
    ),
  )

// The goals with the choices that still wait on this phone.
export function withWaiting(goals, rows) {
  const mine = rows.filter(({ body }) => body.type === 'putoff')
  if (!mine.length) return goals
  const days = mine.map(({ body: { type, date, ...day } }) => [date, day])
  return { ...goals, putOff: { ...goals.putOff, ...Object.fromEntries(days) } }
}
