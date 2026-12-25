import assert from 'node:assert/strict'
import test from 'node:test'
import { keys, table } from '../src/foodTable.js'
import {
  advice,
  count,
  foodById,
  givers,
  nutrients,
  partsOf,
  reference,
  sources,
  state,
  usesFor,
  week,
} from '../src/micro.js'
import { facts } from '../src/microText.js'

const meal = (name, grams, kcal, protein, fat, carbs, date = '2026-12-24') => ({
  type: 'meals',
  date,
  name,
  grams,
  kcal,
  protein,
  fat,
  carbs,
})
const of = (key) => nutrients.find((n) => n.key === key)
const near = (a, b, by) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b} ± ${by}`)
const man = { sex: 'm', born: 2005 },
  woman = { sex: 'f', born: 2005 }

test('every food has all numbers in order, a missing one is null', () => {
  assert.equal(new Set(table.map(([id]) => id)).size, table.length)
  for (const [id, name, words, values] of table) {
    assert.equal(values.length, keys.length, name)
    assert.ok(
      values.every((v) => v === null || v >= 0),
      name,
    )
    assert.ok(id === 0 || values[0] !== null, name)
    assert.ok(new RegExp(words))
  }
})

test('800 g of curd stay below the upper level for calcium', () => {
  const { sum, unknown } = count([meal('Творог 5%', 800, 968, 136, 40, 24)])
  // 127 mg in 100 g.
  near(sum.ca, 1016, 1)
  assert.equal(unknown.length, 0)
  assert.equal(state(of('ca'), sum, reference(of('ca'), man, 2026)), 'enough')
  // 2300 g would be too much, and at 60 years the level is lower.
  const much = count([meal('Творог', 2300, 1863, 239, 52, 109)]).sum
  assert.equal(state(of('ca'), much, reference(of('ca'), man, 2026)), 'high')
})

test('norms follow sex and age, nothing is said without them', () => {
  const fe = (about) => reference(of('fe'), about, 2026)
  assert.deepEqual(fe(man), { aim: 8, most: 45 })
  assert.deepEqual(fe(woman), { aim: 18, most: 45 })
  assert.deepEqual(fe({ sex: 'f', born: 2010 }), { aim: 15, most: 45 })
  assert.deepEqual(reference(of('ca'), { sex: 'f', born: 1970 }, 2026), { aim: 1200, most: 2000 })
  for (const about of [undefined, {}, { sex: 'm' }, { born: 2005 }, { sex: 'm', born: 2016 }])
    assert.equal(fe(about), null)
  assert.equal(state(of('fe'), { fe: 1 }, null), null)
})

test('liver has too much retinol, carrots have none', () => {
  const a = (row) => {
    const { sum } = count([row])
    return state(of('a'), sum, reference(of('a'), man, 2026))
  }
  assert.equal(a(meal('Печень говяжья', 200, 382, 58, 10.5, 10)), 'high')
  assert.equal(a(meal('Морковь', 600, 246, 5.6, 1.4, 57)), 'enough')
  // Food never brings too much folate, magnesium or vitamin E: their levels are for supplements.
  for (const key of ['e', 'b9', 'mg', 'potassium']) assert.equal(of(key).most, undefined)
})

test('dry and cooked, one food in two words, and a dish by its macros', () => {
  const said = (...row) => partsOf(meal(...row)).parts.map((p) => [foodById(p.id).name, p.grams])
  assert.deepEqual(said('Гречка', 80, 277, 9.4, 2.2, 60), [['Гречка сухая', 80]])
  assert.deepEqual(said('Гречка', 200, 184, 6.8, 1.2, 40), [['Гречка варёная', 200]])
  assert.deepEqual(said('Куриное филе, сырое', 140, 168, 31.5, 3.7, 0), [['Куриное филе сырое', 140]])
  assert.deepEqual(said('Греческий йогурт', 180, 175, 16, 9, 7), [['Йогурт греческий', 180]])
  // The parts weigh as much as the portion, and more fat means more oil.
  const pilaf = (fat, kcal) => Object.fromEntries(said('Плов с говядиной', 350, kcal, 24.5, fat, 63))
  const usual = pilaf(28, 602)
  near(
    Object.values(usual).reduce((a, b) => a + b),
    350,
    3,
  )
  assert.ok(usual['Масло подсолнечное'] > (pilaf(14, 476)['Масло подсолнечное'] ?? 0))
  assert.ok(said('Суп куриный с лапшой', 350, 180, 14, 5, 20).some(([name]) => name === 'Вода'))
  assert.ok(said('Борщ со сметаной', 350, 230, 10, 12, 20).some(([name]) => name === 'Сметана'))
  // Two words of one food are not two foods.
  assert.deepEqual(said('Печень говяжья', 250, 478, 73, 13, 13), [['Печень говяжья', 250]])
  assert.deepEqual(said('Яйцо куриное', 100, 143, 12.6, 9.5, 0.7), [['Яйцо варёное', 100]])
  assert.deepEqual(said('Филе индейки', 150, 220, 45, 3, 0), [['Индейка', 150]])
  assert.deepEqual(said('Филе минтая', 200, 222, 47, 2.4, 0), [['Минтай', 200]])
  // Words that only begin like a food.
  for (const name of ['Сникерс', 'Медовик', 'Сокол', 'Сельдерей', 'Нутелла', ''])
    assert.equal(partsOf(meal(name, 100, 300, 5, 10, 40)), null, name)
})

test('the weight of a portion is not needed, a composition given by hand wins', () => {
  const eggs = partsOf(meal('Яйца', null, 143, 12.6, 9.5, 0.7))
  near(eggs.parts[0].grams, 100, 8)
  const own = { ...meal('Обед', null, 500, 30, 20, 50), parts: [{ id: 169097, grams: 200 }] }
  near(count([own]).sum.c, 106.4, 0.2)
  assert.equal(partsOf({ ...own, parts: [{ id: 1, grams: 50 }] }).parts.length, 0)
})

test('unknown meals are named and lower the share of what was counted', () => {
  const day = count([meal('Апельсин', 200, 94, 1.9, 0.2, 23.5), meal('Сникерс', 50, 282, 4, 12, 30)])
  assert.deepEqual(
    day.unknown.map((m) => m.name),
    ['Сникерс'],
  )
  near(day.share, 0.25, 0.001)
  assert.deepEqual(count([]).unknown, [])
})

test('a week is the mean of the days that are known', () => {
  const items = [
    meal('Апельсин', 200, 94, 1.9, 0.2, 23.5, '2026-12-24'),
    meal('Апельсин', 400, 188, 3.8, 0.4, 47, '2026-12-22'),
    meal('Сникерс', 50, 282, 4, 12, 30, '2026-12-21'),
    meal('Апельсин', 900, 423, 9, 1, 106, '2026-12-17'),
  ]
  const mean = week(items, '2026-12-24')
  assert.equal(mean.days, 2)
  near(mean.sum.c, 159.6, 0.5)
  assert.equal(week(items, '2026-12-10'), null)
})

test('advice names food that is ready to eat and never too much of anything', () => {
  for (const n of nutrients) {
    const ref = reference(n, man, 2026)
    for (const { name, grams, amount } of sources(n, ref)) {
      assert.ok(grams >= 30 && amount > 0)
      assert.doesNotMatch(name, /сух|сырое|Соль|Масло/)
    }
  }
  const names = sources(of('a'), reference(of('a'), man, 2026)).map((s) => s.name)
  assert.ok(!names.some((name) => name.startsWith('Печень')))
})

test('the advice closes gaps and stays under every upper level', () => {
  const day = count([
    meal('Гречка с курицей', 380, 560, 45, 14, 62),
    meal('Печень говяжья', 30, 57, 9, 1.6, 1.5),
  ])
  const add = advice(day.sum, man, 2026)
  assert.ok(add.length > 0 && add.length <= 3)
  assert.equal(new Set(add.map((f) => f.name)).size, add.length)
  for (const f of add) assert.doesNotMatch(f.name, /Печень|Соль|Сахар/)
  assert.deepEqual(advice(day.sum, {}, 2026), [])
  const first = givers(of('ca'), day.eaten)[0]
  assert.ok(first.name && first.amount > 0)
})

test('every nutrient has its text, and a text about too much when it has a level', () => {
  for (const n of nutrients) {
    assert.ok(facts[n.key].why, n.key)
    assert.equal(!!facts[n.key].much, !!n.most, n.key)
  }
})

test('the advice follows the goal of the person', () => {
  const day = count([meal('Гречка с курицей', 380, 560, 45, 14, 62)]).sum
  const kcal = (list) => list.reduce((all, f) => all + f.kcal, 0)
  const lose = { sex: 'f', born: 2005, aim: 'lose' },
    gain = { ...man, aim: 'gain' }
  // What is left of the calories is the limit while losing weight.
  const tight = advice(day, lose, 2026, { left: { kcal: 180, protein: 20 } })
  assert.ok(tight.length > 0 && kcal(tight) <= 180, JSON.stringify(tight))
  assert.ok(kcal(advice(day, lose, 2026, { left: { kcal: -300, protein: 0 } })) <= 100)
  // Building muscle needs the calories and the protein.
  const more = advice(day, gain, 2026, { left: { kcal: 1800, protein: 80 } })
  assert.ok(kcal(more) > kcal(tight))
  assert.ok(more.filter((f) => f.gives.includes('Белок')).length >= 2, JSON.stringify(more))
})

test('every nutrient has one place on the body, whatever the goal', () => {
  const all = nutrients.map((n) => n.key).sort()
  for (const aim of ['lose', 'keep', 'gain', undefined])
    assert.deepEqual(
      usesFor(aim)
        .flatMap((use) => use.keys)
        .sort(),
      all,
    )
  assert.equal(usesFor('gain')[0].id, 'muscle')
  assert.equal(usesFor('lose')[0].id, 'belly')
})
