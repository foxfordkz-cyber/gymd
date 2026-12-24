// How long one search of the shelf and one sentence take on this computer: node tools/searchSpeed.mjs
import { readFood } from '../src/foodText.js'
import { findFoods } from '../src/plateFoods.js'

const typed = 'к ко кол кола шо шоко кур курица жұ жұмыртқа pepsi кефир бу бал ет чипс'.split(' ')
const said = [
  'съела бургер, среднюю фри и колу 0,5',
  '2 яйца, хлеб с маслом и кофе с молоком',
  'палау мен шай іштім',
  'гречнивая каша с куринной грудкой и агурец',
]
function measure(name, list, run) {
  const times = []
  for (let i = 0; i < 30; i++)
    for (const text of list) {
      const start = performance.now()
      run(text)
      times.push(performance.now() - start)
    }
  const sorted = times.toSorted((a, b) => a - b)
  const at = (share) => sorted[Math.floor(sorted.length * share)].toFixed(2)
  console.log(`${name}: median ${at(0.5)} ms, 95 of 100 below ${at(0.95)} ms`)
}
measure('search', typed, findFoods)
measure('sentence', said, readFood)
