import React from 'react'
import { days, fmt } from './day'
import { between } from './deadline'
import { Person } from './Scenes'

const LEFT = 34
const RIGHT = 306
const MID = 104
const limit = (n) => Math.min(1, Math.max(0, n))

// A post with a board: a day on the way that is not the goal.
const Post = () => (
  <>
    <path d="M0 0v-27" stroke="#5c3a1c" strokeWidth="3" strokeLinecap="round" />
    <path d="M-9-31h15l6 6-6 6H-9z" fill="#1d4c9f" />
  </>
)

// The planned way as a road: down for a loss, up for a gain, level for keeping. `change` is the way in
// kilograms, `far` the day at the right edge, `place` and `due` are parts of the way: where the person
// stands and where the plan has this day. `early` is a day before the goal.
export default function WayRoad({ from, to, far = to, change, place = 0, due = null, early = null }) {
  const all = Math.max(1, between(from, far))
  const x = (date) => LEFT + limit(between(from, date) / all) * (RIGHT - LEFT)
  // The flag of a near day still leaves room for the person.
  const end = Math.max(LEFT + 64, x(to))
  const lean = 34 * Math.tanh(change / 6)
  const y = (at) => {
    const part = limit((at - LEFT) / (end - LEFT))
    return MID + lean - 2 * lean * part * part * (3 - 2 * part)
  }
  const line = (a, b) => {
    const list = []
    for (let at = a; at < b; at += 6) list.push(at)
    return [...list, b].map((at) => `${at.toFixed(1)} ${y(at).toFixed(1)}`).join('L')
  }
  const on = (part) => LEFT + limit(part) * (end - LEFT)
  const put = (at) => `translate(${at.toFixed(1)} ${y(at).toFixed(1)})`
  const road = 'M' + line(-10, 360)
  const me = on(place)
  // Not more than six names of months under the road.
  const firsts = days(from, all + 1).filter((date) => date.endsWith('-01'))
  const step = Math.ceil(firsts.length / 6)
  const months = firsts.filter((_, i) => i % step === 0 && x(firsts[i]) > LEFT + 14)
  return (
    <div className="way-picture" aria-hidden="true">
      <svg className="way-road" viewBox="0 12 350 150">
        <circle cx="196" cy="34" r="16" fill="#f7b04a" />
        <path d="M-10 128l58-46 32 20 44-50 54 58 42-34 48 42 40-24 56 44v50H-10z" fill="#b3c6e2" />
        <path d="M124 52l54 58 42-34 48 42 40-24 56 44v50H128c14-38 12-76-4-136z" fill="#9db4d6" />
        <path d={road + 'V180H-10z'} fill="#dc9a5e" />
        <path d={road + 'V180H-10z'} fill="#c67f43" transform="translate(0 26)" />
        <path d={road} fill="none" stroke="#a5622d" strokeWidth="13" strokeLinejoin="round" />
        <path d={road} fill="none" stroke="#e9b98a" strokeWidth="9" strokeLinejoin="round" />
        <path d={'M' + line(-10, me)} fill="none" stroke="#fff" strokeWidth="9" strokeLinejoin="round" />
        {early && (
          <g transform={put(x(early))}>
            <Post />
          </g>
        )}
        {due != null && Math.abs(on(due) - me) > 15 && (
          <g transform={put(on(due))}>
            <Post />
          </g>
        )}
        <g transform={put(end)}>
          <g className="way-flag">
            <path d="M0 0v-42" stroke="#17181b" strokeWidth="3" strokeLinecap="round" />
            <path d="M1-42l24 8-24 9z" fill="#d9303c" />
          </g>
        </g>
        {/* At the goal the person stands beside the flag. */}
        <g transform={put(Math.min(me, end - 14))}>
          <Person />
        </g>
      </svg>
      <div className="way-months">
        {months.map((date) => (
          <small key={date} style={{ left: (x(date) / 350) * 100 + '%' }}>
            {fmt(date, { month: 'short' }).replace('.', '')}
          </small>
        ))}
      </div>
    </div>
  )
}
