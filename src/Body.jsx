import React from 'react'
import { back, front } from './outline.js'
import { groupOf } from './catalog'

const VIEW = { front: '120 110 484 1240', back: '844 110 484 1240' }

// `tone(muscle)` returns main, help or nothing. With `pick` a tap on a muscle selects its group.
export default function Body({ tone, pick, chosen, label }) {
  return (
    <div className="body-map" role="img" aria-label={label}>
      {[
        ['front', front],
        ['back', back],
      ].map(([side, parts]) => (
        <svg key={side} viewBox={VIEW[side]} aria-hidden="true">
          {parts.map(([muscle, outlines], i) => {
            const group = groupOf(muscle)
            const name = [
              muscle === 'hair' ? 'hair' : (tone(muscle) ?? ''),
              pick && group ? 'can' : '',
              chosen && group === chosen ? 'chosen' : '',
            ].join(' ')
            return (
              <g key={i} className={name} onClick={pick && group ? () => pick(group) : undefined}>
                {outlines.map((d, j) => (
                  <path key={j} d={d} />
                ))}
              </g>
            )
          })}
        </svg>
      ))}
    </div>
  )
}
