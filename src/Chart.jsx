import React from 'react'
import { fmt, num } from './day'

export const short = (date) => fmt(date, { day: 'numeric', month: 'short' })

const W = 340,
  H = 168,
  left = 38,
  right = 14,
  top = 14,
  bottom = 26

// A line over time. `points` hold { date, value } and `record` for a yellow mark. A tap or the
// mouse selects the nearest point. `goal` draws a dashed level, `trend` is a calm line of the same
// length over the points. `show` writes a value in words and `tick` writes it next to the axis.
export default function Chart({
  points,
  selected,
  select,
  unit,
  goal,
  trend,
  label = 'График прогресса',
  show = (v) => `${num(v)} ${unit}`,
  tick,
}) {
  const time = (date) => Date.parse(date)
  const first = time(points[0].date),
    span = time(points.at(-1).date) - first
  const values = points.map((p) => p.value)
  if (goal) values.push(goal)
  const low = Math.min(...values),
    high = Math.max(...values),
    pad = Math.max((high - low) * 0.15, high * 0.005, 0.5)
  const x = (p) => left + ((time(p.date) - first) / span) * (W - left - right)
  const y = (v) => top + ((high + pad - v) / (high - low + 2 * pad)) * (H - top - bottom)
  const ticks = high === low ? [high] : [low, (low + high) / 2, high]
  const places = points.map((p) => [x(p), y(p.value)])
  const crowded = points.length > 40
  const calm = trend?.map((v, i) => [places[i][0], y(v)].map((n) => n.toFixed(1)).join())
  return (
    <svg className="strength-chart" viewBox={`0 0 ${W} ${H}`} role="group" aria-label={label}>
      {calm && (
        <polygon
          className="under"
          points={`${left},${H - bottom} ${calm.join(' ')} ${W - right},${H - bottom}`}
        />
      )}
      {ticks.map((v) => (
        <g key={v}>
          <line x1={left} x2={W - right} y1={y(v)} y2={y(v)} />
          <text x={left - 7} y={y(v) + 4} textAnchor="end">
            {tick ? tick(Math.round(v)) : num(high - low < 6 ? v : Math.round(v))}
          </text>
        </g>
      ))}
      {goal > 0 && <line className="goal" x1={left} x2={W - right} y1={y(goal)} y2={y(goal)} />}
      <text x={left} y={H - 6}>
        {short(points[0].date)}
      </text>
      <text x={W - right} y={H - 6} textAnchor="end">
        {short(points.at(-1).date)}
      </text>
      <polyline
        className={calm ? 'raw' : undefined}
        points={places.map((p) => p.map((n) => n.toFixed(1)).join()).join(' ')}
      />
      {calm && <polyline className="trend" points={calm.join(' ')} />}
      {points.map((p, i) => {
        const [cx, cy] = places[i]
        const from = i ? (places[i - 1][0] + cx) / 2 : 0
        const to = i < places.length - 1 ? (places[i + 1][0] + cx) / 2 : W
        return (
          <g
            key={p.date}
            role="button"
            tabIndex={0}
            aria-pressed={selected === i}
            aria-label={`${fmt(p.date)}, ${show(p.value)}`}
            onClick={() => select(i)}
            onPointerEnter={(e) => e.pointerType === 'mouse' && select(i)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' && e.key !== ' ') return
              e.preventDefault()
              select(i)
            }}
          >
            <rect x={from} y={0} width={to - from} height={H} />
            <circle
              className={p.record ? 'best' : ''}
              cx={cx}
              cy={cy}
              r={selected === i ? 6.5 : crowded ? 0 : 4}
            />
          </g>
        )
      })}
    </svg>
  )
}
