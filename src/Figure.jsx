import React, { memo, useEffect, useRef } from 'react'
import { ease } from './limbs'
import { box, motions, shapes } from './motions'

// Exercises that begin by lowering the weight. The rest begin by lifting it.
const LOWER_FIRST =
  'bench incline closegrip french fly pushup dips rdl hyper squat goblet hack bulgarian legpress lunge'.split(
    ' ',
  )

// Seconds: way there, short stop, way back, short stop. Matches the tempo in the catalogue.
export function rhythm(id) {
  if (motions[id].rhythm) return motions[id].rhythm
  if (id === 'rdl') return [3, 0.3, 1, 0.4]
  return LOWER_FIRST.includes(id) ? [2, 0.3, 1, 0.4] : [1, 0.4, 2, 0.3]
}
function position(id, seconds) {
  const { loop, pace } = motions[id]
  if (loop) return (seconds / pace) % 1
  const [there, stop, home, wait] = rhythm(id)
  let s = seconds % (there + stop + home + wait)
  if (s < there) return ease(s / there)
  s -= there
  if (s < stop) return 1
  s -= stop
  return s < home ? 1 - ease(s / home) : 0
}
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

// Somebody without weights gets the same exercise with another drawing.
const drawing = (item) => item.figure ?? item.id

// Every picture of a movement has the same view, and a list shows dozens of them.
const views = new Map()
function viewOf(id) {
  if (!views.has(id)) {
    const b = box(id)
    views.set(id, [b.x, -(b.y + b.h), b.w, b.h].map((v) => v.toFixed(3)).join(' '))
  }
  return views.get(id)
}

function Pose({ item, at, view, paths }) {
  return (
    <svg className="figure" viewBox={view} aria-hidden="true" ref={paths}>
      <g transform="scale(1 -1)">
        {shapes(drawing(item), at, item.main, item.help).map(([kind, d], i) => (
          <path key={i} className={'f-' + kind} d={d} />
        ))}
      </g>
    </svg>
  )
}

// A moving drawing of the exercise. `still` draws one pose for lists.
function Figure({ item, still }) {
  const root = useRef(null)
  const id = drawing(item)
  const view = viewOf(id)
  const quiet = still || calm()
  useEffect(() => {
    if (quiet) return
    const paths = [...root.current.querySelectorAll('path')]
    let frame = 0,
      last = 0,
      clock = 0
    const draw = (now) => {
      clock += Math.min(0.1, (now - (last || now)) / 1000)
      last = now
      shapes(id, position(id, clock), item.main, item.help).forEach(([, d], i) =>
        paths[i].setAttribute('d', d),
      )
      frame = requestAnimationFrame(draw)
    }
    // Draws only while the figure is on the screen.
    const watch = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame)
      last = 0
      if (entry.isIntersecting) frame = requestAnimationFrame(draw)
    })
    watch.observe(root.current)
    return () => {
      cancelAnimationFrame(frame)
      watch.disconnect()
    }
  }, [item, quiet])
  const { loop, still: shown = loop ? 0.25 : 0.8 } = motions[id]
  if (still) return <Pose item={item} at={shown} view={view} />
  // Without motion the start and the end stand side by side.
  if (quiet)
    return (
      <div className="figure-pair">
        <Pose item={item} at={0} view={view} />
        <Pose item={item} at={loop ? 0.25 : 1} view={view} />
      </div>
    )
  return <Pose item={item} at={0} view={view} paths={root} />
}
// Lists hold dozens of these drawings, and typing in the search would redraw them all.
export default memo(Figure)
