import React from 'react'
import { num } from './day'

const MID = [175, 176]
const WIDE = 66
const at = (angle, r) => {
  const a = ((angle - 90) * Math.PI) / 180
  return [MID[0] + r * Math.cos(a), MID[1] + r * Math.sin(a)].map((n) => Math.round(n * 10) / 10)
}
const arc = (a, b, r) => {
  const [from, to] = a < b ? [a, b] : [b, a]
  return `M${at(from, r)}A${r} ${r} 0 0 1 ${at(to, r)}`
}

// The scales of the bathroom from the first weight to the goal. More kilograms are to the right, so the
// needle of a person who loses weight goes left. `plan` is the weight the plan expects today.
export default function KiloDial({ from, kg, goal, plan }) {
  const low = Math.min(from, kg, goal)
  const high = Math.max(from, kg, goal, low + 1)
  const turn = (n) => ((n - low) / (high - low)) * 2 * WIDE - WIDE
  const step = [0.5, 1, 2, 5, 10].find((s) => (high - low) / s <= 16) ?? 20
  const marks = []
  for (let n = Math.ceil(low / step) * step; n <= high; n += step) marks.push(n)
  const right = (kg - from) * (goal - from) >= 0
  const [flagX, flagY] = at(turn(goal), 128)
  // The numbers stand in the corners, the needle never covers them.
  const [left, end] = from < goal ? [from, goal] : [goal, from]
  return (
    <svg className="kilo-dial" viewBox="0 0 350 196" aria-hidden="true">
      <rect x="6" y="20" width="338" height="176" rx="26" fill="#8ea9d2" />
      <rect x="6" y="8" width="338" height="176" rx="26" fill="#b9cbe6" />
      <path d={`M${at(-90, 142)}A142 142 0 0 1 ${at(90, 142)}z`} fill="#fff" />
      <path d={arc(-WIDE, WIDE, 128)} className="kilo-way" />
      {Math.abs(turn(kg) - turn(from)) > 1 && (
        <path d={arc(turn(from), turn(kg), 128)} className={right ? 'kilo-way gone' : 'kilo-way away'} />
      )}
      {marks.map((n) => (
        <path key={n} d={`M${at(turn(n), 116)}L${at(turn(n), 109)}`} className="kilo-mark" />
      ))}
      <text x="24" y="46">
        {num(left)}
      </text>
      {end > left && (
        <text x="326" y="46" textAnchor="end">
          {num(end)}
        </text>
      )}
      <path d={`M${flagX} ${flagY}v-30`} stroke="#17181b" strokeWidth="3" strokeLinecap="round" />
      <path
        d={`M${flagX} ${flagY - 31}l${turn(goal) > 0 ? -21 : 21} 8L${flagX} ${flagY - 15}z`}
        fill="#d9303c"
      />
      {plan != null && (
        <path d={`M${at(turn(plan), 24)}L${at(turn(plan), 120)}`} className="kilo-plan" />
      )}
      <g className="kilo-needle" style={{ '--from': turn(from) + 'deg', '--to': turn(kg) + 'deg' }}>
        <path d={`M${MID[0] - 5} ${MID[1]}L${MID[0]} ${MID[1] - 112}l5 112z`} fill="#17181b" />
      </g>
      <circle cx={MID[0]} cy={MID[1]} r="13" fill="#17181b" />
      <circle cx={MID[0]} cy={MID[1]} r="4" fill="#fff" />
    </svg>
  )
}
