// What the first part of the site asks about the weight. The check of the norm, weight.js, is much larger and
// arrives with the screens that show it.
import { shift } from './day.js'

export function latestWeight(items, today) {
  return items.reduce(
    (last, r) =>
      r.type === 'weight' && r.kg && r.date <= today && (!last || r.date >= last.date) ? r : last,
    null,
  )
}

// May the norm from before the last accepted answer come back?
export const canUndo = ({ kcal, review }, today) =>
  !!review?.accepted && !!review.before && review.to === kcal && today < shift(review.decided, 7)
