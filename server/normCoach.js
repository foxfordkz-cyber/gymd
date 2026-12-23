import { assessment } from '../src/weight.js'
import { visibleGoals } from '../src/norms.js'
import { normFacts, readyAnswer } from '../src/normFacts.js'
import { currentDay, weightDiary } from './weight.js'

export async function explanation(db, owner) {
  const date = currentDay()
  const { items, goals } = await weightDiary(db, owner, date)
  const a = assessment(items, goals, date)
  const safe = visibleGoals(goals, a.last?.kg, date)
  const facts = normFacts(safe, a)
  return { facts, local: { mode: 'local', answer: readyAnswer(facts) } }
}

export function assemble(value, facts) {
  const remaining = new Set(Object.keys(facts))
  if (Object.keys(value).length !== 1 || !Array.isArray(value.lines)) throw Error()
  const answer = value.lines.map((line) => {
    if (
      Object.keys(line).length !== 2 ||
      !remaining.delete(line.key) ||
      !Number.isInteger(line.index) ||
      !facts[line.key][line.index]
    )
      throw Error()
    return facts[line.key][line.index]
  })
  if (remaining.size) throw Error()
  return { mode: 'claude', answer: answer.join('\n') }
}
