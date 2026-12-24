import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import test from 'node:test'
import { readFood } from '../src/foodText.js'

// What came out of a sentence, in the shape of the lists in tests/said.
export function read(sentence, mine) {
  const { rows, rest } = readFood(sentence, mine)
  const foods = {}
  for (const { id, grams, food } of rows) foods[id ?? food.name] = grams
  return [foods, rest]
}
export const wrongOf = (list) =>
  list.flatMap(([sentence, foods, rest = []]) => {
    const got = read(sentence)
    try {
      assert.deepEqual(got, [foods, rest])
      return []
    } catch {
      return [{ sentence, expected: [foods, rest], got }]
    }
  })

for (const [file, name] of [
  ['first', 'sentences written before the reader'],
  ['more', 'more sentences'],
  ['second', 'sentences written after the reader was finished'],
])
  if (existsSync(new URL(`said/${file}.mjs`, import.meta.url)))
    test(name + ' give the right foods and grams', async () => {
      const { default: list } = await import(`./said/${file}.mjs`)
      assert.deepEqual(wrongOf(list), [])
    })
