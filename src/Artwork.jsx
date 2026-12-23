import React, { useId } from 'react'
import './artwork.css'

// Unit section of a rubber-coated octagon with a short flat at each corner.
// Local X runs along the handle. The end faces are foreshortened in X.
const section = [
  [-0.37, -1],
  [0.37, -1],
  [0.445, -0.969],
  [0.969, -0.445],
  [1, -0.37],
  [1, 0.37],
  [0.969, 0.445],
  [0.445, 0.969],
  [0.37, 1],
  [-0.37, 1],
  [-0.445, 0.969],
  [-0.969, 0.445],
  [-1, 0.37],
  [-1, -0.37],
  [-0.969, -0.445],
  [-0.445, -0.969],
]
const squash = 0.56
const face = section.map(([x, y]) => [100 * x, 100 * y].join(',')).join(' ')
const facets = [
  '#669884',
  '#92b29a',
  '#346f60',
  '#26574e',
  '#102f2b',
  '#0a2724',
  '#071d1c',
  '#0a211d',
  '#112e28',
]
const edge = [
  '#b3d4b9',
  '#c6e1be',
  '#71a88e',
  '#44725e',
  '#2b5244',
  '#14392c',
  '#12291e',
  '#1f362b',
  '#293e34',
]

function point(x, radius, i) {
  const [u, v] = section[i]
  return [(x + u * radius * squash).toFixed(2), (v * radius).toFixed(2)].join(',')
}

// Stitch matching points on the two cross sections. The hidden side is
// occluded by the end cap. Adjacent bands form the moulding and rim.
function Band({ a, b, r, s = r, colors = facets, opacity = 1 }) {
  return (
    <g opacity={opacity}>
      {facets.map((_, i) => {
        const fill = typeof colors === 'string' ? colors : colors[i]
        return (
          <polygon
            key={i}
            points={[point(a, r, i), point(b, s, i), point(b, s, i + 1), point(a, r, i + 1)].join(' ')}
            fill={fill}
            stroke={fill}
            strokeWidth=".7"
            strokeLinejoin="round"
          />
        )
      })}
    </g>
  )
}

function Rim({ x, r, fill, stroke = 'none', width = 1 }) {
  return (
    <polygon
      points={face}
      transform={`translate(${x} 0) scale(${(r * squash) / 100} ${r / 100})`}
      fill={fill}
      stroke={stroke}
      strokeWidth={width}
      strokeLinejoin="round"
    />
  )
}

function Plate({ id, x, length, r, front }) {
  const paint = (name) => `url(#${id}-${name})`
  const far = x + length
  return (
    <g>
      <Rim x={far} r={r - 12} fill="#081f1e" />
      <Band a={far - 12} b={far} r={r} s={r - 12} colors="#102b26" />
      {!front && <Band a={far - 7} b={far - 1} r={r - 5} s={r - 11} colors={paint('limeEdge')} />}
      <Band a={x + 14} b={far - 12} r={r} />
      <Band a={x + 14} b={far - 12} r={r} colors={paint('side')} opacity=".56" />
      <Band a={x} b={x + 14} r={r - 13} s={r} colors={edge} />
      <Band a={x + 14} b={x + 15} r={r} colors="#edffd0" opacity=".36" />
      <Band a={x + 24} b={x + 27} r={r} colors="#001613" opacity=".55" />
      <Band a={x + 27} b={x + 28} r={r} colors="#a5d0ac" opacity=".45" />
      <Band a={far - 32} b={far - 29} r={r} colors="#001613" opacity=".55" />
      <Band a={far - 29} b={far - 28} r={r} colors="#a5d0ac" opacity=".45" />
      <Band a={far - 12} b={far - 11} r={r} colors="#9cbe8e" opacity=".56" />
      <Rim x={x} r={r - 13} fill={paint('rubber')} stroke="#142e26" width="2" />
      <Rim x={x - 1} r={r - 17} fill="none" stroke="#557b68" width="1" />
      {front ? (
        <>
          <Rim x={x - 2} r={r - 24} fill="#061b17" stroke="#08231e" width="3" />
          <Rim x={x - 4} r={r - 28} fill={paint('limeEdge')} stroke="#abc960" />
          <Rim x={x - 7} r={r - 33} fill={paint('lime')} stroke="#f2ffc4" width="1.5" />
          <g transform={`translate(${x - 9} 0) scale(${squash} 1)`}>
            <polygon
              points={face}
              fill="none"
              stroke="#7a9a3d"
              strokeWidth=".85"
              transform="scale(1.13)"
            />
            <g
              transform="rotate(10)"
              textAnchor="middle"
              fontWeight="900"
              fill="#10352a"
              fontFamily="Manrope Variable, Arial, sans-serif"
            >
              <text y="-52" fontSize="48" letterSpacing="-3.4">
                gymd
              </text>
              <text y="88" fontSize="43" letterSpacing="-2">
                10 KG
              </text>
              <path d="M-94 0h43M51 0h43" stroke="#86ac43" strokeWidth="3" />
            </g>
            <circle r="40" fill="#efffb0" cy="2" />
            <circle r="40" fill="#6c902d" cy="-1" />
            <circle r="36" fill="#15382b" />
            <circle r="30" fill={paint('steel')} />
            <circle r="27" fill="#10372e" />
            <path d="M-22 0 -11-19H11L22 0 11 19H-11Z" fill={paint('metal')} />
            <path d="M-10 0 -5-9H5L10 0 5 9H-5Z" fill="#061d19" />
          </g>
        </>
      ) : (
        <>
          <Rim x={x - 2} r={r - 24} fill="#0b2823" stroke="#031912" width="3" />
          <Rim x={x - 3} r={r - 30} fill={paint('rubber')} stroke="#577966" />
          <g transform={`translate(${x - 4} 0) scale(${squash} 1)`}>
            <circle r="84" fill="none" stroke="#061914" strokeWidth="3" />
            <circle r="81" fill="none" stroke="#40695c" strokeWidth="1.5" />
            <circle r="67" fill="#09231d" stroke="#051d18" strokeWidth="7" />
            <circle r="57" fill={paint('rubber')} stroke="#5a7f6e" strokeWidth="2" />
          </g>
        </>
      )}
    </g>
  )
}

function Cylinder({ x, length, r, fill, cap }) {
  return (
    <>
      <ellipse cx={x + length} rx={r * squash} ry={r} fill={fill} />
      <rect x={x} y={-r} width={length} height={2 * r} fill={fill} />
      <ellipse cx={x} rx={r * squash} ry={r} fill={cap || fill} />
    </>
  )
}

function Handle({ id }) {
  const steel = `url(#${id}-steel)`
  return (
    <>
      <Cylinder x={125} length={18} r={49} fill={steel} cap="#1c3530" />
      <Cylinder x={120} length={5} r={44} fill={steel} cap="#789287" />
      <Cylinder x={102} length={18} r={38} fill={steel} cap="#23312d" />
      <Cylinder x={-155} length={261} r={28} fill={steel} />
      <rect x={-95} y={-27} width={189} height={54} fill={`url(#${id}-knurl)`} opacity=".68" />
      {[-106, -100, -94, -88, 83, 89, 95].map((x) => (
        <path
          key={x}
          d={`M${x} -28a15.68 28 0 0 0 0 56`}
          fill="none"
          stroke="#08231d"
          strokeWidth="1.5"
          opacity=".86"
        />
      ))}
      <rect x="-122" y="-28" width="220" height="56" fill={`url(#${id}-reflection)`} />
      <Cylinder x={-142} length={31} r={38} fill={steel} />
      <Cylinder x={-152} length={24} r={47} fill={steel} />
    </>
  )
}

// Extrude the silhouette along the light direction before rotating the whole
// still life. A shorter, softened contact shadow grounds the rubber facets.
function Shadow({ id }) {
  const profiles =
    'M-345 0l53-139h181l54 128v71H64v-73l49-117h188l46 140v153l-48 38H111l-47-31v-32H-57v31l-44 42h-193l-51-62Z'
  return (
    <>
      <g transform="skewX(9)">
        <path d="M-340 0h268v133H68V0H330v655H68V206H-72v449h-268Z" fill={`url(#${id}-shadow)`} />
      </g>
      <path d={profiles} fill="#001d16" opacity=".68" filter={`url(#${id}-soft)`} />
    </>
  )
}

function Ink({ id, mobile }) {
  const ramp = (name, stops, x2 = '0', y2 = '1') => (
    <linearGradient id={id + '-' + name} x2={x2} y2={y2}>
      {stops.map(([at, color, opacity], i) => (
        <stop key={i} offset={at} stopColor={color} stopOpacity={opacity} />
      ))}
    </linearGradient>
  )
  return (
    <defs>
      <radialGradient
        id={id + '-floor'}
        gradientUnits="userSpaceOnUse"
        cx={mobile ? 242 : 160}
        cy={mobile ? 114 : 365}
        r={mobile ? 245 : 555}
      >
        <stop stopColor="#24866c" />
        <stop offset=".58" stopColor="#0d694f" />
        <stop offset="1" stopColor="#075947" />
      </radialGradient>
      {ramp('shadow', [
        [0, '#001e18', 0.76],
        [0.65, '#001e18', 0.41],
        [1, '#001e18', 0],
      ])}
      {ramp(
        'rubber',
        [
          [0, '#497c65'],
          [0.37, '#193f32'],
          [0.78, '#0d2b24'],
          [1, '#011912'],
        ],
        '.27',
      )}
      {ramp(
        'side',
        [
          [0, '#a6cdb1', 0.3],
          [0.47, '#79af92', 0],
          [1, '#00170f', 0.83],
        ],
        '1',
        '.12',
      )}
      {ramp(
        'lime',
        [
          [0, '#f0ffb4'],
          [0.42, '#def67c'],
          [1, '#acda40'],
        ],
        '.35',
      )}
      {ramp('limeEdge', [
        [0, '#f4ffb0'],
        [0.36, '#c4ef54'],
        [0.65, '#90b449'],
        [1, '#435d23'],
      ])}
      {ramp(
        'metal',
        [
          [0, '#e6f3db'],
          [0.42, '#a0b0a4'],
          [0.48, '#526560'],
          [1, '#dbe3dc'],
        ],
        '.65',
      )}
      {ramp('steel', [
        [0, '#52675c'],
        [0.04, '#fbfff6'],
        [0.13, '#97a89f'],
        [0.24, '#dce5df'],
        [0.28, '#fff'],
        [0.38, '#f1f6f2'],
        [0.51, '#8e9d96'],
        [0.57, '#45564e'],
        [0.61, '#223b32'],
        [0.68, '#496258'],
        [0.78, '#a3b8a6'],
        [0.84, '#dcebd1'],
        [0.88, '#819a80'],
        [1, '#223d35'],
      ])}
      {ramp(
        'reflection',
        [
          [0, '#14261a', 0.65],
          [0.45, '#dcffe7', 0],
          [0.75, 'white', 0.22],
          [1, '#072b25', 0.26],
        ],
        '1',
        '0',
      )}
      <pattern id={id + '-knurl'} width="6" height="7" patternUnits="userSpaceOnUse">
        <path d="m0 0 6 7M6 0 0 7" stroke="#071d19" strokeWidth="1.05" />
        <path d="M0 1 6 8M6 1 0 8" stroke="white" strokeWidth=".76" />
      </pattern>
      <filter id={id + '-soft'} x="-30%" y="-60%" width="180%" height="220%">
        <feGaussianBlur stdDeviation="18" />
      </filter>
      <filter id={id + '-grain'} x="0%" y="0%" width="100%" height="100%">
        <feTurbulence baseFrequency=".67" numOctaves="3" stitchTiles="stitch" />
        <feColorMatrix type="saturate" values="0" />
      </filter>
      <pattern id={id + '-speckle'} width="176" height="176" patternUnits="userSpaceOnUse">
        <rect width="176" height="176" filter={`url(#${id}-grain)`} />
      </pattern>
    </defs>
  )
}

function StillLife({ mobile = false }) {
  const id = 'gymd-art-' + useId().replace(/[^a-zA-Z0-9]/g, '')
  const spread = { x: -700, y: -600, width: 2200, height: 1800 }
  return (
    <svg
      className={mobile ? 'art art-mobile' : 'art art-wide'}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={mobile ? '0 0 390 200' : '0 0 650 840'}
      preserveAspectRatio={mobile ? 'xMaxYMid meet' : 'xMidYMax meet'}
      aria-hidden="true"
      focusable="false"
    >
      <Ink id={id} mobile={mobile} />
      <rect {...spread} fill={`url(#${id}-floor)`} />
      <g
        transform={
          mobile ? 'translate(301 103) rotate(-31) scale(.345)' : 'translate(337 547) rotate(-31)'
        }
      >
        <path d="M-1400 183H1400M-1400 214H1400" stroke="#d1f4bd" strokeWidth="8" opacity=".58" />
        <Shadow id={id} />
        <Plate id={id} x={147} length={112} r={143} />
        <Handle id={id} />
        <Plate id={id} x={-257} length={110} r={159} front />
      </g>
      <rect
        {...spread}
        fill={`url(#${id}-speckle)`}
        opacity=".25"
        style={{ mixBlendMode: 'soft-light' }}
      />
    </svg>
  )
}

export default function Artwork() {
  return (
    <>
      <StillLife />
      <StillLife mobile />
    </>
  )
}
