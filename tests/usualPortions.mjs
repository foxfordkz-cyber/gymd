import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { dishNames, foodNames, onPlate } from '../src/micro.js'
import { called, firstGrams, pieceOf, piecesOf, putOn, rowOf } from '../src/plateFoods.js'
import { portionsPage } from '../tools/portions.mjs'
import { HEAVY, LINKS, sourceOf } from '../tools/portionSources.mjs'

const all = [...dishNames, ...foodNames].filter(({ id }) => id !== 0)
const kcal = (id) => rowOf({ id, grams: firstGrams(id) }).kcal

test('a usual portion of more than 650 kcal has a reason', () => {
  const heavy = all.filter(({ id }) => kcal(id) > 650).map(({ id }) => String(id))
  assert.deepEqual(heavy.sort(), Object.keys(HEAVY).sort())
  for (const { id, name } of all) assert.ok(kcal(id) <= 900, name)
})

test('what people count starts with whole pieces and grows by one', () => {
  for (const { id, name } of all) {
    const piece = pieceOf(id)
    if (!piece || [173410, 169640, 171009].includes(id)) continue
    assert.ok(Number.isInteger(Math.round((firstGrams(id) / piece[0]) * 1000) / 1000), name)
    const two = putOn(putOn([], id), id)[0].grams
    assert.ok(Math.abs(two - firstGrams(id) - piece[0]) < 0.06, name)
  }
  assert.equal(piecesOf({ id: 'manty', grams: 300 }), '5\u00a0мантов')
  assert.equal(piecesOf({ id: 'baursak', grams: 100 }), '4\u00a0баурсака')
  assert.equal(called({ id: 'pizza', grams: 214 }), 'Пицца')
})

test('grains and pasta are one portion, dry or cooked', () => {
  // The dry portion and the cooked one of the same food are about the same meal.
  for (const [dry, cooked] of [
    [170685, 170686],
    [169756, 169757],
    [168927, 168928],
    [169702, 168871],
    [172420, 172421],
    [173904, 173905],
  ]) {
    const share = kcal(dry) / kcal(cooked)
    assert.ok(share > 0.75 && share < 1.8, `${onPlate(dry).name} ${share}`)
  }
})

test('the page of portions is the one that the code has, and every source is named', () => {
  const page = readFileSync(new URL('../docs/portions.md', import.meta.url), 'utf8').replaceAll(
    '\r\n',
    '\n',
  )
  assert.equal(page, portionsPage())
  for (const { id, name } of all)
    for (const source of sourceOf(id)[1].split(', '))
      assert.ok(
        LINKS[source] || /^USDA \d{6}$/.test(source) || /^(?:оценка|никто)/.test(source),
        name + ' ' + source,
      )
})
