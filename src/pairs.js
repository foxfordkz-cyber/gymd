// A superset: exercises that stand next to each other in a training and carry the same number, `pair: 1`.
// Their sets are done in turn, and one rest follows when everybody had a turn.
import { passed, workingSets } from './feel.js'
import { exercise } from './names.js'

// [from, to) of every superset.
function runs(lifts) {
  const list = []
  for (let from = 0, to; from < lifts.length; from = to) {
    to = from + 1
    if (lifts[from].pair == null) continue
    while (lifts[to]?.pair === lifts[from].pair) to++
    if (to - from > 1) list.push([from, to])
  }
  return list
}

// Numbers in the order of the training. An exercise that lost its neighbours stands alone again.
export function tidyPairs(lifts) {
  const known = runs(lifts)
  return lifts.map((lift, i) => {
    const at = known.findIndex(([from, to]) => i >= from && i < to)
    const { pair, ...alone } = lift
    return at < 0 ? (pair === undefined ? lift : alone) : { ...lift, pair: at + 1 }
  })
}

export const tied = (lifts, i) => runs(lifts).some(([from, to]) => i > from && i < to)

// Ties an exercise to the one above it, or cuts it off together with everything below it.
export function tie(lifts, i) {
  const next = Math.max(0, ...lifts.map((lift) => lift.pair ?? 0)) + 1
  const run = runs(lifts).find(([from, to]) => i > from && i < to)
  if (run)
    return tidyPairs(lifts.map((lift, j) => (j >= i && j < run[1] ? { ...lift, pair: next } : lift)))
  const below = lifts[i].pair != null && lifts[i].pair
  const pair = lifts[i - 1].pair ?? next
  return tidyPairs(
    lifts.map((lift, j) =>
      j === i - 1 || j === i || (j > i && below !== false && lift.pair === below)
        ? { ...lift, pair }
        : lift,
    ),
  )
}

// The superset of an exercise with what was done today: [{ name, sets, done }], empty when it stands alone.
// `entries` are the trainings of the day.
export function inTurn(lifts, entries, name) {
  const key = exercise(name)
  const run = runs(lifts ?? []).find(([from, to]) =>
    lifts.slice(from, to).some((lift) => exercise(lift.name) === key),
  )
  if (!run) return []
  return lifts.slice(...run).map((lift) => {
    const row = entries.find((e) => e.setsData && exercise(e.name) === exercise(lift.name))
    const own = row && workingSets(row)
    return { name: lift.name, sets: own?.length ?? lift.sets, done: own?.filter(passed).length ?? 0 }
  })
}

// Who does the next set: the one with the fewest sets behind, the upper one first. `rest` says that everybody
// had a turn, so the pause comes now. Null when nothing is left.
export function nextTurn(members, name) {
  const left = members.filter(({ sets, done }) => done < sets)
  if (!left.length) return null
  const next = left.reduce((a, b) => (b.done < a.done ? b : a))
  const now = members.find((m) => m.name === name)
  return { name: next.name, set: next.done + 1, rest: !now || next.done >= now.done }
}
