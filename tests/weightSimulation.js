// Run with node tests/weightSimulation.js. No private diary, clock or network.
import { shift } from '../src/day.js'
import { assessment } from '../src/weight.js'
import { pathToFileURL } from 'node:url'

const start = '2026-01-05'
export const scenarios = ['loss', 'gain', 'missing', 'illness', 'switch', 'pause']

export function simulate(kind, weeks, seed = 1) {
  // Spread adjacent seeds over the full 32-bit range before drawing expenditure.
  let state = Math.imul(seed, 0x9e3779b1) >>> 0
  const random = () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 2 ** 32
  const female = seed % 2 === 0
  const truth = (female ? 2200 : 2750) + 200 * (random() - 0.5)
  const items = []
  let mass = female ? 68 : 84
  for (let i = 0; i < weeks * 7; i++) {
    const date = shift(start, i)
    const illness = kind === 'illness' && i >= 14 && i < 21
    const gain = kind === 'gain' || (kind === 'switch' && i >= 28)
    const intake = Math.round(truth + (gain ? 200 : -350) + 300 * (random() - 0.5) - (illness ? 300 : 0))
    const noise = 0.6 * (random() - 0.5) + (random() < 0.09 ? 1 : 0) - (illness ? 1.3 : 0)
    if (kind === 'pause' && i >= 42) break
    if (kind !== 'missing' || i % 7 !== 3)
      items.push({ type: 'weight', date, kg: Math.round(10 * (mass + noise)) / 10 })
    const portions = kind === 'missing' ? [3, 1, 3, 3, 0, 3, 3][i % 7] : 3
    for (let j = 0; j < portions; j++) items.push({ type: 'meals', date, kcal: intake / 3 })
    // The simulator uses different tissue energy densities for loss and gain.
    mass += (intake - truth) / (gain ? 6800 : 7500)
  }
  const switched = kind === 'switch' && weeks > 4
  const gain = kind === 'gain' || switched
  const goals = {
    about: {
      sex: female ? 'f' : 'm',
      born: 1996,
      height: female ? 165 : 182,
      aim: gain ? 'gain' : 'lose',
    },
    perWeek: 3,
    weight: gain ? 90 : 60,
    pace: gain ? 0.25 : 0.5,
    kcal: Math.round(truth + (gain ? 200 : -350)),
    weightSince: switched ? shift(start, 28) : start,
  }
  const result = assessment(items, goals, shift(start, weeks * 7))
  return { ...result, truth, error: Math.abs(result.spend - truth) }
}

export function errors(kind) {
  return [2, 4, 8].map((weeks) =>
    Math.round(
      Array.from({ length: 60 }, (_, i) => simulate(kind, weeks, i + 1).error).reduce(
        (a, b) => a + b,
        0,
      ) / 60,
    ),
  )
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log('Mean absolute error in kcal/day, 60 diaries | 2 | 4 | 8 weeks')
  for (const kind of scenarios) console.log([kind, ...errors(kind)].join(' | '))
}
