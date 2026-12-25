import React from 'react'
import { back, front } from './outline.js'

// Where the places are on the front and the back of the body map.
const DOTS = {
  neck: [[362, 292]],
  shoulder: [
    [246, 345],
    [478, 345],
  ],
  elbow: [
    [178, 535],
    [546, 535],
  ],
  wrist: [
    [118, 700],
    [606, 700],
  ],
  back: [[866, 590]],
  hip: [
    [268, 690],
    [456, 690],
  ],
  knee: [
    [294, 985],
    [430, 985],
  ],
  ankle: [
    [288, 1235],
    [436, 1235],
  ],
  shin: [
    [292, 1110],
    [434, 1110],
  ],
  chest: [[362, 410]],
}
// The back view stands nearer than in the outline.
const NEARER = -220
export const PlaceMap = ({ place }) => (
  <svg className="place-map" viewBox="60 110 1070 1240" aria-hidden="true">
    {[front, back].map((parts, i) => (
      <g key={i} transform={i ? `translate(${NEARER})` : undefined}>
        {parts.map(([muscle, outlines]) =>
          outlines.map((d, j) => (
            <path key={muscle + j} d={d} className={muscle === 'hair' ? 'hair' : undefined} />
          )),
        )}
      </g>
    ))}
    {Object.entries(DOTS).flatMap(([id, list]) =>
      list.map(([x, y]) => (
        <circle
          key={x + ' ' + y}
          cx={x}
          cy={y}
          r={place === id ? 62 : 26}
          className={place === id ? 'hurts' : 'spot'}
        />
      )),
    )}
  </svg>
)
