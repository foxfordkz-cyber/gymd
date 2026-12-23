import test from 'node:test'
import assert from 'node:assert/strict'
import { makeEntry, mealPrice } from '../src/nutrition.js'
import {
  basics,
  packProtein,
  portion,
  proteinPrice,
  putFood,
  receipt,
  shelf,
  spent,
} from '../src/products.js'

const curd = { name: 'Творог 5%', price: 1000, grams: 400, protein: 17, fat: 5, carbs: 3 }
const eggs = { name: 'Яйца', price: 650, grams: 500, piece: 50, protein: 12.6, fat: 9.5, carbs: 0.7 }

test('protein is priced by the pack from the shop', () => {
  assert.equal(packProtein(curd), 68)
  assert.equal(Math.round(proteinPrice(curd)), 1471)
  assert.equal(Math.round(proteinPrice(eggs)), 1032)
  assert.equal(proteinPrice({ ...curd, price: null }), null)
  assert.equal(proteinPrice({ ...curd, grams: null }), null)
  assert.equal(proteinPrice({ ...curd, price: 0 }), 0)
})

test('a portion covers the gap and costs its share of the pack', () => {
  assert.deepEqual(portion(curd, 28), {
    grams: 170,
    pieces: null,
    protein: 28.9,
    fat: 8.5,
    carbs: 5.1,
    kcal: 213,
    price: 425,
  })
  // Exactly the needed amount is not rounded one step further.
  assert.equal(portion(curd, 34).grams, 200)
  // Eggs come whole.
  const five = portion(eggs, 28)
  assert.deepEqual([five.pieces, five.grams, five.price], [5, 250, 325])
  assert.equal(portion(eggs, 1).pieces, 1)
  assert.equal(portion({ ...curd, price: null }, 28).price, null)
  // A litre of kefir at once is not advice.
  assert.equal(portion({ ...curd, protein: 3 }, 30).grams, 500)
})

test('own products come first with the cheapest protein on top', () => {
  assert.deepEqual(
    shelf().map((f) => f.name),
    basics.slice(0, 3).map((f) => f.name),
  )
  const rows = shelf([{ ...curd, name: 'Без цены', price: null }, curd, eggs])
  assert.deepEqual(
    rows.map((f) => [f.name, f.index]),
    [
      ['Яйца', 2],
      ['Творог 5%', 1],
      ['Без цены', 0],
    ],
  )
  // A usual product is not offered twice.
  const some = shelf([{ ...curd, name: ' творог 5% ' }])
  assert.equal(some.length, 3)
  assert.equal(some.filter((f) => /творог/i.test(f.name)).length, 1)
})

test('every usual product has plausible nutrition for 100 g', () => {
  for (const { name, protein, fat, carbs } of basics) {
    assert.ok(protein > 0 && fat >= 0 && carbs >= 0 && protein + fat + carbs <= 100, name)
  }
})

test('the price is optional and follows the weight it was given for', () => {
  const meal = { meal: 'Обед', name: 'Творог', protein: 34, fat: 10, carbs: 6, grams: '200' }
  const make = (v, basis) => makeEntry('meals', '2026-12-23', v, basis)
  assert.equal('price' in make(meal), false)
  assert.equal(make({ ...meal, price: '1 000'.replace(' ', '') }).price, 1000)
  assert.equal(make({ ...meal, price: 0 }).price, 0)
  assert.throws(() => make({ ...meal, price: '-5' }), /Цена/)
  // Half of a saved portion costs half, a label for 100 g does not change what was paid.
  const saved = { ...meal, price: 500, originalGrams: 200 }
  assert.equal(make(saved, 200).price, 500)
  assert.equal(make({ ...saved, grams: 100 }, 200).price, 250)
  assert.equal(mealPrice({ ...meal, price: 500 }, 100), 500)
})

test('spending counts meals with a price only', () => {
  const rows = [
    { type: 'meals', price: 500 },
    { type: 'meals' },
    { type: 'workouts', price: 9 },
    { type: 'meals', price: 325 },
  ]
  assert.equal(spent(rows), 825)
  assert.equal(spent([]), 0)
})

test('a product saved again gets the new price and is listed once', () => {
  const curd = { name: 'Творог 5%', price: 1000 },
    eggs = { name: 'Яйца', price: 700 }
  const both = putFood(putFood([], undefined, curd), undefined, eggs)
  assert.deepEqual(both, [curd, eggs])
  assert.deepEqual(putFood(both, undefined, { name: ' творог 5% ', price: 1100 }), [
    { name: ' творог 5% ', price: 1100 },
    eggs,
  ])
  assert.deepEqual(putFood(both, 1, { ...eggs, price: 800 }), [curd, { ...eggs, price: 800 }])
  // Renamed to a name that is already there: one stays.
  assert.deepEqual(putFood(both, 1, { ...eggs, name: 'Творог 5%' }), [{ ...eggs, name: 'Творог 5%' }])
  assert.deepEqual(putFood(both, 0), [eggs])
  assert.deepEqual(putFood(undefined, undefined, eggs), [eggs])
})

const dates = ['21', '22', '23', '24', '25', '26', '27'].map((day) => '2026-12-' + day)
const ate = (date, name, price, protein = 20) => ({ type: 'meals', date, name, price, protein })

test('the receipt joins the same food and puts the dearest first', () => {
  const week = [
    ate(dates[0], 'Творог 5%', 500),
    ate(dates[1], 'творог 5% ', 500),
    ate(dates[1], 'Плов', 1200),
    ate(dates[2], 'Яблоко', undefined),
    ate('2026-12-20', 'Стейк', 4000),
    { type: 'workouts', date: dates[1], name: 'Тяга', price: 9 },
  ]
  const { lines, more, sum, left, ahead, perDay, coins, proteinPrice } = receipt(week, {
    dates,
    today: '2026-12-23',
    budget: 8000,
  })
  assert.deepEqual(lines, [
    { name: 'Плов', count: 1, price: 1200 },
    { name: 'творог 5%', count: 2, price: 1000 },
  ])
  assert.deepEqual([more, sum, left, ahead, perDay, coins], [null, 2200, 5800, 4, 1450, 3])
  // 60 g of protein for 2200.
  assert.equal(Math.round(proteinPrice), 3667)
})

test('a long receipt ends with the rest in one line', () => {
  const many = (n) =>
    receipt(
      Array.from({ length: n }, (_, i) => ate(dates[0], 'Еда ' + i, 100 + i)),
      { dates, today: dates[0] },
    )
  assert.equal(many(5).lines.length, 5)
  assert.equal(many(5).more, null)
  assert.equal(many(6).lines.length, 4)
  assert.deepEqual(many(6).more, { count: 2, price: 201 })
  assert.equal(many(6).left, null)
})

test('coins never lie about an empty or an untouched budget', () => {
  const coins = (price, budget, today = dates[3]) =>
    receipt([ate(dates[0], 'Плов', price)], { dates, today, budget })
  assert.equal(receipt([], { dates, today: dates[3], budget: 8000 }).coins, 0)
  assert.equal(coins(100, 8000).coins, 1)
  assert.equal(coins(7900, 8000).coins, 9)
  assert.equal(coins(8000, 8000).coins, 10)
  assert.deepEqual([coins(9000, 8000).coins, coins(9000, 8000).left], [10, -1000])
  assert.equal(coins(9000, 8000).perDay, null)
  // On Sunday and in a week that is over nothing is divided by days.
  assert.equal(coins(100, 8000, dates[6]).perDay, null)
  assert.equal(coins(100, 8000, '2027-01-05').perDay, null)
})
