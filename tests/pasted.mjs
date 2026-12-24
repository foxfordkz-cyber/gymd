// The table of a day that another AI has written: what is read out of it and what of it is new for the diary.
import assert from 'node:assert/strict'
import test from 'node:test'
import { fromHtml, readPasted } from '../src/pastedDay.js'
import { days, others, today } from './pasted/days.mjs'
import { texts } from './pasted/forms.mjs'
import { days as more } from './pasted/more.mjs'
import { score } from './pasted/score.mjs'
import { days as styles } from './pasted/styles.mjs'

for (const day of [...days, ...more, ...styles])
  test('reads ' + day.name, () => assert.deepEqual(score(day, today).wrong, []))

test('a sentence, a question and a training are no day of food', () => {
  for (const text of others) assert.equal(readPasted(text, { today, hour: 12 }), null, text)
})

test('one day in 288 forms gives the same foods', () => {
  const now = { today, hour: 20 }
  for (const { name, text, foods } of texts()) {
    const rows = readPasted(text, now)?.rows ?? []
    assert.deepEqual(
      rows.map((row) => [row.name, row.grams, row.kcal, row.protein, row.fat, row.carbs, row.meal]),
      foods,
      name,
    )
  }
})

test('the hours of the meals come along', () => {
  const day =
    '| Приём | Продукт | Ккал |\n|---|---|---|\n| Завтрак (08:30) | Хурма | 105 |\n| Обед | Уха | 160 |'
  assert.deepEqual(readPasted(day, { today, hour: 14 }).clocks, { Завтрак: '8:30' })
})
