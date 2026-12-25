import React from 'react'
import { d } from './petPath'

// Things of the pet: its bowl, toys, bed and clothes. Flat, three tones, light from the top left.
// Everything stands on the ground at 0, 0.
export const RED = ['#d9303c', '#ee6a62', '#a9202c'],
  BLUE = ['#2f62b5', '#5a8ad2', '#214a8d'],
  GOLD = ['#edb51c', '#ffd467', '#c58d0c']
const CREAM = '#fbf1e0',
  SHADE = '#e4cfb1',
  INK = '#17181b'

// The horns of a ram, the oldest figure of Kazakh felt.
export const Horns = ({ x = 0, y = 0, s = 1, stroke = CREAM, w = 3 }) => (
  <path
    transform={`translate(${x} ${y}) scale(${s})`}
    d="M0 9V0C0-11-14-11-14-2c0 7 9 7 9 1M0 0c0-11 14-11 14-2 0 7-9 7-9 1M-5 9H5"
    fill="none"
    stroke={stroke}
    strokeWidth={w}
    strokeLinecap="round"
    strokeLinejoin="round"
  />
)

// `food` is a drawing in a box of 64. It lies behind the front wall. Without it `full` from 0 to 1 shows a
// heap of something warm.
export function Bowl({ full = 0, w = 74, tone = BLUE, food }) {
  const r = w / 2,
    big = w * 0.86
  return (
    <>
      <ellipse cy="-26" rx={r} ry={r * 0.24} fill={tone[1]} />
      <ellipse cy="-25.4" rx={r * 0.84} ry={r * 0.17} fill={tone[2]} />
      {food && (
        <svg x={-big / 2} y={-22 - big * 0.8} width={big} height={big} viewBox="0 0 64 64">
          {food}
        </svg>
      )}
      {!food && full > 0 && (
        <path
          d={d`M${-r * 0.8} -25C${-r * 0.6} ${-27 - 20 * full} ${r * 0.6} ${-27 - 20 * full} ${r * 0.8} -25V-16H${-r * 0.8}z`}
          fill="#c98645"
        />
      )}
      <path
        d={d`M${-r} -26C${-r * 0.7} ${-26 + r * 0.32} ${r * 0.7} ${-26 + r * 0.32} ${r} -26L${r * 0.62} 0H${-r * 0.62}z`}
        fill={tone[0]}
      />
      <path
        d={d`M${r * 0.5} ${-26 + r * 0.2}C${r * 0.76} ${-26 + r * 0.14} ${r * 0.92} ${-26 + r * 0.06} ${r} -26L${r * 0.62} 0H${r * 0.2}z`}
        fill={tone[2]}
      />
      <Horns y={-9} s={0.62} stroke={CREAM} w={3.4} />
    </>
  )
}

// Tipped over, so that everybody can see there is nothing in it.
export const EmptyBowl = () => (
  <g transform="translate(0 -23) rotate(-14)">
    <path d="M-34 6C-30 22-18 27 2 27s32-6 34-22z" fill={BLUE[2]} />
    <ellipse rx="37" ry="22" fill={BLUE[1]} />
    <ellipse rx="30" ry="16.5" fill={BLUE[0]} />
    <path d="M-28-6c6-7 17-10 28-10s23 4 28 10c-8-4-18-5-28-5s-20 1-28 5z" fill={BLUE[2]} />
    <ellipse cx="2" cy="6" rx="17" ry="6.5" fill={BLUE[1]} />
    <path d="M8 5h1M-3 8h1" stroke="#f0c98a" strokeWidth="3.4" strokeLinecap="round" />
  </g>
)

export const Dumbbell = () => (
  <>
    <path d="M-20-17h42" stroke="#8a909a" strokeWidth="8" strokeLinecap="round" />
    <path d="M-20-20h42" stroke="#c2c8d0" strokeWidth="2.6" strokeLinecap="round" />
    {[-30, 31].map((x) => (
      <g key={x} transform={`translate(${x} 0)`}>
        <rect x="-11" y="-34" width="22" height="34" rx="6" fill={RED[0]} />
        <rect x="3" y="-34" width="8" height="34" rx="4" fill={RED[2]} />
        <path d="M-6-28v14" stroke={RED[1]} strokeWidth="3.6" strokeLinecap="round" />
      </g>
    ))}
  </>
)

export const Kettlebell = () => (
  <>
    <path
      d="M-12-34C-14-52 14-52 12-34"
      fill="none"
      stroke="#5c6068"
      strokeWidth="7"
      strokeLinecap="round"
    />
    <path d="M-24-18c0-12 11-20 24-20s24 8 24 20C24-6 18 0 12 0h-24c-6 0-12-6-12-18z" fill={RED[0]} />
    <path d="M24-18C24-6 18 0 12 0H0c14-6 17-24 12-35 7 3 12 9 12 17z" fill={RED[2]} />
    <path d="M-16-18c0-6 4-10 9-12" fill="none" stroke={RED[1]} strokeWidth="4" strokeLinecap="round" />
  </>
)

export const Pillow = () => (
  <>
    <path
      d="M-44-50c-7-3-12 4-7 10 6 9 6 21 0 31-5 6 1 13 8 10 28-7 58-7 86 0 7 3 13-4 8-10-6-10-6-22 0-31 5-6 0-13-7-10-28 7-60 7-88 0z"
      fill="#9fc0ea"
    />
    <path
      d="M51-9c5 6-1 13-8 10-28-7-58-7-86 0-4 2-8 0-9-3 36-10 76-8 98-26 1 7 2 13 5 19z"
      fill="#7da4d6"
    />
    <path
      d="M-38-43c20 5 42 6 62 4"
      stroke="#c7dcf6"
      strokeWidth="4.5"
      strokeLinecap="round"
      fill="none"
    />
  </>
)

export const Wool = ({ thread = true }) => (
  <>
    {thread && (
      <path
        d="M12-3c14 6 22-6 34 0s18 2 24-2"
        fill="none"
        stroke={GOLD[0]}
        strokeWidth="3.4"
        strokeLinecap="round"
      />
    )}
    <circle cy="-21" r="21" fill={GOLD[0]} />
    <path d="M20-28A21 21 0 0 1-12-4c16 0 29-9 32-24z" fill={GOLD[2]} />
    <path
      d="M-17-30C-8-24 0-14 3-2M-10-38C1-32 11-21 14-8M-19-18c5 3 10 9 12 15M-15-35c10-3 22-1 31 5M-20-26c13-4 28-2 39 6"
      fill="none"
      stroke={GOLD[1]}
      strokeWidth="2.6"
      strokeLinecap="round"
    />
  </>
)

// Blue, a red one gets lost on the carpet.
export const Cup = () => (
  <>
    <path d="M14-24c14-3 14 15-1 14" fill="none" stroke={BLUE[0]} strokeWidth="5" />
    <path d="M-17-28h34l-4 24c0 3-3 4-5 4H-8c-3 0-5-1-5-4z" fill={BLUE[0]} />
    <path d="M6-28h11l-4 24c0 3-3 4-5 4H2c3-8 4-18 4-28z" fill={BLUE[2]} />
    <ellipse cy="-28" rx="17" ry="4.6" fill={BLUE[1]} />
    <ellipse cy="-27.6" rx="13" ry="3" fill="#8d4a1f" />
    <g
      className="pet-steam"
      fill="none"
      stroke="#fff"
      strokeWidth="3.4"
      strokeLinecap="round"
      opacity=".8"
    >
      <path d="M-6-38c-5-6 4-9 0-15" />
      <path d="M5-39c-5-6 4-9 0-15" />
    </g>
  </>
)

// A felt blanket over somebody who lies: `x` is half its width, `h` the height of the back.
export function Blanket({ x, h }) {
  return (
    <>
      <path
        d={d`M${-x - 8} 1C${-x - 14} ${-h * 0.76} ${-x * 0.6} ${-h - 7} ${-x * 0.05} ${-h - 7}C${x * 0.4} ${-h - 7} ${x * 0.66} ${-h * 0.8} ${x * 0.7} ${-h * 0.5}L${x * 0.62} 1z`}
        fill={RED[0]}
      />
      <path
        d={d`M${-x - 8} 1C${-x * 0.5} ${-h * 0.26} ${x * 0.3} ${-h * 0.2} ${x * 0.69} ${-h * 0.5}L${x * 0.62} 1z`}
        fill={RED[2]}
      />
      <path
        d={d`M${-x * 0.86} ${-h * 0.62}C${-x * 0.6} ${-h * 0.9} ${-x * 0.35} ${-h * 0.96} ${-x * 0.1} ${-h * 0.98}`}
        fill="none"
        stroke={RED[1]}
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <Horns x={-x * 0.52} y={-h * 0.4} s={1} w={3.6} />
      <Horns x={x * 0.1} y={-h * 0.44} s={1} w={3.6} />
      <path
        d={d`M${x * 0.66} ${-h * 0.56}q8 ${h * 0.24}-2 ${h * 0.56}`}
        fill="none"
        stroke={CREAM}
        strokeWidth="9"
        strokeLinecap="round"
      />
    </>
  )
}

// A wet cloth on a hot forehead.
export const Compress = () => (
  <>
    <path
      d="M-33 5C-22-7 20-9 35 4c4 5 7 13 6 20-5 4-10 1-14-1-6-2-9 2-15 3-7 0-10-3-17-3s-10 3-16 2c-5 0-9-5-15-2-3-6 0-13 3-18z"
      fill="#fff"
    />
    <path
      d="M35 4c4 5 7 13 6 20-5 4-10 1-14-1-6-2-9 2-15 3-5 0-8-2-12-3 14-2 25-8 30-21z"
      fill="#c6d8ee"
    />
    <path
      d="M-25 6c12-5 28-6 42-4M-27 15c8-3 17-4 26-3"
      fill="none"
      stroke="#c6d8ee"
      strokeWidth="3"
      strokeLinecap="round"
    />
  </>
)
export const Drop = () => (
  <path
    d="M0-9c5 6 7 9 7 12a7 7 0 0 1-14 0c0-3 2-6 7-12z"
    fill="#5a9be0"
    stroke="#fff"
    strokeWidth="1.6"
  />
)

// What it wears. `at` is the place on its body, `w` half the width there.
export function Scarf({ w, long = 34 }) {
  return (
    <>
      <path
        d={d`M${w * 0.35} 2c8 8 10 ${long * 0.6} 8 ${long}l-15 1c1 ${-long * 0.36} -2 ${-long * 0.66} -8 ${-long * 0.86}z`}
        fill={RED[2]}
      />
      <path d={d`M${w * 0.35 - 6} ${long - 2}l14-1`} stroke={CREAM} strokeWidth="3.4" />
      <path
        d={d`M${-w - 3}-6C${-w * 0.4} 5 ${w * 0.4} 5 ${w + 3}-6l1 9C${w * 0.5} 16 ${-w * 0.5} 16 ${-w - 4} 3z`}
        fill={RED[0]}
      />
      <path
        d={d`M${w + 4} 3C${w * 0.5} 16 ${-w * 0.5} 16 ${-w - 4} 3c${w * 0.6} 7 ${w * 1.4} 7 ${w * 2 + 8} 0z`}
        fill={RED[2]}
      />
      <path d={d`M${-w * 0.55} 1.5l-2 9M${w * 0.1} 3.5v9`} stroke={CREAM} strokeWidth="3.4" />
    </>
  )
}
// The small round cap of Kazakh men, women and children.
export const Takiya = () => (
  <>
    <path d="M-25 1C-25-17-18-25 0-25S25-17 25 1C10 7-10 7-25 1z" fill={BLUE[0]} />
    <path d="M25 1C18 4 10 5 3 5.4 12-2 14-14 9-24 20-22 25-14 25 1z" fill={BLUE[2]} />
    <path d="M-25-5c14 6 36 6 50 0l0 6c-15 6-35 6-50 0z" fill={GOLD[0]} />
    <Horns x={-1} y={-13} s={0.62} stroke={GOLD[1]} w={3.6} />
    <circle cy="-26" r="3.4" fill={GOLD[0]} />
  </>
)
export const Bell = ({ w }) => (
  <>
    <path
      d={d`M${-w - 2}-5C${-w * 0.4} 5 ${w * 0.4} 5 ${w + 2}-5l1 6C${w * 0.5} 11 ${-w * 0.5} 11 ${-w - 3} 1z`}
      fill={RED[0]}
    />
    <g className="pet-bell">
      <path d="M-9 20c2-3 2-6 2-9 0-8 14-8 14 0 0 3 0 6 2 9z" fill={GOLD[0]} />
      <path d="M2 5c5 0 5 3 5 6 0 3 0 6 2 9H2c2-5 2-10 0-15z" fill={GOLD[2]} />
      <circle cy="22" r="3" fill={INK} />
    </g>
  </>
)
// `W` is half the width of the body, `h` how far the blanket hangs down in front.
export const Cape = ({ w, W, h }) => (
  <>
    <path
      d={d`M${-w * 0.7} -6C${-W * 0.9} ${h * 0.3} ${-W} ${h * 0.6} ${-W * 0.94} ${h}C${-W * 0.4} ${h + 13} ${W * 0.4} ${h + 13} ${W * 0.94} ${h}C${W} ${h * 0.6} ${W * 0.9} ${h * 0.3} ${w * 0.7} -6z`}
      fill={RED[0]}
    />
    <path
      d={d`M${W * 0.94} ${h}C${W} ${h * 0.6} ${W * 0.9} ${h * 0.3} ${w * 0.7} -6h-14C${W * 0.6} ${h * 0.3} ${W * 0.6} ${h * 0.7} ${W * 0.4} ${h + 8.6}C${W * 0.6} ${h + 7} ${W * 0.8} ${h + 4} ${W * 0.94} ${h}z`}
      fill={RED[2]}
    />
    <path
      d={d`M${-W * 0.94} ${h - 6}C${-W * 0.4} ${h + 7} ${W * 0.4} ${h + 7} ${W * 0.94} ${h - 6}`}
      fill="none"
      stroke={GOLD[0]}
      strokeWidth="4.5"
    />
    <Horns y={h * 0.5 + 2} s={0.9} w={3.4} />
    <Horns x={-W * 0.56} y={h * 0.5 - 1} s={0.8} w={3.4} />
    <Horns x={W * 0.56} y={h * 0.5 - 1} s={0.8} w={3.4} />
  </>
)
// The small blanket: over the back of somebody who stands, over the shoulders of somebody who sits.
export const Cloth = ({ w, h }) => (
  <>
    <path
      d={d`M${-w * 0.5}-3C${-w * 0.2}-7 ${w * 0.2}-7 ${w * 0.5}-3L${w * 0.56} ${h}C${w * 0.2} ${h + 5} ${-w * 0.2} ${h + 5} ${-w * 0.56} ${h}z`}
      fill={RED[0]}
    />
    <path
      d={d`M${w * 0.5}-3L${w * 0.56} ${h}C${w * 0.4} ${h + 3} ${w * 0.3} ${h + 4} ${w * 0.16} ${h + 4}L${w * 0.2}-5.4z`}
      fill={RED[2]}
    />
    <path
      d={d`M${-w * 0.55} ${h - 6}C${-w * 0.2} ${h - 1} ${w * 0.2} ${h - 1} ${w * 0.55} ${h - 6}`}
      fill="none"
      stroke={GOLD[0]}
      strokeWidth="4.5"
    />
    <Horns y={h * 0.4} s={0.8} w={3.4} />
  </>
)
