import React, { useRef } from 'react'
import { calm, useBody } from './Moves'
import { poseOf } from './stretchPoses'
import { JOINTS, MOVES } from './stretches'

const ids = new Map([...MOVES, ...JOINTS].map(({ id, name, how }) => [name, { id, how }]))
// The stretch or joint move with this name of the site. The words of a plan stand in `tip`: they may ask
// for another position than the drawing shows, so then there is none.
export const drawingOf = ({ name, tip }) => {
  const move = !tip && ids.get(name)
  return move && poseOf(move.id) ? move.id : null
}
export const howOf = ({ name, tip }) => tip ?? ids.get(name)?.how ?? null

// The picture of a list of stretches in a line of the day: the first one that has a drawing.
export function FirstStretch({ part, children }) {
  const id = part.moves.map(drawingOf).find(Boolean)
  return id ? <Stretch id={id} still /> : children
}

// One person who stretches. The left side is the right one in a mirror.
export default function Stretch({ id, side, still }) {
  const root = useRef(null)
  const quiet = still || calm()
  const { every, prop, list } = poseOf(id, 0.5)
  useBody(root, id, every, quiet, (turn) => poseOf(id, turn).list)
  return (
    <svg ref={root} className="mv mv-bare" viewBox="100 -4 190 184" aria-hidden="true">
      <g transform={side === 'left' ? 'translate(390) scale(-1 1)' : undefined}>
        {prop === 'mat' && <path d="M112 172h166" className="mv-mat" />}
        {prop === 'wall' && <path d="M247 6v166" className="mv-wall" />}
        {prop === 'rail' && <path d="M220 70h24M232 70v102" className="mv-wall" />}
        {prop === 'post' && <path d="M172 24v148" className="mv-wall" />}
        <g className="mv-body">
          {list.map(([kind, d], i) => (
            <path key={i} className={kind} d={d} />
          ))}
        </g>
      </g>
    </svg>
  )
}
