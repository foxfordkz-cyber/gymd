import { useMemo, useState } from 'react'
import { recall, remember } from './day'
import { useCoachRules } from './later'
import { mealDraft, mealNow } from './nutrition'

// What the button of a step does. `hands` are the functions of the page.
async function follow(step, today, hands) {
  const { kind } = step
  if (kind === 'week') return hands.saveWeek(step.week)
  if (kind === 'norm') return hands.saveGoals({ decision: step.decision })
  if (kind === 'habit') {
    const habit = { ...step.habit, id: crypto.randomUUID(), since: today }
    return hands.saveGoals({ habits: [...hands.habits, habit] })
  }
  if (kind === 'tasks') {
    for (const task of step.tasks)
      await hands.write({ type: 'tasks', done: false, ...task }, null, crypto.randomUUID())
    return
  }
  if (kind === 'about') return hands.aim()
  if (kind === 'plan') return hands.open('maker')
  if (kind === 'train' && step.date === today) return hands.train(step.day)
  hands.pick(step.date ?? today)
  if (kind === 'train') return hands.go('day')
  if (kind === 'plate') return hands.go('food')
  if (kind === 'eat') return hands.build()
  if (kind === 'weigh') return hands.record('weight')
  hands.edit('meals', { ...mealDraft(step.meal), meal: mealNow() })
}
// These are done with the tap itself. The answer then stays as it was until the next week, otherwise a
// new step would follow every tap.
export const AT_ONCE = ['week', 'norm', 'habit', 'tasks']

// The answer for the last full week. `on` is false while nobody looks at it or records are missing.
export function useCoach({ on, items, goals, today, id, hands }) {
  const rules = useCoachRules(on)
  const start = rules?.coachWeek(today, new Date().getHours())
  const [kept, keep] = useState(() => (id ? recall('coach-' + id, null) : null))
  const [busy, lock] = useState(false)
  const [error, err] = useState('')
  const fresh = useMemo(
    () => (on && rules ? rules.coach(items, goals, start, today) : null),
    [on, rules, items, goals, start, today],
  )
  // Not known yet. Null means that there is nothing to say.
  if (rules === undefined) return undefined
  if (!fresh) return null
  const same = kept?.start === start && fresh.topic !== 'fast'
  const answer = same ? kept : fresh
  async function act() {
    lock(true)
    err('')
    try {
      await follow(answer.step, today, hands)
      if (!AT_ONCE.includes(answer.step.kind)) return
      const { week, decision, ...step } = answer.step
      const next = { ...answer, step: { ...step, over: true } }
      keep(next)
      if (id) remember('coach-' + id, next)
    } catch (e) {
      err(e.message)
    } finally {
      lock(false)
    }
  }
  return { answer, act, busy, error, items, goals }
}
