// Every coaching card can be reached with what the app really knows. For each one a diary is built and the app is
// asked: made-up/reach.mjs. A new card with a signal that nobody gives is named here.
import test from 'node:test'
import assert from 'node:assert/strict'
import { allCards, cardById } from '../src/cardFiles.js'
import { QUESTIONS, comesFromQuestion, comesInWeek, questionFor } from './made-up/reach.mjs'

const ids = (cards) => cards.map(({ id }) => id)
const weekly = new Set(allCards.filter(comesInWeek))
const asked = allCards.filter((card) => !weekly.has(card))

test('no card is there that can never open', (t) => {
  const never = asked.filter((card) => !comesFromQuestion(card))
  assert.deepEqual(ids(never), [], 'no diary opens these and no question of made-up/reach.mjs')
  t.diagnostic(
    `${weekly.size} cards come as the task of the week, ${asked.length} only behind a question`,
  )
})

test('a question stands only for cards that no diary opens', () => {
  assert.deepEqual(ids(asked).sort(), Object.values(QUESTIONS).flat().sort())
  for (const id of Object.values(QUESTIONS).flat()) assert.ok(cardById.has(id), id)
  assert.ok(asked.every(questionFor))
})

test('the check itself notices a card that cannot come', () => {
  const card = { ...cardById.get('recovery-sleep-30-minutes'), id: 'recovery-moon' }
  card.when = [{ signal: 'moon', op: '=', value: 'full' }]
  allCards.push(card)
  assert.equal(comesInWeek(card), false)
  assert.equal(comesFromQuestion(card, 'как лучше спать'), false)
  allCards.pop()
})
