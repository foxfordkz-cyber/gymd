import React from 'react'
import { num } from './day'
import { plates } from './gym'

// Competition colours, height and thickness on the drawing.
const LOOK = {
  25: ['#c8202d', 212, 34],
  20: ['#1d4c9f', 212, 30],
  15: ['#edb51c', 212, 26],
  10: ['#eceded', 176, 22],
  5: ['#3b3e44', 132, 18],
  2.5: ['#c8202d', 104, 14],
  1.25: ['#8d9199', 84, 11],
}
const KINDS = Object.keys(LOOK)
  .map(Number)
  .sort((a, b) => b - a)
const shade = (color, k) =>
  '#' +
  [1, 3, 5]
    .map((i) => Math.min(255, Math.round(parseInt(color.slice(i, i + 2), 16) * k)))
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')

// One set of gradients for every drawing on the page. App renders it once.
export function Metal() {
  const fade = (id, stops) => (
    <linearGradient key={id} id={id} x1="0" x2="0" y1="0" y2="1">
      {stops.map(([at, color]) => (
        <stop key={at} offset={at} stopColor={color} />
      ))}
    </linearGradient>
  )
  return (
    <svg className="metal" width="0" height="0" aria-hidden="true">
      <defs>
        {KINDS.map((kg) => {
          const color = LOOK[kg][0]
          return fade('plate-' + kg * 100, [
            [0, shade(color, 0.82)],
            [0.22, shade(color, 1.16)],
            [0.55, color],
            [1, shade(color, 0.62)],
          ])
        })}
        {fade('steel', [
          [0, '#8b9098'],
          [0.28, '#f4f5f6'],
          [0.6, '#b4b8bf'],
          [1, '#6e737b'],
        ])}
      </defs>
    </svg>
  )
}

function Plate({ kg, x, y, k = 1, thin = 1, from = 1, order = 0 }) {
  const [, height, thick] = LOOK[kg]
  const w = thick * k * thin,
    h = height * k
  return (
    <g className="plate" style={{ '--from': from * 90 + 'px', '--order': order }}>
      <rect x={x} y={y - h / 2} width={w} height={h} rx={5 * k} fill={`url(#plate-${kg * 100})`} />
      {w > 15 && (
        <text
          x={x + w / 2}
          y={y}
          fill={kg === 15 || kg === 10 ? '#17181b' : '#fff'}
          fontSize={w * 0.72}
          textAnchor="middle"
          dominantBaseline="central"
        >
          {num(kg)}
        </text>
      )}
    </g>
  )
}

export const sideText = (list) => list.map((kg) => kg.toLocaleString('ru-RU')).join(' + ')

// The right end of the bar with everything that has to be loaded on it.
export function Barbell({ kg, bar }) {
  const { list } = plates(kg, bar)
  const Y = 118
  const wide = list.reduce((sum, p) => sum + LOOK[p][2] + 3, 0)
  const thin = Math.min(1, 236 / Math.max(1, wide))
  let x = 112
  const drawn = list.map((p, i) => {
    const at = x
    x += (LOOK[p][2] + 3) * thin
    return <Plate key={i + '/' + p} kg={p} x={at} y={Y} thin={thin} order={i} />
  })
  return (
    <svg className="barbell" viewBox="0 0 390 236" aria-hidden="true">
      <rect x="0" y={Y - 7} width="100" height="14" fill="url(#steel)" />
      <rect x="92" y={Y - 21} width="17" height="42" rx="4" fill="url(#steel)" />
      <rect x="108" y={Y - 12} width="300" height="24" fill="url(#steel)" />
      {drawn}
      {list.length > 0 && (
        <g className="collar" style={{ transform: `translateX(${x}px)` }}>
          <rect x="1" y={Y - 24} width="20" height="48" rx="5" fill="#2f3237" />
          <rect x="7" y={Y - 34} width="8" height="14" rx="3" fill="#2f3237" />
        </g>
      )}
    </svg>
  )
}

// The week as a barbell: every training puts one more plate on both sides.
export function WeekBar({ done, goal }) {
  const Y = 84,
    k = 0.72,
    slots = Math.min(7, Math.max(done, goal))
  const size = (i) => LOOK[KINDS[i]][2] * k
  const wide = KINDS.slice(0, slots).reduce((sum, _, i) => sum + size(i) + 3, 0)
  const thin = Math.min(1, 104 / wide)
  const out = []
  let edge = 0
  for (let i = 0; i < slots; i++) {
    const w = size(i) * thin
    for (const side of [1, -1]) {
      const x = side > 0 ? 272 + edge : 118 - edge - w
      out.push(
        i < done ? (
          <Plate
            key={i * side + '/' + side}
            kg={KINDS[i]}
            x={x}
            y={Y}
            k={k}
            thin={thin}
            from={side}
            order={i}
          />
        ) : (
          <rect
            key={i * side + 'ghost' + side}
            className="ghost"
            x={x + 1}
            y={Y - (LOOK[KINDS[i]][1] * k) / 2}
            width={w - 2}
            height={LOOK[KINDS[i]][1] * k}
            rx="4"
          />
        ),
      )
    }
    edge += w + 3
  }
  return (
    <svg className="week-bar" viewBox="0 0 390 168" aria-hidden="true">
      <rect x="0" y={Y - 5} width="390" height="10" fill="url(#steel)" />
      <rect x="120" y={Y - 16} width="12" height="32" rx="3" fill="url(#steel)" />
      <rect x="258" y={Y - 16} width="12" height="32" rx="3" fill="url(#steel)" />
      {out}
    </svg>
  )
}

// The mark: three plates on a bar.
export const Mark = () => (
  <svg className="mark" viewBox="0 0 32 32" aria-hidden="true">
    <rect width="32" height="32" rx="8" fill="#17181b" />
    <rect x="3" y="14.5" width="26" height="3" rx="1" fill="#aeb3ba" />
    <rect x="7" y="6" width="5.5" height="20" rx="1.6" fill="#c8202d" />
    <rect x="13.5" y="6" width="5" height="20" rx="1.6" fill="#2a62c4" />
    <rect x="19.5" y="9" width="4.5" height="14" rx="1.5" fill="#edb51c" />
  </svg>
)
