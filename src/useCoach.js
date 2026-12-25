import { useMemo, useState } from 'react'
import { recall, remember } from './day'
import { useCoachRules } from './later'
import { mealDraft, mealNow } from './nutrition'
import { takeBack, undoable } from './undo'

// What the button of a step does. `hands` are the functions of the page. The answer is what `takeBack`
// needs, for the steps that can be taken back.
async function follow(step, today, goals, hands, choice) {
  const { kind } = step
  if (kind === 'week') {
    await hands.saveWeek(step.week)
    return { kind, week: goals.week, since: goals.weekSince, now: step.week }
  }
  if (kind === 'norm') {
    await hands.saveGoals({ decision: step.decision })
    return { kind }
  }
  if (kind === 'ease') {
    await hands.saveGoals({ ease: step.ease })
    return { kind }
  }
  if (kind === 'habit') {
    const habit = { ...step.habit, id: crypto.randomUUID(), since: today }
    await hands.saveGoals({ habits: [...hands.habits, habit] })
    return { kind, id: habit.id }
  }
  if (kind === 'tasks') {
    for (const task of step.tasks)
      await hands.write({ type: 'tasks', done: false, ...task }, null, crypto.randomUUID())
    return
  }
  if (kind === 'ask') return hands.feel({ date: step.date, missed: choice })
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
export const AT_ONCE = ['week', 'norm', 'habit', 'tasks', 'ease']
// These cannot wait for the next week.
const NOW = ['fast', 'pain', 'tired']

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
  const back = undoable(kept?.undo, goals, today)
  const same =
    kept?.start === start && !NOW.includes(fresh.topic) && (back || kept.undo?.kind !== 'ease')
  const answer = same ? kept : fresh
  const save = (next) => {
    keep(next)
    if (id) remember('coach-' + id, next)
  }
  async function act(choice) {
    lock(true)
    err('')
    try {
      const undo = await follow(answer.step, today, goals, hands, choice)
      if (!AT_ONCE.includes(answer.step.kind)) return
      const { week, decision, ease, ...step } = answer.step
      save({ ...answer, step: { ...step, over: true }, ...(undo && { undo }) })
    } catch (e) {
      err(e.message)
    } finally {
      lock(false)
    }
  }
  const undo =
    same && back
      ? async () => {
          await takeBack(kept.undo, goals, today, hands)
          save(null)
        }
      : null
  return { answer, act, undo, busy, error, items, goals }
}
