import React, { memo, useEffect, useMemo, useRef } from 'react'
import { box, shapes } from './motions'

// Exercises that begin by lowering the weight. The rest begin by lifting it.
const LOWER_FIRST = ['bench', 'incline', 'pushup', 'dips', 'rdl', 'squat', 'legpress', 'lunge']

// Seconds: way there, short stop, way back, short stop. Matches the tempo in the catalogue.
export function rhythm(id) {
  if (id === 'plank') return [1.8, 0.2, 1.8, 0.2]
  if (id === 'rdl') return [3, 0.3, 1, 0.4]
  return LOWER_FIRST.includes(id) ? [2, 0.3, 1, 0.4] : [1, 0.4, 2, 0.3]
}
const ease = (t) => (1 - Math.cos(Math.PI * t)) / 2
function position(id, seconds) {
  const [there, stop, home, wait] = rhythm(id)
  let s = seconds % (there + stop + home + wait)
  if (s < there) return ease(s / there)
  s -= there
  if (s < stop) return 1
  s -= stop
  return s < home ? 1 - ease(s / home) : 0
}
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

function Pose({ item, at, view, paths }) {
  return (
    <svg className="figure" viewBox={view} aria-hidden="true" ref={paths}>
      <g transform="scale(1 -1)">
        {shapes(item.id, at, item.main, item.help).map(([kind, d], i) => (
          <path key={i} className={'f-' + kind} d={d} />
        ))}
      </g>
    </svg>
  )
}

// A moving drawing of the exercise. `still` draws one pose for lists.
function Figure({ item, still }) {
  const root = useRef(null)
  const view = useMemo(() => {
    const b = box(item.id)
    return [b.x, -(b.y + b.h), b.w, b.h].map((v) => v.toFixed(3)).join(' ')
  }, [item.id])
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
      shapes(item.id, position(item.id, clock), item.main, item.help).forEach(([, d], i) =>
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
  if (still) return <Pose item={item} at={item.id === 'plank' ? 0 : 0.8} view={view} />
  // Without motion the start and the end stand side by side.
  if (quiet)
    return (
      <div className="figure-pair">
        <Pose item={item} at={0} view={view} />
        <Pose item={item} at={1} view={view} />
      </div>
    )
  return <Pose item={item} at={0} view={view} paths={root} />
}
// Lists hold dozens of these drawings, and typing in the search would redraw them all.
export default memo(Figure)
