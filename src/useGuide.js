import { useState } from 'react'
import { recall, remember } from './day'
import { useUntil } from './Rest'
import { beginSteps, done, jump, pause, resume, settle, viewOf } from './guideSteps'

const KEY = 'guide-timer'

// The steps that run now, kept on the phone like the timer of a warm-up. `plan` tells two trainings with
// the same name apart: after a change of the plan the old place means nothing.
export function useGuide(name, date, steps) {
  const plan = name + '/' + date + '/' + JSON.stringify(steps)
  const [saved, set] = useState(() => {
    const old = recall(KEY, null)
    return old?.plan === plan ? old.state : null
  })
  const put = (state) => {
    remember(KEY, state && { plan, state })
    set(state)
  }
  // The hook that waits needs the next moment first, and gives the time that everything is shown at.
  const early = saved && viewOf(steps, settle(steps, saved, Date.now()), Date.now())
  const now = useUntil(early?.rings)
  const state = saved && settle(steps, saved, now)
  const act = (change) => () => put(change(settle(steps, saved, Date.now()), Date.now()))
  return {
    on: !!state,
    at: state?.at ?? 0,
    ...(state && viewOf(steps, state, now)),
    begin: () => put(beginSteps(steps, Date.now())),
    pause: act(pause),
    resume: act(resume),
    done: act((s, at) => done(steps, s, at)),
    skip: act((s, at) => jump(steps, s, 1, at)),
    back: act((s, at) => jump(steps, s, -1, at)),
    stop: () => put(null),
  }
}
