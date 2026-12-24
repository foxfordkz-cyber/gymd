// How many sentences of a list are read right: node tests/said/score.mjs first|more|second|third
import { readFood } from '../../src/foodText.js'

const { default: list } = await import(`./${process.argv[2] ?? 'second'}.mjs`)
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const sorted = (foods) => Object.entries(foods).sort(([a], [b]) => (a < b ? -1 : 1))
let right = 0
for (const [sentence, foods, rest = []] of list) {
  const read = readFood(sentence)
  const got = Object.fromEntries(read.rows.map(({ id, grams }) => [id, grams]))
  const left = read.rest.map(({ text }) => text)
  if (same(sorted(got), sorted(foods)) && same(left, rest)) right++
  else console.log(sentence, '\n  expected', foods, rest, '\n  read    ', got, left)
}
console.log(`${right} of ${list.length} right`)
