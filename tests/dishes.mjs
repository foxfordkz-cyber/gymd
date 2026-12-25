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

// Sodium in the usual serving, mg, and the grams of the serving: table 4 of the same paper.
test('the salt of dishes is what was measured in Almaty', () => {
  const SODIUM = {
    plov: [2084, 406],
    lagman: [2248, 524],
    samsa: [475, 96],
    baursak: [292, 63],
    doner: [1707, 385],
    cheburek: [642, 124],
    belyash: [458, 119],
    pirozhok: [437, 123],
    shashlyk: [644, 96],
  }
  for (const [id, [na, grams]] of Object.entries(SODIUM)) {
    const got = count([mealOf([{ id, grams }])]).sum.na
    assert.ok(Math.abs(got / na - 1) < 0.1, `${id}: ${got} mg, not ${na}`)
  }
})

test('a dish that is leaner than its recipe is not filled up with salt', () => {
  const salt = (parts) => parts.find(({ id }) => id === 173468)?.grams ?? 0
  const soup = usual('Куриный суп', { grams: 350, kcal: 100, protein: 9, fat: 2, carbs: 11 })
  assert.ok(soup.length > 2 && salt(soup) < 3, String(salt(soup)))
  const meat = usual('Шашлык', { grams: 150, kcal: 300, protein: 30, fat: 19, carbs: 2 })
  assert.ok(meat.length > 2 && salt(meat) < 3, String(salt(meat)))
})

// Bishkek: 430 g of manty have 968 kcal, 38.9 g of protein, 51.4 g of fat and 87.5 g of carbohydrates.
// Food Sci Nutr, 2020, doi 10.1002/fsn3.1753, table 2.
test('manty are fatter than pelmeni', () => {
  const manty = mealOf([{ id: 'manty', grams: 430 }])
  assert.ok(Math.abs(manty.kcal / 968 - 1) < 0.1, String(manty.kcal))
  for (const [key, grams] of Object.entries({ protein: 38.9, fat: 51.4, carbs: 87.5 }))
    assert.ok(Math.abs(manty[key] - grams) < 0.055 * 430, `${key}: ${manty[key]}`)
})

// With 45 % of liver these 250 g had 10 600 mcg of retinol, the upper level is 3000.
test('kuyrdak is not half liver', () => {
  const { retinol } = count([mealOf([{ id: 'kuyrdak', grams: 250 }])]).sum
  assert.ok(retinol > 1500 && retinol < 3500, String(retinol))
})

test('every food of the table agrees with itself', () => {
  for (const { id, name, ...of } of foodNames.map(({ id }) => foodById(id))) {
    const { kcal, protein, fat, carbs, fiber } = of
    assert.ok(protein + fat + carbs <= 101, `${name}: more than 100 g`)
    assert.ok((fiber ?? 0) <= carbs + 0.1, `${name}: more fibre than carbohydrates`)
    assert.ok((of.retinol ?? 0) <= (of.a ?? 0) + 1, `${name}: more retinol than vitamin A`)
    // 4 kcal in a gram of protein and carbohydrates, 9 of fat, 2 of fibre.
    const sum = 4 * protein + 9 * fat + 4 * carbs - 2 * (fiber ?? 0)
    assert.ok(Math.abs(sum - kcal) < Math.max(15, 0.1 * kcal), `${name}: ${kcal} kcal, not ${sum}`)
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

// One portion of a food is no more than a large plate. Only what cafés serve larger is more.
test('the first weight of a food is one portion that people eat', () => {
  const kcal = (id) => rowOf({ id, grams: firstGrams(id) }).kcal
  assert.equal(firstGrams(170698), 117)
  assert.ok(kcal(170698) > 340 && kcal(170698) < 390, 'fries')
  assert.ok(kcal(171177) < 420, 'instant noodles')
  // 940 kcal are left: a burger and medium fries fit.
  const burger = dishNames.find(({ name }) => name === 'Бургер').id
  assert.ok(kcal(burger) + kcal(170698) < 940)
  const big = [...dishNames, ...foodNames].filter(({ id }) => id && kcal(id) > 650).map(({ id }) => id)
  // Each has a reason in tools/portionSources.mjs: a whole doner, five manty and a plate of kuyrdak as cafés
  // serve them.
  assert.deepEqual(big, ['kuyrdak', 'manty', 'doner'])
})
