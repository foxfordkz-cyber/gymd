import test from 'node:test'
import assert from 'node:assert/strict'
import { shift } from '../src/day.js'
import { formula } from '../src/norms.js'
import { assessment, decide, onPlan } from '../src/weight.js'
import { normFacts, readyAnswer } from '../src/normFacts.js'

const start = '2027-01-04'
const gain = {
  about: { sex: 'm', born: 2005, height: 180, aim: 'gain' },
  kg: 72,
  weight: 80,
  pace: 0.25,
  spend: 2750,
}
const loss = {
  about: { sex: 'f', born: 2006, height: 165, aim: 'lose' },
  kg: 66,
  weight: 56,
  pace: 0.5,
  spend: 1750,
}
const wave = { ...loss, water: 1.5 }
const cycle = { ...wave, about: { ...loss.about, cycle: true } }
const seeds = [11, 77, 23, 41, 59, 83, 97, 101]
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length

// The same random stream and energy balance for every diary. Only the
// recorded calories are visible to the engine, even on explicitly complete days.
function run(p, seed) {
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const noise = () => Math.sqrt(-2 * Math.log(random())) * Math.cos(6.283 * random())
  let kg = p.kg
  let goals = {
    about: p.about,
    weight: p.weight,
    weightSince: start,
    pace: p.pace,
    perWeek: 3,
    foodDays: {},
  }
  goals.kcal = formula(goals, kg, start).kcal
  const items = [],
    weeks = []
  for (let week = 0; week < 20; week++) {
    const before = kg
    for (let j = 0; j < 7; j++) {
      const d = 7 * week + j,
        date = shift(start, d)
      const sick = p.illness && week === 2
      const logged = goals.kcal + noise() * 150 - (sick ? 300 : 0)
      const eaten = logged + (p.unlogged ?? 0)
      kg += (eaten - (p.spend + 22 * (kg - p.kg))) / 7700
      const water = (p.water ?? 0) * Math.max(0, Math.sin((((d % 28) - 14) / 14) * 3.1416))
      const scale = kg + water + noise() * 0.4 - (sick ? 1.3 : 0)
      if (!p.missing || j !== 3) items.push({ type: 'weight', date, kg: Math.round(scale * 10) / 10 })
      if (p.missing && j === 1) continue
      if (p.unlogged) goals.foodDays[date] = true
      for (const meal of ['Завтрак', 'Обед', 'Ужин'])
        items.push({ type: 'meals', date, meal, kcal: logged / 3 })
    }
    const today = shift(start, (week + 1) * 7)
    const a = assessment(items, goals, today)
    const { proposal, end } = a
    const step = proposal ? proposal.kcal - goals.kcal : 0
    if (proposal) {
      assert.ok(proposal.kcal >= a.n.rest && Math.abs(step) <= 150)
      goals = { ...goals, ...decide(items, goals, today, { end, kcal: proposal.kcal, accept: true }) }
    }
    weeks.push({ step, kcal: goals.kcal, rate: (kg - before) * 1000, a, goals })
  }
  return weeks
}

function trial(name, p) {
  const runs = seeds.map((s) => run(p, s))
  const average = (get) => Math.round(mean(runs.map(get)))
  const rate = (from, to) => average((w) => mean(w.slice(from, to).map((v) => v.rate)))
  const movement = (from, to) =>
    average((w) => w.slice(from, to).reduce((sum, v) => sum + Math.abs(v.step), 0))
  const earlySteps = movement(0, 4)
  const lateSteps = movement(10, 20)
  console.log(name, rate(0, 4), rate(4, 10), rate(10, 20), earlySteps, lateSteps)
  return { runs, middle: rate(4, 10), late: rate(10, 20), earlySteps, lateSteps }
}

test('gain learns either sign of formula error without chasing a correct starting norm', () => {
  const high = trial('gain +360', gain)
  const low = trial('gain -240', { ...gain, spend: 2150 })
  const control = trial('gain noise', { ...gain, spend: 2390 })
  assert.ok(high.middle >= 125 && high.middle <= 230)
  assert.ok(high.earlySteps > 240)
  assert.ok(control.earlySteps < 100)
  for (const t of [high, low, control]) assert.ok(Math.abs(t.late - 180) < 45)
  assert.ok(control.lateSteps < 100)
  for (const w of high.runs) assert.equal(w[0].step, 0)
})

for (const [name, p] of [
  ['plain', loss],
  ['water', wave],
  ['cycle', cycle],
])
  test(name + ' near rest shows feasible pace without repeated cuts or water rebounds', () => {
    const t = trial(name, p)
    assert.ok(t.late < -170 && t.late > -310)
    assert.ok(t.lateSteps < 80)
    for (const w of t.runs) {
      // Six weeks hold the same days of two months twice, before that nothing is offered.
      if (p.about.cycle) assert.ok(w.slice(0, 5).every((v) => v.step === 0))
      assert.ok(w.every((v) => !v.a.checkFood))
      const floor = w.slice(10).find((v) => v.a.limited && !v.a.rapid)
      assert.ok(floor)
      assert.ok(floor.a.feasible < 0 && floor.a.feasible > -0.33)
      assert.match(readyAnswer(normFacts(floor.goals, floor.a)), /шаг|прогул/)
    }
  })

test('a 200 kcal omission with complete marks prompts a check instead of further cuts', () => {
  for (const p of [cycle, wave, loss]) {
    const t = trial('missing 200 ' + (p === cycle ? 'cycle' : p === wave ? 'water' : 'plain'), {
      ...p,
      unlogged: 200,
    })
    for (const w of t.runs) {
      const flagged = w.slice(8).find((v) => v.a.checkFood && !v.a.rapid)
      assert.ok(flagged)
      assert.ok(flagged.step >= 0)
      assert.ok(w.every((v) => !v.a.checkFood || v.step >= 0))
      const note = readyAnswer(normFacts(flagged.goals, flagged.a))
      for (const word of ['масло', 'напитки', 'соусы', 'кусоч']) assert.ok(note.includes(word))
    }
  }
})

test('missing diary days and a week of illness do not spoil later learning', () => {
  for (const p of [gain, loss])
    for (const kind of ['missing', 'illness']) {
      const t = trial(p.about.aim + ' ' + kind, { ...p, [kind]: true })
      assert.ok(Math.abs(t.late - (p === gain ? 180 : -240)) < 65)
      if (kind === 'illness')
        for (const w of t.runs) {
          if (w[2].a.rapid) assert.equal(w[2].step, 0)
        }
    }
})

test('the plan of today starts at the first weight and stops at the goal', () => {
  const start = { date: '2027-01-04', kg: 72 }
  const gain = { weight: 80, pace: 0.25, about: { aim: 'gain' } }
  assert.equal(onPlan(start, gain, '2027-01-10'), null)
  assert.equal(onPlan(start, gain, '2027-01-11'), 72.2)
  assert.equal(onPlan(start, gain, '2027-06-01'), 75.9)
  assert.equal(onPlan(start, { ...gain, weight: 73 }, '2027-06-01'), 73)
  const lose = { weight: 58, pace: 0.5, about: { aim: 'lose' } }
  assert.equal(onPlan({ ...start, kg: 66 }, lose, '2027-02-01'), 64.7)
  assert.equal(onPlan({ ...start, kg: 66 }, lose, '2027-12-01'), 58)
  // No pace, no goal, no weight yet, or a goal on the other side of the start.
  assert.equal(onPlan(start, { ...gain, pace: 0 }, '2027-02-01'), null)
  assert.equal(onPlan(start, { ...gain, weight: null }, '2027-02-01'), null)
  assert.equal(onPlan(null, gain, '2027-02-01'), null)
  assert.equal(onPlan(start, { ...gain, weight: 70 }, '2027-02-01'), null)
})
