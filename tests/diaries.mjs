import test from 'node:test'
import assert from 'node:assert/strict'
import { days, monday, total } from '../src/day.js'
import { suggest } from '../src/nextMeal.js'
import { mealOf, nameOf, piecesOf, fromPlate, rowOf, putOn, takeOff } from '../src/plateFoods.js'
import { makeEntry, mealDraft } from '../src/nutrition.js'
import { receipt, portion } from '../src/products.js'
import { advice, count, nutrients, givers, week, reference } from '../src/micro.js'
import { withWeights } from '../src/gear.js'
import { weekOf } from '../src/sharedWeek.js'
import { askWeek, readWeek, spread, weekFrom } from '../src/weekText.js'
import { assign, suggest as routine, repsBySet, plannedOn } from '../src/schedule.js'

const date = '2027-01-01'
const dates = days(monday(date), 7)
const about = { sex: 'f', born: 2000, aim: 'lose' }
function random(seed) {
  return (max) => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) % max
}
const food = (name, kcal, protein = 0) => ({ type: 'meals', name, date, kcal, protein, meal: 'Ужин' })

test('remaining calories bound every proposal even near 120', () => {
  const pick = random(234)
  let seen = 0
  for (let i = 0; i < 160; i++) {
    const left = [5, -10, 120, 3000, 120 + pick(380)][i % 5]
    const goals = { kcal: 3000, ...(i % 2 && { protein: 130, about }) }
    const meals = [food('Рис', 3000 - left, pick(180))]
    const result = suggest({ goals, meals, meal: ['Обед', 'Завтрак', 'Ужин'][i % 3], year: 2027 })
    if (left < 120) assert.equal(result, null)
    for (const idea of result?.ideas ?? []) {
      seen++
      assert.ok(idea.kcal <= left, idea.name + ' ' + idea.kcal + ' > ' + left)
      assert.doesNotMatch(idea.name, /undefined|NaN|Infinity/)
      for (const key of ['grams', 'kcal', 'fat', 'carbs', 'protein'])
        assert.ok(Number.isFinite(idea[key]) && idea[key] >= 0)
    }
  }
  assert.ok(seen > 50)
})

test('another snack is not the same plate twice', () => {
  for (let left = 120; left <= 400; left += 10) {
    const { ideas } = suggest({
      goals: { kcal: 2000, protein: 120 },
      meals: [food('Ужин', 2000 - left, 80)],
      meal: 'Перекус',
      year: 2027,
    })
    assert.equal(
      new Set(ideas.map((i) => JSON.stringify(i.parts))).size,
      ideas.length,
      JSON.stringify(ideas.map((i) => i.name)),
    )
  }
})

test('pieces require a whole item, including spoons and teens', () => {
  for (const [grams, expected] of [
    [49, ''],
    [50, '1 яйцо'],
    [550, '11 яиц'],
    [600, '12 яиц'],
    [1050, '21 яйцо'],
    [1100, '22 яйца'],
  ])
    assert.equal(piecesOf({ id: 173424, grams }).replaceAll('\u00a0', ' '), expected)
  assert.equal(piecesOf({ id: 171025, grams: 40.8 }), '3\u00a0ст. ложки')
})

test('a zeroed ingredient disappears from the automatic name', () => {
  const items = [
    { id: 173424, grams: 50 },
    { id: 173944, grams: '' },
    { id: 171025, grams: '0' },
  ]
  assert.equal(nameOf(items), 'Яйцо')
})

test('reopening a manual protein correction cannot overwrite it with the table', () => {
  const entry = { name: 'Яйцо', ...mealOf([{ id: 173424, grams: 100 }]) }
  const changed = makeEntry('meals', date, { ...entry, protein: 18, originalGrams: 100 }, 100)
  assert.equal(fromPlate(changed), false)
})

test('two portion edits preserve the exact total weight of the ingredients', () => {
  const pick = random(325)
  for (let i = 0; i < 500; i++) {
    let entry = {
      name: 'Мой обед',
      ...mealOf([173424, 171025, 169757].map((id) => ({ id, grams: 1 + pick(120) }))),
    }
    for (const grams of [1 + pick(300), 1 + pick(300)]) {
      entry = makeEntry(
        'meals',
        date,
        { ...mealDraft(entry), originalGrams: entry.grams, grams },
        entry.grams,
      )
      assert.equal(total(entry.parts, 'grams'), grams)
      assert.ok(entry.parts.every((part) => part.grams > 0))
    }
  }
})

test('the smallest valid manual serving never sends an empty parts array', () => {
  const entry = { name: 'Яйцо', ...mealOf([{ id: 173424, grams: 100 }]) }
  const tiny = makeEntry('meals', date, { ...entry, grams: '0,01', originalGrams: 100 }, 100)
  assert.ok(!tiny.parts || tiny.parts.length > 0)
})

test('a price with tenths survives reopening and scaling a serving', () => {
  const entry = { ...food('Рис', 100), carbs: 25, fat: 0, price: 100.4, grams: 100, originalGrams: 100 }
  assert.equal(makeEntry('meals', date, entry, 100).price, 100.4)
  assert.equal(makeEntry('meals', date, { ...entry, grams: 50 }, 100).price, 50.2)
})

test('a pack split between portions still costs the same', () => {
  const pack = { name: 'Сыр', grams: 100, price: 100.5, protein: 20, fat: 10, carbs: 0 }
  assert.equal(portion(pack, 2).price * 10, pack.price)
})

test('exactly spending the budget takes the last coin, even across New Year', () => {
  const items = Array.from({ length: 10 }, (_, i) => ({
    ...food('Яйцо', 80, 6),
    date: dates[i % 7],
    price: 100.1,
  }))
  items.push({ ...food('Вне недели', 100), date: '2027-01-04', price: 1000 })
  const r = receipt(items, { dates, today: date, budget: 1001 })
  assert.deepEqual([r.sum, r.left, r.lines[0].price, r.coins, r.ahead], [1001, 0, 1001, 10, 2])
})

test('vitamin A from carrots counts towards intake, only retinol counts towards the limit', () => {
  const day = count([mealOf([{ id: 170393, grams: 100 }])])
  const a = nutrients.find((n) => n.key === 'a')
  assert.equal(givers(a, day.eaten)[0]?.amount, day.sum.a)
})

test('advice fits the actual calorie remainder when losing weight', () => {
  const sum = count([food('Рис', 160)]).sum
  for (const kcal of [5, 0, -10]) {
    const add = advice(sum, about, 2027, { left: { kcal } })
    assert.ok(total(add, 'kcal') <= Math.max(0, kcal), JSON.stringify(add))
  }
})

test('a small addition cannot push a day above an upper level', () => {
  for (const n of nutrients) {
    const most = reference(n, about, 2027)?.most
    if (!most) continue
    const key = n.of ?? n.key
    const sum = { ...count([]).sum, [key]: most - 0.001 }
    const add = advice(sum, about, 2027)
    const extra = count(add).sum[key]
    assert.ok(sum[key] + extra <= most, n.key + ' + ' + extra)
  }
})

test('unfinished loaded sets do not turn a bodyweight diary into a barbell', () => {
  const items = [
    {
      type: 'workouts',
      date,
      name: 'Отжимания',
      setsData: [
        { kg: 0, reps: 10, done: true },
        { kg: 15, reps: 5, done: false },
      ],
    },
  ]
  assert.equal(withWeights({}, items, date), false)
})

test('one training request never invents a second weekday or missing macros', () => {
  const prompt = askWeek({
    goals: { kcal: 2000, protein: 90 },
    items: [],
    date,
    days: [5],
    place: 'home',
    wish: '',
  })
  assert.doesNotMatch(prompt, /undefined|null|NaN|Infinity/)
})

test('the example copied for Saturday asks for Saturday alone', () => {
  const prompt = askWeek({ goals: {}, items: [], date, days: [5], place: 'home', wish: '' })
  assert.match(prompt, /Суббота:/)
  assert.doesNotMatch(prompt, /Вторник:|Четверг:/)
})

test('a comma ladder reaches the second and third sets', () => {
  const lift = readWeek('Вт: Дома\nОтжимания 12,10,8').days[0].lifts[0]
  assert.deepEqual(repsBySet(lift), [12, 10, 8])
})
test('a Saturday of warm-up and cardio without a heading remains a training', () => {
  const result = readWeek('Суббота\nРазминка 10 минут\nКардио 20 минут')
  assert.equal(result.days.length, 1)
  assert.deepEqual(
    result.days[0].lifts.map((l) => [l.part, l.minutes]),
    [
      ['warm', 10],
      ['cardio', 20],
    ],
  )
})
test('weekends override every day in either order', () => {
  const lines = ['Каждый день: Кор\nПланка 3x40 сек', 'Выходные: Ноги\nПриседания 3x10']
  for (const order of [lines, [...lines].reverse()]) {
    const plan = readWeek(order.join('\n'))
    const goals = weekFrom({}, { ...plan, days: spread(plan.days, {}) }, false, dates[0])
    assert.deepEqual(
      dates.map((d) => plannedOn(goals, d)?.name),
      ['Кор', 'Кор', 'Кор', 'Кор', 'Кор', 'Ноги', 'Ноги'],
    )
  }
})
test('each day accepts a single timed exercise as well as explicit sets', () => {
  const plan = readWeek('Каждый день: Планка 40 секунд')
  assert.equal(plan.days.length, 1)
  assert.deepEqual(plan.days[0].days, [0, 1, 2, 3, 4, 5, 6])
  assert.deepEqual(plan.days[0].lifts, [{ name: 'Планка', sets: 1, reps: 40, sec: true }])
})
test('random subsets of the week survive a round trip across New Year', () => {
  const pick = random(514)
  for (let i = 0; i < 200; i++) {
    const mask = 1 + pick(127)
    const names = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].filter((_, d) => mask & (1 << d))
    const plan = readWeek(names.join(', ') + ': Дома\nРазминка 5 минут\nОтжимания 3x10\nКардио 20 минут')
    const goals = weekFrom({}, { ...plan, days: spread(plan.days, {}) }, false, dates[0])
    assert.equal(goals.perWeek, names.length)
    for (const [i, d] of dates.entries())
      assert.equal(plannedOn(goals, d)?.lifts.length, mask & (1 << i) ? 3 : undefined)
  }
})

test('the built-in Tuesday Thursday Saturday home plan needs no weights', () => {
  const week = assign(routine('home', 3), [1, 3, 5])
  assert.equal(withWeights({ week }, [], date), false)
})
test('an explicit bodyweight squat overrides the catalogue barbell', () => {
  assert.equal(withWeights({ week: [{ lifts: [{ name: 'Приседания без веса' }] }] }, [], date), false)
})

test('a large calorie remainder never exceeds the largest breakfast or snack', () => {
  for (const [meal, meals, max] of [
    ['Завтрак', [], 700],
    ['Перекус', [food('Рис', 400)], 400],
  ]) {
    const result = suggest({ goals: { kcal: 3400, protein: 130 }, meal, meals, year: 2027 })
    assert.ok(result.ideas.length)
    for (const idea of result.ideas) assert.ok(idea.kcal <= max, meal + ' ' + idea.kcal)
  }
})

test('a repeated old training leaves space for a new undated one', () => {
  const plan = readWeek('День 1: Верх\nОтжимания 3x10\nДень 2: Ноги\nПриседания 3x8')
  const rows = spread(plan.days, { week: Array(7).fill({ name: 'Верх', lifts: [] }) })
  assert.deepEqual(
    rows.map((r) => r.days.length),
    [6, 1],
  )
})

test('random plates agree with their parts, even after a removal', () => {
  const pick = random(4403)
  for (let i = 0; i < 1000; i++) {
    let parts = []
    for (let j = 0; j < 12; j++) {
      const id = [173424, 171025, 169757, 170393, 173944, 'plov'][pick(6)]
      parts = (pick(7) < 2 ? takeOff : putOn)(parts, id)
    }
    const made = mealOf(parts)
    assert.equal(made.grams, total(parts, 'grams'))
    for (const key of ['kcal', 'protein', 'fat', 'carbs']) {
      assert.ok(Number.isFinite(made[key]) && made[key] >= 0)
      assert.ok(Math.abs(made[key] - total(parts.map(rowOf), key)) <= 0.050001)
    }
  }
})
test('sparse weeks, no profile and one empty diary at New Year', () => {
  assert.deepEqual(dates, [
    '2026-12-28',
    '2026-12-29',
    '2026-12-30',
    '2026-12-31',
    '2027-01-01',
    '2027-01-02',
    '2027-01-03',
  ])
  const snack = { ...food('Морковь', 41), parts: [{ id: 170393, grams: 100 }] }
  const seven = week(
    [
      snack,
      { ...snack, date: dates[0] },
      { ...snack, date: '2026-12-27' },
      { ...food('Хачапури', 400), date: dates[2] },
    ],
    dates[6],
  )
  assert.equal(seven.days, 2)
  assert.equal(seven.sum.a, 835)
  for (const profile of [undefined, {}, { sex: 'm' }, { born: 1990 }])
    for (const n of nutrients) assert.equal(reference(n, profile, 2027), null)
  const run = { type: 'workouts', name: 'Бег', minutes: 30, date }
  assert.equal(weekOf([run, run, { ...run, date: dates[0] }, { ...run, date: dates[6] }], date).count, 2)
  assert.equal(weekOf([], date).count, 0)
  assert.equal(receipt([snack], { dates, today: date, budget: 0 }).coins, 0)
})
test('random prices spend the last coin exactly once, including a week with no budget', () => {
  const pick = random(56)
  for (let i = 0; i < 500; i++) {
    const items = Array.from({ length: 1 + pick(40) }, () => ({
      ...food('Продукт ' + pick(10), 150, 12),
      date: dates[pick(7)],
      price: pick(9999) / 10,
    }))
    const sum = items.reduce((a, e) => a + Math.round(e.price * 10), 0) / 10
    for (const budget of [0, sum, sum + 0.1, sum - 0.1]) {
      const r = receipt(items, { dates, today: date, budget })
      assert.equal(r.sum, sum)
      assert.equal(total([...r.lines, ...(r.more ? [r.more] : [])], 'price'), sum)
      assert.equal(r.coins, budget === 0 ? 0 : budget > sum ? 9 : 10)
    }
  }
})

test('a snack already logged today is not offered again', () => {
  const parts = [{ id: 172182, grams: 150 }]
  const meal = { ...food('Творог', 121.5), ...mealOf(parts) }
  const result = suggest({
    goals: { kcal: 2000 },
    meals: [meal, { ...food('Плов', 1748.5), meal: 'Обед' }],
    meal: 'Перекус',
    year: 2027,
  })
  assert.ok(result.ideas.length)
  for (const idea of result.ideas) assert.notDeepEqual(idea.parts, parts)
})
test('the price of a full week is exact even with large pack prices', () => {
  const meals = Array.from({ length: 30 }, () => ({ ...food('Обед', 400), price: 9999.9 }))
  const r = receipt(meals, { dates, today: date, budget: 299997 })
  assert.deepEqual([r.sum, r.left, r.lines[0].price, r.coins], [299997, 0, 299997, 10])
})
test('the seven day mean includes a day with exactly seventy percent recognised', () => {
  const known = { ...food('Рис', 70), parts: [{ id: 169757, grams: 55 }] }
  const unknown = Array.from({ length: 300 }, () => food('Хачапури', 0.1))
  assert.equal(week([known, ...unknown], date)?.days, 1)
})

test('a long receipt still spends all ten coins', () => {
  const meals = Array.from({ length: 100 }, () => ({ ...food('Ужин', 300), price: 5000.1 }))
  const r = receipt(meals, { dates, today: date, budget: 500010 })
  assert.deepEqual([r.sum, r.left, r.coins], [500010, 0, 10])
})
test('a borderline day is not excluded by accumulated decimal error', () => {
  const known = { ...food('Рис', 12.6), parts: [{ id: 169757, grams: 10 }] }
  const unknown = Array.from({ length: 54 }, () => food('Хачапури', 0.1))
  assert.equal(week([known, ...unknown], date)?.days, 1)
})
