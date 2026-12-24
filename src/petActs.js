import { useEffect, useRef, useState } from 'react'
import { LASTS, between } from './petCapyMoves'

// The capybara needs its own time for everything, and what goes round and round ends after a whole round.
const ONCE = ['hop', 'dip', 'shake', 'lie', 'down', 'five', 'flip', 'clap']
const lasting = (kind, { act, ms }) => {
  const one = kind === 'capy' && ms && LASTS[act]
  return one ? (ONCE.includes(act) ? one : Math.max(1, Math.round(ms / one)) * one) : ms
}

// A pet does one thing for a moment and then goes back to its mood. `play` takes a list of such moments:
// { act, ms, about (what it says), dish, peek }. In the night the capybara lies down again afterwards.
export function useActs(kind, night) {
  const [now, show] = useState(null)
  const timer = useRef(0),
    turn = useRef(0)
  const play = (list) => {
    clearTimeout(timer.current)
    const [first, ...rest] = [list ?? []].flat()
    show(first ? { ...first, turn: ++turn.current } : null)
    if (!first?.ms) return
    const lies = night && kind === 'capy' && !rest.length && !first.night && first.act !== 'lie'
    timer.current = setTimeout(() => play(lies ? [{ act: 'lie', ms: 1 }] : rest), lasting(kind, first))
  }
  useEffect(() => () => clearTimeout(timer.current), [])
  return [now, play]
}

const MINUTE = 60000
export const EAT = 2600
export const heavily = { act: 'back', ms: MINUTE, about: 'heavy' }

// What it does when the diary has changed: it eats what was written down, trains along, lies on its back
// after a big meal. Everything else is worth a little jump.
export function answerTo(was, pet) {
  if (!was || was.id !== pet.id || was === pet) return null
  const dish = pet.today.bowls.find(({ id }) => !was.today.bowls.some((bowl) => bowl.id === id))
  const full = pet.mood === 'heavy' && was.mood !== 'heavy'
  if (dish || full)
    return [
      ...(dish ? [{ act: 'eat', ms: EAT, about: 'fed', dish: dish.name ?? '' }] : []),
      ...(full ? [heavily] : []),
    ]
  if (pet.today.trained && !was.today.trained) return [{ act: 'squat', ms: 5200, about: 'train2' }]
  if (pet.today.road > was.today.road) return [{ act: 'walk', ms: 3200, about: 'road' }]
  const same = JSON.stringify([was.mine, was.needs]) === JSON.stringify([pet.mine, pet.needs])
  const way = pet.kind === 'capy' && between(was.mood, pet.mood)
  if (way) return [{ act: way, ms: 1 }]
  return same ? null : [{ act: 'hop', ms: 700 }]
}
