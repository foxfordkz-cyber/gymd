// Made-up pets in the shape of GET /api/pet. The browser tests and the pictures use them.
import { THINGS } from '../../src/petWords.js'

const me = { id: 'me', name: 'Саша', me: true, written: true }
const friend = { id: 'friend', name: 'Женя', me: false, written: true }
export const bowls = [
  { id: 'meal-1', name: 'Овсяная каша', parts: 1, fed: false, mine: true },
  { id: 'meal-2', name: 'Яйцо', parts: 1, fed: true, mine: true },
  { id: 'meal-3', name: 'Гречка с курицей', parts: 1, fed: false, mine: true },
]
const STAGES = [3, 21, 60]
const NEED = { hungry: 'food', heavy: 'light', weak: 'power', sleepy: 'energy', bored: 'energy' }
const WISH = { hungry: 'eat', heavy: 'lighter', weak: 'train', sleepy: 'sleep', bored: 'walk' }

export function pet({ days = 24, mood = 'glad', alone = false, today, ...rest } = {}) {
  const low = NEED[mood]
  const fine = { food: 3, light: 3, power: 2, energy: 3 }
  const mine = { food: 5, light: 4, power: 3, energy: 4 }
  return {
    id: 'pet-1',
    kind: 'cat',
    name: 'Тучка',
    born: '2026-11-29',
    stage: STAGES.filter((at) => days >= at).length,
    days,
    next: STAGES.find((at) => at > days) ?? null,
    things: THINGS.filter(({ at }) => at <= days).map(({ id }) => id),
    wears: null,
    needs: { ...fine, ...(low && { [low]: 1 }) },
    mine: { ...mine, ...(low && { [low]: 1 }) },
    strong: 0.6,
    mood,
    wish: { need: low ?? null, kind: WISH[mood] ?? 'none', mine: true },
    parents: alone ? [me] : [me, friend],
    today: {
      ...{ bowls, trained: false, both: false, road: 0.6, find: null },
      care: { stroke: 0, play: 0 },
      ...today,
    },
    ...{ rest: null, visit: null, foodless: false, calm: false, waiting: null },
    ...rest,
  }
}
export const newborn = (rest) =>
  pet({
    ...{ days: 0, alone: true, mood: 'calm', strong: 0 },
    needs: { food: 2, light: 2, power: 2, energy: 2 },
    mine: { food: null, light: null, power: null, energy: null },
    wish: { need: 'food', kind: 'write', mine: true },
    today: { bowls: [], road: 0 },
    ...rest,
  })
export const invite = {
  id: 'invite-1',
  name: 'Булка',
  kind: 'capy',
  from: { id: 'friend', name: 'Женя' },
}

// A server that remembers what the page has told it. `asked` holds every request that changes something.
export function petServer(first = {}) {
  let data = { pet: null, invites: [], gone: null, ...first }
  const asked = []
  const answer = (path, request) => {
    const method = request.method()
    if (method === 'GET') return data
    const body = request.postDataJSON() ?? {}
    asked.push([method, path, body])
    const own = data.pet
    if (path === 'pet/answer')
      data = {
        ...data,
        pet: body.yes ? newborn({ ...invite, id: 'pet-2', alone: false }) : null,
        invites: [],
      }
    else if (path === 'pet/care') {
      const meals = own.today.bowls.map((bowl) =>
        bowl.id === body.meal ? { ...bowl, fed: true } : bowl,
      )
      data = { ...data, pet: { ...own, today: { ...own.today, bowls: meals } } }
    } else if (method === 'POST') {
      const { kind, name, invite: id } = body
      data = { ...data, pet: newborn({ kind, name, waiting: id ? { name: 'Женя' } : null }) }
    } else if (method === 'DELETE') data = { ...data, pet: null, gone: own }
    else {
      const { rest, invite: id, name, wears, foodless } = body
      const next = {
        ...own,
        ...Object.fromEntries(
          Object.entries({ name, wears, foodless }).filter(([, value]) => value !== undefined),
        ),
      }
      if (rest !== undefined) next.rest = rest ? { until: '2026-12-2' + (2 + rest) } : null
      if (id !== undefined) next.waiting = id ? { name: 'Женя' } : null
      data = { ...data, pet: next }
    }
    return data
  }
  return { answer, asked, set: (next) => (data = { ...data, ...next }) }
}
