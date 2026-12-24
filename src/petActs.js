import { useEffect, useRef, useState } from 'react'

// A pet does one thing for a moment and then goes back to its mood. `play` takes a list of such moments:
// { act, ms, about (what it says), dish, peek }.
export function useActs() {
  const [now, show] = useState(null)
  const timer = useRef(0)
  const play = (list) => {
    clearTimeout(timer.current)
    const [first, ...rest] = [list].flat()
    show(first ? { ...first, turn: (now?.turn ?? 0) + 1 } : null)
    if (first?.ms) timer.current = setTimeout(() => play(rest), first.ms)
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
  return same ? null : [{ act: 'hop', ms: 700 }]
}
