// The table of a day that another AI has written: what is read out of it and what of it is new for the diary.
import assert from 'node:assert/strict'
import test from 'node:test'
import { fromHtml, readPasted } from '../src/pastedDay.js'
import { days, others, today } from './pasted/days.mjs'
import { days as more } from './pasted/more.mjs'
import { score } from './pasted/score.mjs'

for (const day of [...days, ...more])
  test('reads ' + day.name, () => assert.deepEqual(score(day, today).wrong, []))

test('a sentence, a question and a training are no day of food', () => {
  for (const text of others) assert.equal(readPasted(text, { today, hour: 12 }), null, text)
})
