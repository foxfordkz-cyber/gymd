import React from 'react'
import Figure from './Figure'
import Moves from './Moves'
import { Person } from './Scenes'
import './ground.css'

const BANDS = ['#c8202d', '#1d4c9f', '#edb51c', '#fff', '#3b3e44', '#d9606a', '#8d9199']
const BAR = 34

// A loop of rubber over the bar. The back half lies behind the front one.
const Band = ({ x, color, order }) => (
  <g className="band" style={{ '--order': order }}>
    <path d={`M${x + 4} ${BAR - 4}c5 22 5 48-4 66`} stroke={color} opacity=".55" />
    <path d={`M${x} ${BAR - 5}c-6 22-6 52 0 67 3 6 7 4 6-2-1-20-3-44-2-65`} stroke={color} />
  </g>
)

const hang = (x) => 6 + 7 * Math.sin((x / 390) * Math.PI)

// The week of a person whose trainings are a warm-up and cardio: a road where every training hangs one
// more flag on the line. The person does what stands in the plan of the day.
export function Track({ done, goal, move, treadmill }) {
  const slots = Math.min(7, Math.max(done, goal))
  const at = (i) => (i % 2 ? 358 - (i >> 1) * 34 : 32 + (i >> 1) * 34)
  return (
    <div className="week-bar track">
      <svg viewBox="0 0 390 60" aria-hidden="true">
        <path className="line" d="M0 6Q195 20 390 6" />
        {Array.from({ length: slots }, (_, i) => {
          const x = at(i),
            y = hang(x)
          return (
            <path
              key={i}
              className={i < done ? 'flag' : 'flag ghost'}
              style={{ '--order': i }}
              fill={i < done ? BANDS[i] : 'none'}
              d={`M${x - 13} ${y}h26l-13 28z`}
            />
          )
        })}
      </svg>
      <Moves id={move} treadmill={treadmill} />
    </div>
  )
}

// The week of a person who trains without weights: a pull-up bar where every training hangs up one
// more band. Between the posts stands the exercise of the day.
export default function Ground({ done, goal, item }) {
  const slots = Math.min(7, Math.max(done, goal))
  // From the posts to the middle, left and right in turn. The middle belongs to the figure.
  const at = (i) => (i % 2 ? 334 - (i >> 1) * 21 : 50 + (i >> 1) * 21)
  return (
    <div className="week-bar ground">
      <svg viewBox="0 0 390 168" aria-hidden="true">
        <circle cx="214" cy="54" r="18" fill="#f7b04a" />
        <path d="M-10 126L58 70l30 22 58-48 66 60 50-32 76 50h72v20H-10z" fill="#9db4d6" />
        <path d="M146 44l66 60 50-32 76 50h72v20H146c16-32 14-66 0-98z" fill="#86a1ca" />
        <path d="M146 44l22 20-9 6-9-6-8 7-10-14zM262 72l16 11-8 4-8-4-7 4-6-7z" fill="#fff" />
        <path d="M-10 122c90-18 200 8 410-10v66H-10z" fill="#dc9a5e" />
        <path d="M-10 150c110-12 230 6 410-6v40H-10z" fill="#c67f43" />
        <ellipse cx="195" cy="149" rx="86" ry="7" fill="#a5622d" />
        {[30, 360].map((x) => (
          <g key={x}>
            <ellipse cx={x} cy="146" rx="16" ry="4" fill="#a5622d" />
            <rect x={x - 4} y={BAR - 12} width="8" height="124" rx="3" fill="#2f3237" />
          </g>
        ))}
        <rect x="22" y={BAR - 4} width="346" height="7" rx="3.5" fill="url(#steel)" />
        {Array.from({ length: slots }, (_, i) =>
          i < done ? (
            <Band key={i} x={at(i)} color={BANDS[i]} order={i} />
          ) : (
            <path
              key={i}
              className="ghost"
              d={`M${at(i)} ${BAR + 6}c-6 20-6 40 0 56 3 6 7 4 6-2-1-18-3-36-2-54`}
            />
          ),
        )}
        {!item && (
          <g transform="translate(195 149) scale(2.1)">
            <Person />
          </g>
        )}
      </svg>
      {item && (
        <div className="ground-figure">
          <Figure item={item} />
        </div>
      )}
    </div>
  )
}
