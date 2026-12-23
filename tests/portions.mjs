import test from 'node:test'
import assert from 'node:assert/strict'
import { mealDraft, mealTotals } from '../src/nutrition.js'
import { total, num } from '../src/day.js'
import cases from './portions.json' with { type: 'json' }
// Synthetic per-serving and per-100g examples with independent Python Decimal gold values.
for (const [name, servings, expected] of cases) {
  test('portion totals: ' + name, () => {
    // The product requires positive grams when scaling. Zero-quantity examples
    // from the general reference are rejection tests under this stricter contract.
    if (servings.some((s) => s.grams === '0')) {
      assert.throws(() => mealTotals(servings[0], servings[0].basis), /Вес порции/)
      return
    }
    const results = servings.map(({ basis, servingOverride, ...label }) => {
      const scaled = mealTotals(label, basis)
      if (servingOverride == null) return scaled
      // A manual override on the whole serving uses the per-portion form.
      return mealTotals({ ...scaled, kcal: servingOverride })
    })
    const actual = [
      Math.round(total(results, 'kcal')),
      ...['protein', 'fat', 'carbs'].map((k) =>
        Number(num(total(results, k)).replace(/\s/g, '').replace(',', '.')),
      ),
    ]
    assert.deepEqual(actual, expected)
  })
}

test('calories follow a corrected macro unless they came from a label', () => {
  const omelette = { protein: 12.5, fat: 10, carbs: 2.5 }
  const corrected = (kcal) => mealTotals({ ...mealDraft({ ...omelette, kcal }), protein: 20 }).kcal
  assert.equal(corrected(150), 180)
  assert.equal(corrected(163), 163)
  // Without a correction nothing changes.
  assert.equal(mealTotals(mealDraft({ ...omelette, kcal: 150 })).kcal, 150)
})
