import React from 'react'
import { front } from './outline.js'

// Where the tape lies on the body: centre, half width and height in the box of the outline.
const TAPE = {
  neck: [362, 296, 46],
  chest: [362, 432, 124],
  arm: [205, 476, 42],
  waist: [362, 590, 96],
  hips: [362, 712, 112],
  leg: [296, 846, 66],
}

// `half` shows it down to the waist.
export const TapeBody = ({ known, half }) => (
  <svg className="tape-body" viewBox={half ? '120 110 484 570' : '120 110 484 1240'} aria-hidden="true">
    {front.map(([muscle, outlines], i) => (
      // The wide outline closes the gaps between the muscles: a tape does not need them.
      <g
        key={i}
        fill={muscle === 'hair' ? '#3b3e44' : '#ccd2da'}
        stroke={muscle === 'hair' ? 'none' : '#ccd2da'}
        strokeWidth="14"
        strokeLinejoin="round"
      >
        {outlines.map((d, j) => (
          <path key={j} d={d} />
        ))}
      </g>
    ))}
    {Object.entries(TAPE)
      .filter(([key]) => known.includes(key))
      .map(([key, [x, y, w]]) => (
        <g key={key} fill="none" strokeLinecap="butt">
          <path d={`M${x - w} ${y}q${w} 34 ${w * 2} 0`} stroke="#f0ae1e" strokeWidth="26" />
          <path
            d={`M${x - w} ${y - 5}q${w} 34 ${w * 2} 0`}
            stroke="#17181b"
            strokeWidth="9"
            strokeDasharray="3 13"
          />
        </g>
      ))}
  </svg>
)
