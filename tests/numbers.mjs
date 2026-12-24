// The numbers people follow, checked against values worked out by hand before the code was run. All
// people are invented. The rules and their sources: docs/numbers.md.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import * as coaching from '../src/coach.js'
import { shift } from '../src/day.js'
import { changeGoals } from '../src/goalChanges.js'
import { nutrients as micro, reference } from '../src/micro.js'
import * as norms from '../src/norms.js'
import { assessment, onPlan } from '../src/weight.js'
import { receipt } from '../src/products.js'
import { targets } from '../src/lifting.js'

const { formula, norm, visibleGoals } = norms
const { coach, SLEEP, STEPS, YOUNG_SLEEP } = coaching
const person = (sex, age, height, kg, aim, pace, trainings) => ({
  ...{ sex, age, height, kg, aim, pace, trainings },
})

// Rest: 10 × kg + 6.25 × cm − 5 × age, + 5 or − 161. Kept: × 1.2, 1.375, 1.55 or 1.725, to tens.
// Norm: + 1100 kcal for every kg a week, to tens. Protein 1.8 and fat 0.9 g a kg, to fives.
const people = [
  // 1136.5 × 1.375 = 1562.7. 45 × 0.25 % = 0.1125 kg, + 123.75.
  ['small, 18, gains', person('f', 18, 150, 45, 'gain', 0.25, 3), 1137, 1560, 1680, 80, 40, 250],
  // 976.5 × 1.2 = 1171.8. Even 1200 is more than she spends, so nothing is taken away.
  ['small, 60, loses', person('f', 60, 150, 50, 'lose', 0.5, 0), 977, 1170, 1170, 90, 45, 100],
  // 1039 × 1.375 = 1428.6. − 302.5 gives 1130, the least is 1200.
  ['small, 60, trains', person('f', 60, 152, 55, 'lose', 0.5, 3), 1039, 1430, 1200, 100, 50, 90],
  // 2233.75 × 1.725 = 3853.2. + 121. The weight at BMI 25 is 95.06 kg.
  ['large, 18, gains', person('m', 18, 195, 110, 'gain', 0.1, 6), 2234, 3850, 3970, 170, 85, 630],
  // 2161.25 × 1.2 = 2593.5. − 1001 gives 1590, below the energy at rest.
  ['large, 60, loses', person('m', 60, 185, 130, 'lose', 0.7, 0), 2162, 2590, 2162, 155, 75, 215],
  // 1285 × 1.2 = 1542. − 446.6 gives 1090, the least is 1500.
  ['small man, 60, loses', person('m', 60, 160, 58, 'lose', 0.7, 0), 1285, 1540, 1500, 105, 50, 160],
  ['22, gains', person('m', 22, 180, 72, 'gain', 0.25, 3), 1740, 2390, 2590, 130, 65, 370],
  ['21, loses', person('f', 21, 165, 66, 'lose', 0.5, 3), 1426, 1960, 1600, 120, 60, 145],
  ['40, keeps', person('f', 40, 170, 65, 'keep', 0, 2), 1352, 1860, 1860, 115, 60, 215],
  // 2133.3. − 693 gives 1440, below the energy at rest.
  ['35, a fast goal', person('f', 35, 158, 90, 'lose', 0.7, 3), 1552, 2130, 1552, 110, 55, 155],
  // 1330.75 × 1.725 = 2295.5, + 122.9. 40 g of fat are 14.9 % of the energy, the least is 15 %.
  ['light, trains daily', person('m', 18, 155, 44.7, 'gain', 0.25, 6), 1331, 2300, 2420, 80, 45, 425],
  // BMI 17.3: no deficit, whatever the goal says.
  ['too light, wants less', person('f', 25, 170, 50, 'lose', 0.5, 3), 1277, 1760, 1760, 90, 45, 250],
]

test('the norm of twelve people is the one worked out by hand', () => {
  for (const [name, who, rest, keep, kcal, protein, fat, carbs] of people) {
    const n = norm(who)
    assert.deepEqual(
      [n.rest, n.keep, n.kcal, n.protein, n.fat, n.carbs],
      [rest, keep, kcal, protein, fat, carbs],
      name,
    )
  }
})

test('no norm under 18 years and none from missing data', () => {
  assert.deepEqual(norm(person('m', 17, 175, 60, 'gain', 0.25, 3)), { reason: 'young' })
  for (const key of ['sex', 'age', 'height', 'kg'])
    assert.deepEqual(norm({ ...people[0][1], [key]: null }), { reason: 'empty' }, key)
})

test('fat never falls under 15 % of the energy', () => {
  for (const height of [150, 165, 180, 195])
    for (const bmi of [18.6, 21, 25, 32])
      for (const trainings of [0, 3, 7])
        for (const aim of ['lose', 'keep', 'gain']) {
          const n = norm(person('m', 18, height, bmi * (height / 100) ** 2, aim, undefined, trainings))
          assert.ok(n.fat * 9 >= n.kcal * 0.15, JSON.stringify(n))
        }
})

test('losing weight never asks for less than 1200 and 1500 kcal, unless the person spends less', () => {
  for (const sex of ['f', 'm'])
    for (const age of [18, 40, 60, 80])
      for (const height of [145, 160, 175, 195])
        for (const bmi of [18.6, 22, 27, 35])
          for (const trainings of [0, 3, 6])
            for (const pace of [0.25, 0.5, 0.7]) {
              const n = norm(
                person(sex, age, height, bmi * (height / 100) ** 2, 'lose', pace, trainings),
              )
              const least = Math.min(n.keep, sex === 'f' ? 1200 : 1500)
              assert.ok(n.kcal >= least && n.kcal >= n.rest, JSON.stringify([sex, age, height, bmi, n]))
            }
})

const today = '2027-03-01'
const old = {
  about: { sex: 'f', born: 1967, height: 152, aim: 'lose' },
  ...{ weight: 48, pace: 0.5, perWeek: 3, weightSince: shift(today, -28) },
}

test('a norm saved below the minimum is shown at the minimum, a typed one is refused', () => {
  // 1130 kcal was the norm of this person before.
  assert.equal(visibleGoals({ ...old, kcal: 1130, protein: 100 }, 55, today).kcal, 1200)
  const patch = { kcal: 1100 }
  assert.throws(
    () =>
      changeGoals(old, { ...old, ...patch }, patch, [{ type: 'weight', date: today, kg: 55 }], today),
    /слишком низкая/,
  )
  // Who keeps the weight with less than that is left alone.
  const keeper = { about: { ...old.about, aim: 'keep' }, perWeek: 3, kcal: 1150 }
  assert.equal(visibleGoals(keeper, 55, today).kcal, 1150)
  // Far below the energy at rest nothing is shown, as before.
  assert.equal(visibleGoals({ ...old, kcal: 800 }, 55, today).kcal, null)
})

test('a pace that the norm cannot give is not promised', () => {
  // (2162 − 2590) / 1100 and (1552 − 2130) / 1100 instead of 910 and 630 g a week.
  assert.deepEqual([norm(people[4][1]).limited, norm(people[4][1]).rate], [true, -0.39])
  assert.deepEqual([norm(people[9][1]).limited, norm(people[9][1]).rate], [true, -0.53])
  // Nothing is taken away, so there is no loss and no date.
  assert.equal(norm(people[1][1]).rate, 0)
  assert.equal(norms.daysAt(50, 45, 0), null)
  assert.equal(norm(people[7][1]).limited, false)
  // 30 kg at 0.39 kg a week are 538.5 days, the pace of 0.7 % would name day 262.
  assert.equal(norms.daysAt(130, 100, -0.39), 539)
  // The weight of the next mornings moves the minimum by some kcal, the date must not come back.
  const goals = { ...old, about: { ...old.about, born: 1992, height: 158 }, weight: 70, pace: 0.7 }
  for (const kg of [90, 89.6, 89])
    assert.equal(
      assessment([{ type: 'weight', date: today, kg }], { ...goals, kcal: 1552 }, today).limited,
      true,
      String(kg),
    )
})

test('the way to a goal at a steady share of the weight', () => {
  // 7 × ln(80 / 72) / ln(1.0025) = 295.4 and 7 × ln(56 / 66) / ln(0.995) = 229.4.
  assert.equal(norms.daysTo(72, 80, 'gain', 0.25), 296)
  assert.equal(norms.daysTo(66, 56, 'lose', 0.5), 230)
  // 72 × 1.0025 ^ 4 = 72.72.
  const goals = { weight: 80, pace: 0.25, about: { aim: 'gain' } }
  assert.equal(onPlan({ date: '2027-02-01', kg: 72 }, goals, today), 72.7)
})

test('an unhealthy goal is refused', () => {
  const items = [{ type: 'weight', date: today, kg: 55 }]
  const set = (weight, pace) => {
    const patch = { weight, pace }
    return () => changeGoals(old, { ...old, ...patch }, patch, items, today)
  }
  // 18.5 × 1.52² = 42.7.
  assert.throws(set(42, 0.5), /18,5/)
  assert.throws(set(48, 1), /темп/)
  assert.equal(set(43, 0.25)().weight, 43)
})

// A diary with the same food and weight every day.
const diary = (days, kcal, weight, but = {}) =>
  Array.from({ length: days }, (_, i) => days - i).flatMap((ago) => {
    const date = shift(today, -ago)
    if (but[ago] === null) return []
    return [
      { type: 'weight', date, kg: but[ago] ?? weight(days - ago) },
      ...['Завтрак', 'Обед', 'Ужин'].map((meal) => ({ type: 'meals', date, meal, kcal: kcal / 3 })),
    ]
  })
const grower = {
  about: { sex: 'm', born: 2005, height: 180, aim: 'gain' },
  ...{ weight: 80, pace: 0.25, perWeek: 3, kcal: 2590, protein: 130, fat: 65, carbs: 370 },
}

test('the spending comes from the food and the trend of the weight', () => {
  const since = shift(today, -14)
  const goals = { ...grower, weightSince: since }
  // 2590 eaten, the weight stands. Two weeks count for (14 / 28) ^ 1.5 = 35.4 %:
  // 2390 + 200 × 0.354 = 2461. + 0.18 kg × 1100 = 2659.
  const a = assessment(
    diary(14, 2590, () => 72),
    goals,
    today,
  )
  assert.deepEqual([a.spend, a.rate, a.proposal.kcal], [2461, 0, 2660])
  // One weight typed as 27 instead of 72 changes neither the spending nor the pace.
  const typo = assessment(
    diary(14, 2590, () => 72, { 5: 27 }),
    goals,
    today,
  )
  assert.deepEqual([typo.spend, typo.rate, typo.proposal.kcal], [2461, 0, 2660])
  // Typed as 172 this morning: no norm for a body of 172 kg and no new norm until it is corrected.
  const wrong = [...diary(14, 2590, () => 72), { type: 'weight', date: today, kg: 172 }]
  assert.equal(visibleGoals(goals, 172, today).kcal, null)
  assert.equal(assessment(wrong, goals, today).proposal, undefined)
  // 66 kg going down by 0.33 kg a week on 1600 kcal for four weeks: 1600 + 0.33 × 1100 = 1963.
  const loser = {
    about: { sex: 'f', born: 2006, height: 165, aim: 'lose' },
    ...{ weight: 56, pace: 0.5, perWeek: 3, kcal: 1600, weightSince: shift(today, -28) },
  }
  const b = assessment(
    diary(28, 1600, (day) => 66 - (0.33 * day) / 7),
    loser,
    today,
  )
  assert.equal(b.spend, 1963)
  assert.equal(b.rate.toFixed(2), '-0.33')
  assert.equal(b.proposal, undefined)
})

test('a week without entries starts the count again', () => {
  const gap = Object.fromEntries([8, 9, 10, 11, 12, 13, 14].map((ago) => [ago, null]))
  const goals = { ...grower, weightSince: shift(today, -28) }
  const a = assessment(
    diary(28, 2590, () => 72, gap),
    goals,
    today,
  )
  assert.deepEqual([a.spend, a.trust, a.proposal], [2390, undefined, undefined])
  assert.deepEqual([a.needFood, a.needWeight], [5, 3])
})

test('steps and trainings add no calories of their own', () => {
  const goals = { ...grower, weightSince: shift(today, -14) }
  const items = diary(14, 2590, () => 72)
  const walked = Array.from({ length: 14 }, (_, i) => ({
    ...{ type: 'steps', date: shift(today, -i - 1), count: 20000 },
  }))
  assert.equal(
    assessment([...items, ...walked], goals, today).spend,
    assessment(items, goals, today).spend,
  )
  assert.equal(formula({ ...goals, steps: 20000 }, 72, today).kcal, formula(goals, 72, today).kcal)
})

test('iron after 50 falls only when the cycle is over', () => {
  const iron = micro.find((n) => n.key === 'fe')
  const at = (born, cycle) => reference(iron, { sex: 'f', born, ...(cycle && { cycle }) }, 2027).aim
  assert.deepEqual([at(1987), at(1974), at(1974, true)], [18, 8, 18])
  // Nobody else gets another norm from the setting.
  assert.equal(reference(iron, { sex: 'm', born: 1974, cycle: true }, 2027).aim, 8)
  const calcium = micro.find((n) => n.key === 'ca')
  assert.equal(reference(calcium, { sex: 'f', born: 1974, cycle: true }, 2027).aim, 1200)
})

test('sleep: 8 hours under 18, 7 for adults', () => {
  const monday = '2027-02-22'
  const nights = Array.from({ length: 7 }, (_, i) => ({
    ...{ type: 'sleep', date: shift(monday, i), hours: 7.2 },
  }))
  const trainings = [0, 2, 4].map((i) => ({
    ...{ type: 'workouts', date: shift(monday, i), name: 'Отжимания', sets: 4, reps: 12, kg: 0 },
  }))
  const sleepOf = (born) => {
    const goals = { about: { sex: 'm', born, height: 175, aim: 'keep' }, perWeek: 3 }
    return coach([...nights, ...trainings], goals, monday, today).signs.find((s) => s.id === 'sleep')
  }
  assert.deepEqual([sleepOf(2011).note, sleepOf(2011).low], ['за ночь, нужно 8', true])
  assert.deepEqual([sleepOf(1995).note, sleepOf(1995).low], ['за ночь, нужно 7', false])
})

test('money of a week and the next repetitions', () => {
  const dates = Array.from({ length: 7 }, (_, i) => shift(today, i))
  const bought = [1200, 1800].map((price, i) => ({
    ...{ type: 'meals', date: dates[i], name: 'Обед ' + i, price, protein: 30 },
  }))
  // 15 000 − 3000 = 12 000 for the five days after Tuesday. 3000 for 60 g are 5000 for 100 g of protein.
  const bill = receipt(bought, { dates, today: dates[1], budget: 15000 })
  assert.deepEqual([bill.sum, bill.left, bill.perDay, bill.proteinPrice], [3000, 12000, 2400, 5000])
  const row = (date, name, reps) => ({ type: 'workouts', date, name, sets: 1, reps, kg: 0 })
  const next = (name, ...reps) =>
    targets(
      reps.map((n, i) => row(shift(today, i - 9), name, n)),
      today,
      name,
      1,
    )[0].suggestion.reps
  // Twice the same: one more repetition or five more seconds. Once is not enough.
  assert.deepEqual([next('Отжимания', 12, 12), next('Отжимания', 10, 12)], [13, 12])
  assert.deepEqual([next('Планка', 40, 40), next('Планка', 35, 40)], [45, 40])
})

test('docs/numbers.md says what the code does', () => {
  const doc = readFileSync(new URL('../docs/numbers.md', import.meta.url), 'utf8')
  const rows = doc
    .split('\n')
    .filter((line) => line.startsWith('|'))
    .map((line) =>
      line
        .split('|')
        .slice(1, -1)
        .map((cell) => cell.trim()),
    )
  const ru = (n) => String(n).replace('.', ',')
  const list = (values) => values?.map(ru).join(' / ') ?? '—'
  for (const n of micro) {
    const row = rows.find(([name]) => name === `${n.name}, ${n.unit}`)
    assert.ok(row, n.name)
    assert.deepEqual(row.slice(1, 4), [list(n.m), list(n.f), list(n.most)], n.name)
  }
  const says = (what, value) => {
    const row = rows.find(([name]) => name === what)
    assert.ok(row, what)
    assert.ok(row[1].includes(value), `${what}: ${row[1]} has no ${value}`)
  }
  const { ACTIVITY, PROTEIN, FAT, LEAST, LEAST_FAT, paces, energyPerWeekKg, minimumWeight } = norms
  says('Поддержание', [...new Set(ACTIVITY)].map(ru).join(' / '))
  says('Темп снижения', paces.lose.map(ru).join(' / ') + '%')
  says('Темп набора', paces.gain.map(ru).join(' / ') + '%')
  says('Энергия килограмма', `${Math.round(energyPerWeekKg * 7)} ккал`)
  says('Наименьшая норма', `${LEAST.f} ккал для женщин и ${LEAST.m} для мужчин`)
  says('Белки', ru(PROTEIN) + ' г на кг')
  says('Жиры', ru(FAT) + ' г на кг')
  says('Жиры', `не меньше ${LEAST_FAT * 100}% энергии`)
  says('Наименьший вес цели', 'ИМТ ' + ru(minimumWeight(100)))
  const shape = readFileSync(new URL('../src/Shape.jsx', import.meta.url), 'utf8')
  says('Вода', /goals\.water \|\| (\d+)/.exec(shape)[1] + ' мл')
  says('Шаги', String(STEPS))
  says('Сон', `${SLEEP} часов, до 18 лет ${YOUNG_SLEEP}`)
})
