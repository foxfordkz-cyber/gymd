import test from 'node:test'
import assert from 'node:assert/strict'
import { count, dishNames, foodById, onPlate, partsOf } from '../src/micro.js'
import { makeEntry, usualMeals } from '../src/nutrition.js'
import {
  MOST,
  findFoods,
  called,
  firstGrams,
  fromPlate,
  groupNames,
  mealOf,
  nameOf,
  offer,
  ownFoods,
  picture,
  pieceOf,
  piecesOf,
  putOn,
  shortName,
  stepOf,
  takeOff,
} from '../src/plateFoods.js'

const RICE = 169757,
  FILLET = 171477,
  EGG = 173424,
  OIL = 171025
const date = '2026-12-24'
const all = groupNames.flatMap((name) => offer(name))

test('every food of the shelf exists once, has a picture and a sensible first portion', () => {
  assert.equal(new Set(all).size, all.length)
  for (const id of all) {
    assert.ok(onPlate(id), String(id))
    assert.ok(firstGrams(id) >= 5 && firstGrams(id) <= 400, shortName(id))
    assert.ok(stepOf(id) <= firstGrams(id), shortName(id))
    assert.ok(shortName(id).length >= 3 && !/\d|,/.test(shortName(id)), shortName(id))
  }
  // Every food has a drawing of its own, nothing gets the common plate.
  const common = all.filter((id) => picture(id) === 'meal').map(shortName)
  assert.deepEqual(common, [])
  assert.equal(picture(170273), 'chocolate')
})

test('the calories of a food are those of the table for its grams', () => {
  const rice = foodById(RICE),
    fillet = foodById(FILLET)
  const made = mealOf([
    { id: RICE, grams: 200 },
    { id: FILLET, grams: '125' },
  ])
  assert.equal(made.grams, 325)
  assert.ok(Math.abs(made.kcal - (rice.kcal * 2 + fillet.kcal * 1.25)) < 0.1)
  assert.ok(Math.abs(made.protein - (rice.protein * 2 + fillet.protein * 1.25)) < 0.1)
  assert.deepEqual(mealOf([{ id: RICE, grams: '' }]).parts, [])
})

test('a ready dish is as heavy as real ones, never lighter by a third', () => {
  // The shares of a recipe give the whole dish.
  for (const { id, name } of dishNames) {
    const parts = partsOf({ name, parts: [{ id, grams: 1000 }] }).parts
    const grams = parts.reduce((sum, part) => sum + part.grams, 0)
    assert.ok(Math.abs(grams - 1000) < 1, `${name} ${grams}`)
  }
  // USDA FoodData Central, SR Legacy: omelet 172185, fried egg 173423.
  assert.ok(Math.abs(onPlate('omlet').kcal - 154) < 15)
  assert.ok(Math.abs(onPlate('glazunya').kcal - 196) < 15)
  // Dough with meat and fat is never as light as plain meat.
  for (const id of ['manty', 'pelmeni', 'samsa']) assert.ok(onPlate(id).kcal > 210, id)
})

test('a tap adds a piece, the minus takes it away and the last one leaves the plate', () => {
  let items = putOn(putOn([], EGG), EGG)
  assert.deepEqual(items, [{ id: EGG, grams: 100 }])
  assert.equal(pieceOf(EGG)[0], 50)
  items = takeOff(takeOff(items, EGG), EGG)
  assert.deepEqual(items, [])
  // 13.6 g of oil in a spoon does not turn into 27.200000000000003.
  assert.deepEqual(putOn(putOn([], OIL), OIL), [{ id: OIL, grams: 27.2 }])
  const full = all.reduce(putOn, [])
  assert.equal(full.length, MOST)
  assert.equal(putOn(full, full[0].id)[0].grams, firstGrams(full[0].id) + stepOf(full[0].id))
})

test('fruit and vegetables go by the piece, a measure keeps the name of the food', () => {
  const [banana, potato, bread] = [173944, 170440, 172684]
  assert.equal(called(putOn([], banana)[0]), '1\u00a0банан')
  assert.equal(called({ id: banana, grams: 236 }), '2\u00a0банана')
  assert.equal(called({ id: potato, grams: 835 }), '5\u00a0картофелин')
  // Half a banana has no word for it.
  assert.equal(called({ id: banana, grams: 60 }), 'Банан')
  assert.equal(called({ id: bread, grams: 64 }), 'Хлеб ржаной')
  assert.equal(piecesOf({ id: bread, grams: 64 }), '2\u00a0ломтика')
})

test('the name follows the foods and fits the field', () => {
  assert.equal(
    nameOf([RICE, FILLET, OIL].map((id) => ({ id, grams: 1 }))),
    'Рис, куриное филе, масло подсолнечное',
  )
  assert.ok(nameOf(all.map((id) => ({ id, grams: 1 }))).length <= 120)
  // The dry one keeps its word, its calories are three times higher.
  assert.equal(shortName(169756), 'Рис сухой')
})

test('the search knows beginnings of words, other names and Kazakh', () => {
  const names = (query) => findFoods(query).map(shortName)
  assert.equal(names('рис')[0], 'Рис')
  assert.equal(names('борщ')[0], 'Борщ')
  assert.ok(names('курица').includes('Куриное филе'))
  assert.ok(names('тауық').includes('Куриное филе'))
  assert.ok(names('жұмыртқа').includes('Яйцо'))
  // Meat, but not the end of "омлет".
  assert.ok(names('ет').includes('Говядина'))
  assert.ok(!names('ет').includes('Омлет'))
  assert.ok(!names('сыр').some((name) => name.startsWith('Яйцо')))
  assert.deepEqual(names('чурчхела'), [])
  assert.deepEqual(names('р'), [])
})

test('the foods of a meal are kept, halved with the portion and lead to its vitamins', () => {
  const made = mealOf([
    { id: 'plov', grams: 300 },
    { id: EGG, grams: 50 },
  ])
  const entry = makeEntry('meals', date, { ...made, name: 'Плов, яйцо', meal: 'Обед' })
  assert.deepEqual(entry.parts, [
    { id: 'plov', grams: 300 },
    { id: EGG, grams: 50 },
  ])
  const half = makeEntry('meals', date, { ...entry, originalGrams: 350, grams: '175' }, 350)
  assert.deepEqual(half.parts, [
    { id: 'plov', grams: 150 },
    { id: EGG, grams: 25 },
  ])
  assert.ok(Math.abs(half.kcal - entry.kcal / 2) < 0.1)
  const { eaten, unknown } = count([entry])
  assert.equal(unknown.length, 0)
  // The recipe of plov counts its rice dry.
  assert.equal(eaten.get(169756), 99)
  assert.equal(eaten.get(EGG), 50)
  // Meals of before stay exactly as they were.
  assert.equal(
    'parts' in makeEntry('meals', date, { name: 'Рис', meal: 'Обед', protein: 3, fat: 0, carbs: 28 }),
    false,
  )
})

test('a meal opens as a plate only while its numbers are those of its foods', () => {
  const entry = { name: 'Рис', ...mealOf([{ id: RICE, grams: 150 }]) }
  assert.equal(fromPlate(entry), true)
  assert.equal(fromPlate({ ...entry, kcal: 300 }), false)
  assert.equal(fromPlate({ ...entry, parts: undefined }), false)
  assert.equal(fromPlate({ ...entry, parts: [{ id: 'unknown', grams: 150 }] }), false)
  assert.equal(fromPlate(null), false)
})

test('a usual meal keeps its foods, own foods go by how often they are eaten', () => {
  const eaten = (day, items) => ({
    type: 'meals',
    date: day,
    meal: 'Обед',
    name: nameOf(items),
    ...mealOf(items),
  })
  const lunch = [
    { id: RICE, grams: 150 },
    { id: FILLET, grams: 150 },
  ]
  const history = [
    eaten('2026-12-23', lunch),
    eaten('2026-12-22', lunch),
    eaten('2026-12-21', [
      { id: EGG, grams: 100 },
      { id: RICE, grams: 100 },
    ]),
    // An older meal has only its name, and a dish of many foods is left out.
    {
      type: 'meals',
      date: '2026-12-20',
      name: 'Банан',
      kcal: 105,
      protein: 1,
      fat: 0,
      carbs: 27,
      grams: 118,
    },
    {
      type: 'meals',
      date: '2026-12-20',
      name: 'Борщ',
      kcal: 200,
      protein: 10,
      fat: 8,
      carbs: 20,
      grams: 350,
    },
  ]
  assert.deepEqual(usualMeals(history, date, 'Обед')[0].meal.parts, lunch)
  const own = ownFoods(history)
  assert.deepEqual(own.slice(0, 2), [RICE, FILLET])
  assert.deepEqual(own.slice(2).map(shortName).sort(), ['Банан', 'Яйцо'])
})
