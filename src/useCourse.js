import { useMemo } from 'react'
import { onCourse, weekLog } from './course'
import { monday, recall, remember } from './day'

// The goals with the week of the plan that the person is in. The weeks are counted from the records of
// the whole year. Until they are here the last count of this phone goes on: without a network the plan
// must not fall back to its first week.
export function useCourse(goals, items, whole, today, owner) {
  const { course, ease } = goals
  const log = useMemo(() => {
    if (!course) return null
    const key = 'course-' + owner
    const mark = [course.since, course.week, course.weeks].join('/')
    const old = recall(key, null)
    if (whole) {
      const all = weekLog({ course, ease }, items, today)
      remember(key, { mark, log: all })
      return all
    }
    if (old?.mark !== mark || !old.log?.length) return weekLog({ course, ease }, items, today)
    const last = old.log.at(-1)
    return last.from >= monday(today)
      ? old.log
      : [...old.log.slice(0, -1), ...weekLog({ course, ease }, items, today, last)]
  }, [course, ease, items, whole, today, owner])
  return useMemo(() => (log ? onCourse(goals, log, today) : goals), [goals, log, today])
}
