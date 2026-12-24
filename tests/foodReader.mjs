import assert from 'node:assert/strict'
import test from 'node:test'
import { readFood } from '../src/foodText.js'
import { titleOf } from '../src/plateFoods.js'

// What a sentence puts on the plate, with the names that the person sees.
const plate = (sentence, mine) =>
  Object.fromEntries(readFood(sentence, mine).rows.map((row) => [titleOf(row), row.grams]))
const same = (list) => {
  for (const [sentence, foods] of list) assert.deepEqual(plate(sentence), foods, sentence)
}

test('a range is its middle, whatever stands between the two numbers', () => {
  for (const amount of [
    ...['100-150 г', '100 - 150 г', '100–150г', '100 — 150 гр', '100...150 г', '100 г - 150 г'],
    ...['от 100 до 150 г', '100 или 150 г', '150-100 г', '125 г'],
  ])
    for (const line of [`${amount} курицы`, `курица ${amount}`, `курица ${amount}, чай`])
      assert.equal(readFood(line).rows[0].grams, 125, line)
  same([
    ['100-150 г ет', { Мясо: 125 }],
    ['екі-үш кесе шай', { Чай: 592.5 }],
    ['две-три котлеты', { Котлеты: 187.5 }],
    ['2-3 яйца', { Яйцо: 125 }],
    ['кола 0,5-1', { Кола: 750 }],
    ['рис 100 г - 150 г курицы', { Рис: 100, 'Куриное филе': 150 }],
    // Two pieces of 100 g each are no range.
    ['яйца 2-100 г', { Яйцо: 100 }],
  ])
})

test('an amount is multiplied only where the person says so', () => {
  same([
    ['гречка 2 по 100 и котлета', { Гречка: 200, Котлеты: 75 }],
    ['2 йогурта х 125 г', { Йогурт: 250 }],
    ['йогурт 125г*2', { Йогурт: 250 }],
    ['йогурт 2×125 г', { Йогурт: 250 }],
    ['сникерс х2', { Сникерс: 100 }],
    ['100+50 г курицы', { 'Куриное филе': 150 }],
    ['1 1/2 стакана молока', { Молоко: 366 }],
    ['2 100 г курицы', { 'Куриное филе': 100 }],
  ])
})

test('a time of the day is no amount', () => {
  same([
    ['сағат 8-де ботқа, 13-те сорпа', { Каша: 234, Сорпа: 300 }],
    ['в 13-00 борщ 300', { Борщ: 300 }],
    ['8:30 каша, 13:00 суп', { Каша: 234, Суп: 350 }],
    ['7 утра кофе, 2 часа дня суп', { Кофе: 200, Суп: 350 }],
  ])
})
