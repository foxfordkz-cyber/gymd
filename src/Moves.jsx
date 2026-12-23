import React, { useEffect, useRef } from 'react'
import './moves.css'

// The parts of a training that are measured in minutes: running, walking, a bike, an elliptical trainer,
// a rope, a warm-up and a stretch. One person seen from the side, 84 px are a metre, y points down.
const M = 84
const FLOOR = 166
const LEG = 0.43,
  ARM = 0.27,
  BACK = 0.5
const rad = (deg) => (deg * Math.PI) / 180
// 0 points down, 90 to the front, 180 up.
const go = ([x, y], deg, length) => [x + Math.sin(rad(deg)) * length, y - Math.cos(rad(deg)) * length]
const wave = (turn) => Math.sin(turn * 2 * Math.PI)
const rise = (turn) => Math.max(0, Math.cos(turn * 2 * Math.PI))

// The angles of a limb of two equal bones that reaches from one point to another.
function reach(from, to, bone, bend) {
  const dx = to[0] - from[0],
    dy = to[1] - from[1]
  const half = Math.acos(Math.min(0.999, Math.hypot(dx, dy) / 2 / bone)) / rad(1)
  const straight = Math.atan2(dx, -dy) / rad(1)
  return bend > 0 ? [straight - half, 2 * half] : [straight + half, -2 * half]
}

const stride = (turn, { swing, lean, forward, kick, bend, arm, elbow }) => {
  const leg = (at) => [forward + swing * wave(at), bend + kick * rise(at)]
  const hand = (at) => [-arm * wave(at) - lean, elbow]
  return {
    lean,
    legs: [leg(turn), leg(turn + 0.5)],
    arms: [hand(turn), hand(turn + 0.5)],
    // One foot is always near the ground, running adds a small jump.
    ground: true,
  }
}

const PEDAL = [0.06, 0.32]
const HANDS = [0.52, 1.16]
const round = ([x, y], turn, wide, high = wide) => [
  x + Math.cos(turn * 2 * Math.PI) * wide,
  y - Math.sin(turn * 2 * Math.PI) * high,
]
const seated = (hip, lean, feet, hands) => {
  const neck = go(hip, 180 - lean, BACK)
  return {
    hip,
    lean,
    legs: feet.map((to) => {
      const [thigh, knee] = reach(hip, to, LEG, -1)
      return [thigh, -knee]
    }),
    arms: hands.map((to) => reach(neck, to, ARM, 1)),
  }
}

// `every`: seconds of one round. `pose` gets the part of the round from 0 to 1.
const moves = {
  run: {
    every: 0.72,
    road: true,
    pose: (t) => ({
      ...stride(t, { swing: 36, lean: 9, forward: 14, kick: 78, bend: 16, arm: 42, elbow: 92 }),
      jump: 0.045 * Math.abs(wave(t)),
    }),
  },
  walk: {
    every: 1.15,
    road: true,
    pose: (t) => stride(t, { swing: 22, lean: 3, forward: 3, kick: 42, bend: 4, arm: 24, elbow: 16 }),
  },
  bike: {
    every: 1,
    pose: (t) =>
      seated([-0.2, 0.96], 30, [round(PEDAL, t, 0.16), round(PEDAL, t + 0.5, 0.16)], [HANDS, HANDS]),
  },
  ellipse: {
    every: 1.4,
    pose: (t) => {
      const feet = [round([0.02, 0.24], t, 0.24, 0.09), round([0.02, 0.24], t + 0.5, 0.24, 0.09)]
      const hand = (at) => [0.38 - 0.13 * Math.cos(at * 2 * Math.PI), 1.2]
      return seated([-0.04, 1.05], 5, feet, [hand(t), hand(t + 0.5)])
    },
  },
  rope: {
    every: 0.62,
    pose: (t) => {
      const up = Math.max(0, Math.cos(t * 2 * Math.PI))
      const leg = [6 + 10 * up, 14 + 22 * up]
      return {
        lean: 2,
        legs: [leg, leg],
        arms: [
          [-14, 62],
          [-14, 62],
        ],
        ground: true,
        jump: 0.1 * up,
      }
    },
  },
  warm: {
    every: 1.8,
    pose: (t) => {
      const leg = (at) => {
        const up = Math.max(0, wave(at))
        return [72 * up, 88 * up]
      }
      return {
        lean: 0,
        legs: [leg(t), leg(t + 0.5)],
        arms: [
          [360 * t, 6],
          [360 * t + 180, 6],
        ],
        ground: true,
      }
    },
  },
  cool: {
    every: 7,
    pose: (t) => {
      const down = (1 - Math.cos(t * 2 * Math.PI)) / 2
      const hip = [-0.34, 0.12]
      const lean = 6 + 50 * down
      const neck = go(hip, 180 - lean, BACK)
      const toes = [0.44, 0.24]
      const near = [neck[0] + (toes[0] - neck[0]) * 0.86, neck[1] + (toes[1] - neck[1]) * 0.86]
      return {
        hip,
        lean,
        legs: [
          [88, 0],
          [88, 0],
        ],
        arms: [near, near].map((to) => reach(neck, to, ARM, 1)),
        feet: 180,
      }
    },
  },
}

const KINDS = [
  ['walk', /ходьб|прогул|шаг|walk|жүру|серуен|жаяу/],
  ['bike', /вел|байк|bike|cycl|сайкл/],
  ['ellipse', /эллип|орбит|ellip/],
  ['rope', /скакал|прыж|rope|секір/],
  ['run', /бег|бежа|пробеж|дорож|run|jog|жүгір|^кардио/],
]
// What to draw for a warm-up, a cool-down or a cardio with this name. null when it is none of them.
export function moveOf(name, kind) {
  if (kind === 'warm' || kind === 'cool') return kind
  const text = String(name ?? '').toLowerCase()
  return KINDS.find(([, match]) => match.test(text))?.[0] ?? null
}

export const onTreadmill = (name) => /дорож|treadmill/i.test(name)
// The scene for a day without exercises: its first cardio, else its warm-up.
export function cardioOf(kinds) {
  const one = kinds.find(({ kind }) => kind === 'cardio') ?? kinds.find(({ kind }) => kind)
  const move = one && moveOf(one.name, one.kind)
  return move ? { move, treadmill: onTreadmill(one.name) } : null
}

const px = ([x, y]) => (195 + x * M).toFixed(1) + ' ' + (FLOOR - y * M).toFixed(1)
const path = (...points) => 'M' + points.map(px).join('L')

// Every stroke as [class, d], always the same number of them.
function strokes(id, turn) {
  const { every, road, pose } = moves[id]
  const p = pose(turn)
  let hip = p.hip ?? [0, 0]
  const legOf = ([thigh, knee], from = hip) => {
    const k = go(from, thigh, LEG),
      a = go(k, thigh - knee, LEG)
    return [from, k, a, go(a, p.feet ?? thigh - knee + (p.ground ? 82 : 90), 0.13)]
  }
  if (p.ground) {
    const low = Math.min(
      ...p.legs.flatMap((leg) =>
        legOf(leg)
          .slice(2)
          .map(([, y]) => y),
      ),
    )
    hip = [0, 0.05 - low + (p.jump ?? 0)]
  }
  const neck = go(hip, 180 - p.lean, BACK),
    head = go(neck, 180 - p.lean * 0.7, 0.2)
  const legs = p.legs.map((leg) => legOf(leg))
  const arms = p.arms.map(([upper, elbow]) => {
    const e = go(neck, upper, ARM)
    return [neck, e, go(e, upper + elbow, ARM)]
  })
  const limb = (side, [a, b, c, d]) => [
    [side + ' thigh', path(a, b)],
    [side + ' shin', path(b, c)],
    [side + ' foot', path(c, d)],
  ]
  const arm = (side, points) => [[side + ' arm', path(...points)]]
  const gear = []
  if (id === 'rope') {
    const [x, y] = arms[0][2]
    // The middle of the rope goes round the person and passes under the feet at the top of the jump.
    const [mx, my] = round([0.02, 1], 0.25 - turn, 0.62, 1)
    for (const side of [-0.13, 0.13])
      gear.push(['rope', `M${px([x, y])}Q${px([2 * mx - x + side, 2 * my - y])} ${px([mx, my])}`])
  }
  if (id === 'ellipse')
    legs.forEach((leg, i) => {
      const side = i ? 'far' : 'near'
      const [ax, ay] = leg[2],
        [hx, hy] = arms[i][2]
      gear.push([side + ' bar', path([ax - 0.1, ay - 0.07], [ax + 0.2, ay - 0.07], [0.92, 0.28])])
      gear.push([side + ' bar', path([hx, hy + 0.06], [0.72, 0.42])])
    })
  return {
    every,
    road,
    legs,
    list: [
      ...arm('far', arms[1]),
      ...limb('far', legs[1]),
      ['halo back', path(hip, neck)],
      ['near back', path(hip, neck)],
      ['near neck', path(neck, head)],
      ['near head', path(head, [head[0] + 0.001, head[1]])],
      ...limb('halo', legs[0]),
      ...limb('near', legs[0]),
      ...arm('halo', arms[0]),
      ...arm('near', arms[0]),
      ...gear,
    ],
  }
}

const BARE = { cool: '114 58 172 126', ellipse: '118 0 184 184', bike: '118 14 164 168' }
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

// Hills and a road that pass by. Two copies of the same picture stand side by side.
const Road = () => (
  <>
    <circle cx="318" cy="38" r="17" fill="#f7b04a" />
    <g className="mv-hills">
      {[0, 390].map((x) => (
        <g key={x} transform={`translate(${x})`}>
          <path d="M0 122l52-44 34 26 62-56 60 56 44-28 58 46h80z" fill="#9db4d6" />
          <path d="M148 48l22 21-9 6-9-6-8 7-9-15z" fill="#fff" />
        </g>
      ))}
    </g>
    <path d="M0 120h390v80H0z" fill="#dc9a5e" />
    <path d="M0 146h390v54H0z" fill="#c67f43" />
    <path className="mv-road" d="M-80 184H470" />
  </>
)
const Treadmill = () => (
  <g className="mv-gear">
    <path d="M96 172h196" strokeWidth="12" />
    <path d="M284 170l16-98" strokeWidth="6" />
    <path d="M300 74l-26 6" strokeWidth="7" />
    <path className="mv-belt" d="M96 168h190" />
  </g>
)
const Bike = () => (
  <g className="mv-gear">
    <path d="M140 172h132M160 172l32-34M250 172l-10-94" strokeWidth="6" />
    <path d="M176 100l16 38M162 96h32" strokeWidth="7" />
    <path d="M236 72l-2-6h14" strokeWidth="6" />
    <circle cx="246" cy="140" r="26" className="mv-wheel" />
  </g>
)
const Ellipse = () => (
  <g className="mv-gear">
    <path d="M118 172h170M255 172V96" strokeWidth="6" />
    <path d="M242 94h20" strokeWidth="8" />
    <circle cx="272" cy="142" r="26" className="mv-wheel" />
  </g>
)

// The scene of a part. `still` stops it: a list and a paused timer.
export default function Moves({ id, treadmill, still, bare }) {
  const root = useRef(null)
  const quiet = still || calm()
  const first = strokes(id, 0.12)
  const { road, every } = first
  useEffect(() => {
    if (quiet) return
    const lines = [...root.current.querySelectorAll('.mv-body path')]
    let frame = 0,
      last = 0,
      clock = 0.12 * every
    const draw = (now) => {
      clock += Math.min(0.1, (now - (last || now)) / 1000)
      last = now
      strokes(id, (clock / every) % 1).list.forEach(([, d], i) => lines[i].setAttribute('d', d))
      frame = requestAnimationFrame(draw)
    }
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
  }, [id, every, quiet])
  const outside = road && !treadmill
  return (
    <svg
      ref={root}
      className={
        'mv' + (quiet ? ' mv-still' : '') + (bare ? ' mv-bare' : '') + (id === 'walk' ? ' mv-slow' : '')
      }
      viewBox={bare ? (BARE[id] ?? '115 -12 160 192') : id === 'warm' ? '0 -12 390 200' : '0 0 390 200'}
      aria-hidden="true"
    >
      {!bare && (outside ? <Road /> : <path d="M0 160h390v40H0z" className="mv-floor" />)}
      {!bare && <ellipse cx="195" cy="172" rx={id === 'cool' ? 92 : 46} ry="6" className="mv-shade" />}
      {id === 'cool' && <path d="M124 170h152" className="mv-mat" />}
      {!bare && treadmill && road && <Treadmill />}
      {id === 'bike' && <Bike />}
      {id === 'ellipse' && <Ellipse />}
      <g className="mv-body">
        {first.list.map(([kind, d], i) => (
          <path key={i} className={kind} d={d} />
        ))}
      </g>
    </svg>
  )
}
