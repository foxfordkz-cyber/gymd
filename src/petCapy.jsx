import React from 'react'
import { d } from './petPath'
import './petCapyMoves.css'

// The capybara: a loaf on short legs with a blunt snout, a mandarin on its head and all the time in the
// world. The same parts as the kitten, in the same places.
const FUR = '#b0703f',
  LIT = '#cf9560',
  DIM = '#8a5029',
  BELLY = '#d3a472',
  SNOUT = '#6b3f27',
  SNOUT2 = '#8a583a',
  SNOUT3 = '#56301d',
  FOOT = '#55301c'
export const colours = { fur: FUR, line: '#3a2014', cheek: '#dd7f5b', mouth: '#2a150c' }

const SIZE = [
  {
    head: 0.84,
    neck: 42,
    wide: 39,
    leg: 21,
    long: 78,
    deep: 40,
    arm: 12.5,
    ear: 1.2,
    eye: 1.42,
    young: 1,
  },
  {
    head: 0.94,
    neck: 60,
    wide: 48,
    leg: 25,
    long: 106,
    deep: 52,
    arm: 15.5,
    ear: 1.06,
    eye: 1.24,
    young: 0.6,
  },
  {
    head: 1.02,
    neck: 76,
    wide: 57,
    leg: 27,
    long: 132,
    deep: 65,
    arm: 19,
    ear: 0.95,
    eye: 1.1,
    young: 0.25,
  },
  {
    head: 1.1,
    neck: 90,
    wide: 66,
    leg: 29,
    long: 154,
    deep: 77,
    arm: 22,
    ear: 0.86,
    eye: 0.96,
    young: 0,
  },
]
export function sizes(stage, strong) {
  const s = SIZE[stage]
  return {
    ...s,
    belly: s.wide,
    // Its bowl stands beside it, or the big snout is hidden behind the meal.
    meal: s.wide * 0.55 + 28,
    arm: s.arm * (1 + 0.3 * strong),
    chest: 1 + 0.12 * strong,
    big: s.eye,
    eye: '#f0c27c',
    rim: '#a8672f',
  }
}

export const face = {
  eyes: [-41, 45],
  y: -17,
  r: 10.5,
  mouth: [4, 33],
  cheeks: [-49, 57, 8],
  crown: [0, -45],
  drop: [70, -34],
}
// A pup has a high round skull, a short small snout and its eyes in the middle of the face.
export const faceOf = ({ young = 0 }) => ({
  ...face,
  eyes: [-41 + 3 * young, 45 - 3 * young],
  y: -17 + 6 * young,
  mouth: [4, 33 + 5 * young],
  cheeks: [-49 + 3 * young, 57 - 3 * young, 8 + 8 * young],
  crown: [0, -45 - 8 * young],
})
const snout = ({ young = 0 }) =>
  `translate(4 57) scale(${1 - 0.12 * young} ${1 - 0.2 * young}) translate(-4 -57)`
export const moods = {
  glad: { pose: 'Tub', shut: 'happy', mouth: 'smile', up: 0, turn: 0, ears: [0, 0], tail: null },
  calm: { lids: 0.36, tail: null },
  hungry: { lids: 0.1 },
  bored: { thing: 'mandarin', crown: 'gone' },
  sleepy: { lids: 0.72 },
  heavy: { lids: 0.55 },
}

export const acts = {
  hop: { shut: null, lids: 0.36, tail: null },
  dip: {
    pose: 'Tub',
    shut: null,
    lids: 0.36,
    mouth: 'smile',
    ears: [0, 0],
    tail: null,
    thing: null,
    turn: 0,
    down: 0,
    up: 0,
  },
  lie: { pose: 'Curl', lids: 0.62, mouth: 'flat', ears: [-10, 10], tail: null, thing: null, turn: 0 },
  shake: {
    pose: 'Wet',
    shut: 'sleep',
    mouth: 'flat',
    ears: [0, 0],
    tail: null,
    thing: null,
    arms: null,
    turn: 0,
    down: 0,
  },
  purr: { tail: null },
  play: { pose: 'Sit', lids: 0.2, mouth: 'smile', thing: null, tail: null, legs: null, look: [0, -0.9] },
  walk: { tail: null, lids: 0.36 },
  eat: { tail: null, down: 4, turn: 0 },
  squat: { tail: null, lids: 0.36 },
  lift: { tail: null, lids: 0.3 },
  five: { tail: null, lids: 0.3 },
  clap: { pose: 'Sit', lids: 0.1, shine: true, mouth: 'laugh', tail: null, thing: null, raise: true },
  flip: { pose: 'Up', tail: null, lids: 0.2, mouth: 'smile' },
}

export function Ears({ n, near, far }) {
  const Ear = ({ x, turn, back }) => (
    <g transform={`translate(${x} ${-37 - 6 * (n.young ?? 0)})`}>
      <g
        className={'pet-ear' + (back ? ' pet-ear2' : '')}
        style={{ transform: `rotate(${turn * 0.7}deg) scale(${n.ear})` }}
      >
        <path d="M-9 8C-13-3-9-14 0-14S13-3 9 8z" fill={back ? DIM : FUR} />
        <path d="M-4 5C-6-2-4-8 0-8S6-2 4 5z" fill={SNOUT} />
      </g>
    </g>
  )
  return (
    <>
      <Ear x={-39} turn={near - 14} />
      <Ear x={42} turn={far + 14} back />
    </>
  )
}
export const Skull = ({ n, y = n.young ?? 0 }) => (
  <>
    <path
      d={d`M${-61 + 2 * y} 14C${-63 + 2 * y} ${-8 - 6 * y} ${-56 + 6 * y} ${-46 - 8 * y} -18 ${-46 - 8 * y}H22C${58 - 5 * y} ${-46 - 8 * y} ${67 - 2 * y} ${-8 - 6 * y} ${65 - 2 * y} 14c-1 26-10 40-28 41H-32C-50 54 ${-60 + 2 * y} 40 ${-61 + 2 * y} 14z`}
      fill={FUR}
    />
    <path
      d={d`M${65 - 2 * y} 14c-1 26-10 40-28 41H-32c-9-1-16-5-21-12C4 46 48 18 ${58 - 2 * y} -22c6 11 8 25 7 36z`}
      fill={DIM}
    />
    <path
      d={d`M${-45 + 3 * y} ${-28 - 7 * y}c7-8 18-11 30-11`}
      stroke={LIT}
      strokeWidth="6"
      strokeLinecap="round"
      fill="none"
    />
    <g transform={snout(n)}>
      <path
        d="M-29-6c2-14 14-18 33-18s32 4 34 18c1 12 6 22 6 34 0 21-14 29-40 29s-40-8-40-29c0-12 6-22 7-34z"
        fill={SNOUT}
      />
      <path
        d="M38-6c1 12 6 22 6 34 0 21-14 29-40 29-10 0-19-1-25-4 32 0 52-18 54-62 3 1 5 2 5 3z"
        fill={SNOUT3}
      />
      <path
        d="M-20-10c3-6 11-8 21-8"
        stroke={SNOUT2}
        strokeWidth="6"
        strokeLinecap="round"
        fill="none"
      />
    </g>
  </>
)
export const Nose = ({ n }) => (
  <g transform={snout(n)}>
    <ellipse cx="-9" cy="2" rx="5.4" ry="3.4" transform="rotate(38 -9 2)" fill="#2a150c" />
    <ellipse cx="17" cy="2" rx="5.4" ry="3.4" transform="rotate(-38 17 2)" fill="#2a150c" />
    <path d="M4 17v11" stroke="#2a150c" strokeWidth="3.4" strokeLinecap="round" />
  </g>
)
export const Whiskers = () => null
export const teeth = <path d="M-5-6h4.4v7H-4zM.6-6H5L4 1H.6z" fill="#ffe9bd" />

const Toes = ({ x, y = 0, w = 26 }) => (
  <>
    <path
      d={d`M${x - w / 2} ${y - 5}c0-6 5-8 ${w / 2}-8s${w / 2} 2 ${w / 2} 8c0 3-2 5-5 5h${10 - w}c-3 0-5-2-5-5z`}
      fill={FOOT}
    />
    <path
      d={d`M${x - w * 0.16} ${y - 6}v4M${x + w * 0.16} ${y - 6}v4`}
      stroke={SNOUT2}
      strokeWidth="2.4"
      strokeLinecap="round"
    />
  </>
)
export function Leg({ n, long, back }) {
  const w = n.arm / 2
  return (
    <>
      <path
        d={d`M${-w - 4}-10C${-w} ${long * 0.4} ${-w} ${long * 0.7} ${-w} ${long - 5}h${w * 2}C${w} ${long * 0.7} ${w} ${long * 0.4} ${w + 4}-10z`}
        fill={back ? DIM : FUR}
      />
      <Toes x={2} y={long} w={w * 2 + 7} />
    </>
  )
}

export function Sit({ n, arms = [0, 0] }) {
  const h = n.neck,
    t = 34 * n.chest,
    W = n.belly
  return {
    head: [4, -h - 20 * n.head],
    neck: [4, -h + 32 * n.head, t + 12],
    dip: h * 0.24,
    cape: [n.belly, h * 0.5],
    under: (
      <>
        <path
          d={d`M${-t} ${-h}C${-W} ${-h * 0.8} ${-W - 6} ${-h * 0.4} ${-W - 4} ${-h * 0.2}C${-W} 0 ${-W * 0.6} 0 0 0S${W} 0 ${W + 4} ${-h * 0.2}C${W + 6} ${-h * 0.4} ${W} ${-h * 0.8} ${t} ${-h}Q0 ${-h - 24} ${-t} ${-h}z`}
          fill={FUR}
        />
        <path
          d={d`M${t} ${-h}C${W} ${-h * 0.8} ${W + 6} ${-h * 0.4} ${W + 4} ${-h * 0.2}C${W} 0 ${W * 0.6} 0 ${W * 0.1} 0C${W * 0.7} ${-h * 0.2} ${W * 0.6} ${-h * 0.6} ${t * 0.4} ${-h}z`}
          fill={DIM}
        />
        <path
          d={d`M${-t * 0.7} ${-h}C${-W * 0.6} ${-h * 0.5} ${-W * 0.5} -6 0 -4S${W * 0.6} ${-h * 0.5} ${t * 0.7} ${-h}z`}
          fill={BELLY}
        />
        <path
          d={d`M${-W + 4} ${-h * 0.36}C${-W * 0.8} ${-h * 0.56} ${-W * 0.5} ${-h * 0.4} ${-W * 0.46} -6`}
          fill="none"
          stroke={LIT}
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        <Toes x={-W * 0.78} w={32} />
        <Toes x={W * 0.8} w={32} />
      </>
    ),
    limbs: [
      [-t * 0.5, -h * 0.5, arms[0], <Leg key="l" n={n} long={h * 0.5} />],
      [t * 0.54, -h * 0.5, arms[1], <Leg key="r" n={n} long={h * 0.5} />],
    ],
  }
}

export function Stand({ n, legs = [0, 0, 0, 0] }) {
  const x = n.long / 2,
    top = -n.leg - n.deep,
    low = -n.leg + 8
  const leg = (at, i, back) => [
    at,
    -n.leg - 4,
    legs[i],
    <Leg key={i} n={n} long={n.leg + 4} back={back} />,
  ]
  return {
    head: [x + 2, top + 8],
    neck: [x - 6, top + 58 * n.head, 34],
    back: [-6, top, n.long * 0.5],
    far: [leg(-x + 28, 0, true), leg(x - 6, 1, true)],
    under: (
      <>
        <path
          d={d`M${-x - 6} ${top + n.deep * 0.5}C${-x - 6} ${top + 8} ${-x + 12} ${top - 4} ${-x * 0.2} ${top - 2}S${x + 10} ${top - 4} ${x + 10} ${top + n.deep * 0.5}S${x * 0.6} ${low + 2} 0 ${low + 2}S${-x - 6} ${low + 4} ${-x - 6} ${top + n.deep * 0.5}z`}
          fill={FUR}
        />
        <path
          d={d`M${x + 10} ${top + n.deep * 0.5}C${x + 10} ${low} ${x * 0.6} ${low + 2} 0 ${low + 2}S${-x} ${low + 4} ${-x - 5} ${top + n.deep * 0.66}C${-x * 0.4} ${low - 6} ${x * 0.5} ${low - 8} ${x + 10} ${top + n.deep * 0.5}z`}
          fill={DIM}
        />
        <path
          d={d`M${-x + 12} ${top + 12}c10-6 26-8 42-7`}
          fill="none"
          stroke={LIT}
          strokeWidth="6"
          strokeLinecap="round"
        />
      </>
    ),
    limbs: [leg(-x + 16, 2), leg(x - 22, 3)],
  }
}

export function Lie({ n }) {
  const x = n.long * 0.56,
    h = n.deep + 4
  return {
    head: [x - 4, -48 * n.head],
    neck: null,
    back: [-14, -h + 3, n.long * 0.54],
    under: (
      <>
        <path
          d={d`M${-x} 0C${-x - 16} ${-h * 0.6} ${-x * 0.8} ${-h} ${-x * 0.1} ${-h}S${x} ${-h * 0.9} ${x + 8} -20L${x} 0z`}
          fill={FUR}
        />
        <path
          d={d`M${-x} 0C${-x * 0.4} ${-h * 0.24} ${x * 0.4} ${-h * 0.2} ${x + 6} -28L${x} 0z`}
          fill={DIM}
        />
        <path
          d={d`M${-x + 8} ${-h * 0.62}C${-x * 0.8} ${-h * 0.88} ${-x * 0.4} ${-h * 0.92} ${-x * 0.1} ${-h * 0.91}`}
          fill="none"
          stroke={LIT}
          strokeWidth="6"
          strokeLinecap="round"
        />
        <Toes x={-x + 26} w={36} />
      </>
    ),
    over: (
      <>
        <Toes x={x - 46} w={32} />
        <Toes x={x + 44} w={34} />
      </>
    ),
  }
}

export function Slump({ n }) {
  const h = n.neck * 0.94,
    W = n.belly * 1.12
  return {
    head: [3, -h - 18 * n.head],
    neck: [4, -h + 34 * n.head, 46],
    cape: [n.belly * 1.1, h * 0.44],
    under: (
      <>
        <path
          d={d`M-34 ${-h}C${-W} ${-h * 0.9} ${-W - 10} -14 ${-W * 0.7} -3C${-W * 0.3} 2 ${W * 0.3} 2 ${W * 0.7} -3C${W + 10} -14 ${W} ${-h * 0.9} 34 ${-h}z`}
          fill={FUR}
        />
        <path
          d={d`M34 ${-h}C${W} ${-h * 0.9} ${W + 10} -14 ${W * 0.7} -3C${W * 0.4} 1 ${W * 0.2} 1 0 1C${W * 0.7} -14 ${W * 0.7} ${-h * 0.7} 16 ${-h}z`}
          fill={DIM}
        />
        <ellipse cx="0" cy={-h * 0.42} rx={W * 0.7} ry={h * 0.42} fill={BELLY} />
        {[-1, 1].map((side) => (
          <g key={side} transform={`translate(${side * W * 0.76} -15) rotate(${side * 14})`}>
            <ellipse rx="16" ry="17" fill={FOOT} />
            <path
              d="M-6-13v10M0-14v11M6-13v10"
              stroke={SNOUT2}
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          </g>
        ))}
      </>
    ),
    limbs: [
      [-34, -h * 0.72, 26, <Leg key="l" n={n} long={h * 0.46} />],
      [36, -h * 0.72, -34, <Leg key="r" n={n} long={h * 0.46} />],
    ],
  }
}

// Up to the shoulders in warm water, in a tub of planks.
export function Tub({ n }) {
  const W = n.belly * 1.12 + 14,
    h = 46 + n.neck * 0.3
  return {
    ...Sit({ n }),
    head: [4, -h - (38 + 7 * (n.young ?? 0)) * n.head],
    neck: null,
    cape: null,
    limbs: [],
    tail: null,
    dip: h * 0.62,
    under: (
      <>
        <g className="pet-tub">
          <ellipse cy={-h} rx={W} ry="13" fill="#7a4a24" />
          <g className="pet-water">
            <ellipse cy={-h + 2} rx={W - 7} ry="9.5" fill="#86b6ee" />
          </g>
        </g>
        <g className="pet-soak">
          <path
            d={d`M${-n.wide * 0.62} ${-h - 34}C${-n.wide * 0.96} ${-h - 26} ${-n.wide * 1.02} ${-h - 4} ${-n.wide * 1.02} ${-h + 12}L${-n.wide * 0.9} -9H${n.wide * 0.9}L${n.wide * 1.02} ${-h + 12}C${n.wide * 1.02} ${-h - 4} ${n.wide * 0.96} ${-h - 26} ${n.wide * 0.62} ${-h - 34}z`}
            fill={FUR}
          />
          <path
            d={d`M${n.wide * 0.62} ${-h - 34}C${n.wide * 0.96} ${-h - 26} ${n.wide * 1.02} ${-h - 4} ${n.wide * 1.02} ${-h + 12}L${n.wide * 0.9} -9H${n.wide * 0.4}C${n.wide * 0.7} ${-h * 0.5} ${n.wide * 0.66} ${-h - 10} ${n.wide * 0.3} ${-h - 34}z`}
            fill={DIM}
          />
          <path
            d={d`M${-n.wide * 0.34} ${-h - 30}C${-n.wide * 0.6} ${-h} ${-n.wide * 0.56} ${-h * 0.6} ${-n.wide * 0.4} -10H${n.wide * 0.4}C${n.wide * 0.56} ${-h * 0.6} ${n.wide * 0.6} ${-h} ${n.wide * 0.34} ${-h - 30}z`}
            fill={BELLY}
          />
        </g>
      </>
    ),
    over: (
      <>
        <g className="pet-water">
          <path
            className="pet-wave"
            d={d`M${-W + 7} ${-h + 2}C${-W * 0.5} ${-h + 7} ${-W * 0.2} ${-h - 1} 0 ${-h + 3}S${W * 0.6} ${-h - 1} ${W - 7} ${-h + 2}C${W - 14} ${-h + 24} ${-W + 14} ${-h + 24} ${-W + 7} ${-h + 2}z`}
            fill="#a9cbf1"
          />
        </g>
        <path
          d={d`M${-W} ${-h}C${-W * 0.6} ${-h + 17} ${W * 0.6} ${-h + 17} ${W} ${-h}L${W - 9} -4C${W * 0.5} 5 ${-W * 0.5} 5 ${-W + 9} -4z`}
          fill="#c98645"
        />
        <path
          d={d`M${W} ${-h}L${W - 9} -4C${W * 0.7} 0 ${W * 0.5} 2 ${W * 0.3} 2.4L${W * 0.42} ${-h + 11}C${W * 0.7} ${-h + 9} ${W * 0.9} ${-h + 5} ${W} ${-h}z`}
          fill="#a3672f"
        />
        <path
          d={d`M${-W * 0.62} ${-h + 9}L${-W * 0.54} 0M${-W * 0.2} ${-h + 12}L${-W * 0.18} 3M${W * 0.2} ${-h + 12}L${W * 0.18} 3`}
          stroke="#a3672f"
          strokeWidth="2.6"
        />
        <path
          d={d`M${-W + 5} ${-h * 0.42}C${-W * 0.5} ${-h * 0.42 + 13} ${W * 0.5} ${-h * 0.42 + 13} ${W - 5} ${-h * 0.42}`}
          fill="none"
          stroke="#5c6068"
          strokeWidth="6"
        />
        {[-1, 1].map((side) => (
          <g key={side} className={side < 0 ? 'pet-paw' : 'pet-paw pet-paw2'}>
            <Toes x={side * n.wide * 0.66} y={-h + 20} w={n.arm + 9} />
          </g>
        ))}
        <g
          className="pet-steam"
          fill="none"
          stroke="#fff"
          strokeWidth="5"
          strokeLinecap="round"
          opacity=".75"
        >
          <path d={d`M${-W * 0.86} ${-h - 16}c-8-9 6-14 0-24`} />
          <path d={d`M${W * 0.86} ${-h - 20}c-8-9 6-14 0-24`} />
        </g>
      </>
    ),
  }
}

// Out of the water: it sits, and the drops fly when it shakes itself.
export function Wet({ n }) {
  const shape = Sit({ n })
  const [x, y] = shape.head
  const k = n.head
  return {
    ...shape,
    over: [
      [-66, -30, -34, -22],
      [-70, 4, -40, 4],
      [-52, -52, -20, -36],
      [70, -34, 34, -24],
      [74, 2, 40, 2],
      [54, -54, 22, -34],
      [-58, 34, -30, 22],
      [62, 36, 32, 20],
    ].map(([a, b, far, up], i) => (
      <g key={i} transform={d`translate(${x + a * k} ${y + b * k})`}>
        <g
          className="pet-spray"
          opacity="0"
          style={{ '--x': far + 'px', '--y': up + 'px', '--late': 0.3 + (i % 3) * 0.13 + 's' }}
        >
          <circle r="4.4" fill="#5a9be0" />
          <circle cx="-1.4" cy="-1.4" r="1.4" fill="#fff" />
        </g>
      </g>
    )),
  }
}

export function Curl({ n }) {
  return { ...Lie({ n }), turn: 3 }
}

// On its back, the belly up and all four feet in the air.
export function Back({ n }) {
  const x = n.long * 0.56,
    h = n.deep + 4,
    paw = n.leg * 0.4 + 14
  return {
    shift: -x * 0.62,
    head: [x + 24 * n.head, -57 * n.head],
    turn: 84,
    under: (
      <>
        <path
          d={d`M${-x} -10C${-x - 6} ${-h * 0.8} ${-x * 0.5} ${-h} 0 ${-h}S${x + 6} ${-h * 0.8} ${x + 4} -12C${x} 1 ${-x} 1 ${-x} -10z`}
          fill={FUR}
        />
        <path
          d={d`M${-x + 2} -16C${-x * 0.5} ${-h * 0.2} ${x * 0.5} ${-h * 0.2} ${x + 4} -18L${x + 3} -8C${x} 1 ${-x} 1 ${-x} -10z`}
          fill={DIM}
        />
        <path
          d={d`M${-x * 0.86} ${-h * 0.66}C${-x * 0.6} ${-h * 1.02} ${x * 0.6} ${-h * 1.03} ${x * 0.94} ${-h * 0.72}C${x * 0.5} ${-h * 0.5} ${-x * 0.5} ${-h * 0.46} ${-x * 0.86} ${-h * 0.66}z`}
          fill={BELLY}
        />
      </>
    ),
    far: [
      [-x * 0.5, -h * 0.84, 196, <Leg key="f1" n={n} long={paw} sock={0.5} back />],
      [x * 0.42, -h * 0.86, 160, <Leg key="f2" n={n} long={paw} sock={0.5} back />],
    ],
    limbs: [
      [-x * 0.68, -h * 0.76, 206, <Leg key="l" n={n} long={paw + 2} sock={0.5} />],
      [x * 0.62, -h * 0.76, 150, <Leg key="r" n={n} long={paw + 2} sock={0.62} />],
    ],
  }
}

export const Crown = () => (
  <>
    <circle cy="-15" r="16" fill="#f2901f" />
    <path d="M14-23A16 16 0 0 1-9-2C4-1 13-10 14-23z" fill="#d6700f" />
    <path d="M-9-20c1-4 4-6 8-7" stroke="#ffc36b" strokeWidth="3.6" strokeLinecap="round" fill="none" />
    <path d="M0-30c1-9 9-12 17-9-2 7-9 11-17 9z" fill="#4c7f46" />
    <path d="M0-29v-4" stroke="#6b3f27" strokeWidth="3" strokeLinecap="round" />
  </>
)

export function Up({ n }) {
  const leg = 24 + n.leg * 0.5,
    h = n.neck * 0.9,
    W = n.belly * 0.92
  return {
    dip: leg * 0.46,
    head: [4, -leg - h - 14 * n.head],
    neck: [4, -leg - h + 34 * n.head, 42],
    stands: [-1, 1].map((side) => (
      <g key={side} transform={d`translate(${side * W * 0.5} 0)`}>
        <path d={d`M-13 ${-leg - 8}h26l-2 ${leg + 4}h-22z`} fill={side < 0 ? FUR : DIM} />
        <Toes x={2} w={34} />
      </g>
    )),
    under: (
      <>
        <path
          d={d`M-34 ${-leg - h}C${-W} ${-leg - h * 0.8} ${-W - 4} ${-leg - h * 0.3} ${-W * 0.9} ${-leg}C${-W * 0.5} ${-leg + 15} ${W * 0.5} ${-leg + 15} ${W * 0.9} ${-leg}C${W + 4} ${-leg - h * 0.3} ${W} ${-leg - h * 0.8} 34 ${-leg - h}z`}
          fill={FUR}
        />
        <path
          d={d`M34 ${-leg - h}C${W} ${-leg - h * 0.8} ${W + 4} ${-leg - h * 0.3} ${W * 0.9} ${-leg}C${W * 0.6} ${-leg + 9} ${W * 0.3} ${-leg + 11} 0 ${-leg + 11}C${W * 0.7} ${-leg - 6} ${W * 0.7} ${-leg - h * 0.6} 14 ${-leg - h}z`}
          fill={DIM}
        />
        <path
          d={d`M-28 ${-leg - h}C${-W * 0.7} ${-leg - h * 0.5} ${-W * 0.5} ${-leg + 3} 0 ${-leg + 4}S${W * 0.7} ${-leg - h * 0.5} 28 ${-leg - h}z`}
          fill={BELLY}
        />
      </>
    ),
    limbs: [
      [-36, -leg - h * 0.62, 66, <Leg key="l" n={n} long={h * 0.5 + 8} />],
      [40, -leg - h * 0.62, -66, <Leg key="r" n={n} long={h * 0.5 + 8} />],
    ],
  }
}
export const Band = () => (
  <>
    <path d="M-57-26C-36-42 40-42 61-26l2 10C42-31-38-31-60-16z" fill="#d9303c" />
    <path d="M61-26l2 10C56-21 48-24 38-27l3-9c8 2 14 6 20 10z" fill="#a9202c" />
    <path d="M-12-38l1 10M16-38l-1 10" stroke="#fbf1e0" strokeWidth="3" />
  </>
)

export function Raised({ n, children }) {
  const x = n.belly + 26,
    y = -n.neck + 2
  return (
    <>
      <path
        d={d`M${n.belly * 0.6} ${-n.neck * 0.42}Q${x - 2} ${-n.neck * 0.4} ${x} ${y}`}
        fill="none"
        stroke={FUR}
        strokeWidth={n.arm + 1}
        strokeLinecap="round"
      />
      {children && <g transform={d`translate(${x} ${y - 7})`}>{children}</g>}
      <g transform={d`translate(${x} ${y - 7})`}>
        <path
          d="M-13 9C-15-1-15-13-10-13s4 4 5 6c0-6 0-12 5-12s5 6 5 12c1-2 1-6 5-6s5 12 3 22c-2 6-24 6-26 0z"
          fill={FOOT}
        />
        <ellipse cy="3" rx="7" ry="5" fill={SNOUT2} />
      </g>
    </>
  )
}
