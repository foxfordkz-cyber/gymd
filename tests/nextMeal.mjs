import test from 'node:test'
import assert from 'node:assert/strict'
import { count, nutrients, onPlate, reference } from '../src/micro.js'
import { FULL, nextMeal, suggest } from '../src/nextMeal.js'
import { mealOf, pieceOf, piecesOf } from '../src/plateFoods.js'

const year = 2026
// He builds muscle, she loses weight.
const he = { kcal: 2900, protein: 140, about: { sex: 'm', born: 2005, height: 180, aim: 'gain' } }
const she = { kcal: 1500, protein: 100, about: { sex: 'f', born: 2005, height: 165, aim: 'lose' } }
const eaten = (meal, name, kcal, protein, grams) => ({
  type: 'meals',
  date: '2026-12-24',
  meal,
  name,
  kcal,
  protein,
  fat: kcal / 30,
  carbs: kcal / 9,
  grams,
})
const days = [
  ['Завтрак', []],
  ['Обед', [eaten('Завтрак', 'Овсянка', 300, 12, 300)]],
  ['Ужин', [eaten('Завтрак', 'Овсянка', 300, 12, 300), eaten('Обед', 'Рис с курицей', 550, 40, 350)]],
  ['Перекус', [eaten('Завтрак', 'Овсянка', 300, 12, 300), eaten('Обед', 'Рис с курицей', 550, 40, 350)]],
]

test('the next meal takes its part of what is left', () => {
  const first = nextMeal('Завтрак', [])
  assert.equal(first.kind, 'Завтрак')
  assert.ok(Math.abs(first.share - 0.25) < 0.001)
  // The lunch is written down: a snack, and the dinner keeps its part.
  const { kind, share } = nextMeal('Обед', [{ meal: 'Обед' }])
  assert.equal(kind, 'Перекус')
  assert.ok(Math.abs(share - 0.25) < 0.001)
  // Late in the evening without a dinner it is still the dinner, after it a snack.
  assert.equal(nextMeal('Перекус', [{ meal: 'Обед' }]).kind, 'Ужин')
  assert.deepEqual(nextMeal('Перекус', [{ meal: 'Ужин' }]), { kind: 'Перекус', share: 1 })
})

test('both people get plates that fit their own day', () => {
  for (const goals of [he, she])
    for (const [meal, meals] of days) {
      const { left, wanted, ideas } = suggest({ meals, goals, meal, year })
      const who = goals.about.aim + ' ' + meal
      assert.ok(ideas.length >= 3, who)
      for (const idea of ideas) {
        assert.ok(idea.kcal <= left.kcal, who + ' ' + idea.name)
        // Who loses weight never gets a plate far above its part, who builds muscle not a tiny one.
        if (goals === she)
          assert.ok(idea.kcal < wanted * 1.1, `${who} ${idea.name} ${idea.kcal} ${wanted}`)
        else assert.ok(idea.kcal > wanted * 0.6, `${who} ${idea.name} ${idea.kcal} ${wanted}`)
        assert.ok(idea.protein >= 12, who + ' ' + idea.name)
        assert.equal(idea.kcal, mealOf(idea.parts).kcal)
      }
      assert.equal(new Set(ideas.map(({ name }) => name)).size, ideas.length, who)
    }
})

test('his dinner is larger than hers, hers has more protein for its calories', () => {
  const [meal, meals] = days[2]
  const best = (goals) => suggest({ meals, goals, meal, year }).ideas[0]
  assert.ok(best(he).kcal > best(she).kcal + 200)
  assert.ok(best(she).protein / best(she).kcal > best(he).protein / best(he).kcal)
})

test('nothing dry or raw, not the same meat again, known foods first', () => {
  const [meal, meals] = days[2]
  const { ideas } = suggest({ meals, goals: he, meal, year })
  for (const { parts } of ideas)
    for (const { id } of parts) assert.doesNotMatch(onPlate(id).name, /сух|сыр(?:ое|ой)$|Соль|Вода/)
  // Rice with chicken was the lunch.
  assert.ok(!ideas[0].parts.some(({ id }) => id === 169757 || id === 171477))
  const history = Array.from({ length: 6 }, (_, i) => ({
    ...eaten('Ужин', 'Лосось', 400, 40, 200),
    date: `2026-12-1${i}`,
    parts: [{ id: 175168, grams: 200 }],
  }))
  // The history also holds records without a name.
  const known = suggest({
    meals,
    history: [{ type: 'weight', date: '2026-12-20', kg: 70 }, ...history],
    goals: he,
    meal,
    year,
  })
  assert.ok(known.ideas.slice(0, 2).some(({ parts }) => parts.some(({ id }) => id === 175168)))
})

test('one plate does not cross an upper level by itself', () => {
  for (const goals of [he, she])
    for (const [meal, meals] of days)
      for (const idea of suggest({ meals, goals, meal, year }).ideas) {
        const { sum } = count([idea])
        for (const n of nutrients) {
          const most = reference(n, goals.about, year)?.most
          if (most) assert.ok(sum[n.of ?? n.key] <= most, `${idea.name}: ${n.name}`)
        }
      }
})

test('what is counted in pieces is offered in whole pieces', () => {
  let pieces = 0
  for (const goals of [he, she])
    for (const [meal, meals] of days)
      for (const idea of suggest({ meals, goals, meal, year }).ideas)
        for (const item of idea.parts)
          if (pieceOf(item.id)) {
            pieces++
            assert.ok(piecesOf(item), `${idea.name}: ${item.id} ${item.grams}`)
          }
  assert.ok(pieces > 20)
})

test('a full day or a day without a goal gets no plate', () => {
  const full = [eaten('Обед', 'Плов', 1500 - FULL + 1, 40, 500)]
  assert.equal(suggest({ meals: full, goals: she, meal: 'Ужин', year }), null)
  assert.equal(suggest({ meals: [], goals: {}, meal: 'Ужин', year }), null)
  // Without a body only the calories are known, that is enough for a plate.
  const plain = suggest({ meals: [], goals: { kcal: 2000 }, meal: 'Обед', year })
  assert.ok(plain.ideas.length >= 3)
  assert.deepEqual(plain.ideas[0].gives, [])
})
