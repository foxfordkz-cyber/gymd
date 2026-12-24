// All coaching cards. This file is large, so the page loads it only when it shows a card: src/cardLoad.js.
import training from './cards/training.json' with { type: 'json' }
import food from './cards/food-recovery.json' with { type: 'json' }
import kk from './cards/kk.json' with { type: 'json' }

// The Kazakh words of a task lie in a file of their own: the two others come from the authors unchanged.
const whole = (card) => ({ ...card, kkTask: kk[card.id] })
export const files = { training: training.map(whole), food: food.map(whole) }
export const allCards = [...files.training, ...files.food]
export const cardById = new Map(allCards.map((card) => [card.id, card]))
