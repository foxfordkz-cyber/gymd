import React from 'react'
import { d } from './petPath'
import { Horns } from './petThings'

// The small world behind the pet: a warm room for the kitten, a hot spring in the mountains for the
// capybara. The light follows the clock, the season stands in the window. The middle 350 of 560 are seen
// on a narrow phone, the ground of the pet lies at y = 388.
export const timeOf = (hour) =>
  hour < 6 || hour >= 22 ? 'night' : hour < 11 ? 'morning' : hour < 17 ? 'day' : 'evening'

// A thing of the season for a few weeks of the year, by month and day.
export function seasonOf(date) {
  const day = Number(date.slice(5, 7)) * 100 + Number(date.slice(8))
  if (day >= 1215 || day <= 110) return 'newyear'
  if (day >= 314 && day <= 331) return 'nauryz'
  return day >= 1115 || day < 301 ? 'winter' : 'plain'
}
const isCold = (season) => season === 'winter' || season === 'newyear'

const SKY = {
  morning: {
    ...{ sky: '#f8d3ac', far: '#c9b3b4', near: '#d79a6a', ground: '#c98556' },
    ...{ sun: [150, 128], disc: '#f29b4b' },
  },
  day: {
    ...{ sky: '#b5d3ee', far: '#8fa9cf', near: '#dca05f', ground: '#cc8748' },
    ...{ sun: [196, 76], disc: '#f7b43c' },
  },
  evening: {
    ...{ sky: '#e88f5b', far: '#99687a', near: '#a85b3e', ground: '#8f4a34' },
    ...{ sun: [226, 132], disc: '#fbd06a' },
  },
  night: {
    ...{ sky: '#1a2540', far: '#2b3a5e', near: '#22304f', ground: '#1c2844' },
    ...{ sun: [206, 84], disc: '#f5e6c4' },
  },
}
const WALL = {
  morning: { wall: '#f6e2c6', low: '#e9cba3', line: '#d9b485', floor: '#c98f5c', deep: '#b87d4b' },
  day: { wall: '#f8ecd9', low: '#ecd5b2', line: '#dcbd92', floor: '#d5a06a', deep: '#c48d57' },
  evening: { wall: '#ecc79a', low: '#dcab78', line: '#c79360', floor: '#ab7044', deep: '#985f37' },
  night: { wall: '#46567c', low: '#53658f', line: '#6275a1', floor: '#66524d', deep: '#584640' },
}

const Disc = ({ time, x, y, r }) => (
  <>
    <circle cx={x} cy={y} r={r} fill={SKY[time].disc} />
    {time === 'night' && <circle cx={x + r * 0.42} cy={y - r * 0.2} r={r * 0.86} fill={SKY.night.sky} />}
  </>
)
const Dots = ({ list, className, fill, big, small }) => (
  <g className={className} fill={fill}>
    {list.map(([x, y], i) => (
      <circle key={i} cx={x} cy={y} r={i % 3 ? small : big} />
    ))}
  </g>
)
const SPOTS = [
  ...[
    [-70, -40],
    [-46, 12],
    [-24, -52],
    [8, -30],
    [44, -56],
  ],
  ...[
    [60, -8],
    [28, 6],
    [-60, 30],
    [82, -40],
    [-8, 44],
    [50, 38],
  ],
]
const Stars = () => <Dots list={SPOTS} className="pet-stars" fill="#f5e6c4" big={2.2} small={1.4} />
const Snow = () => <Dots list={SPOTS} className="pet-snow" fill="#fff" big={2.8} small={2} />

// What it brought from its walks, on the shelf in the order in which it was found.
export const FINDS = {
  leaf: (
    <>
      <path d="M-9-3C-13-18-2-27 9-29c4 12 1 25-12 27z" fill="#e0862c" />
      <path d="M9-29c4 12 1 25-12 27z" fill="#c76f1d" />
      <path
        d="M-9 0C-4-10 2-18 7-25"
        stroke="#8d4a14"
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
      />
    </>
  ),
  feather: (
    <>
      <path d="M-11-2C-12-16 0-29 13-31c1 14-6 26-19 29z" fill="#5f87c4" />
      <path d="M13-31c1 14-6 26-19 29l4-9z" fill="#2f62b5" />
      <path d="M-13 0L10-28" stroke="#fbf1e0" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  stone: (
    <>
      <path d="M-14-1c-3-9 4-16 13-17 10-1 17 7 14 17z" fill="#8a909a" />
      <path d="M13-1C14-9 9-15 3-17c3 6 2 12-3 16z" fill="#6b717c" />
      <path
        d="M-8-11c2-2 5-3 8-3"
        stroke="#c2c8d0"
        strokeWidth="2.6"
        strokeLinecap="round"
        fill="none"
      />
    </>
  ),
  cone: (
    <>
      <path d="M0-28c9 5 13 13 11 22-3 6-19 6-22 0-2-9 2-17 11-22z" fill="#8d5a34" />
      <path
        d="M-10-10l6 5 4-5 5 5 6-5M-8-17l4 4 4-4 4 4 4-4M-4-23l4 3 4-3"
        stroke="#c98f5c"
        strokeWidth="2.4"
        fill="none"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </>
  ),
  shell: (
    <>
      <path d="M0-3C-16-8-17-19-9-24c3-4 15-4 18 0 8 5 7 16-9 21z" fill="#f0c8a4" />
      <path d="M9-24c8 5 7 16-9 21 6-7 9-14 9-21z" fill="#dda67a" />
      <path d="M0-5l-6-17M0-5v-20M0-5l6-17" stroke="#c98560" strokeWidth="2" strokeLinecap="round" />
      <path d="M-5-3h10l-2 3h-6z" fill="#dda67a" />
    </>
  ),
}

const Lamp = ({ lit }) => (
  <>
    {lit && <path d="M-22-116h44l42 176h-128z" fill="#ffd98a" opacity=".16" />}
    <path d="M0-120V0" stroke="#5c4030" strokeWidth="5" />
    <path d="M-20 0h40l-4-7h-32z" fill="#5c4030" />
    <path d="M-15-158h30l14 42h-58z" fill={lit ? '#ffcf6e' : '#d9303c'} />
    <path d="M7-158h8l14 42h-14z" fill={lit ? '#f0b13f' : '#a9202c'} />
  </>
)
const BALLS = [
  ...[
    [-10, -60, 0],
    [9, -72, 1],
    [-20, -30, 1],
  ],
  ...[
    [4, -36, 2],
    [24, -22, 0],
    [-4, -16, 2],
  ],
]
const Spruce = () => (
  <>
    <path d="M-7-12h14V2H-7z" fill="#7a4a2a" />
    <path d="M0-112l28 42h-13l22 32h-16l20 28h-82l20-28h-16l22-32h-13z" fill="#3f6b4a" />
    <path d="M0-112l28 42h-13l22 32h-16l20 28H6c10-40 6-70-6-102z" fill="#335a3d" />
    <path d="M0-126l4 8 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1z" fill="#edb51c" />
    {BALLS.map(([x, y, i]) => (
      <circle key={x} cx={x} cy={y} r="4.6" fill={['#d9303c', '#edb51c', '#7fa8de'][i]} />
    ))}
  </>
)
const FLOWERS = [
  [-26, -56],
  [0, -64],
  [25, -57],
]
const Tulips = () => (
  <>
    <path
      d="M-10-26C-12-40-18-50-24-56M0-26v-36M10-26c2-14 8-24 14-30"
      stroke="#4c7f46"
      strokeWidth="3.4"
      fill="none"
    />
    {FLOWERS.map(([x, y]) => (
      <path
        key={x}
        d={d`M${x - 9} ${y - 14}l5 5 4-8 4 8 5-5c3 12-1 19-9 19s-12-7-9-19z`}
        fill="#d9303c"
      />
    ))}
    <path d="M-14-30h28c4 10 4 20-3 30h-22c-7-10-7-20-3-30z" fill="#2f62b5" />
    <path d="M5-30h9c4 10 4 20-3 30H3c5-10 5-20 2-30z" fill="#234c92" />
  </>
)

function Home({ time, season, finds, lights, id }) {
  const c = WALL[time],
    s = SKY[time],
    night = time === 'night',
    cold = isCold(season)
  const frame = night ? '#8d93a5' : '#fffaf0'
  return (
    <>
      <path d="M0 0h560v316H0z" fill={c.wall} />
      <path d="M0 246h560v70H0z" fill={c.low} />
      <path d="M0 246h560" stroke={c.line} strokeWidth="5" />
      <path d="M0 312h560v188H0z" fill={c.floor} />
      <path
        d="M0 312h560v9H0zM0 350h196v3H0zM262 350h298v3H262zM70 392h270v3H70zM430 392h130v3H430z"
        fill={c.deep}
      />
      <clipPath id={id}>
        <path d="M116 200V96a62 62 0 0 1 124 0v104z" />
      </clipPath>
      <path d="M106 206V96a72 72 0 0 1 144 0v110z" fill={frame} />
      <g clipPath={`url(#${id})`}>
        <path d="M100 20h160v190H100z" fill={s.sky} />
        <Disc time={time} x={s.sun[0]} y={s.sun[1]} r={15} />
        {night && (
          <g transform="translate(178 100)">
            <Stars />
          </g>
        )}
        <path d="M100 176l34-40 20 18 28-42 40 48 40-16v66H100z" fill={s.far} />
        <path d="M182 112l14 17-8 5-6-5-7 4-4-6z" fill="#fff" opacity={night ? 0.5 : 0.94} />
        <path
          d="M100 180c40-18 90-14 160 2v28H100z"
          fill={cold ? (night ? '#8ea0c4' : '#fff') : s.near}
        />
        {cold && (
          <g transform="translate(178 110)">
            <Snow />
          </g>
        )}
      </g>
      <path d="M178 26v176M108 122h140" stroke={frame} strokeWidth="7" />
      <path d="M96 200h164v13H96z" fill={frame} />
      <path d="M96 209h164v5H96z" fill={c.line} />
      <path d="M86 18h184v9H86z" fill="#7a4a2a" />
      <path d="M92 24h40c-2 66-10 122-34 178-12 2-18-2-18-8 10-52 14-108 12-170z" fill="#d9303c" />
      <path d="M112 24h20c-2 66-10 122-34 178 12-62 16-116 14-178z" fill="#a9202c" />
      <path d="M264 24h-40c2 66 10 122 34 178 12 2 18-2 18-8-10-52-14-108-12-170z" fill="#d9303c" />
      <path d="M244 24h-20c2 66 10 122 34 178-12-62-16-116-14-178z" fill="#a9202c" />
      <g transform="translate(384 144)">
        <path d="M-66 0h134v9H-66z" fill="#8d5a34" />
        <path d="M-66 9h134v4H-66z" fill="#6f4426" />
        <path d="M-52 13v16l10-16zM54 13v16L44 13z" fill="#6f4426" />
        {finds.slice(-4).map((find, i) => (
          <g key={find} transform={`translate(${-46 + i * 30} 0)`}>
            {FINDS[find]}
          </g>
        ))}
      </g>
      <g transform="translate(384 62)">
        <path d="M-32-30h66v60h-66z" fill="#8d5a34" />
        <path d="M-26-24h54v48h-54z" fill="#fbf1e0" />
        <Horns x={1} y={6} s={1.7} stroke="#d9303c" />
      </g>
      {lights && <Garland />}
      <g transform="translate(428 346)">
        <Lamp lit={time === 'evening' || night} />
      </g>
      {season === 'newyear' && (
        <g transform="translate(140 350) scale(1.2)">
          <Spruce />
        </g>
      )}
      {season === 'nauryz' && (
        <g transform="translate(178 202) scale(.9)">
          <Tulips />
        </g>
      )}
      <path d="M104 362h352l62 122H42z" fill={night ? '#a02b37' : '#c8303b'} />
      <path d="M114 370h332l52 104H62z" fill="none" stroke="#edb51c" strokeWidth="3.4" />
      {[138, 422].map((x) => (
        <Horns key={x} x={x} y={400} s={1.4} />
      ))}
    </>
  )
}

const Stone = ({ x, y, s = 1, night }) => (
  <g transform={d`translate(${x} ${y}) scale(${s})`}>
    <path d="M-40 0c-4-22 12-38 34-38 26-1 46 14 44 38z" fill={night ? '#46536f' : '#8f959f'} />
    <path d="M38 0c1-18-9-31-26-36 9 11 8 25-2 36z" fill={night ? '#374360' : '#727883'} />
    <path
      d="M-24-22c4-6 11-9 19-9"
      stroke={night ? '#6d7b99' : '#c2c8d0'}
      strokeWidth="5"
      strokeLinecap="round"
      fill="none"
    />
  </g>
)
const Reed = ({ x, y, s = 1, night }) => (
  <g transform={d`translate(${x} ${y}) scale(${s})`}>
    <path
      d="M-10 0C-12-34-20-54-30-66M0 0c1-40-1-66-3-90M9 0c2-30 10-50 21-60"
      stroke={night ? '#3d5a52' : '#7d8f4b'}
      strokeWidth="4"
      fill="none"
      strokeLinecap="round"
    />
    <path d="M-3-90v-20M30-60l8-15" stroke="#7a4a2a" strokeWidth="9" strokeLinecap="round" />
  </g>
)

const BULBS = [
  ...[
    [118, 40],
    [152, 56],
    [190, 62],
    [228, 56],
    [262, 44],
    [298, 34],
  ],
  ...[
    [334, 30],
    [370, 34],
    [404, 44],
    [438, 42],
  ],
]
const Garland = () => (
  <>
    <path d="M84 24C140 74 240 74 300 32s100-10 176 8" stroke="#5c4030" strokeWidth="3" fill="none" />
    {BULBS.map(([x, y], i) => (
      <path
        key={x}
        d={d`M${x} ${y}c8 4 8 16 0 19-8-3-8-15 0-19z`}
        fill={['#ffd467', '#d9303c', '#7fa8de'][i % 3]}
      />
    ))}
  </>
)
const LANTERNS = [
  [150, 306],
  [214, 290],
  [360, 296],
  [404, 316],
]
const Lanterns = () =>
  LANTERNS.map(([x, y]) => (
    <g key={x} transform={`translate(${x} ${y})`}>
      <ellipse cy="2" rx="17" ry="4" fill="#ffd98a" opacity=".5" />
      <path d="M-10-22h20l4 22h-28z" fill="#ffcf6e" />
      <path d="M4-22h6l4 22H4z" fill="#f0b13f" />
      <path d="M-13-24h26v4h-26z" fill="#d9303c" />
    </g>
  ))

const STEAM = [
  [92, 262],
  [214, 246],
  [356, 248],
  [458, 262],
]
function Spring({ time, season, finds, lights }) {
  const s = SKY[time],
    night = time === 'night',
    lit = night || time === 'evening',
    cold = isCold(season)
  const white = night ? '#8ea0c4' : '#fff'
  const water = night ? ['#33507f', '#416199', '#5c7fb8'] : ['#5f95cf', '#7cabdd', '#a9cbee']
  const wood = night ? ['#5a463f', '#48372f', '#6b554c'] : ['#c98f5c', '#a86f42', '#dcab78']
  return (
    <>
      <path d="M0 0h560v440H0z" fill={s.sky} />
      <Disc time={time} x={170} y={70} r={22} />
      {night && (
        <>
          <g transform="translate(290 72)">
            <Stars />
          </g>
          <g transform="translate(440 62) scale(-1 1)">
            <Stars />
          </g>
        </>
      )}
      <path d="M0 214l70-70 40 32 84-108 70 82 44-40 76 74 62-52 114 92v60H0z" fill={s.far} />
      <path
        d="M194 68l30 36-16 9-13-10-15 10-13-9zM308 110l22 21-12 6-10-7-11 6-9-6zM446 132l19 16-11 6-9-7-10 6-8-7z"
        fill={white}
        opacity={night ? 0.7 : 1}
      />
      <path d="M0 226c90-44 190-34 280-6s190-20 280-6v90H0z" fill={cold ? white : s.near} />
      <path
        d="M0 250c110-26 220-14 330 2s160-10 230-6v80H0z"
        fill={cold ? (night ? '#7387ae' : '#e3edf7') : s.ground}
      />
      {season === 'newyear' && (
        <g transform="translate(118 262) scale(1.15)">
          <Spruce />
        </g>
      )}
      <Reed night={night} x={404} y={276} />
      <Reed night={night} x={372} y={270} s={0.7} />
      <path d="M20 318c0-44 100-64 260-64s260 20 260 64v40H20z" fill={water[0]} />
      <path d="M44 318c0-34 96-50 236-50s236 16 236 50v30H44z" fill={water[1]} />
      <path
        className="pet-ripple"
        d="M96 296c20-7 48-10 76-11M372 288c26 2 50 5 70 10M150 318c26-6 50-8 78-8M350 314c30 1 52 4 72 9"
        stroke={water[2]}
        strokeWidth="5"
        strokeLinecap="round"
        fill="none"
      />
      {lights && <Lanterns />}
      {STEAM.map(([x, y], i) => (
        <path
          key={x}
          className="pet-steam"
          style={{ animationDelay: -i * 0.7 + 's' }}
          d={d`M${x} ${y}c-9-12 9-18 0-30s8-18 1-28`}
          stroke="#fff"
          strokeWidth="7"
          strokeLinecap="round"
          fill="none"
          opacity=".6"
        />
      ))}
      <Stone night={night} x={60} y={338} s={1.2} />
      <Stone night={night} x={124} y={346} s={0.8} />
      <Stone night={night} x={506} y={340} s={1.15} />
      <Stone night={night} x={440} y={347} s={0.7} />
      <path d="M0 346h560v154H0z" fill={wood[0]} />
      <path d="M0 346h560v7H0z" fill={wood[2]} />
      <path
        d="M0 372h560v4H0zM0 404h560v4H0zM0 440h560v5H0zM0 478h560v5H0zM130 353h4v19h-4zM398 353h4v19h-4zM250 376h4v28h-4zM500 376h4v28h-4zM92 408h4v32h-4zM446 408h4v32h-4z"
        fill={wood[1]}
      />
      <g transform="translate(446 372)">
        <path d="M0-92v92M0-90h-26" stroke="#5c4030" strokeWidth="6" strokeLinecap="round" />
        <path d="M-40-82h28v32h-28z" fill={lit ? '#ffcf6e' : '#fbf1e0'} />
        <path d="M-22-82h10v32h-10z" fill={lit ? '#f0b13f' : '#e4cfb1'} />
        <path d="M-44-86h36v6h-36zM-44-52h36v6h-36z" fill="#d9303c" />
      </g>
      {season === 'nauryz' && (
        <g transform="translate(388 372) scale(0.9)">
          <Tulips />
        </g>
      )}
      {finds.slice(-3).map((find, i) => (
        <g key={find} transform={`translate(${112 + i * 30} ${368 - (i % 2) * 4}) scale(.9)`}>
          {FINDS[find]}
        </g>
      ))}
    </>
  )
}

// `lights` hang in the room and swim on the water in the evening. `finds` stand on the shelf of the kitten,
// at the spring they lie on the wood.
export default function PetRoom({ kind, ...rest }) {
  const World = kind === 'capy' ? Spring : Home
  return (
    <svg
      className="pet-scene"
      viewBox="0 0 560 500"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
    >
      <World finds={[]} {...rest} />
    </svg>
  )
}
