// «Мои блюда»: a portion under one name, and every place that writes food down knows it.
import test from 'node:test'
import assert from 'node:assert/strict'
import { goals as checkedGoals } from '../server/shared.js'
import { foodCalled, mealFrom, ownFood } from '../src/foodSaid.js'
import { readFood } from '../src/foodText.js'
import { known, stale } from '../src/goalLists.js'
import { MOST_DISHES, dishOf, dishesFirst, putDish, sameDish, together } from '../src/ownDishes.js'
import { readPasted } from '../src/pastedDay.js'
import { offered, recordOf, withDishes } from '../src/pastedMeals.js'
import { mealOf } from '../src/plateFoods.js'
import { toldDay } from '../src/toldDay.js'

const today = '2026-12-25'
const numbers = (kcal, protein, fat, carbs) => ({ kcal, protein, fat, carbs })
const rice = {
  id: 'a',
  name: 'Рис',
  grams: 150,
  ...numbers(195, 4, 0.5, 42),
  parts: [{ id: 168878, grams: 150 }],
}
const hen = {
  id: 'b',
  name: 'Курица',
  grams: 120,
  ...numbers(198, 37, 4.3, 0),
  parts: [{ id: 171477, grams: 120 }],
}
const lunch = [rice, hen].map((row) => ({ ...row, type: 'meals', date: today, meal: 'Обед' }))
const box = { ...together(lunch), name: 'Мой ланчбокс' }

test('the records of one meal become one portion with all its foods', () => {
  assert.deepEqual(together(lunch), {
    name: 'Рис, курица',
    grams: 270,
    ...numbers(393, 41, 4.8, 42),
    parts: [
      { id: 168878, grams: 150 },
      { id: 171477, grams: 120 },
    ],
  })
  // One record without a weight or without foods: the dish says nothing that nobody knows.
  const { grams, parts, price } = together([rice, { ...hen, grams: null, parts: undefined, price: 900 }])
  assert.deepEqual([grams, parts, price], [null, undefined, 900])
})

test('a dish is renewed under another name and never stands twice', () => {
  const list = putDish(putDish([], box), dishOf(rice))
  assert.deepEqual(
    list.map(({ name }) => name),
    ['Рис', 'Мой ланчбокс'],
  )
  const renamed = putDish(list, { ...box, name: 'Обед на работе' }, list[1])
  assert.deepEqual(
    renamed.map(({ name }) => name),
    ['Обед на работе', 'Рис'],
  )
  assert.equal(putDish(list, { ...box, name: 'мой ланчбокс', grams: 300 }).length, 2)
  assert.equal(sameDish(box, { ...box, kcal: box.kcal + 0.3 }), true)
  assert.equal(sameDish(box, { ...box, grams: 300 }), false)
  const full = Array.from({ length: MOST_DISHES }, (_, i) => ({ ...box, name: 'Блюдо ' + i }))
  assert.throws(() => putDish(full, box), /до 40 блюд/)
  // Renewing one of them needs no new place.
  assert.equal(putDish(full, { ...full[3], grams: 200 }, full[3]).length, MOST_DISHES)
})

test('what is eaten at this time of the day goes first', () => {
  const dishes = [dishOf(hen), dishOf(rice), box]
  const eaten = (name, meal, times) =>
    Array.from({ length: times }, (_, i) => ({ type: 'meals', name, meal, date: '2026-12-' + (10 + i) }))
  const items = [...eaten('мой ланчбокс', 'Обед', 2), ...eaten('Рис', 'Ужин', 3)]
  const first = (meal) => dishesFirst(dishes, items, today, meal).map(({ name }) => name)
  assert.deepEqual(first('Обед'), ['Мой ланчбокс', 'Рис', 'Курица'])
  assert.deepEqual(first('Ужин'), ['Рис', 'Мой ланчбокс', 'Курица'])
})

test('the Worker keeps dishes with the goals and refuses what is no dish', () => {
  const saved = checkedGoals({ dishes: [box] })
  assert.deepEqual(saved.dishes, [box])
  // Goals without dishes keep the shape they had.
  assert.equal('dishes' in checkedGoals({}), false)
  assert.equal('dishes' in checkedGoals({ dishes: [] }), false)
  for (const wrong of [
    [{ ...box, name: '' }],
    [{ ...box, grams: -1 }],
    [{ ...box, kcal: 'много' }],
    [{ ...box, parts: [{ id: 'DROP TABLE', grams: 1 }] }],
    [box, { ...box, name: 'МОЙ ЛАНЧБОКС' }],
    Array.from({ length: MOST_DISHES + 1 }, (_, i) => ({ ...box, name: 'Блюдо ' + i })),
    'плов',
  ])
    assert.throws(() => checkedGoals({ dishes: wrong }))
  // An old copy of the list on another phone takes nothing away.
  const patch = { dishes: [] }
  assert.deepEqual(known({ dishes: [box] }, patch), { dishes: [box] })
  assert.equal(stale({ dishes: null }, { dishes: [box] }, { dishes: [dishOf(rice)] }), true)
})

test('a sentence finds the dish, its portion and the foods in it', () => {
  const { rows, rest } = readFood('мой ланчбокс и кофе', { dishes: [box] })
  assert.deepEqual(rest, [])
  assert.equal(rows.length, 2)
  const [dish] = rows
  assert.deepEqual([dish.food.name, dish.grams, dish.note], ['Мой ланчбокс', 270, { portion: true }])
  const half = readFood('мой ланчбокс 135 г', { dishes: [box] }).rows
  assert.equal(half[0].grams, 135)
  const made = mealOf(half)
  assert.ok(Math.abs(made.kcal - box.kcal / 2) < 0.01)
  assert.deepEqual(made.parts, [
    { id: 168878, grams: 75 },
    { id: 171477, grams: 60 },
  ])
  // Beside something that the table does not know the foods of the whole plate are not told.
  const bar = { id: null, grams: 40, food: { name: 'Батончик', ...numbers(400, 10, 10, 60) } }
  assert.deepEqual(mealOf([...half, bar]).parts, [])
})

test('the helper takes the dish and not the usual meal of the same name', () => {
  const items = ['2026-12-20', '2026-12-21'].map((date) => ({
    ...{ type: 'meals', date, meal: 'Обед', name: 'мой ланчбокс', grams: 500 },
    ...numbers(900, 40, 40, 90),
  }))
  const mine = ownFood({ dishes: [box] }, items, today)
  assert.deepEqual(mine.meals, [])
  const row = foodCalled('мой ланчбокс', mine)
  assert.equal(row.grams, 270)
  const record = mealFrom([row])
  assert.deepEqual([record.name, record.grams, record.kcal], ['Мой ланчбокс', 270, 393])
  assert.deepEqual(record.parts, box.parts)
  const day = toldDay('Утром овсянка, в обед мой ланчбокс', {
    ...{ goals: { dishes: [box] }, items: [], today, hour: 15 },
  })
  assert.deepEqual(
    day.rows.map(({ meal, name }) => [meal, name]),
    [
      ['Завтрак', 'Овсянка на воде'],
      ['Обед', 'Мой ланчбокс'],
    ],
  )
})

test('a pasted day gets the numbers of a dish that the other chat does not know', () => {
  const text = [
    '| Приём | Продукт | Граммы | Ккал | Белки | Жиры | Углеводы |',
    '|---|---|---|---|---|---|---|',
    '| Завтрак | Творог | 200 | 240 | 34 | 10 | 6 |',
    '| Обед | Ланчбокс мой | 135 | – | – | – | – |',
    '| Ужин | Кефир | 250 | 130 | 8 | 6 | 10 |',
  ].join('\n')
  const now = { today, hour: 21 }
  const read = readPasted(text, now)
  assert.deepEqual(read.lost, ['Ланчбокс мой'])
  assert.equal(withDishes(read), read)
  const day = withDishes(read, [box])
  assert.deepEqual(day.lost, [])
  assert.equal(day.rows.length, 3)
  const food = offered(day, [], now).find(({ name }) => name === 'Мой ланчбокс')
  assert.deepEqual([food.meal, food.grams, food.kcal, food.state], ['Обед', 135, 196.5, 'new'])
  const record = recordOf(food, today)
  assert.deepEqual(record.parts, [
    { id: 168878, grams: 75 },
    { id: 171477, grams: 60 },
  ])
  assert.equal('made' in record, false)

  // The calories of the text stay, what it does not say comes from the dish.
  const only = readPasted('Обед: мой ланчбокс 270 г — 400 ккал\nКофе 200 г — 5 ккал', now)
  const [row] = withDishes(only, [box]).rows
  assert.equal(row.kcal, 400)
  assert.ok(Math.abs(row.protein - (41 * 400) / 393) < 0.1)
})
