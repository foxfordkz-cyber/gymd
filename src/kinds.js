import { labels } from './day'

// What a diary can be opened for, always named in this order. The database keeps it in any order.
export const KINDS = ['meals', 'sleep', 'weight', 'workouts', 'steps']
export const named = (types) =>
  KINDS.filter((kind) => types.includes(kind))
    .map((kind) => labels[kind])
    .join(', ')
