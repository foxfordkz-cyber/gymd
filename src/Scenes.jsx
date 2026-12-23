import React from 'react'
import { front } from './outline.js'
import { art } from './foodArt'
import './scenes.css'

// The drawn moments of the day: water, a road, a night, a plate. Everything here is a picture of a
// number that stands next to it as text, so the pictures are hidden from screen readers.

const limit = (n) => Math.min(1, Math.max(0, n || 0))

// Water that rises inside a card.
export const Waves = ({ part }) => (
  <span className="waves" style={{ '--level': limit(part) }} aria-hidden="true">
    {['back', 'fore'].map((name) => (
      <svg key={name} className={name} viewBox="0 0 800 200" preserveAspectRatio="none">
        <path d="M0 12C50 0 50 0 100 12s50 12 100 0 50-12 100 0 50 12 100 0 50-12 100 0 50 12 100 0 50-12 100 0 50 12 100 0v188H0z" />
      </svg>
    ))}
  </span>
)

// `id` keeps the glasses of one page apart.
export const Glass = ({ full, id, order = 0 }) => (
  <svg viewBox="0 0 40 48" aria-hidden="true">
    <path className="glass-wall" d="M4 3h32l-3 38c0 3-2 5-5 5H12c-3 0-5-2-5-5z" />
    <clipPath id={'glass-' + id}>
      <path d="M7 10h26l-2.4 30c0 2-1 3-3 3H12.4c-2 0-3-1-3-3z" />
    </clipPath>
    <g clipPath={`url(#glass-${id})`}>
      <rect
        className="poured"
        x="4"
        y="10"
        width="32"
        height="34"
        fill="#4d8fe0"
        style={{ '--level': limit(full), '--order': order }}
      />
    </g>
    <path d="M10 9l2 26" stroke="#fff" strokeOpacity=".8" strokeWidth="2.4" strokeLinecap="round" />
  </svg>
)

// A glass for every 250 ml of the goal, the last one can be half full.
export function Glasses({ ml, goal, size = 250 }) {
  const count = Math.min(16, Math.max(1, Math.round(goal / size)))
  return (
    <div className="glasses" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <Glass key={i} id={i} full={ml / size - i} order={i} />
      ))}
    </div>
  )
}

// The road of the day goes from the lower left corner to the flag in the mountains.
const ROAD = [
  [-6, 128, 60, 134, 70, 98, 132, 104],
  [132, 104, 194, 110, 186, 128, 246, 116],
  [246, 116, 296, 106, 250, 84, 312, 74],
]
const bezier = ([x0, y0, x1, y1, x2, y2, x3, y3], t) => {
  const u = 1 - t
  const at = (a, b, c, d) => u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d
  return [at(x0, x1, x2, x3), at(y0, y1, y2, y3)]
}
const TRAIL = ROAD.flatMap((curve) => Array.from({ length: 20 }, (_, i) => bezier(curve, i / 19)))
const LONG = TRAIL.reduce((all, [x, y], i) => {
  all.push(i ? all[i - 1] + Math.hypot(x - TRAIL[i - 1][0], y - TRAIL[i - 1][1]) : 0)
  return all
}, [])

// Stands on the point 0, 0.
export const Person = ({ coat = '#d9303c' }) => (
  <>
    <ellipse cx="0" cy="1" rx="9" ry="3" fill="#8f5123" />
    <path d="M-1-10l-4 10M1-10l5 9" stroke="#17181b" strokeWidth="4" strokeLinecap="round" />
    <path d="M-5-22c0-3 2-5 5-5s5 2 5 5v12H-5z" fill={coat} />
    <path d="M3-22l6 6M-4-21l-4 7" stroke={coat} strokeWidth="3.5" strokeLinecap="round" />
    <circle cx="0" cy="-32" r="5" fill="#f0c39c" />
    <path d="M-5-32c0-4 2-6 5-6s5 2 5 5z" fill="#17181b" />
  </>
)

// The walker is always seen, a narrow phone cuts the left side of the picture off. He stops in front of
// the flag.
const walk = (part) => (0.31 + limit(part) * 0.65) * LONG.at(-1)
const Walker = ({ way, coat }) => {
  const [x, y] = TRAIL[LONG.findIndex((n) => n >= way)]
  return (
    <g className="walker" style={{ transform: `translate(${x}px, ${y}px)` }}>
      <Person coat={coat} />
    </g>
  )
}

// `others` walk the same road: [{ part, coat }]. Two at one place go one behind the other, at the
// start one ahead of the other: there is no room behind.
export function Road({ part, others = [] }) {
  const way = walk(part)
  const line = ROAD.map(([a, b, ...rest], i) => (i ? '' : `M${a} ${b}`) + 'C' + rest.join(' ')).join('')
  return (
    <svg
      className="road"
      viewBox="0 -28 350 168"
      preserveAspectRatio="xMaxYMax slice"
      aria-hidden="true"
    >
      <circle cx="214" cy="40" r="17" fill="#f7b04a" />
      <path d="M92 108l46-32 26 8 44-62 48 48 30-28 74 50v48H92z" fill="#9db4d6" />
      <path d="M208 22l48 48 30-28 74 50v48H214c14-40 10-80-6-118z" fill="#86a1ca" />
      <path d="M208 22l19 19-9 7-8-6-9 8-9-9zM286 42l19 13-10 5-9-5-8 4-7-5z" fill="#fff" />
      <path d="M-10 100c60-26 110-18 160-2s130-34 210-22v80H-10z" fill="#dc9a5e" />
      <path d="M-10 122c70-18 120-6 180 2s110-18 190-14v40H-10z" fill="#c67f43" />
      <path d={line} fill="none" stroke="#a5622d" strokeWidth="13" strokeLinecap="round" />
      <path d={line} fill="none" stroke="#e9b98a" strokeWidth="9" strokeLinecap="round" />
      <path
        className="walked"
        d={line}
        fill="none"
        stroke="#fff"
        strokeWidth="9"
        strokeLinecap="round"
        strokeDasharray={`${way} 999`}
      />
      <path d="M322 72V36" stroke="#17181b" strokeWidth="3" strokeLinecap="round" />
      <path d="M323 36l20 7-20 8z" fill="#d9303c" />
      {others.map((other, i) => {
        const near = Math.abs(walk(other.part) - way) < 18
        const aside = near ? (part < 0.2 ? 18 : -18) * (i + 1) : 0
        return <Walker key={i} way={walk(other.part) + aside} coat={other.coat} />
      })}
      <Walker way={way} />
    </svg>
  )
}

// Seven days as seven mountains: the more steps, the higher. Snow lies where the goal was reached.
export function Peaks({ week, goal, top, chosen }) {
  const base = 150,
    y = (n) => base - (n / top) * 116
  return (
    <svg className="peaks" viewBox="0 0 350 150" aria-hidden="true">
      <circle cx="42" cy="14" r="12" fill="#f7b04a" />
      {week
        .map((d, i) => ({ ...d, i }))
        .sort((a, b) => (a.day === chosen) - (b.day === chosen) || b.count - a.count)
        .map(({ day, count, i }) => {
          if (!count) return null
          const x = 25 + i * 50,
            peak = y(count),
            now = day === chosen,
            // The snow is a piece of the same slope.
            cap = Math.min(20, (base - peak) * 0.34),
            wide = (cap / (base - peak)) * 38
          return (
            <g key={day} className="peak" style={{ '--order': i }}>
              <path
                d={`M${x - 38} ${base}L${x} ${peak}L${x + 38} ${base}z`}
                fill={now ? '#2f62b5' : '#8ea9d2'}
              />
              <path d={`M${x} ${peak}L${x + 38} ${base}H${x + 6}z`} fill={now ? '#234c92' : '#7490bf'} />
              {goal > 0 && count >= goal && (
                <path
                  d={`M${x} ${peak}L${x + wide} ${peak + cap}l${-wide * 0.6} ${-cap * 0.25}l${-wide * 0.4} ${cap * 0.4}l${-wide * 0.5} ${-cap * 0.4}l${-wide * 0.5} ${cap * 0.25}z`}
                  fill="#fff"
                />
              )}
            </g>
          )
        })}
      {goal > 0 && (
        <>
          <path d={`M0 ${y(goal)}h350`} stroke="#17181b" strokeWidth="1.5" strokeDasharray="4 5" />
          <path d={`M338 ${y(goal)}v-20`} stroke="#17181b" strokeWidth="2" strokeLinecap="round" />
          <path d={`M338 ${y(goal) - 20}l-14 5 14 5z`} fill="#d9303c" />
        </>
      )}
    </svg>
  )
}

const STARS = [
  [18, 20],
  [52, 44],
  [84, 14],
  [120, 34],
  [158, 12],
  [196, 30],
  [232, 16],
  [262, 44],
  [336, 58],
]
export const Stars = ({ list }) =>
  list.map(([x, y], i) => (
    <circle key={i} cx={x} cy={y} r={i % 3 ? 1.2 : 2} fill="#dbe6ff" opacity={i % 2 ? 0.7 : 1} />
  ))

// The moon of the night: a thin one after a short sleep, a full one when the goal is reached.
export function Moon({ part }) {
  const share = limit(part)
  return (
    <svg className="moon" viewBox="0 0 96 96" aria-hidden="true">
      <Stars
        list={[
          [12, 22],
          [24, 70],
          [80, 84],
          [88, 14],
          [8, 48],
        ]}
      />
      <circle cx="52" cy="46" r="26" fill="#34487f" />
      <clipPath id="moon-disc">
        <circle cx="52" cy="46" r="26" />
      </clipPath>
      <g clipPath="url(#moon-disc)">
        <circle cx="52" cy="46" r="26" fill="#ffe29a" />
        <circle cx="60" cy="37" r="5" fill="#efc768" />
        <circle cx="45" cy="53" r="6" fill="#efc768" />
        <circle cx="62" cy="57" r="3.5" fill="#efc768" />
        {share < 1 && <circle className="shade" cx={52 - share * 54} cy="46" r="27" fill="#34487f" />}
      </g>
    </svg>
  )
}

// Bathroom scales: the needle stands at the weight, the red mark at the goal, `span` kg to each side of
// the middle.
export function Dial({ kg, goal, middle = kg ?? goal ?? 0, span = 10 }) {
  const turn = (n) => Math.max(-1, Math.min(1, (n - middle) / span)) * 80
  const mark = goal > 0 && kg ? turn(goal) : null
  return (
    <svg className="scales" viewBox="0 0 96 96" aria-hidden="true">
      <rect x="6" y="14" width="84" height="78" rx="16" fill="#8ea9d2" />
      <rect x="6" y="14" width="84" height="70" rx="16" fill="#b9cbe6" />
      <path d="M18 60a30 30 0 0 1 60 0z" fill="#fff" />
      {[-80, -60, -40, -20, 0, 20, 40, 60, 80].map((a) => (
        <path key={a} d="M48 33v5" stroke="#8b9098" strokeWidth="2" transform={`rotate(${a} 48 60)`} />
      ))}
      {mark != null && <path d="M44 30h8l-4 9z" fill="#d9303c" transform={`rotate(${mark} 48 60)`} />}
      {kg > 0 && (
        <path
          d="M48 60V38"
          stroke="#17181b"
          strokeWidth="3"
          strokeLinecap="round"
          transform={`rotate(${turn(kg)} 48 60)`}
        />
      )}
      <circle cx="48" cy="60" r="4" fill="#17181b" />
      <path
        d="M26 70h12M58 70h12M26 76h12M58 76h12"
        stroke="#8ea9d2"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  )
}

// Nights as a street: every floor is an hour of sleep. The windows are lit where the goal was reached.
// Fourteen houses are narrow, seven are twice as wide.
export function NightCity({ nights, goal, top, chosen }) {
  const H = 196,
    floor = 150 / Math.max(top, 9),
    step = 350 / nights.length,
    wide = step - 4,
    side = Math.round(wide / 3),
    windows = wide > 30 ? [5, 13, 21, 34] : [4, 12]
  return (
    <svg className="city" viewBox={`0 0 350 ${H}`} aria-hidden="true">
      <Stars list={STARS} />
      <circle cx="308" cy="28" r="15" fill="#ffe29a" />
      <circle cx="313" cy="24" r="3" fill="#efc768" />
      <circle cx="303" cy="33" r="2.5" fill="#efc768" />
      {nights.map(({ date, value }, i) => {
        if (value == null) return null
        const x = i * step + 2,
          h = value * floor,
          y = H - 8 - h,
          now = date === chosen,
          lit = goal > 0 ? value >= goal : true
        return (
          <g key={date} className="house" style={{ '--order': i }}>
            <rect
              x={x}
              y={y - 3}
              width={wide}
              height={h + 3}
              rx="2"
              fill={now ? '#5b7fd6' : '#2c4180'}
            />
            <rect
              x={x + wide - side}
              y={y - 3}
              width={side}
              height={h + 3}
              rx="2"
              fill={now ? '#476ac0' : '#243670'}
            />
            {Array.from({ length: Math.round(value) }, (_, k) => {
              const wy = H - 8 - (k + 1) * floor + floor * 0.22
              if (wy < y) return null
              return windows.map((dx) => (
                <rect
                  key={k + '-' + dx}
                  x={x + dx}
                  y={wy}
                  width="5"
                  height={floor * 0.5}
                  rx="1"
                  fill={lit ? '#ffd467' : now ? '#a9c0f5' : '#4a62a8'}
                />
              ))
            })}
          </g>
        )
      })}
      {goal > 0 && (
        <path
          d={`M0 ${H - 8 - goal * floor}h350`}
          stroke="#fff"
          strokeOpacity=".75"
          strokeWidth="1.5"
          strokeDasharray="4 5"
        />
      )}
      <rect x="0" y={H - 8} width="350" height="8" fill="#0f1a3d" />
    </svg>
  )
}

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

// The norm of the day as a plate cut into protein, fat and carbohydrates.
export function NormPlate({ goals }) {
  const parts = [
    ['#d9303c', (goals.protein ?? 0) * 4, 'chicken'],
    ['#f0ae1e', (goals.fat ?? 0) * 9, 'cheese'],
    ['#2f62b5', (goals.carbs ?? 0) * 4, 'rice'],
  ]
  const all = parts.reduce((sum, [, n]) => sum + n, 0)
  let from = -0.25
  const point = (turn, r) => [
    100 + Math.cos(turn * 2 * Math.PI) * r,
    100 + Math.sin(turn * 2 * Math.PI) * r,
  ]
  return (
    <svg className="norm-plate" viewBox="0 0 200 200" aria-hidden="true">
      <circle cx="100" cy="104" r="94" fill="#d99a22" opacity=".55" />
      <circle cx="100" cy="100" r="94" fill="#fff" />
      <circle cx="100" cy="100" r="76" fill="#e9edf2" />
      {all > 0 &&
        parts.map(([color, n, of]) => {
          const share = n / all
          if (!share) return null
          const [a, b] = point(from, 72),
            [c, d] = point(from + share, 72),
            [x, y] = point(from + share / 2, 45)
          const slice = `M100 100L${a} ${b}A72 72 0 ${share > 0.5 ? 1 : 0} 1 ${c} ${d}z`
          from += share
          const size = share < 0.2 ? 34 : 46
          return (
            <g key={of}>
              <path
                d={slice}
                fill={color}
                opacity=".2"
                stroke="#fff"
                strokeWidth="4"
                strokeLinejoin="round"
              />
              <svg x={x - size / 2} y={y - size / 2} width={size} height={size} viewBox="0 0 64 64">
                {art[of]}
              </svg>
            </g>
          )
        })}
    </svg>
  )
}

// The mark of a record that was beaten.
export const Medal = () => (
  <svg className="medal" viewBox="0 0 28 34" aria-hidden="true">
    <path d="M6 2h7l3 13H9z" fill="#c8202f" />
    <path d="M22 2h-7l-3 13h7z" fill="#e4434f" />
    <circle cx="14" cy="22" r="11" fill="#f0ae1e" />
    <circle cx="14" cy="22" r="7.5" fill="#ffd467" />
    <path d="M14 17l1.5 3.2 3.5.4-2.6 2.3.7 3.5-3.1-1.8-3.1 1.8.7-3.5-2.6-2.3 3.5-.4z" fill="#c98a10" />
  </svg>
)

// One mountain: it grows with the steps of the day and gets its snow and its flag at the goal.
export function Peak({ part }) {
  const share = limit(part),
    y = 42 - share * 30
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      {share > 0 && <circle cx="37" cy="13" r="5" fill="#f7b04a" />}
      {share > 0 && (
        <>
          <path d={`M4 42L24 ${y}L44 42z`} fill="#8ea9d2" />
          <path d={`M24 ${y}L44 42H28z`} fill="#7490bf" />
        </>
      )}
      {share >= 1 && (
        <>
          <path d="M24 12l5.3 8-3-1-2.3 3-2.3-3-3 1z" fill="#fff" />
          <path d="M24 12V3" stroke="#17181b" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M24 3l8 2.5-8 2.5z" fill="#d9303c" />
        </>
      )}
      <path d="M2 43h44" stroke="#c67f43" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

// A day without a training: the walker of the steps lies in a hammock, a cat keeps him company.
export const RestDay = () => (
  <svg className="week-bar rest-day" viewBox="0 -12 390 180" aria-hidden="true">
    <circle cx="206" cy="42" r="20" fill="#f7b04a" />
    <path d="M-10 124L52 62l28 24 62-56 70 66 48-34 78 54h72v20H-10z" fill="#9db4d6" />
    <path d="M142 30l70 66 48-34 78 54h72v20H142c18-34 16-72 0-106z" fill="#86a1ca" />
    <path d="M142 30l24 23-10 7-10-7-9 8-11-13zM260 62l17 12-9 4-8-4-7 4-6-7z" fill="#fff" />
    <path d="M-10 118c90-20 200 10 410-10v70H-10z" fill="#dc9a5e" />
    <path d="M-10 146c110-16 230 8 410-6v40H-10z" fill="#c67f43" />
    {[78, 312].map((x) => (
      <g key={x}>
        <ellipse cx={x} cy="142" rx="24" ry="5" fill="#a5622d" />
        <path d={`M${x - 6} 142L${x - 4} 34h8L${x + 7} 142z`} fill="#7a4a28" />
        <path d={`M${x + 1} 34h3l3 108h-5z`} fill="#623a1e" />
        <circle cx={x - 22} cy="34" r="20" fill="#e5902f" />
        <circle cx={x + 22} cy="36" r="19" fill="#d67c22" />
        <circle cx={x} cy="18" r="26" fill="#f0a63c" />
      </g>
    ))}
    <ellipse cx="196" cy="146" rx="70" ry="6" fill="#a5622d" />
    <g className="hammock">
      <path d="M82 66l46 22M308 66l-46 22" stroke="#623a1e" strokeWidth="2.5" />
      <path d="M126 86c40 26 100 26 138 0-30 54-108 54-138 0z" fill="#234c92" />
      <path
        d="M164 101l18-19 16 25"
        fill="none"
        stroke="#17181b"
        strokeWidth="9"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <path d="M150 98l46 12" stroke="#2c2f35" strokeWidth="9" strokeLinecap="round" />
      <path d="M200 109l26-9" stroke="#d9303c" strokeWidth="20" strokeLinecap="round" />
      <path
        d="M228 98l18-14-6-6"
        fill="none"
        stroke="#b8202c"
        strokeWidth="6"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle cx="238" cy="87" r="9" fill="#f0c39c" />
      <path d="M233 79c5-4 13-1 14 6 0 3 0 5-2 7-5-2-10-7-12-13z" fill="#17181b" />
      <path d="M126 86c34 40 104 40 138 0-24 62-114 62-138 0z" fill="#2f62b5" />
      <path d="M146 105c30 26 70 26 98 0l-7 9c-26 20-58 20-84 0z" fill="#fff" opacity=".85" />
    </g>
    <path d="M344 150c0-12 8-18 18-18 11 0 17 8 17 18z" fill="#17181b" />
    <path d="M337 150c-5-9 0-18 9-17l2-6 5 5h4l5-5 1 8c4 8 0 15-8 15z" fill="#2c2f35" />
    <path d="M343 142l4 1M353 143l4-1" stroke="#f5bd48" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M378 148c8 2 10-6 4-9" fill="none" stroke="#17181b" strokeWidth="5" strokeLinecap="round" />
  </svg>
)
