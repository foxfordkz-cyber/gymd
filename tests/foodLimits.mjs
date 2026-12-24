import assert from 'node:assert/strict'
import test from 'node:test'
import { isTooMuch, mostOf } from '../src/foodLimits.js'
import { readFood } from '../src/foodText.js'
import { dishNames, foodNames } from '../src/micro.js'
import { firstGrams, mealOf, rowOf } from '../src/plateFoods.js'

const all = [...foodNames, ...dishNames].map(({ id }) => id)

test('a big portion of every food stays under its limit', () => {
  for (const id of all) {
    const grams = firstGrams(id) * 2
    assert.ok(!isTooMuch({ id, grams }), `${id}: ${grams} g of at most ${mostOf(id)} g`)
  }
})

// The same thousand sentences at every run.
function dice(seed) {
  let now = seed
  const next = () => (now = (now * 48271) % 2147483647) / 2147483647
  return { of: (list) => list[Math.floor(next() * list.length)], upTo: (n) => Math.floor(next() * n) }
}
const FOODS = [
  ...['курицы', 'риса', 'плова', 'молока', 'колы', 'сахара', 'масла', 'орехов', 'творога', 'хлеба'],
  ...['пиццы', 'яиц', 'борща', 'чая', 'шоколада', 'ет', 'күріш', 'сүт', 'нан', 'сорпа', 'самса'],
]
const UNITS = [
  '',
  ' г',
  'г',
  ' гр',
  ' мл',
  ' кг',
  ' л',
  ' шт',
  ' ложки',
  ' тарелки',
  ' стакана',
  ' кесе',
]
const JOINTS = [
  '-',
  ' - ',
  '–',
  ' – ',
  '—',
  ', ',
  ',',
  '.',
  ' ',
  ' по ',
  'х',
  ' x ',
  '*',
  '+',
  '/',
  ' или ',
  '...',
]

test('no thousand combinations of numbers, units, dashes and commas give an absurd amount', () => {
  const { of, upTo } = dice(20261224)
  const number = () => String(of([upTo(10), upTo(100), upTo(1000), upTo(20000), upTo(100) / 10]))
  const comma = (text) => (upTo(2) ? text.replace('.', ',') : text)
  let entered = 0,
    asked = 0
  for (let i = 0; i < 1000; i++) {
    const amount = comma(number()) + of([...UNITS, '', '']) + of(JOINTS) + comma(number()) + of(UNITS)
    const food = of(FOODS)
    const sentence = upTo(2) ? `${amount} ${food}` : `${food} ${amount}`
    const { rows, rest, ask = [] } = readFood(sentence)
    assert.ok(rows.length + rest.length + ask.length, sentence + ' disappeared')
    for (const row of rows) {
      const { kcal } = rowOf(row)
      assert.ok(row.grams <= mostOf(row.id) && kcal <= 2500, `${sentence}: ${row.grams} g, ${kcal} kcal`)
    }
    for (const { why, text, row } of ask) {
      assert.equal(why, 'amount', sentence)
      assert.equal(row.grams, null, sentence)
      assert.ok(text, sentence)
    }
    entered += rows.length
    asked += ask.length
  }
  // The limits do not simply ask about everything.
  assert.ok(entered > 400 && asked > 50, `${entered} entered, ${asked} asked`)
})

test('many big portions in one sentence are asked about, a day of a big eater is not', () => {
  const day =
    'омлет из 4 яиц, овсянка 300 г, 2 банана, плов 500 г, курица 300 г, рис 300 г, творог 300 г, протеин 40 г'
  assert.equal(readFood(day).ask, undefined)
  const feast = 'пицца 900 г, плов 1100 г, бургер 900 г, манты 1000 г, шашлык 800 г'
  const { rows, ask } = readFood(feast)
  assert.ok(mealOf(rows).kcal <= 6000, String(mealOf(rows).kcal))
  assert.ok(ask.length)
  assert.equal(rows.length + ask.length, 5)
})

test('an own product has a limit too', () => {
  const packs = [{ name: 'Творог Домик 5%', kcal: 121, protein: 17, fat: 5, carbs: 3, grams: 200 }]
  assert.equal(readFood('творог домик 200 г', { packs }).rows[0].grams, 200)
  const { rows, ask } = readFood('творог домик 20000 г', { packs })
  assert.equal(rows.length, 0)
  assert.equal(ask[0].row.food.name, 'Творог Домик 5%')
})
