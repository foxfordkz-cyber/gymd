import React from 'react'
import { d } from './petPath'

// The kitten: ink with one long and three short socks, a crooked blaze and an ear that never stood up.
// Every part stands on the ground at 0, 0 and looks to the right. y points down, so up is negative.
const FUR = '#3f414c',
  LIT = '#5e6170',
  DIM = '#2a2c35',
  CREAM = '#f9eddb',
  SHADE = '#e4cfb1',
  PINK = '#c9695d',
  PAD = '#e0786a'
export const colours = { fur: FUR, line: CREAM, nose: '#e0705f', cheek: '#e0786a', mouth: '#17181b' }

// newborn, small, half-grown, young cat
const SIZE = [
  { head: 0.94, ear: 0.72, neck: 46, wide: 37, leg: 22, long: 70, deep: 38, tail: 0.55, arm: 12 },
  { head: 1, ear: 1.04, neck: 66, wide: 41, leg: 32, long: 88, deep: 42, tail: 0.85, arm: 13 },
  { head: 1, ear: 1.1, neck: 88, wide: 46, leg: 44, long: 106, deep: 46, tail: 1.08, arm: 14 },
  { head: 1, ear: 1, neck: 108, wide: 52, leg: 54, long: 122, deep: 52, tail: 1.25, arm: 16 },
]
export function sizes(stage, strong) {
  const s = SIZE[stage]
  return {
    ...s,
    belly: s.wide,
    arm: s.arm * (1 + 0.4 * strong),
    chest: 1 + 0.16 * strong,
    // The blue eyes of a newborn kitten turn amber in the first weeks.
    eye: stage ? '#f3b01f' : '#6fa3dc',
    rim: stage ? '#c98a10' : '#4478b4',
  }
}

// Eyes and mouth stand low and wide on the skull, so it stays a child.
export const face = {
  eyes: [-25, 27],
  y: 7,
  r: 15.5,
  mouth: [3, 26],
  cheeks: [-40, 44, 22],
  crown: [2, -40],
  drop: [58, -8],
}

export function Ears({ n, near, far }) {
  return (
    <>
      <g transform="translate(-30 -22)">
        <g className="pet-ear" style={{ transform: `rotate(${near}deg) scale(${n.ear})` }}>
          <path d="M-20 14C-30-10-28-34-19-47c3-5 8-4 12 0 11 10 21 21 25 34z" fill={FUR} />
          <path d="M-14 0c-6-14-6-27-1-36 8 7 15 15 20 24z" fill={PINK} />
        </g>
      </g>
      <g transform="translate(32 -20)">
        <g className="pet-ear pet-ear2" style={{ transform: `rotate(${far}deg) scale(${n.ear})` }}>
          <path d="M-20-16c7-14 18-24 30-29 6-2 10 1 11 7 2 17 0 34-8 50z" fill={DIM} />
          <path d="M-10-14c5-10 13-18 22-23l3 2c1 12 0 22-4 32z" fill={PINK} />
          <path d="M-10-22C-4-33 5-41 15-47c9 3 17 12 18 23 0 4-3 6-7 5-11-4-23-5-36-3z" fill={LIT} />
        </g>
      </g>
    </>
  )
}

export const Skull = () => (
  <>
    <path
      d="M-54 8C-56-24-32-42 0-42S56-24 54 8c1 4 5 7 10 8-3 5-8 7-14 7C41 36 22 42 0 42s-41-6-50-19c-6 0-11-2-14-7 5-1 9-4 10-8z"
      fill={FUR}
    />
    <path
      d="M54 8c1 4 5 7 10 8-3 5-8 7-14 7C41 36 22 42 0 42c-14 0-27-2-36-8 46 6 78-6 90-26z"
      fill={DIM}
    />
    <path d="M-38-28c7-6 16-8 25-8" stroke={LIT} strokeWidth="5" strokeLinecap="round" fill="none" />
    <path
      d="M-5-24c3-3 7-1 8 6 2 11 5 17 12 21 12 5 17 12 15 21C27 35 17 42 1 42s-28-6-31-17c-2-9 5-16 14-20 8-4 9-11 8-16 0-6 1-10 3-13z"
      fill={CREAM}
    />
    <path d="M29 26C26 36 17 42 1 42c-14 0-25-4-29-13 24 8 46 5 57-3z" fill={SHADE} />
  </>
)
export const Nose = () => <path d="M-3 17c3-2 9-2 12 0 1 3-3 7-6 7s-7-4-6-7z" fill={colours.nose} />
export const Whiskers = () => (
  <path
    d="M-42 19l-24-5M-42 25l-23 4M46 19l24-5M46 25l23 4"
    stroke={CREAM}
    strokeWidth="2"
    strokeLinecap="round"
    opacity=".9"
  />
)

const TAILS = {
  hook: ['M0 0C-34-4-46-46-30-72', 'M-30-72C-22-86-4-82-8-66'],
  up: ['M0 0C-22-8-26-44-20-70', 'M-20-70C-18-80-16-86-12-92'],
  low: ['M0 0C-20 2-36 10-50 10', 'M-50 10C-58 10-64 8-70 4'],
  side: ['M0 0C26-4 44-18 44-40', 'M44-40C44-56 30-60 26-48'],
}
export function Tail({ n, at, how = 'hook', turn = 0, left }) {
  const [root, tip] = TAILS[how]
  return (
    <g transform={left ? `translate(${-at[0]} ${at[1]}) scale(-1 1)` : `translate(${at})`}>
      <g className="pet-tail" style={{ transform: `rotate(${turn}deg) scale(${n.tail})` }}>
        <g fill="none" strokeLinecap="round" strokeWidth={15}>
          <path d={root} stroke={FUR} />
          <path d={tip} stroke={CREAM} />
        </g>
      </g>
    </g>
  )
}

const Toes = ({ x, y = 0, w = 26, back }) => (
  <>
    <path
      d={d`M${x - w / 2} ${y - 4}c0-6 5-9 ${w / 2}-9s${w / 2} 3 ${w / 2} 9c0 3-2 4-5 4h${10 - w}c-3 0-5-1-5-4z`}
      fill={back ? SHADE : CREAM}
    />
    <path
      d={d`M${x - w * 0.13} ${y - 5}v4M${x + w * 0.18} ${y - 5}v4`}
      stroke={back ? '#c9ad88' : SHADE}
      strokeWidth="2"
      strokeLinecap="round"
    />
  </>
)

// A leg that hangs from its shoulder at 0, 0. `sock` is the part of it that is cream.
export function Leg({ n, long, sock, back }) {
  const w = n.arm / 2,
    s = long * sock
  return (
    <>
      <path
        d={d`M${-w - 2}-8C${-w} ${long * 0.4}${-w} ${long * 0.7}${-w} ${long - 6}h${w * 2}C${w} ${long * 0.7}${w} ${long * 0.4}${w + 2}-8z`}
        fill={back ? DIM : FUR}
      />
      <path
        d={d`M${-w} ${long - s}c${w * 0.6} 4 ${w * 1.4}-3 ${w * 2} 0V${long - 5}h${-w * 2}z`}
        fill={back ? SHADE : CREAM}
      />
      <Toes x={2} y={long} w={w * 2 + 8} back={back} />
    </>
  )
}

export function Sit({ n, arms = [0, 0] }) {
  const h = n.neck,
    t = 21 * n.chest,
    W = n.belly
  return {
    head: [2, -h - 24 * n.head],
    neck: [2, -h + 16, t + 9],
    cape: [n.belly, h * 0.56],
    tail: [W * 0.55, -10],
    under: (
      <>
        <path
          d={d`M${-t} ${-h}C${-t - 9} ${-h * 0.8}${-W + 2} ${-h * 0.6}${-W} ${-h * 0.3}C${-W - 3}-4${-W * 0.7} 0 0 0S${W + 3}-4 ${W} ${-h * 0.3}C${W - 2} ${-h * 0.6}${t + 9} ${-h * 0.8}${t} ${-h}z`}
          fill={FUR}
        />
        <path
          d={d`M${t} ${-h}C${t + 9} ${-h * 0.8}${W - 2} ${-h * 0.6}${W} ${-h * 0.3}C${W + 3}-4 ${W * 0.7} 0 ${W * 0.1} 0C${W * 0.7} ${-h * 0.2}${t * 1.2} ${-h * 0.5}${t * 0.4} ${-h}z`}
          fill={DIM}
        />
        <path
          d={d`M${-t} ${-h}C${-t - 3} ${-h * 0.86} ${-t * 0.9} ${-h * 0.72} ${-t * 0.5} ${-h * 0.68}C${-t * 0.3} ${-h * 0.56} ${-t * 0.12} ${-h * 0.5} 1 ${-h * 0.46}C${t * 0.2} ${-h * 0.52} ${t * 0.4} ${-h * 0.58} ${t * 0.6} ${-h * 0.68}C${t} ${-h * 0.76} ${t} ${-h * 0.86} ${t - 1} ${-h}z`}
          fill={CREAM}
        />
        <path
          d={d`M${-W + 4} ${-h * 0.32}C${-W * 0.7} ${-h * 0.5}${-W * 0.34} ${-h * 0.36}${-W * 0.36}-4`}
          fill="none"
          stroke={LIT}
          strokeWidth="4"
          strokeLinecap="round"
        />
        <Toes x={-W * 0.72} w={28} />
        <Toes x={W * 0.76} w={28} back />
      </>
    ),
    limbs: [
      [-t * 0.62, -h * 0.5, arms[0], <Leg key="l" n={n} long={h * 0.5} sock={0.26} />],
      [t * 0.66, -h * 0.5, arms[1], <Leg key="r" n={n} long={h * 0.5} sock={0.62} />],
    ],
  }
}

// Seen from the side. Four legs, the far ones are darker.
export function Stand({ n, legs = [0, 0, 0, 0] }) {
  const x = n.long / 2,
    top = -n.leg - n.deep,
    low = -n.leg + 6
  const thigh = (
    <path
      d={d`M${-x + 2} ${low - 4}C${-x - 2} ${top + n.deep * 0.5} ${-x + 8} ${top + n.deep * 0.34} ${-x + 20} ${top + n.deep * 0.36}C${-x + 40} ${top + n.deep * 0.4} ${-x + 38} ${low - 2} ${-x + 17 + n.arm / 2} ${low + n.leg * 0.3}h${-n.arm - 2}z`}
      fill={FUR}
    />
  )
  const leg = (at, i, sock, back) => [
    at,
    -n.leg - 4,
    legs[i],
    <Leg key={i} n={n} long={n.leg + 4} sock={sock} back={back} />,
  ]
  return {
    head: [x + 4, top - 16 * n.head],
    neck: [x - 6, top + 21, 25],
    back: [0, top, n.long * 0.5],
    tail: [-x + 6, top + 12],
    far: [leg(-x + 24, 0, 0.3, true), leg(x - 6, 1, 0.3, true)],
    under: (
      <>
        <path
          d={d`M${-x - 1} ${top + n.deep * 0.55}C${-x - 2} ${top + 8} ${-x + 10} ${top} ${-x + 28} ${top + 1}C${-x * 0.2} ${top + 5} ${x * 0.3} ${top + 2} ${x - 14} ${top - 8}C${x + 10} ${top - 12} ${x + 14} ${top + 14} ${x + 6} ${low - 12}C${x - 6} ${low + 4} ${x * 0.2} ${low + 4} 0 ${low + 2}S${-x + 14} ${low + 10} ${-x + 4} ${low - 2}Q${-x - 1} ${low - 12} ${-x - 1} ${top + n.deep * 0.55}z`}
          fill={FUR}
        />
        <path
          d={d`M${x + 8} ${low - 18}C${x - 2} ${low + 5}${x * 0.2} ${low + 4} 0 ${low + 2}S${-x + 14} ${low + 10} ${-x + 6} ${low}C${-x * 0.4} ${low - 6} ${x * 0.6} ${low - 2} ${x + 8} ${low - 18}z`}
          fill={DIM}
        />
        <path
          d={d`M${x + 10} ${top + 6}C${x + 12} ${top + n.deep * 0.5}${x + 2} ${low - 6}${x - 12} ${low - 8}C${x - 10} ${top + n.deep * 0.5}${x - 12} ${top + 16}${x - 12} ${top}z`}
          fill={CREAM}
        />
        <path
          d={d`M${-x + 16} ${top + 8}c10-4 22-4 34-2`}
          fill="none"
          stroke={LIT}
          strokeWidth="4.5"
          strokeLinecap="round"
        />
      </>
    ),
    limbs: [leg(-x + 16, 2, 0.24), leg(x - 18, 3, 0.62)],
    over: thigh,
  }
}

// On the belly, the chin near the floor.
export function Lie({ n }) {
  const x = n.long * 0.56,
    h = n.deep + 6
  return {
    head: [x - 6, -36 * n.head],
    neck: [x - 26, -30, 22],
    back: [-10, -h + 4, n.long * 0.56],
    tail: [-x + 6, -12],
    under: (
      <>
        <path
          d={d`M${-x} 0C${-x - 8} ${-h * 0.7}${-x * 0.6} ${-h}${-x * 0.1} ${-h}S${x} ${-h * 0.8}${x + 6}-20L${x} 0z`}
          fill={FUR}
        />
        <path
          d={d`M${-x} 0C${-x * 0.4} ${-h * 0.2}${x * 0.4} ${-h * 0.16}${x + 4}-24L${x} 0z`}
          fill={DIM}
        />
        <path
          d={d`M${-x + 14} ${-h * 0.66}C${-x * 0.6} ${-h * 0.92}${-x * 0.3} ${-h * 0.92}${-x * 0.1} ${-h * 0.9}`}
          fill="none"
          stroke={LIT}
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        <Toes x={-x + 24} w={32} />
      </>
    ),
    over: (
      <>
        <Toes x={x - 34} w={28} />
        <Toes x={x + 34} w={30} />
      </>
    ),
  }
}

// Like a person after a big dinner: on the seat, the soles to the front.
export function Slump({ n }) {
  const h = n.neck * 0.92,
    W = n.belly * 1.16
  const Sole = ({ x, turn }) => (
    <g transform={`translate(${x} -16) rotate(${turn})`}>
      <ellipse rx="14" ry="18" fill={CREAM} />
      <ellipse cy="5" rx="7" ry="6" fill={PAD} />
      <circle cx="-7" cy="-7" r="3" fill={PAD} />
      <circle cy="-10" r="3" fill={PAD} />
      <circle cx="7" cy="-7" r="3" fill={PAD} />
    </g>
  )
  return {
    head: [2, -h - 22 * n.head],
    neck: [1, -h + 17, 33],
    cape: [n.belly * 1.12, h * 0.5],
    tail: [W * 0.6, -8],
    under: (
      <>
        <path
          d={d`M-24 ${-h}C${-W} ${-h * 0.86}${-W - 6}-10${-W * 0.6}-2C${-W * 0.3} 2 ${W * 0.3} 2 ${W * 0.6}-2C${W + 6}-10 ${W} ${-h * 0.86} 24 ${-h}z`}
          fill={FUR}
        />
        <path
          d={d`M24 ${-h}C${W} ${-h * 0.86}${W + 6}-10 ${W * 0.6}-2C${W * 0.4} 1 ${W * 0.2} 1 0 1C${W * 0.7}-14 ${W * 0.6} ${-h * 0.7} 12 ${-h}z`}
          fill={DIM}
        />
        <ellipse cx="0" cy={-h * 0.42} rx={W * 0.66} ry={h * 0.42} fill={CREAM} />
        <path
          d={d`M${W * 0.66} ${-h * 0.42}C${W * 0.66} ${-h * 0.18}${W * 0.36} 0 0 0C${-W * 0.24} 0${-W * 0.44} ${-h * 0.08}${-W * 0.55} ${-h * 0.18}C0 ${-h * 0.02}${W * 0.5} ${-h * 0.14}${W * 0.66} ${-h * 0.42}z`}
          fill={SHADE}
        />
        <path d={d`M-22 ${-h + 1}c6 10 38 10 44 0z`} fill={CREAM} />
        <Sole x={-W * 0.72} turn={-16} />
        <Sole x={W * 0.74} turn={16} />
      </>
    ),
    limbs: [
      [-23, -h * 0.82, 22, <Leg key="l" n={n} long={h * 0.5} sock={0.26} />],
      [25, -h * 0.82, -30, <Leg key="r" n={n} long={h * 0.5} sock={0.62} />],
    ],
  }
}

// Rolled up, the tail over the nose.
export function Curl({ n }) {
  const w = n.long * 0.6,
    h = n.deep + 14
  return {
    head: [w * 0.4, -43 * n.head],
    turn: 9,
    neck: [w * 0.2, -26, 24],
    back: [-8, -h, n.long * 0.6],
    under: (
      <>
        <path
          d={d`M${-w} -14C${-w - 6} ${-h * 0.8}${-w * 0.5} ${-h} 0 ${-h}S${w + 8} ${-h * 0.8}${w + 4}-14C${w} 1 ${-w} 1${-w}-14z`}
          fill={FUR}
        />
        <path
          d={d`M${-w} -14C${-w * 0.4} ${-6}${w * 0.5}-6 ${w + 4}-14C${w} 1${-w} 1${-w}-14z`}
          fill={DIM}
        />
        <path
          d={d`M${-w + 10} ${-h * 0.6}C${-w * 0.7} ${-h * 0.88}${-w * 0.3} ${-h * 0.92}${-w * 0.1} ${-h * 0.92}`}
          fill="none"
          stroke={LIT}
          strokeWidth="4.5"
          strokeLinecap="round"
        />
      </>
    ),
    over: (
      <g fill="none" strokeLinecap="round">
        <path
          d={d`M${-w + 10} -14C${-w * 0.6} -4 ${w * 0.2} -5 ${w * 0.62} -9`}
          stroke={DIM}
          strokeWidth="22"
        />
        <path
          d={d`M${-w + 10} -15C${-w * 0.6} -6 ${w * 0.2} -7 ${w * 0.62} -11`}
          stroke={FUR}
          strokeWidth="17"
        />
        <path
          d={d`M${w * 0.5} -9C${w * 0.74} -10 ${w * 0.96} -13 ${w + 6} -26`}
          stroke={SHADE}
          strokeWidth="20"
        />
        <path
          d={d`M${w * 0.5} -10C${w * 0.74} -11 ${w * 0.96} -14 ${w + 6} -27`}
          stroke={CREAM}
          strokeWidth="16"
        />
      </g>
    ),
  }
}

// On its back, the belly up and all four feet in the air.
export function Back({ n }) {
  const x = n.long * 0.56,
    h = n.deep + 8,
    paw = n.leg * 0.4 + 14
  return {
    shift: -x * 0.4,
    head: [x + 20 * n.head, -51 * n.head],
    turn: 82,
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
          fill={CREAM}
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

// On two legs, the arms to the front: for the squats after a training of its people. The legs stand on
// the ground, everything else goes down with the hips by `dip`.
export function Up({ n }) {
  const leg = 26 + n.leg * 0.5,
    h = n.neck * 0.84,
    W = n.belly * 0.86
  return {
    dip: leg * 0.5,
    head: [2, -leg - h - 22 * n.head],
    neck: [2, -leg - h + 18, 30],
    tail: [-W * 0.7, -leg - 6],
    stands: [-1, 1].map((side) => (
      <g key={side} transform={d`translate(${side * W * 0.55} 0)`}>
        <path d={d`M-11 ${-leg - 8}h22l-2 ${leg + 4}h-18z`} fill={side < 0 ? FUR : DIM} />
        <Toes x={2} w={30} back={side > 0} />
      </g>
    )),
    under: (
      <>
        <path
          d={d`M-22 ${-leg - h}C${-W * 0.9} ${-leg - h * 0.8} ${-W - 4} ${-leg - h * 0.3} ${-W * 0.86} ${-leg}C${-W * 0.5} ${-leg + 14} ${W * 0.5} ${-leg + 14} ${W * 0.86} ${-leg}C${W + 4} ${-leg - h * 0.3} ${W * 0.9} ${-leg - h * 0.8} 22 ${-leg - h}z`}
          fill={FUR}
        />
        <path
          d={d`M22 ${-leg - h}C${W * 0.9} ${-leg - h * 0.8} ${W + 4} ${-leg - h * 0.3} ${W * 0.86} ${-leg}C${W * 0.6} ${-leg + 8} ${W * 0.3} ${-leg + 10} 0 ${-leg + 10}C${W * 0.7} ${-leg - 6} ${W * 0.6} ${-leg - h * 0.6} 10 ${-leg - h}z`}
          fill={DIM}
        />
        <path
          d={d`M-20 ${-leg - h}C${-W * 0.62} ${-leg - h * 0.5} ${-W * 0.44} ${-leg + 2} 0 ${-leg + 3}S${W * 0.62} ${-leg - h * 0.5} 20 ${-leg - h}z`}
          fill={CREAM}
        />
      </>
    ),
    limbs: [
      [-24, -leg - h * 0.74, 62, <Leg key="l" n={n} long={h * 0.56 + 8} sock={0.3} />],
      [26, -leg - h * 0.74, -62, <Leg key="r" n={n} long={h * 0.56 + 8} sock={0.5} />],
    ],
  }
}
export const Band = () => (
  <>
    <path d="M-50-14C-30-31 30-31 51-14l2 9C32-21-32-21-53-5z" fill="#d9303c" />
    <path d="M51-14l2 9C46-11 38-14 29-16l3-8c8 2 14 6 19 10z" fill="#a9202c" />
    <path d="M-10-27l1 9M14-27l-1 9" stroke="#fbf1e0" strokeWidth="3" />
  </>
)

// The front paw in the air, in front of everything: for a high five and for a very small dumbbell.
export function Raised({ n, children }) {
  const t = 21 * n.chest,
    x = n.belly + 27,
    y = -n.neck - 12
  return (
    <>
      <path
        d={d`M${t * 0.7} ${-n.neck * 0.56}Q${x - 4} ${-n.neck * 0.5} ${x} ${y}`}
        fill="none"
        stroke={FUR}
        strokeWidth={n.arm + 2}
        strokeLinecap="round"
      />
      {children && <g transform={d`translate(${x} ${y - 7})`}>{children}</g>}
      <g transform={d`translate(${x} ${y - 8})`}>
        <path d="M-9 14h18v8c-6-3-12 2-18 0z" fill={CREAM} />
        <ellipse rx="14" ry="15" fill={CREAM} />
        <ellipse cy="5" rx="6.5" ry="5.4" fill={PAD} />
        <circle cx="-7" cy="-5" r="2.8" fill={PAD} />
        <circle cy="-8" r="2.8" fill={PAD} />
        <circle cx="7" cy="-5" r="2.8" fill={PAD} />
      </g>
    </>
  )
}
