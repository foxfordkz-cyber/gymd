// What a plan by weeks says about itself, in short Russian sentences.
import { stepsIn } from './course.js'
import { changesIn } from './coursePlan.js'
import { num } from './day.js'
import { longest, span } from './guideSteps.js'
import { partAmount } from './parts.js'
import { amount } from './schedule.js'

const comma = (n) => String(n).replace('.', ',')
const was = (old) => (old ? ` (было ${old})` : '')
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

function newIn({ before, lift, steps, gone, rest }) {
  if (rest) return 'Неделя отдыха'
  if (gone) return `Уходит: ${gone.name}`
  if (steps) return `Шаги: ${num(steps[1])}${was(steps[0] && num(steps[0]))}`
  if (!before) return `${lift.name}: ${lift.part ? partAmount(lift) || 'новое' : amount(lift)}`
  if (!lift.part) return `${lift.name}: ${amount(lift)}${was(amount(before))}`
  const parts = []
  if (lift.minutes !== before.minutes && lift.minutes && before.minutes)
    parts.push(`${comma(lift.minutes)} мин${was(comma(before.minutes))}`)
  if (lift.stages && before.stages) {
    const [now, old] = [longest(lift.stages), longest(before.stages)]
    if (now.up && !same(now.up, old.up)) parts.push(`наклон ${span(now.up)} %`)
    if (now.kmh && !same(now.kmh, old.kmh)) parts.push(`скорость ${span(now.kmh)} км/ч`)
  }
  if (!parts.length)
    parts.push(partAmount(lift) !== partAmount(before) ? partAmount(lift) : 'немного иначе')
  return `${lift.name}: ${parts.join(', ')}`
}
const allOf = (course, n) => [...new Set(changesIn(course, n).map(newIn))]
// Every week that brings something else than the one before: [{ week, lines }].
export const everyWeek = (course) =>
  Array.from({ length: course.weeks }, (_, i) => ({ week: i + 1, lines: allOf(course, i + 1) })).filter(
    ({ lines }) => lines.length,
  )
// What a week changes: two short lines at the most, none when it is the same as the one before.
export function newsOf(course, n) {
  const list = allOf(course, n)
  return list.length > 2 ? [...list.slice(0, 2), `И ещё ${list.length - 2}`] : list
}
export const REASONS = {
  missed: 'Сделано меньше половины тренировок, поэтому неделя идёт ещё раз',
  pain: 'Была боль, поэтому нагрузка пока не растёт',
  light: 'Из-за лёгкой недели нагрузка пока не растёт',
}
export const stepsLine = (course, n) => {
  const count = stepsIn(course, n)
  return count ? num(count) + ' шагов в день' : null
}
