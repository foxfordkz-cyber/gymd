import assert from 'node:assert/strict'
import test from 'node:test'
import { count, dishNames, foodById, foodNames, onPlate, partsOf } from '../src/micro.js'
import { firstGrams, mealOf, rowOf } from '../src/plateFoods.js'

// What was measured in markets of Almaty: calories, protein, fat and carbohydrates in 100 g. Albuquerque
// et al., 2022, Int J Public Health, doi 10.3389/ijph.2022.1604558, table 2, from the usual servings.
const MEASURED = {
  plov: [202, 5.7, 7, 29],
  lagman: [133, 5.7, 3.4, 20],
  samsa: [309, 8.4, 12, 42],
  baursak: [360, 7, 13.3, 53],
  bliny: [226, 6.5, 5.7, 35.3],
  doner: [219, 8.8, 9.2, 25.3],
  kurt: [316, 25.8, 10, 30.3],
  zhent: [500, 4.5, 24.3, 65.8],
  lepeshka: [310, 9.2, 4.5, 58.5],
  cheburek: [332, 7.7, 14.8, 41.8],
  belyash: [271, 6.8, 9.1, 40.4],
  pirozhok: [281, 5.6, 10.8, 40.4],
  shashlyk: [327, 18.6, 24.9, 7.2],
}
const usual = (name, sums) => partsOf({ ...sums, name })?.parts ?? []

test('dishes of Kazakhstan are close to what was measured in Almaty', () => {
  const wrong = []
  for (const [id, [kcal, ...macros]] of Object.entries(MEASURED)) {
    const dish = onPlate(id)
    if (Math.abs(dish.kcal / kcal - 1) > 0.1) wrong.push(`${id}: ${dish.kcal} kcal, not ${kcal}`)
    for (const [i, key] of ['protein', 'fat', 'carbs'].entries())
      if (Math.abs(dish[key] - macros[i]) > 5.5)
        wrong.push(`${id}: ${dish[key]} ${key}, not ${macros[i]}`)
  }
  assert.deepEqual(wrong, [])
})

test('the recipe of every dish adds up to the whole dish', () => {
  for (const { id, name } of dishNames) {
    const { parts } = partsOf({ parts: [{ id, grams: 1000 }] })
    const sum = parts.reduce((all, { grams }) => all + grams, 0)
    assert.ok(Math.abs(sum - 1000) < 1, `${name}: ${sum}`)
    for (const part of parts) assert.ok(part.id === 0 || foodById(part.id), `${name}: ${part.id}`)
  }
})

test('kurt gives a lot of calcium and of salt', () => {
  const kurt = count([mealOf([{ id: 'kurt', grams: 100 }])]).sum
  assert.ok(kurt.ca > 600 && kurt.ca < 900, String(kurt.ca))
  assert.ok(kurt.na > 3000 && kurt.na < 4000, String(kurt.na))
})

test('a name is counted as the food that it names, not as one that shares a word with it', () => {
  const cases = {
    'Оливковое масло': 171413,
    'Куриная печень': 171061,
    'Куриное бедро': 172388,
    'Апельсиновый сок': 169098,
    'Картофель фри': 170698,
    'Солёные огурцы': 168558,
    'Молочный шоколад': 167587,
    'Сухое молоко': 170876,
  }
  for (const [name, id] of Object.entries(cases)) {
    const { parts, ...sums } = mealOf([{ id, grams: 100 }])
    assert.deepEqual(
      usual(name, sums).map((part) => part.id),
      [id],
      name,
    )
  }
})

test('a puree of fruit and a bake of potatoes are not the dishes of the shelf', () => {
  const apple = usual('Яблочное пюре', { grams: 100, kcal: 52, protein: 0.3, fat: 0.2, carbs: 14 })
  assert.ok(!apple.some(({ id }) => id === 170440 || id === 173410))
  const bake = usual('Картофельная запеканка', { grams: 200, kcal: 220, protein: 6, fat: 8, carbs: 30 })
  assert.ok(!bake.some(({ id }) => id === 172182))
})

// One portion of a food is no more than a large plate. Only a doner is more, it is weighed whole.
test('the first weight of a food is one portion that people eat', () => {
  const kcal = (id) => rowOf({ id, grams: firstGrams(id) }).kcal
  assert.equal(firstGrams(170698), 117)
  assert.ok(kcal(170698) > 340 && kcal(170698) < 390, 'fries')
  assert.ok(kcal(171177) < 420, 'instant noodles')
  // 940 kcal are left: a burger and medium fries fit.
  const burger = dishNames.find(({ name }) => name === 'Бургер').id
  assert.ok(kcal(burger) + kcal(170698) < 940)
  const big = [...dishNames, ...foodNames].filter(({ id }) => id && kcal(id) > 650).map(({ id }) => id)
  // Both have a reason in tools/portionSources.mjs: a whole doner, five manty as every café serves them.
  assert.deepEqual(big, ['manty', 'doner'])
})
